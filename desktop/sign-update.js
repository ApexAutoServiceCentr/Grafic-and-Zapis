#!/usr/bin/env node
'use strict';
/* Подпись обновлений программы для ПК (desktop/version.json).
   Программа устанавливает обновление, только если version.json подписан закрытым ключом разработчика:
   так никто, кроме разработчика, не сможет подсунуть свой код на компьютеры автосервиса,
   даже если у него есть токен GitHub с правом записи в репозиторий.

   Закрытый ключ хранится ТОЛЬКО на компьютере разработчика, вне папки репозитория. Никому не отправлять,
   в GitHub не загружать. Потеряли ключ — нужен новый установщик программы с новым открытым ключом.

   Создать ключ (один раз):
     node desktop/sign-update.js keygen  C:\Users\<вы>\apex-update-key.pem
   → печатает открытый ключ: его вписать в desktop/app/main.js (UPDATE_PUBKEY).

   Подписать новую версию (каждый раз после правок в desktop/app/):
     node desktop/sign-update.js sign  C:\Users\<вы>\apex-update-key.pem  1.7.0  "Что нового"
   → пересчитывает список файлов desktop/app/ с контрольными суммами и записывает подписанный desktop/version.json.

   Проверить подпись текущего version.json:
     node desktop/sign-update.js verify */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const APP_DIR = path.join(__dirname, 'app');
const MANIFEST = path.join(__dirname, 'version.json');
const MAIN_JS = path.join(APP_DIR, 'main.js');
/* та же строка и тот же порядок полей, что в desktop/app/main.js — менять только вместе */
const SIG_PREFIX = 'apex-desktop-update-v1\n';
function canon(v, top) {
  if (Array.isArray(v)) return '[' + v.map(x => canon(x, false)).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).filter(k => !(top && k === 'sig')).sort().map(k => JSON.stringify(k) + ':' + canon(v[k], false)).join(',') + '}';
  return JSON.stringify(v);
}

function die(msg) { console.error('Ошибка: ' + msg); process.exit(1); }
function insideRepo(p) { const r = path.relative(ROOT, path.resolve(p)); return !r.startsWith('..') && !path.isAbsolute(r); }
function pubFromMain() {
  const m = /const UPDATE_PUBKEY = '([^']*)'/.exec(fs.readFileSync(MAIN_JS, 'utf8'));
  return m && /^[A-Za-z0-9_-]{43}$/.test(m[1]) ? m[1] : '';
}
function verify(m, x) {
  if (!m || typeof m.sig !== 'string') return false;
  const key = crypto.createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x }, format: 'jwk' });
  return crypto.verify(null, Buffer.from(SIG_PREFIX + canon(m, true), 'utf8'), key, Buffer.from(m.sig, 'base64'));
}

const [cmd, ...args] = process.argv.slice(2);

if (cmd === 'keygen') {
  const out = args[0];
  if (!out) die('укажите, куда сохранить закрытый ключ, например C:\\Users\\<вы>\\apex-update-key.pem');
  if (insideRepo(out)) die('закрытый ключ нельзя хранить внутри папки репозитория — он попадёт в GitHub. Укажите путь вне неё.');
  if (fs.existsSync(out)) die('файл уже существует: ' + out + ' (старый ключ не перезаписываю)');
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  fs.writeFileSync(out, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' });
  console.log('Закрытый ключ сохранён: ' + path.resolve(out));
  console.log('Сделайте его копию на флешку или в менеджер паролей. Никому не отправляйте.\n');
  console.log('Открытый ключ (его можно показывать, вписать в desktop/app/main.js → UPDATE_PUBKEY):');
  console.log(publicKey.export({ format: 'jwk' }).x);
} else if (cmd === 'sign') {
  const [keyPath, version, notes] = args;
  if (!keyPath || !version) die('использование: node desktop/sign-update.js sign <закрытый-ключ.pem> <версия> ["что нового"]');
  if (!/^\d+\.\d+\.\d+$/.test(version)) die('версия должна быть вида 1.7.0');
  if (insideRepo(keyPath)) die('закрытый ключ лежит внутри папки репозитория — перенесите его в другое место и проверьте, что он не попал в git.');
  const x = pubFromMain();
  if (!x) die('в desktop/app/main.js не вписан открытый ключ (UPDATE_PUBKEY)');
  const priv = crypto.createPrivateKey(fs.readFileSync(keyPath, 'utf8'));
  if (crypto.createPublicKey(priv).export({ format: 'jwk' }).x !== x) die('этот закрытый ключ не подходит к открытому ключу в main.js');
  let old = {};
  try { old = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')); } catch (e) {}
  const files = fs.readdirSync(APP_DIR).filter(n => fs.statSync(path.join(APP_DIR, n)).isFile()).sort().map(name => {
    if (!/^[\w.-]+$/.test(name)) die('недопустимое имя файла в desktop/app: ' + name);
    const buf = fs.readFileSync(path.join(APP_DIR, name));
    return { name, sha256: crypto.createHash('sha256').update(buf).digest('hex'), size: buf.length };
  });
  /* новая основа программы (Electron) и ссылка на новый установщик — из desktop/next.json, как на странице подписи */
  let nx = {}; try { nx = JSON.parse(fs.readFileSync(path.join(__dirname, 'next.json'), 'utf8')); } catch (e) {}
  let minElectron = old.minElectron || '', installer = old.installer || '';
  if (nx.minElectron != null) { if (!/^\d+\.\d+\.\d+$/.test(nx.minElectron)) die('в desktop/next.json неверная версия Electron'); minElectron = nx.minElectron; }
  if (nx.installer != null) { if (!/^https:\/\/github\.com\/ApexAutoServiceCentr\/Grafic-and-Zapis\/releases\/[\w./-]+\.exe$/.test(nx.installer)) die('в desktop/next.json ссылка на установщик не на страницу Releases этого репозитория'); installer = nx.installer; }
  if (minElectron !== (old.minElectron || '')) console.log('Нужен новый установщик: Electron не ниже ' + minElectron + (installer ? ', ссылка ' + installer : ', ссылки на установщик нет'));
  const m = { version, notes: notes != null ? notes : (old.notes || ''), minElectron, installer, files };
  m.sig = crypto.sign(null, Buffer.from(SIG_PREFIX + canon(m, true), 'utf8'), priv).toString('base64');
  if (!verify(m, x)) die('подпись не прошла проверку — version.json не записан');
  fs.writeFileSync(MANIFEST, JSON.stringify(m, null, 1) + '\n');
  console.log('Готово: desktop/version.json подписан, версия ' + version + ', файлов: ' + files.length);
  console.log('Загрузите на GitHub desktop/version.json и изменённые файлы desktop/app/ одним коммитом.');
} else if (cmd === 'verify') {
  const x = pubFromMain();
  if (!x) die('в desktop/app/main.js не вписан открытый ключ (UPDATE_PUBKEY)');
  const m = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  if (!verify(m, x)) die('подпись version.json НЕ верна или отсутствует');
  for (const f of m.files || []) {
    const p = path.join(APP_DIR, f.name);
    if (!fs.existsSync(p)) die('нет файла desktop/app/' + f.name);
    if (crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex') !== f.sha256) die('файл desktop/app/' + f.name + ' изменён после подписи — подпишите заново');
  }
  console.log('Подпись верна, все файлы совпадают. Версия ' + m.version);
} else {
  console.log('Команды: keygen <файл-ключа>, sign <файл-ключа> <версия> ["что нового"], verify');
  process.exit(cmd ? 1 : 0);
}
