'use strict';
/* Код «Записи» разделён на файлы zapis/*.js, которые zapis.html подключает по порядку; вместе они работают как один скрипт.
   В одном скрипте функцию можно вызвать до её объявления, а между файлами — нет: при загрузке файла функции и переменные
   из следующих файлов ещё не существуют. Проверяем без браузера, что код, который выполняется сразу при загрузке файла
   (не внутри обработчиков событий и таймеров), не обращается к объявленному в следующих файлах, и что подключены все файлы.
   Запуск: node tests/run.js 21 */
const fs = require('fs'), path = require('path'), acorn = require('acorn'), walk = require('acorn-walk');
const ROOT = path.resolve(__dirname, '..');
let ok = true;
const C = (t, c) => { console.log((c ? 'OK   ' : 'FAIL ') + t); if (!c) ok = false; };

const html = fs.readFileSync(path.join(ROOT, 'zapis.html'), 'utf8');
const files = [...html.matchAll(/<script src="(zapis\/[\w-]+\.js)\?v=[^"]*"><\/script>/g)].map(m => m[1]);
const onDisk = fs.readdirSync(path.join(ROOT, 'zapis')).filter(f => f.endsWith('.js')).map(f => 'zapis/' + f);
C('zapis.html подключает все файлы из zapis/ (' + files.length + ')', files.length && onDisk.every(f => files.includes(f)));
C('и после common.js', html.indexOf('common.js?v=') > -1 && html.indexOf('common.js?v=') < html.indexOf(files[0]));

/* объявления верхнего уровня: в каком файле */
const decl = {}, fnBody = {}, asts = files.map(f => acorn.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'), { ecmaVersion: 'latest', sourceType: 'script', locations: true }));
asts.forEach((ast, i) => { for (const st of ast.body) {
  if (st.type === 'FunctionDeclaration') { decl[st.id.name] = decl[st.id.name] ?? i; fnBody[st.id.name] = st; }
  else if (st.type === 'VariableDeclaration') for (const d of st.declarations) if (d.id.type === 'Identifier') { decl[d.id.name] = decl[d.id.name] ?? i; if (d.init && /Function/.test(d.init.type)) fnBody[d.id.name] = d.init; }
} });
/* что выполняется сразу: всё, кроме тел вложенных функций; но тела функций, вызванных тут же (IIFE),
   и колбэков forEach/map/… выполняются сразу; вызванные по имени функции — тоже (по цепочке) */
const SYNC_CB = new Set(['forEach', 'map', 'filter', 'some', 'every', 'reduce', 'sort', 'find', 'findIndex', 'call', 'apply']);
function imm(node, out) {
  walk.recursive(node, null, {
    Function(n, st, c) { if (n === node) c(n.body); },
    CallExpression(n, st, c) {
      if (/Function/.test(n.callee.type)) c(n.callee.body); else c(n.callee);
      const pn = n.callee.type === 'MemberExpression' && !n.callee.computed ? n.callee.property.name : null;
      for (const a of n.arguments) { if (/Function/.test(a.type)) { if (pn && SYNC_CB.has(pn)) c(a.body); } else c(a); }
      if (n.callee.type === 'Identifier') out.calls.add(n.callee.name);
    },
    Identifier(n) { out.refs.add(n.name); },
    MemberExpression(n, st, c) { c(n.object); if (n.computed) c(n.property); },
    Property(n, st, c) { if (n.computed) c(n.key); c(n.value); }
  });
}
const memo = {};
function fnImm(name) { if (memo[name]) return memo[name]; const o = memo[name] = { refs: new Set(), calls: new Set() }; if (fnBody[name]) imm(fnBody[name], o); return o; }
const bad = [];
asts.forEach((ast, i) => { for (const st of ast.body) {
  if (st.type === 'FunctionDeclaration') continue;
  const o = { refs: new Set(), calls: new Set() }; imm(st, o);
  const q = [...o.calls], seen = new Set(q);
  while (q.length) { const r = fnImm(q.pop()); r.refs.forEach(x => o.refs.add(x)); r.calls.forEach(x => { if (!seen.has(x)) { seen.add(x); q.push(x); } }); }
  const late = [...o.refs].filter(n => decl[n] > i);
  if (late.length) bad.push(files[i] + ':' + st.loc.start.line + ' → ' + late.map(n => n + ' (' + files[decl[n]] + ')').join(', '));
} });
C('при загрузке ни один файл не обращается к объявленному в следующих' + (bad.length ? ':\n     ' + bad.join('\n     ') : ''), !bad.length);

console.log(ok ? '\nВСЁ ПРОШЛО' : '\nЕСТЬ ОШИБКИ'); process.exit(ok ? 0 : 1);
