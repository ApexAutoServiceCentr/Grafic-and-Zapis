'use strict';
/* Усиленная защита паролей: 600 000 циклов PBKDF2 и своя соль у каждого сотрудника (kd:2).
   Новые пароли — сразу по-новому; сотрудники со старой защитой переводятся сами при первом вводе пароля.
   Запуск: node tests/run.js 18 */
const { chromium, ROOT, C, F, finish, noErrors, site, oldSite, dev, zev, login, setup } = require('./lib');

const until = async (fn, ms = 30000) => { const t = Date.now(); for (;;) { let v; try { v = await fn(); } catch (e) { v = false; } if (v || Date.now() - t > ms) return v; await new Promise(r => setTimeout(r, 250)); } };
const ent = n => (F('zapis.json').u || []).find(e => e.n === n);

(async () => {
  const b = await chromium.launch(), CUR = await site(ROOT), OLD = await oldSite('da5a90b');

  // прежняя версия: владелец и Петров со старой защитой паролей
  const o = await dev(b, OLD.url); await setup(o, 'Владелец', 'owner-pass-1');
  await zev(o, async () => { const id = uid(); state.users[id] = { id, name: 'Петров', role: 'sc', u: now() }; await setUserPw(id, 'petrov-1'); commit(); });
  await until(() => ent('Петров')); await o.waitForTimeout(500);
  const p0 = ent('Петров'), o0 = ent('Владелец');
  C('прежняя версия: у Петрова и владельца старая защита (без kd)', p0 && o0 && !p0.kd && !o0.kd && p0.pk && o0.pk);
  await o.context().close();

  // новая версия: Петров входит паролем — защита усиливается сама, ключ данных и открытый ключ те же
  const p = await dev(b, CUR.url); await login(p, 'petrov-1');
  C('Петров вошёл в новой версии со старой защитой', await zev(p, () => !!me() && me().name === 'Петров'));
  await until(() => ent('Петров').kd === 2);
  const p1 = ent('Петров');
  C('после входа Петров на новой защите: kd:2, закрытый ключ перешифрован', p1.kd === 2 && p1.pk !== p0.pk && p1.piv !== p0.piv);
  C('открытый ключ и выданный ключ данных не менялись', p1.kw === p0.kw && p1.eph.x === p0.eph.x);
  C('владелец, который не входил, пока на старой защите', !ent('Владелец').kd);
  const t = await zev(p, async () => { const s = SALT, t0 = performance.now(); await deriveKey('x', s, { kd: 2, id: 'a' }); const t1 = performance.now(); await deriveKey('x', s); return [Math.round(t1 - t0), Math.round(performance.now() - t1)]; });
  console.log('     время проверки пароля: новая защита ' + t[0] + ' мс, старая ' + t[1] + ' мс');
  C('новая защита заметно дольше старой (больше циклов)', t[0] > t[1] * 1.5);
  C('у разных сотрудников разная соль: один пароль даёт разные ключи', await zev(p, async () => {
    const a = await deriveKey('same-pw-1', SALT, { kd: 2, id: 'u1' }), b2 = await deriveKey('same-pw-1', SALT, { kd: 2, id: 'u2' });
    const x = await crypto.subtle.exportKey('raw', a), y = await crypto.subtle.exportKey('raw', b2); return b64(new Uint8Array(x)) !== b64(new Uint8Array(y)); }));

  // другое устройство Петрова: вход уже по новой защите; неверный пароль не подходит
  const p2 = await dev(b, CUR.url);
  const pick = async (pg, n) => { if (await pg.z.locator('#pwWho').count()) await pg.z.locator('#pwWho').selectOption(await pg.z.locator('#pwWho option', { hasText: n }).first().getAttribute('value')); };
  await pick(p2, 'Петров'); await p2.z.locator('#pw1').fill('petrov-x'); await p2.z.locator('#pwGo').click(); await p2.waitForTimeout(2500);
  C('неверный пароль — «Неверный пароль»', /Неверный пароль/.test(await p2.z.locator('#pwErr').innerText()));
  await login(p2, 'petrov-1');
  C('второе устройство: Петров входит с новой защитой', await zev(p2, () => !!me() && me().name === 'Петров'));

  // владелец входит — тоже переводится; новый сотрудник сразу с новой защитой
  const w = await dev(b, CUR.url); await login(w, 'owner-pass-1');
  await until(() => ent('Владелец').kd === 2);
  C('владелец после входа на новой защите', ent('Владелец').kd === 2);
  await w.evaluate(() => showTab('zapis'));
  await zev(w, () => { zApi.open('u'); renderUsers(); document.getElementById('nuName').value = 'Сидоров'; document.getElementById('nuPw').value = 'sidorov-1'; document.getElementById('nuGo').click(); });
  await until(() => ent('Сидоров'));
  C('новый сотрудник сразу с новой защитой', ent('Сидоров') && ent('Сидоров').kd === 2);
  const s = await dev(b, CUR.url); await login(s, 'sidorov-1');
  C('новый сотрудник входит', await zev(s, () => !!me() && me().name === 'Сидоров'));

  // владелец меняет пароль Петрову — новая защита, новый пароль подходит
  await zev(w, async () => { const id = Object.keys(state.users).find(k => state.users[k].name === 'Петров'); await setUserPw(id, 'petrov-2x'); commit(); });
  await until(() => ent('Петров').pk !== p1.pk);
  C('после смены пароля — новая защита', ent('Петров').kd === 2);
  const p3 = await dev(b, CUR.url);
  await pick(p3, 'Петров');
  await p3.z.locator('#pw1').fill('petrov-2x'); await p3.z.locator('#pwGo').click(); await p3.waitForTimeout(3500);
  C('Петров входит с новым паролем', await zev(p3, () => !!me() && me().name === 'Петров'));

  noErrors([p, p2, w, s, p3]);
  await b.close(); CUR.close(); OLD.close(); finish();
})();
