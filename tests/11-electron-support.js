'use strict';
/* Проверка срока поддержки Electron (.github/electron-support.js): расчёт даты и задача на вкладке Issues.
   Реестр npm и GitHub подменены. Запуск: node tests/run.js 11 */
const path = require('path');
const S = require(path.join(__dirname, '..', '.github', 'electron-support.js'));
let ok = true; const C = (t, c) => { console.log((c ? 'OK   ' : 'FAIL ') + t); if (!c) ok = false; };
const D = s => Date.parse(s + 'T12:00:00Z');

// выпуски: 43 — 2026-06-30, 44 — 2026-08-25, 45 — 2026-10-21 (последняя)
const doc = {
  'dist-tags': { latest: '45.7.0' },
  time: { '42.0.0': '2026-05-06T00:00:00Z', '43.0.0': '2026-06-30T00:00:00Z', '44.0.0': '2026-08-25T00:00:00Z', '45.0.0': '2026-10-21T00:00:00Z' },
  versions: { '43.9.2': {}, '44.12.2': {}, '45.0.0': {}, '45.6.1': {}, '45.7.0': {}, '46.0.0-beta.3': {} }
};

(async () => {
  let a = S.assess(doc, '45.7.0', D('2026-12-11'));
  C('свежая версия — всё хорошо, дата примерная (выход 48)', a.level === 'ok' && !a.exact && new Date(a.eol).toISOString().slice(0, 10) === '2027-04-07');
  a = S.assess(doc, '43.9.2', D('2026-12-11'));
  C('за несколько дней до конца — «скоро»', a.level === 'soon' && a.left >= 0 && a.left <= 10);
  C('текст: «закончится примерно … через N дн.»', /закончится примерно 16\.12\.2026 — через \d+ дн\./.test(S.report(a).head));
  a = S.assess(doc, '39.8.10', D('2026-12-11'));
  C('уже вышла 42 — 39 без поддержки, дата точная', a.level === 'eol' && a.exact && /не поддерживается \(с 06\.05\.2026\)/.test(S.report(a).head));
  a = S.assess(doc, '44.1.0', D('2026-12-11'));
  C('за 2 месяца — уже предупреждаем', a.level === 'soon' && a.left <= 60);
  a = S.assess(doc, '45.6.1', D('2026-12-11'));
  C('есть исправления в той же ветке — упомянуты', /исправления: \*\*45\.7\.0\*\*/.test(S.report(a).body) && !/beta/.test(S.report(a).body));

  // задача на вкладке Issues: подменённые реестр и GitHub
  const issues = []; let calls = [];
  const realFetch = global.fetch, realNow = Date.now;
  let today = D('2026-12-11'), yml = '45.7.0';
  global.fetch = async (url, o = {}) => {
    const u = new URL(url), m = o.method || 'GET', body = o.body ? JSON.parse(o.body) : null; calls.push(m + ' ' + u.pathname);
    const res = (st, j) => ({ ok: st < 300, status: st, json: async () => j, text: async () => JSON.stringify(j) });
    if (u.host === 'registry.npmjs.org') return res(200, doc);
    let x;
    if (m === 'GET' && /\/issues$/.test(u.pathname)) return res(200, issues.filter(i => i.state === 'open'));
    if (m === 'POST' && /\/issues$/.test(u.pathname)) { issues.push(x = { number: issues.length + 1, state: 'open', comments: [], ...body }); return res(201, x); }
    if ((x = /\/issues\/(\d+)\/comments$/.exec(u.pathname))) { issues[x[1] - 1].comments.push(body.body); return res(201, {}); }
    if ((x = /\/issues\/(\d+)$/.exec(u.pathname))) { Object.assign(issues[x[1] - 1], body); return res(200, issues[x[1] - 1]); }
    return res(404, {});
  };
  Date.now = () => today;
  const fs = require('fs'), realRead = fs.readFileSync;
  fs.readFileSync = function (p, ...r) { return String(p).endsWith('desktop-installer.yml') ? '  ELECTRON_VERSION: ' + yml + '\n' : realRead.call(this, p, ...r); };
  process.env.GITHUB_TOKEN = 'test'; process.env.GITHUB_REPOSITORY = 'o/r'; delete process.env.GITHUB_STEP_SUMMARY;
  const log = console.log, quiet = async f => { console.log = () => {}; try { await f(); } finally { console.log = log; } };

  await quiet(S.main);
  C('всё хорошо — задачу не открывает', issues.length === 0);
  yml = '43.9.2'; await quiet(S.main);
  C('скоро конец — открыта задача с понятным заголовком', issues.length === 1 && issues[0].state === 'open' && issues[0].title === 'Программа для ПК: заканчивается поддержка Electron 43' && /Что сделать/.test(issues[0].body));
  await quiet(S.main);
  C('повторная проверка — та же задача, без новых комментариев', issues.length === 1 && issues[0].comments.length === 0);
  today = D('2027-01-10'); await quiet(S.main);
  C('поддержка кончилась — заголовок сменился и пришёл комментарий', issues.length === 1 && /без поддержки/.test(issues[0].title) && issues[0].comments.length === 1);
  yml = '45.7.0'; await quiet(S.main);
  C('Electron обновили — задача закрыта с комментарием', issues[0].state === 'closed' && /обновлён до 45\.7\.0/.test(issues[0].comments[1]));
  calls = []; await quiet(S.main);
  C('потом — ничего не трогает', issues.length === 1 && !calls.some(c => !c.startsWith('GET')));

  global.fetch = realFetch; Date.now = realNow; fs.readFileSync = realRead;
  console.log(ok ? '\nВСЁ ПРОШЛО' : '\nЕСТЬ ОШИБКИ'); process.exit(ok ? 0 : 1);
})().catch(e => { console.log('FAIL', e); process.exit(1); });
