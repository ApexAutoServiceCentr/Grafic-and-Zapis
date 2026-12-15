'use strict';
/* Политика безопасности страниц (Content-Security-Policy) в <meta> каждой страницы сайта.
   Браузер выполняет только скрипты из файлов сайта: встроенные <script> — по их контрольной сумме (sha256),
   внешние — только с этого же сайта. Код, подсунутый через данные (например, <img onerror=…> в тексте записи
   или отзыва), не выполнится, даже если где-то текст попал на страницу без экранирования.

   Изменили встроенный скрипт страницы — пересчитайте суммы: node tests/csp-update.js
   (тест 00-syntax проверяет, что суммы совпадают, иначе страница в браузере не заработает).

   Тот же запуск проставляет версии файлам, которые страницы подключают по адресу с ?v= (common.js, zapis/*.js,
   zapis/zapis.css): v — начало контрольной суммы файла. Поменяли файл — поменялся адрес, поэтому браузер не возьмёт
   старую копию из кэша, а проверка новой версии сайта (index.html) видит изменение, потому что меняется сама страница. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const PAGES = ['index.html', 'grafik.html', 'zapis.html', 'obr.html', 'rem.html', 'cli.html'];

function csp(html) {
  const h = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => "'sha256-" + crypto.createHash('sha256').update(m[1], 'utf8').digest('base64') + "'");
  return [
    "default-src 'self'",
    "script-src 'self' " + [...new Set(h)].join(' '),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "connect-src 'self' https://api.github.com",
    "frame-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'"
  ].join('; ');
}
const RE = /<meta http-equiv="Content-Security-Policy" content="[^"]*">\n?/;
const tag = html => '<meta http-equiv="Content-Security-Policy" content="' + csp(html) + '">\n';
/* встроенные скрипты не меняются от вставки <meta>, поэтому суммы считаем по странице как есть */
function apply(html) {
  const t = tag(html);
  if (RE.test(html)) return html.replace(RE, t);
  return html.replace(/(<meta charset="utf-8">\n)/, '$1' + t);
}
function current(html) { const m = RE.exec(html); return m ? m[0] : ''; }
/* версии подключаемых файлов: src="путь?v=…" и href="путь?v=…" */
const VRE = /\b(src|href)="([\w./-]+)\?v=([^"]*)"/g;
const ver = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 10);
function stamp(html) { return html.replace(VRE, (m, a, f) => a + '="' + f + '?v=' + ver(f) + '"'); }
function stale(html) { return [...html.matchAll(VRE)].filter(m => m[3] !== ver(m[2])).map(m => m[2]); }

module.exports = { PAGES, csp, tag, apply, current, stamp, stale, ROOT };
if (require.main === module) {
  for (const f of PAGES) {
    const p = path.join(ROOT, f), s = fs.readFileSync(p, 'utf8'), n = apply(stamp(s));
    if (!RE.test(n)) { console.error('нет <meta charset="utf-8"> в ' + f); process.exit(1); }
    if (n !== s) { fs.writeFileSync(p, n); console.log('обновлено: ' + f); } else console.log('без изменений: ' + f);
  }
}
