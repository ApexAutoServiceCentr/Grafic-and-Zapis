'use strict';
/* Проверка: сколько ещё поддерживается версия Electron, на которой собирается программа для ПК.
   Запускается раз в неделю (.github/workflows/electron-support.yml). Когда до конца поддержки остаётся
   меньше WARN_DAYS дней или она уже кончилась, открывает в репозитории задачу (Issues) — GitHub пришлёт письмо.
   Когда Electron обновили, сама закрывает задачу.

   Правило Electron: поддерживаются 3 последние основные версии; новая выходит примерно раз в 8 недель.
   Значит, версия N перестаёт поддерживаться в день выхода N+3. Если N+3 ещё не вышла — дата примерная.
   Данные — из реестра npm (там есть дата выхода каждой версии). */
const fs = require('fs'), path = require('path');

const WARN_DAYS = 60;
const CYCLE_DAYS = 56;
const DAY = 86400000;
const MARK = '<!-- electron-support -->';

const major = v => +String(v).split('.')[0];
const stable = v => /^\d+\.\d+\.\d+$/.test(v);
const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
const ru = t => { const d = new Date(t); return String(d.getUTCDate()).padStart(2, '0') + '.' + String(d.getUTCMonth() + 1).padStart(2, '0') + '.' + d.getUTCFullYear(); };

/* doc — описание пакета electron из реестра npm, cur — наша версия, now — сегодня (мс) */
function assess(doc, cur, now) {
  const M = major(cur), latest = doc['dist-tags'].latest, L = major(latest), time = doc.time || {};
  const rel = n => time[n + '.0.0'] ? Date.parse(time[n + '.0.0']) : null;
  let eol, exact;
  if (rel(M + 3)) { eol = rel(M + 3); exact = true; }
  else { eol = rel(L) + CYCLE_DAYS * DAY * (M + 3 - L); exact = false; }
  const left = Math.floor((eol - now) / DAY);
  const patch = Object.keys(doc.versions || {}).filter(v => stable(v) && major(v) === M).sort(cmp).pop() || cur;
  const level = left <= 0 ? 'eol' : left <= WARN_DAYS ? 'soon' : 'ok';
  return { cur, M, latest, L, eol, exact, left, patch, level };
}

function report(a) {
  const when = (a.exact ? '' : 'примерно ') + ru(a.eol), until = (a.exact ? 'до ' : 'примерно до ') + ru(a.eol);
  const head = a.level === 'eol' ? `Electron ${a.M} больше не поддерживается (с ${when})`
    : a.level === 'soon' ? `Поддержка Electron ${a.M} закончится ${when} — через ${a.left} дн.`
    : `Electron ${a.M} поддерживается ${until} (ещё ${a.left} дн.)`;
  const lines = [head, '',
    `- Программа для ПК собирается на Electron **${a.cur}** (\`ELECTRON_VERSION\` в \`.github/workflows/desktop-installer.yml\`).`,
    `- Последняя версия Electron — **${a.latest}**. Поддерживаются три последние основные: ${a.L - 2}, ${a.L - 1} и ${a.L}.`];
  if (cmp(a.patch, a.cur) > 0) lines.push(`- В ветке ${a.M} уже есть исправления: **${a.patch}**.`);
  if (a.level !== 'ok') lines.push('',
    'После конца поддержки в Electron (встроенный в программу браузер Chromium) перестают приходить исправления безопасности.',
    '',
    '**Что сделать:** попросить разработчика кода перевести программу на свежий Electron и выпустить новый установщик.',
    'Затем подписать новую версию на странице подписи — на компьютерах программа предложит скачать новый установщик.',
    '',
    'Эта задача закроется сама, когда Electron обновят.');
  return { title: `Программа для ПК: ${a.level === 'eol' ? 'Electron ' + a.M + ' без поддержки' : 'заканчивается поддержка Electron ' + a.M}`, head, body: lines.join('\n') };
}

async function gh(method, url, body) {
  const r = await fetch('https://api.github.com/repos/' + process.env.GITHUB_REPOSITORY + url, {
    method, headers: { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!r.ok) throw new Error(method + ' ' + url + ' — HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200));
  return r.status === 204 ? null : r.json();
}

async function main() {
  const yml = fs.readFileSync(path.join(__dirname, 'workflows', 'desktop-installer.yml'), 'utf8');
  const m = /^\s*ELECTRON_VERSION:\s*([\d.]+)\s*$/m.exec(yml);
  if (!m) throw new Error('не нашёл ELECTRON_VERSION в desktop-installer.yml');
  const r = await fetch('https://registry.npmjs.org/electron');
  if (!r.ok) throw new Error('реестр npm: HTTP ' + r.status);
  const a = assess(await r.json(), m[1], Date.now()), t = report(a);
  console.log(t.head);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '### ' + t.body + '\n');
  if (a.level !== 'ok') console.log('::warning::' + t.head);
  if (!process.env.GITHUB_TOKEN) return;

  const open = (await gh('GET', '/issues?state=open&per_page=100')).find(i => !i.pull_request && (i.body || '').includes(MARK));
  const body = MARK + '\n' + t.body + `\n\n<sub>Проверено ${ru(Date.now())}</sub>`;
  if (a.level === 'ok') {
    if (open) {
      await gh('POST', `/issues/${open.number}/comments`, { body: `Electron обновлён до ${a.cur}. ${t.head}. Закрываю.` });
      await gh('PATCH', `/issues/${open.number}`, { state: 'closed', state_reason: 'completed' });
      console.log('Задача #' + open.number + ' закрыта');
    }
    return;
  }
  if (!open) { const i = await gh('POST', '/issues', { title: t.title, body }); console.log('Открыта задача #' + i.number); return; }
  const was = (open.title.includes('без поддержки') ? 'eol' : 'soon') + '|' + (/Electron (\d+)/.exec(open.title) || [])[1];
  await gh('PATCH', `/issues/${open.number}`, { title: t.title, body });
  /* поддержка кончилась (или основа сменилась, но всё ещё старая) — комментарий, чтобы пришло письмо */
  if (was !== a.level + '|' + a.M) await gh('POST', `/issues/${open.number}/comments`, { body: t.head });
  console.log('Задача #' + open.number + ' обновлена');
}

module.exports = { assess, report, main };
if (require.main === module) main().catch(e => { console.error('::error::' + e.message); process.exit(1); });
