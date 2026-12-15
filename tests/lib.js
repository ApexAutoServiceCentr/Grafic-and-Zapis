'use strict';
/* Общее для тестов: подменённый GitHub (api.github.com) в памяти, маленький сервер сайта,
   старые версии сайта из истории git, проверки и итог. Запуск всех тестов: node tests/run.js */
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OWN = 'ApexAutoServiceCentr', REPO = 'Grafic-and-Zapis-data';

/* ---------- подменённый GitHub: файлы приватного репозитория данных ---------- */
const files = {}, log = [], revoked = [], dead = new Set();
let n = 0;
async function H(route) {
  const q = route.request(), u = new URL(q.url()), m = q.method(), base = '/repos/' + OWN + '/' + REPO;
  const j = (s, b) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  /* отзыв токенов (POST /credentials/revoke): запоминаем, что прислали и был ли заголовок авторизации */
  if (u.pathname === '/credentials/revoke' && m === 'POST') { revoked.push({ auth: q.headers()['authorization'] || '', list: JSON.parse(q.postData()).credentials }); return j(202, {}); }
  /* отозванные токены: GitHub отвечает 401 */
  if (dead.has((q.headers()['authorization'] || '').replace(/^Bearer /, ''))) return j(401, { message: 'Bad credentials' });
  if (!u.pathname.startsWith(base)) return j(404, {});
  const p = decodeURIComponent(u.pathname.slice(base.length).replace(/^\/contents\/?/, ''));
  if (u.pathname === base) return j(200, {});
  if (m === 'GET') {
    if (files[p]) return j(200, { sha: files[p].sha, encoding: 'base64', content: files[p].b64 });
    const d = Object.keys(files).filter(k => k.startsWith(p + '/'));
    if (d.length) return j(200, [...new Set(d.map(k => k.slice(p.length + 1).split('/')[0]))].map(x => ({ name: x, path: p + '/' + x, type: 'dir', sha: 'd' })));
    return j(404, {});
  }
  if (m === 'PUT') {
    const b = JSON.parse(q.postData());
    if (files[p] && b.sha !== files[p].sha) return j(409, {});
    files[p] = { b64: b.content, sha: 's' + (++n) }; log.push('PUT ' + p);
    return j(200, { content: { sha: files[p].sha } });
  }
  return j(405, {});
}
const F = p => JSON.parse(Buffer.from(files[p].b64, 'base64').toString());

/* ---------- проверки ---------- */
let ok = true;
const C = (t, c) => { console.log((c ? 'OK   ' : 'FAIL ') + t); if (!c) ok = false; };
C.fail = (msg) => { if (msg) console.log(msg); ok = false; };
function finish() { console.log(ok ? '\nВСЁ ПРОШЛО' : '\nЕСТЬ ОШИБКИ'); process.exit(ok ? 0 : 1); }
/* ошибки JS на страницах — тоже провал */
function noErrors(pages) { for (const p of pages) if (p.errs.length) C.fail('ошибки JS: ' + JSON.stringify(p.errs)); }

/* ---------- сервер сайта: отдаёт папку (её можно сменить на ходу), с Last-Modified/ETag, как GitHub Pages ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };
function site(dir, opts) {
  let root = dir; opts = opts || {};
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(path.resolve(root))) { res.writeHead(403); return res.end(); }
    fs.stat(f, (e, st) => {
      if (e || !st.isFile()) { res.writeHead(404); return res.end(); }
      const tag = '"' + st.size + '-' + st.mtimeMs + '"', h = { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Last-Modified': st.mtime.toUTCString(), ETag: tag };
      if (opts.cors) h['Access-Control-Allow-Origin'] = '*';
      if (req.headers['if-none-match'] === tag) { res.writeHead(304, h); return res.end(); }
      res.writeHead(200, h); fs.createReadStream(f).pipe(res);
    });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({
    url: 'http://localhost:' + srv.address().port + '/',
    setRoot: d => { root = d; },
    close: () => srv.close()
  })));
}
/* временная папка, удаляется при выходе */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'apex-tests-'));
process.on('exit', () => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) {} });
/* старая версия сайта из истории git (для проверки перехода со старых версий) */
function oldSite(rev) {
  const d = path.join(TMP, 'rev-' + rev);
  if (!fs.existsSync(d)) { fs.mkdirSync(d); execFileSync('sh', ['-c', 'git -C "$1" archive "$2" | tar -x -C "$3"', 'sh', ROOT, rev, d]); }
  return site(d);
}
/* копия текущего сайта, которую тест может менять (имитация выхода новой версии) */
function copySite() {
  const d = path.join(TMP, 'copy-' + (++n));
  fs.cpSync(ROOT, d, { recursive: true, filter: s => !/[\\/](\.git|node_modules|tests)([\\/]|$)/.test(s.slice(ROOT.length)) });
  return site(d).then(s => Object.assign(s, { dir: d }));
}

/* ---------- устройства ---------- */
/* новое «устройство» (свой браузерный профиль) с токеном GitHub, открывает сайт */
async function dev(b, url, init) {
  const c = await b.newContext();
  await c.route('https://api.github.com/**', H);
  await c.addInitScript(() => { if (!localStorage.getItem('shift-gh-token') && !localStorage.getItem('__wintok') && !localStorage.getItem('__notok')) localStorage.setItem('shift-gh-token', 'github_pat_x'); });
  for (const s of init || []) await c.addInitScript(s);
  const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  /* политика безопасности что-то заблокировала (скрипт, запрос) — тоже ошибка */
  p.on('console', m => { if (/Content Security Policy/i.test(m.text())) p.errs.push('CSP: ' + m.text().slice(0, 300)); });
  await p.goto(url + 'index.html'); await p.waitForTimeout(2500); p.z = p.frameLocator('#fz');
  return p;
}
/* выполнить код внутри вкладки «Запись» */
const zev = (p, fn, a) => p.z.locator('body').evaluate(fn, a);
/* выполнить код внутри вкладки «График» */
const gev = (p, fn, a) => p.frameLocator('#fg').locator('body').evaluate(fn, a);
async function reload(p) { await p.reload(); await p.waitForTimeout(3000); p.z = p.frameLocator('#fz'); }
/* вход: если на экране список имён — выбрать того, чей это пароль */
const WHO = { 'petrov-1': 'Петров', 'sidorov-1': 'Сидоров', 'owner-pass-1': 'Владелец', 'novikov-1': 'Новиков', 'ivanov-1': 'Иванов', 'kozlov-1': 'Козлов', 'kozlov-2': 'Козлов' };
async function login(p, pw) {
  if (await p.z.locator('#pwWho').count()) {
    const o = p.z.locator('#pwWho option', { hasText: WHO[pw] });
    if (await o.count()) await p.z.locator('#pwWho').selectOption(await o.first().getAttribute('value'));
  }
  await p.z.locator('#pw1').fill(pw); await p.z.locator('#pwGo').click(); await p.waitForTimeout(3500);
}
/* первая настройка защиты: владелец задаёт имя и пароль */
async function setup(p, name, pw) {
  await p.z.locator('#pwName').fill(name); await p.z.locator('#pw1').fill(pw); await p.z.locator('#pw2').fill(pw);
  await p.z.locator('#pwNew').click(); await p.waitForTimeout(5000);
}
/* ответить в окне ввода пароля */
async function dlg(p, v) { await p.z.locator('#pwI').fill(v); await p.z.locator('#pwOk').click(); }

module.exports = { chromium, ROOT, H, files, log, revoked, dead, F, C, finish, noErrors, site, oldSite, copySite, dev, zev, gev, reload, login, setup, dlg };
