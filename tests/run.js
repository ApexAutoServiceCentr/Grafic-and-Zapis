'use strict';
/* Запуск тестов: node tests/run.js  (или только некоторые: node tests/run.js 03 05)
   Наборы идут параллельно — каждый в своём процессе, со своим браузером, сервером и подменённым GitHub, друг другу не мешают.
   Сколько сразу: -j N (по умолчанию 8, а на машине с большим числом ядер — по их числу: тесты больше ждут пауз, чем считают; на 4 ядрах 8 сразу проходят без сбоев). -j 1 — по очереди.
   Вывод набора печатается целиком, когда он закончился, чтобы строки разных наборов не перемешивались. */
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const args = process.argv.slice(2);
let jobs = Math.max(8, os.cpus().length);
const ji = args.indexOf('-j');
if (ji >= 0) { jobs = Math.max(1, +args[ji + 1] || 1); args.splice(ji, 2); }
const want = args;
const list = fs.readdirSync(__dirname).filter(f => /^(\d\d-.*|desktop-.*)\.js$/.test(f)).sort().filter(f => !want.length || want.some(w => f.startsWith(w)));
/* сначала самые долгие (обычно это самые большие файлы), чтобы под конец не ждать одного длинного */
const order = list.slice().sort((a, b) => fs.statSync(path.join(__dirname, b)).size - fs.statSync(path.join(__dirname, a)).size);

function once(f) {
  return new Promise(res => {
    let out = '';
    const p = spawn(process.execPath, [path.join(__dirname, f)], { stdio: ['ignore', 'pipe', 'pipe'] });
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
    const kill = setTimeout(() => { out += '\n(превышено время: 10 минут)'; p.kill('SIGKILL'); }, 600000);
    p.on('close', code => { clearTimeout(kill); res({ ok: code === 0, out }); });
  });
}
/* тесты в браузере завязаны на паузы; на занятой машине упавший тест повторяем один раз — уже без соседей — и об этом предупреждаем */
async function one(f) {
  const t = Date.now(), r = await once(f);
  console.log('\n=== ' + f + '\n' + r.out.trimEnd());
  return { f, ok: r.ok, retry: false, s: Math.round((Date.now() - t) / 1000) };
}

(async () => {
  const t0 = Date.now(), res = [], queue = order.slice();
  await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => { while (queue.length) res.push(await one(queue.shift())); }));
  for (const r of res.filter(r => !r.ok)) {
    console.log('\n--- ' + r.f + ' не прошёл, повторяю');
    const t = Date.now(), x = await once(r.f);
    console.log('\n=== ' + r.f + ' (повтор)\n' + x.out.trimEnd());
    Object.assign(r, { ok: x.ok, retry: true, s: r.s + Math.round((Date.now() - t) / 1000) });
    if (x.ok && process.env.GITHUB_ACTIONS) console.log('::warning::' + r.f + ' прошёл только со второй попытки');
  }
  res.sort((a, b) => a.f.localeCompare(b.f));
  console.log('\n=== Итог (' + Math.round((Date.now() - t0) / 1000) + ' с, по ' + jobs + ' сразу)');
  for (const r of res) console.log((r.ok ? 'OK   ' : 'FAIL ') + r.f + ' (' + r.s + ' с' + (r.ok && r.retry ? ', со второй попытки' : '') + ')');
  const bad = res.filter(r => !r.ok).length;
  console.log(bad ? '\nНе прошло: ' + bad + ' из ' + res.length : '\nВсе ' + res.length + ' прошли');
  process.exit(bad ? 1 : 0);
})();
