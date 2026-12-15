'use strict';
/* Быстрая проверка без браузера: скрипты всех страниц и программы для ПК разбираются без синтаксических ошибок,
   desktop/version.json подписан ключом разработчика. Запуск: node tests/00-syntax.js */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
let ok = true;
const C = (t, c, warn) => { console.log((c ? 'OK   ' : warn ? 'WARN ' : 'FAIL ') + t); if (!c && !warn) ok = false; };

for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).sort()) {
  const s = fs.readFileSync(path.join(ROOT, f), 'utf8'), bad = [];
  [...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m, i) => { try { new Function(m[1]); } catch (e) { bad.push('скрипт ' + (i + 1) + ': ' + e.message); } });
  C(f + (bad.length ? ' — ' + bad.join('; ') : ''), !bad.length);
}
/* политика безопасности страниц: суммы встроенных скриптов совпадают (иначе пересчитать: node tests/csp-update.js) */
const CSP = require('./csp-update.js');
for (const f of CSP.PAGES) { const s = fs.readFileSync(path.join(ROOT, f), 'utf8'), cur = CSP.current(s);
  C(f + ': политика безопасности ' + (cur ? (cur === CSP.tag(s) ? 'актуальна' : 'устарела — запустите node tests/csp-update.js') : 'отсутствует'), cur && cur === CSP.tag(s) && s.indexOf(cur) < s.indexOf('<script'));
  const st = CSP.stale(s); C(f + ': версии подключаемых файлов ' + (st.length ? 'устарели (' + st.join(', ') + ') — запустите node tests/csp-update.js' : 'актуальны'), !st.length);
  C(f + ': нет встроенных обработчиков вида on…= в разметке', !/<[a-z][^>]*\son[a-z]+=/i.test(s.replace(/<script[\s\S]*?<\/script>/g, ''))); }
for (const f of [...fs.readdirSync(path.join(ROOT, 'zapis')).filter(f => f.endsWith('.js')).sort().map(f => 'zapis/' + f), 'common.js', 'sw.js', 'desktop/app/main.js', 'desktop/app/preload.js', 'desktop/app/menu-preload.js', 'desktop/app/title-preload.js', 'desktop/installer/loader.js', 'desktop/sign-update.js']) {
  let e = '';
  try { new Function(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^#!.*\n/, '')); } catch (x) { e = x.message; }
  C(f + (e ? ' — ' + e : ''), !e);
}
/* отпечатки загрузчика и списка инструментов сборки в файле сборки установщика совпадают с файлами (иначе установщик не соберётся) */
{ const yml = fs.readFileSync(path.join(ROOT, '.github/workflows/desktop-installer.yml'), 'utf8'), env = k => (new RegExp('^\\s*' + k + ':\\s*([0-9a-f]{64})\\s*$', 'm').exec(yml) || [])[1];
  const h = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex');
  for (const [k, f] of [['LOADER_SHA256', 'desktop/installer/loader.js'], ['TOOLS_PKG_SHA256', 'desktop/installer/package.json'], ['TOOLS_LOCK_SHA256', 'desktop/installer/package-lock.json']])
    C('сборка установщика: отпечаток ' + f + (env(k) === h(f) ? ' совпадает' : ' НЕ совпадает с ' + k + ' — впишите ' + h(f)), env(k) === h(f)); }
/* та же проверка, что в desktop/app/main.js и в сборке установщика */
const SIG_PREFIX = 'apex-desktop-update-v1\n';
function canon(v, top) {
  if (Array.isArray(v)) return '[' + v.map(x => canon(x, false)).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).filter(k => !(top && k === 'sig')).sort().map(k => JSON.stringify(k) + ':' + canon(v[k], false)).join(',') + '}';
  return JSON.stringify(v);
}
const x = /const UPDATE_PUBKEY = '([^']*)'/.exec(fs.readFileSync(path.join(ROOT, 'desktop/app/main.js'), 'utf8'))[1];
const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/version.json'), 'utf8'));
const key = crypto.createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x }, format: 'jwk' });
C('desktop/version.json ' + m.version + ' подписан ключом разработчика', typeof m.sig === 'string' && crypto.verify(null, Buffer.from(SIG_PREFIX + canon(m, true)), key, Buffer.from(m.sig, 'base64')));
const changed = m.files.filter(f => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'desktop/app', f.name))).digest('hex') !== f.sha256).map(f => f.name);
const listed = m.files.map(f => f.name).sort().join(), present = fs.readdirSync(path.join(ROOT, 'desktop/app')).sort().join();
/* файлы программы изменены, а новая версия ещё не подписана — это нормально между выкладкой кода и подписью */
C(changed.length || listed !== present ? 'файлы программы для ПК изменены после подписи (' + (changed.join(', ') || 'состав файлов') + ') — ждут подписи новой версии' : 'файлы программы для ПК совпадают с подписанными', !changed.length && listed === present, true);
console.log(ok ? '\nВСЁ ПРОШЛО' : '\nЕСТЬ ОШИБКИ'); process.exit(ok ? 0 : 1);
