'use strict';
/* Загрузчик программы. Сама программа лежит в папке core (версия из установщика).
   Обновления скачиваются в %APPDATA%\ApexService\update\<версия> — если там есть версия новее, запускается она.
   Если новая версия трижды подряд не смогла запуститься — загрузчик откатывается на версию из установщика. */
const { app } = require('electron');
const path = require('path');
const fs = require('fs');

function newer(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; }
function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; } }

const bundledDir = path.join(__dirname, 'core');
const bundled = (readJson(path.join(bundledDir, 'version.json')) || {}).version || '0.0.0';
const updRoot = path.join(app.getPath('appData'), 'ApexService', 'update');
let dir = bundledDir, version = bundled;

try {
  const cur = readJson(path.join(updRoot, 'current.json'));
  const boot = readJson(path.join(updRoot, 'boot.json')) || {};
  if (cur && cur.version && newer(cur.version, bundled)) {
    const d = path.join(updRoot, cur.version);
    const bad = boot.version === cur.version && boot.tries >= 3;
    if (!bad && fs.existsSync(path.join(d, 'main.js')) && (readJson(path.join(d, 'version.json')) || {}).version === cur.version) {
      dir = d; version = cur.version;
      fs.writeFileSync(path.join(updRoot, 'boot.json'), JSON.stringify({ version, tries: (boot.version === version ? boot.tries || 0 : 0) + 1 }));
    } else if (bad) {
      fs.writeFileSync(path.join(updRoot, 'current.json'), JSON.stringify({ version: bundled, broken: cur.version }));
    }
  }
} catch (e) { dir = bundledDir; version = bundled; }

global.APEX = { coreDir: dir, version, bundled, updRoot, newer };
try {
  require(path.join(dir, 'main.js'));
} catch (e) {
  if (dir === bundledDir) throw e;
  /* скачанная версия сломана — помечаем её и запускаем версию из установщика */
  try { fs.writeFileSync(path.join(updRoot, 'current.json'), JSON.stringify({ version: bundled, broken: version, error: String(e && e.message || e) })); } catch (x) {}
  global.APEX = { coreDir: bundledDir, version: bundled, bundled, updRoot, newer };
  require(path.join(bundledDir, 'main.js'));
}
