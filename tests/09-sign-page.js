'use strict';
/* Страница подписи обновлений программы для ПК (desktop/sign-update.html): перед подписью показывает,
   какие файлы изменились с последней подписанной версии и какие строки в них, и подписывает ровно показанное.
   Запуск: node tests/run.js 09 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { chromium, C, finish, site, copySite } = require('./lib');
const SIG_PREFIX = 'apex-desktop-update-v1\n';
const canon = (v, top) => Array.isArray(v) ? '[' + v.map(x => canon(x, false)).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).filter(k => !(top && k === 'sig')).sort().map(k => JSON.stringify(k) + ':' + canon(v[k], false)).join(',') + '}' : JSON.stringify(v);
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

(async () => {
  const cp = await copySite(); cp.close();
  const D = cp.dir, APP = path.join(D, 'desktop', 'app');
  // свой ключ: вписываем его в main.js копии и подписываем им «прежнюю» версию 1.0.0
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const x = publicKey.export({ format: 'jwk' }).x, keyFile = path.join(D, '..', 'test-key-' + Date.now() + '.pem');
  fs.writeFileSync(keyFile, privateKey.export({ type: 'pkcs8', format: 'pem' }));
  const mainP = path.join(APP, 'main.js');
  fs.writeFileSync(mainP, fs.readFileSync(mainP, 'utf8').replace(/const UPDATE_PUBKEY = '[^']*'/, `const UPDATE_PUBKEY = '${x}'`));
  const OLD = {};
  for (const n of fs.readdirSync(APP).sort()) OLD[n] = fs.readFileSync(path.join(APP, n));
  const old = { version: '1.0.0', notes: 'прежняя', minElectron: '39.0.0', installer: '', files: Object.keys(OLD).map(n => ({ name: n, sha256: sha(OLD[n]), size: OLD[n].length })) };
  old.sig = crypto.sign(null, Buffer.from(SIG_PREFIX + canon(old, true)), privateKey).toString('base64');
  fs.writeFileSync(path.join(D, 'desktop', 'version.json'), JSON.stringify(old, null, 1));
  fs.writeFileSync(path.join(D, 'desktop', 'next.json'), JSON.stringify({ version: '1.1.0', notes: 'Проверка страницы подписи' }));
  const S = await site(D, { cors: true });

  // подменённый GitHub: список файлов в репозитории и прежние тексты из коммита прежней подписи
  let ghDown = false;
  const b = await chromium.launch(), ctx = await b.newContext();
  await ctx.route('https://api.github.com/**', r => {
    if (ghDown) return r.abort();
    const u = new URL(r.request().url());
    if (u.pathname.endsWith('/contents/desktop/app')) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(fs.readdirSync(APP).map(n => ({ name: n, type: 'file' }))) });
    if (u.pathname.endsWith('/commits')) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify([{ sha: 'oldsha' }]) });
    return r.fulfill({ status: 404, body: '' });
  });
  await ctx.route('https://raw.githubusercontent.com/**', r => {
    if (ghDown) return r.abort();
    const m = /\/oldsha\/desktop\/app\/([\w.-]+)$/.exec(new URL(r.request().url()).pathname);
    return m && OLD[m[1]] ? r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, body: OLD[m[1]] }) : r.fulfill({ status: 404, body: '' });
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const open = async () => { await p.goto('file://' + path.join(D, 'desktop', 'sign-update.html') + '?base=' + encodeURIComponent(S.url)); await p.waitForTimeout(1200); };
  const check = async () => { await p.click('#check'); await p.waitForFunction(() => !document.getElementById('check').disabled && !/Скачиваю/.test(document.getElementById('checkOut').textContent), null, { timeout: 30000 }); };
  const row = n => p.locator('#checkOut tr').filter({ has: p.locator('td:first-child', { hasText: new RegExp('^' + n.replace('.', '\\.') + '$') }) }).innerText();

  // 1. ничего не менялось — подписывать нечего
  await open();
  C('номер версии подставлен из next.json', await p.inputValue('#ver') === '1.1.0');
  await check();
  C('без изменений: «подписывать нечего», подписи нет', /подписывать нечего/.test(await p.innerText('#checkOut')) && await p.locator('#signBox').isHidden());

  // 2. изменили main.js, добавили новый файл
  fs.writeFileSync(mainP, fs.readFileSync(mainP, 'utf8').replace("'use strict';", "'use strict';\n// новая строка для проверки"));
  fs.writeFileSync(path.join(APP, 'extra.html'), '<p>новый файл</p>\n');
  await open(); await check();
  C('изменено файлов: 2', /изменено файлов: 2/.test(await p.innerText('#checkOut')));
  C('main.js — «изменён», +1 −0 строк', /изменён\s*\+1 −0 строк/.test(await row('main.js')));
  C('extra.html — «новый файл»', /новый файл/.test(await row('extra.html')));
  C('preload.js — «без изменений»', /без изменений/.test(await row('preload.js')));
  C('показаны изменённые строки main.js', /\+ \/\/ новая строка для проверки/.test(await p.locator('details.df', { hasText: 'main.js' }).locator('.a').first().innerText()));
  C('без галочки подписать нельзя', await p.locator('#sign').isDisabled());

  // 3. меньший номер версии не принимается
  await p.fill('#ver', '1.0.0'); await check();
  C('номер не больше текущего — ошибка', /должен быть больше текущего 1\.0\.0/.test(await p.innerText('#checkOut')));
  await p.fill('#ver', '1.1.0'); await check();

  // 4. подпись
  await p.check('#seen'); await p.setInputFiles('#key', keyFile); await p.click('#sign');
  await p.waitForFunction(() => /Готово|Не получилось/.test(document.getElementById('signOut').textContent), null, { timeout: 30000 });
  const out = JSON.parse(await p.inputValue('#out'));
  const ok = crypto.verify(null, Buffer.from(SIG_PREFIX + canon(out, true)), publicKey, Buffer.from(out.sig, 'base64'));
  C('подпись верна, в списке и новый файл, суммы совпадают с файлами', ok && out.version === '1.1.0' && out.notes === 'Проверка страницы подписи' && out.files.length === Object.keys(OLD).length + 1 && out.files.every(f => f.sha256 === sha(fs.readFileSync(path.join(APP, f.name)))));

  // 5. файл поменялся на сайте после просмотра — подпись не ставится
  await check(); await p.check('#seen');
  fs.appendFileSync(path.join(APP, 'extra.html'), '<p>подменили</p>\n');
  await p.setInputFiles('#key', keyFile); await p.click('#sign');
  await p.waitForFunction(() => /Готово|Не получилось/.test(document.getElementById('signOut').textContent), null, { timeout: 30000 });
  C('файл изменился после просмотра — «посмотрите ещё раз», подписи нет', /изменился после просмотра/.test(await p.innerText('#signOut')) && !(await p.locator('#out').count()));

  // 6. GitHub недоступен — хотя бы суммы
  ghDown = true; await open(); await check();
  C('без связи с GitHub: предупреждение, но изменённые файлы видны', /Не получилось узнать у GitHub список файлов/.test(await p.innerText('#checkOut')) && /изменён/.test(await row('main.js')));

  // 7. новая основа программы: файлы те же, но next.json требует новый Electron и даёт ссылку на установщик
  ghDown = false;
  for (const n of fs.readdirSync(APP)) if (!OLD[n]) fs.rmSync(path.join(APP, n)); else fs.writeFileSync(path.join(APP, n), OLD[n]);
  const INST = 'https://github.com/ApexAutoServiceCentr/Grafic-and-Zapis/releases/latest/download/ApexService-Setup.exe';
  fs.writeFileSync(path.join(D, 'desktop', 'next.json'), JSON.stringify({ version: '1.2.0', notes: 'Новая основа', minElectron: '45.0.0', installer: 'https://evil.example/setup.exe' }));
  await open(); await check();
  C('чужая ссылка на установщик — не подписываю', /не на страницу Releases этого репозитория/.test(await p.innerText('#checkOut')) && await p.locator('#signBox').isHidden());
  fs.writeFileSync(path.join(D, 'desktop', 'next.json'), JSON.stringify({ version: '1.2.0', notes: 'Новая основа', minElectron: '45.0.0', installer: INST }));
  await open(); await check();
  const co = await p.innerText('#checkOut');
  C('файлы те же, но нужен новый установщик — показано и можно подписать', /изменено файлов: 0, и нужен новый установщик/.test(co) && /Electron не ниже 45\.0\.0 \(было 39\.0\.0\)/.test(co) && co.includes(INST) && await p.locator('#signBox').isVisible());
  await p.check('#seen'); await p.setInputFiles('#key', keyFile); await p.click('#sign');
  await p.waitForFunction(() => /Готово|Не получилось/.test(document.getElementById('signOut').textContent), null, { timeout: 30000 });
  const out2 = JSON.parse(await p.inputValue('#out'));
  C('в подписанной версии новый Electron и ссылка, подпись верна', out2.minElectron === '45.0.0' && out2.installer === INST && out2.version === '1.2.0' && crypto.verify(null, Buffer.from(SIG_PREFIX + canon(out2, true)), publicKey, Buffer.from(out2.sig, 'base64')));

  // 8. страница с сайта (не с компьютера) — кнопки выключены
  await p.goto(S.url + 'desktop/sign-update.html'); await p.waitForTimeout(800);
  C('открыта с сайта — кнопки выключены', await p.locator('#check').isDisabled() && await p.locator('#gen').isDisabled());

  if (errs.length) C.fail('ошибки JS: ' + JSON.stringify(errs));
  fs.rmSync(keyFile, { force: true }); S.close(); await b.close(); finish();
})();
