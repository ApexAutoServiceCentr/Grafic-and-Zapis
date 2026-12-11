'use strict';
/* Политика безопасности страниц (Content-Security-Policy) в <meta> каждой страницы сайта.
   Браузер выполняет только скрипты из файлов сайта: встроенные <script> — по их контрольной сумме (sha256),
   внешние — только с этого же сайта. Код, подсунутый через данные (например, <img onerror=…> в тексте записи
   или отзыва), не выполнится, даже если где-то текст попал на страницу без экранирования.

   Изменили встроенный скрипт страницы — пересчитайте суммы: node tests/csp-update.js
   (тест 00-syntax проверяет, что суммы совпадают, иначе страница в браузере не заработает). */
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

module.exports = { PAGES, csp, tag, apply, current, ROOT };
if (require.main === module) {
  for (const f of PAGES) {
    const p = path.join(ROOT, f), s = fs.readFileSync(p, 'utf8'), n = apply(s);
    if (!RE.test(n)) { console.error('нет <meta charset="utf-8"> в ' + f); process.exit(1); }
    if (n !== s) { fs.writeFileSync(p, n); console.log('обновлено: ' + f); } else console.log('без изменений: ' + f);
  }
}
