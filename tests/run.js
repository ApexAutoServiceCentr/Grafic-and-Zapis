'use strict';
/* Запуск всех тестов по очереди: node tests/run.js  (или только некоторые: node tests/run.js 03 05) */
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const want = process.argv.slice(2);
const list = fs.readdirSync(__dirname).filter(f => /^(\d\d-.*|desktop-.*)\.js$/.test(f)).sort().filter(f => !want.length || want.some(w => f.startsWith(w)));
const res = [];
for (const f of list) {
  console.log('\n=== ' + f);
  const t = Date.now(), run = () => spawnSync(process.execPath, [path.join(__dirname, f)], { stdio: 'inherit', timeout: 600000 }).status === 0;
  /* тесты в браузере завязаны на паузы; на медленной машине упавший тест повторяем один раз и об этом предупреждаем */
  let ok = run(), retry = false;
  if (!ok) { console.log('\n--- ' + f + ' не прошёл, повторяю'); retry = true; ok = run(); }
  if (ok && retry && process.env.GITHUB_ACTIONS) console.log('::warning::' + f + ' прошёл только со второй попытки');
  res.push({ f, ok, retry, s: Math.round((Date.now() - t) / 1000) });
}
console.log('\n=== Итог');
for (const r of res) console.log((r.ok ? 'OK   ' : 'FAIL ') + r.f + ' (' + r.s + ' с' + (r.ok && r.retry ? ', со второй попытки' : '') + ')');
const bad = res.filter(r => !r.ok).length;
console.log(bad ? '\nНе прошло: ' + bad + ' из ' + res.length : '\nВсе ' + res.length + ' прошли');
process.exit(bad ? 1 : 0);
