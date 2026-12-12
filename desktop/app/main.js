'use strict';
/* Программа Apex Auto Service для ПК: окно с сайтом (график смен, обращения, запись на сервис) + вкладка WhatsApp.
   Интерфейс берётся с сайта на GitHub Pages и обновляется сам. Данные и синхронизация — те же, что на сайте.
   Вкладка WhatsApp: сайт сообщает, где на экране область для WhatsApp, программа кладёт туда WhatsApp Web. */
const { app, BaseWindow, WebContentsView, Menu, shell, dialog, session, ipcMain, net, nativeTheme, Notification, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const VERSION = (global.APEX && global.APEX.version) || app.getVersion();

const APP_NAME = 'Apex Auto Service';
const SITE = 'https://apexautoservicecentr.github.io/Grafic-and-Zapis/';
const ORIGIN = new URL(SITE).origin;
const APP_PATH = new URL(SITE).pathname;
const WA_HOME = 'https://web.whatsapp.com/';
const WA_PART = 'persist:whatsapp';
const ICON = path.join(__dirname, 'icon.ico');
const TITLE_H = 36;   /* своя строка заголовка (шрифт как у логотипа); кнопки «свернуть/развернуть/закрыть» рисует Windows */

/* настройки программы (вход, тема, размер окна, вход в WhatsApp) — в %APPDATA%\ApexService */
app.setName(APP_NAME);
app.setPath('userData', path.join(app.getPath('appData'), 'ApexService'));
app.setAppUserModelId('kz.apex.service');
if (!app.requestSingleInstanceLock()) { app.quit(); }

/* ---------- сохранённое состояние окна ---------- */
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
let ST = {};
function loadState() { try { ST = JSON.parse(fs.readFileSync(stateFile(), 'utf8')) || {}; } catch (e) { ST = {}; } }
function saveState() {
  try {
    if (win && !win.isDestroyed()) { ST.max = win.isMaximized(); if (!win.isMaximized() && !win.isMinimized()) ST.bounds = win.getBounds(); }
    if (appView) ST.zoom = appView.webContents.getZoomFactor();
    delete ST.panel; delete ST.detached; delete ST.panelW; delete ST.waBounds;
    fs.writeFileSync(stateFile(), JSON.stringify(ST));
  } catch (e) {}
}
let saveT = null;
function saveSoon() { clearTimeout(saveT); saveT = setTimeout(saveState, 400); }

/* ---------- помощники ---------- */
function isOwn(url) { try { const u = new URL(url); return u.origin === ORIGIN && u.pathname.startsWith(APP_PATH); } catch (e) { return false; } }
/* свои страницы программы (offline.html, wa-offline.html …) — только .html из папки самой программы, не любой файл на компьютере */
function isLocal(url) {
  try {
    const u = new URL(url); if (u.protocol !== 'file:') return false;
    const f = require('url').fileURLToPath(u), same = (a, b) => process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
    return same(path.dirname(f), __dirname) && /^[\w-]+\.html$/.test(path.basename(f));
  } catch (e) { return false; }
}
function isWa(url) { if (/^whatsapp:/i.test(url)) return true; try { const h = new URL(url).hostname; return h === 'web.whatsapp.com' || h === 'wa.me' || h === 'api.whatsapp.com' || h === 'whatsapp.com' || h === 'www.whatsapp.com'; } catch (e) { return false; } }
/* номер и текст из любой ссылки WhatsApp */
function waParse(url) {
  try {
    if (/^whatsapp:/i.test(url)) url = url.replace(/^whatsapp:\/\//i, 'https://api.whatsapp.com/');
    const u = new URL(url); let phone = u.searchParams.get('phone') || ''; const text = u.searchParams.get('text') || '';
    if (u.hostname === 'wa.me') phone = u.pathname.replace(/\D/g, '');
    return { phone: phone.replace(/\D/g, ''), text };
  } catch (e) { return { phone: '', text: '' }; }
}
function waSendUrl(p) { return p.phone ? WA_HOME + 'send?phone=' + p.phone + (p.text ? '&text=' + encodeURIComponent(p.text) : '') : WA_HOME; }
function openOutside(url) { if (/^(https?|mailto|tel):/i.test(url)) shell.openExternal(url); }

/* ---------- окно ---------- */
let win = null, appView = null, titleView = null, waView = null, waShown = false, waRect = null, section = '';
let dark = true, USER = { role: '', wa: false }, menuView = null, menuOpen = false;
function toTitle(m) { try { if (titleView) titleView.webContents.send('title-msg', m); } catch (e) {} }
function toApp(m) { try { if (appView) appView.webContents.send('wa-msg', m); } catch (e) {} }

function ensureWa() {
  if (waView) return;
  const ses = session.fromPartition(WA_PART);
  /* WhatsApp Web пускает только «обычный» Chrome — подписываемся им */
  const os = process.platform === 'win32' ? 'Windows NT 10.0; Win64; x64' : process.platform === 'darwin' ? 'Macintosh; Intel Mac OS X 10_15_7' : 'X11; Linux x86_64';
  ses.setUserAgent('Mozilla/5.0 (' + os + ') AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + process.versions.chrome + ' Safari/537.36');
  ses.setPermissionRequestHandler((wc, perm, cb) => cb(['notifications', 'media', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen'].includes(perm)));
  waView = new WebContentsView({ webPreferences: { partition: WA_PART, contextIsolation: true, sandbox: true, spellcheck: true } });
  waView.setBackgroundColor('#111b21');
  const wc = waView.webContents;
  /* ссылка WhatsApp, которую сам WhatsApp не перехватил, — открываем чат обычным способом; остальное — в браузере */
  wc.setWindowOpenHandler(({ url }) => { if (isWa(url) && !/web\.whatsapp\.com/.test(url)) wc.loadURL(waSendUrl(waParse(url))); else openOutside(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => { if (!/^https:\/\/web\.whatsapp\.com\//.test(url) && !isLocal(url)) { e.preventDefault(); openOutside(url); } });
  wc.on('context-menu', (e, p) => editMenu(p));
  wc.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return;
    toApp({ status: 'Нет связи с WhatsApp' });
    wc.loadFile(path.join(__dirname, 'wa-offline.html'), { query: { e: desc || '' } });
  });
  /* непрочитанные — из заголовка «(3) WhatsApp» */
  wc.on('page-title-updated', (e, t) => { const m = /^\((\d+)\)/.exec(t || ''); toApp({ unread: m ? +m[1] : 0 }); });
  wc.on('did-finish-load', () => { if (/web\.whatsapp\.com/.test(wc.getURL())) { toApp({ status: 'WhatsApp' }); waClean(); } });
  wc.loadURL(WA_HOME);
}
/* прячем в WhatsApp рекламу «Установите WhatsApp для Windows» (остальное оформление — как в самом WhatsApp) */
function waClean() {
  if (!waView) return;
  waView.webContents.insertCSS('[data-testid="intro-md-beta-logo-dark"],[data-testid="intro-md-beta-logo-light"]{display:none!important}').catch(() => {});
}

function placeWa() {
  if (!win || win.isDestroyed() || !waView) return;
  if (waShown && waRect) {
    const z = appView.webContents.getZoomFactor(), b = appView.getBounds();
    const r = { x: Math.round(b.x + waRect.x * z), y: Math.round(b.y + waRect.y * z), width: Math.max(0, Math.round(waRect.width * z)), height: Math.max(0, Math.round(waRect.height * z)) };
    if (!win.contentView.children.includes(waView)) win.contentView.addChildView(waView);
    waView.setBounds(r);
  } else if (win.contentView.children.includes(waView)) {
    win.contentView.removeChildView(waView);
  }
}

/* открыть чат с клиентом: без перезагрузки WhatsApp, если он уже загружен (ссылку «нажимает» сам WhatsApp);
   если WhatsApp ещё грузится или не открыт — обычным адресом */
async function openChat(url) {
  ensureWa();
  toApp({ go: true });
  const p = waParse(url), wc = waView.webContents;
  if (!p.phone) return;
  let res = 'reload';
  try {
    if (/^https:\/\/web\.whatsapp\.com\//.test(wc.getURL()) && !wc.isLoading()) {
      res = await wc.executeJavaScript('(' + function (href) {
        if (!document.querySelector('#pane-side, #side')) return 'notready';
        var a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.display = 'none';
        (document.querySelector('#app') || document.body).appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 1500);
        return 'clicked';
      }.toString() + ')(' + JSON.stringify('https://api.whatsapp.com/send?phone=' + p.phone + (p.text ? '&text=' + encodeURIComponent(p.text) : '')) + ')', true);
    }
  } catch (e) { res = 'reload'; }
  if (res !== 'clicked') wc.loadURL(waSendUrl(p));
  setTimeout(() => { try { wc.focus(); } catch (e) {} }, 400);
}

/* ---------- меню правой кнопки (в Electron по умолчанию его нет) ---------- */
function editMenu(p) {
  const t = [];
  if (p.isEditable) {
    t.push({ label: 'Отменить', role: 'undo', enabled: p.editFlags.canUndo }, { type: 'separator' },
      { label: 'Вырезать', role: 'cut', enabled: p.editFlags.canCut }, { label: 'Копировать', role: 'copy', enabled: p.editFlags.canCopy },
      { label: 'Вставить', role: 'paste', enabled: p.editFlags.canPaste }, { type: 'separator' }, { label: 'Выделить всё', role: 'selectAll' });
  } else if (p.selectionText && p.selectionText.trim()) t.push({ label: 'Копировать', role: 'copy' });
  if (p.linkURL && /^https?:/i.test(p.linkURL) && !isOwn(p.linkURL) && !/web\.whatsapp\.com/.test(p.linkURL)) {
    if (t.length) t.push({ type: 'separator' });
    t.push({ label: 'Открыть ссылку в браузере', click: () => shell.openExternal(p.linkURL) });
  }
  if (t.length) Menu.buildFromTemplate(t).popup({ window: win });
}

function layout() {
  if (!win || win.isDestroyed()) return;
  const b = win.getContentBounds();
  const full = win.isFullScreen(), th = full ? 0 : TITLE_H;
  titleView.setBounds({ x: 0, y: 0, width: b.width, height: th });
  appView.setBounds({ x: 0, y: th, width: b.width, height: Math.max(0, b.height - th) });
  placeWa();
}

function createWindow() {
  loadState();
  win = new BaseWindow({ width: 1366, height: 860, minWidth: 380, minHeight: 500, ...(ST.bounds || {}), show: false, autoHideMenuBar: true, backgroundColor: '#14161a', icon: ICON, title: APP_NAME,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#14161a', symbolColor: '#c9ced6', height: TITLE_H } });
  if (ST.max) win.maximize();
  appView = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  appView.setBackgroundColor('#14161a');
  win.contentView.addChildView(appView);
  titleView = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'title-preload.js'), contextIsolation: true, sandbox: true } });
  titleView.setBackgroundColor('#14161a');
  win.contentView.addChildView(titleView);
  titleView.webContents.loadFile(path.join(__dirname, 'title.html'));
  titleView.webContents.on('did-finish-load', () => toTitle({ dark, section, name: APP_NAME }));
  win.on('enter-full-screen', layout); win.on('leave-full-screen', layout);

  const wc = appView.webContents;
  let shown = false; const show = () => { if (!shown) { shown = true; win.show(); wc.focus(); } };
  wc.once('did-finish-load', show); setTimeout(show, 4000);
  wc.once('did-finish-load', () => { bootOk(); setTimeout(() => checkUpdate(false), 15000); setInterval(() => checkUpdate(false), 3 * 3600 * 1000); });
  if (ST.zoom) wc.once('did-finish-load', () => wc.setZoomFactor(ST.zoom));
  wc.on('page-title-updated', (e, t) => { e.preventDefault(); section = t && t !== APP_NAME ? t : ''; win.setTitle(section ? APP_NAME + ' — ' + section : APP_NAME); toTitle({ section }); });
  /* горячие клавиши работают и без видимой строки меню */
  wc.on('before-input-event', (e, i) => { if (i.type !== 'keyDown') return; const k = hotkey(i); if (k) { e.preventDefault(); k(); } });
  /* перезагрузили сайт — вкладка WhatsApp спрячется, пока страница снова не скажет, где её показать */
  wc.on('did-start-navigation', (e) => { if (e.isMainFrame && !e.isSameDocument) { waShown = false; placeWa(); } });

  wc.setWindowOpenHandler(({ url }) => {
    if (isWa(url)) { openChat(url); return { action: 'deny' }; }
    if (isOwn(url)) { wc.loadURL(url); return { action: 'deny' }; }
    openOutside(url); return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => {
    if (isOwn(url) || isLocal(url)) return;
    e.preventDefault();
    if (isWa(url)) openChat(url); else openOutside(url);
  });
  wc.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3 || isLocal(url)) return;
    wc.loadFile(path.join(__dirname, 'offline.html'), { query: { e: desc || '' } });
  });
  wc.on('context-menu', (e, p) => editMenu(p));
  wc.on('zoom-changed', () => setTimeout(() => { placeWa(); saveState(); }, 100));

  win.on('resize', () => { layout(); saveSoon(); if (menuOpen) closeMenu(); });
  win.on('maximize', layout); win.on('unmaximize', layout);
  win.on('move', saveSoon);
  win.on('close', saveState);
  win.on('closed', () => { win = null; app.quit(); });

  layout();
  wc.loadURL(SITE);
}

/* ---------- сигналы от сайта (вкладка WhatsApp) ---------- */
ipcMain.on('wa', (e, cmd, arg) => {
  if (!appView || e.sender !== appView.webContents) return;
  if (cmd === 'enable') ensureWa();
  else if (cmd === 'show') { ensureWa(); waShown = true; waRect = arg; placeWa(); }
  else if (cmd === 'hide') { waShown = false; placeWa(); }
  else if (cmd === 'reload') { ensureWa(); waView.webContents.loadURL(WA_HOME); }
});

/* тема программы (авто / светлая / тёмная) — от сайта; ей же следуют строка заголовка и WhatsApp */
ipcMain.on('theme', (e, setting) => {
  if (!appView || e.sender !== appView.webContents) return;
  nativeTheme.themeSource = setting === 'dark' || setting === 'light' ? setting : 'system';
  applyTheme();
});
function applyTheme() {
  dark = nativeTheme.shouldUseDarkColors;
  const bg = dark ? '#14161a' : '#f6f7f9', fg = dark ? '#c9ced6' : '#3b4250';
  try { win.setTitleBarOverlay({ color: bg, symbolColor: fg, height: TITLE_H }); } catch (e) {}
  try { win.setBackgroundColor(bg); titleView.setBackgroundColor(bg); appView.setBackgroundColor(bg); } catch (e) {}
  toTitle({ dark });
}
nativeTheme.on('updated', () => { if (win) applyTheme(); });
/* уведомления Windows (о новых обращениях и обращениях без ответа) — сайт решает, что показать; щелчок открывает обращение */
ipcMain.on('notify', (e, m) => {
  if (!appView || e.sender !== appView.webContents || !m) return;
  try {
    if (!Notification.isSupported()) return;
    const n = new Notification({ title: String(m.title || APP_NAME).slice(0, 120), body: String(m.body || '').slice(0, 240), icon: ICON });
    n.on('click', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } if (m.id) toApp({ openOb: String(m.id) }); });
    n.show();
  } catch (x) {}
});
/* Windows показывает уведомления, только если у ярлыка в «Пуске» тот же код приложения — обновляем ярлык при каждом запуске */
function fixStartShortcut() {
  if (process.platform !== 'win32') return;
  try {
    const lnk = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', APP_NAME + '.lnk');
    const opts = { target: process.execPath, cwd: path.dirname(process.execPath), icon: process.execPath, iconIndex: 0, appUserModelId: 'kz.apex.service', description: 'График смен, обращения, запись на сервис и WhatsApp' };
    shell.writeShortcutLink(lnk, fs.existsSync(lnk) ? 'replace' : 'create', opts);
  } catch (e) {}
}
ipcMain.on('user', (e, u) => { if (!appView || e.sender !== appView.webContents) return; USER = { role: String(u && u.role || ''), wa: !!(u && u.wa) }; });
/* ключ данных и токен GitHub этого компьютера — в защищённом хранилище Windows (DPAPI): файлы key.bin и token.bin
   в %APPDATA%\ApexService зашифрованы Windows и открываются только под той же учётной записью Windows на этом компьютере.
   Копия файлов или всей папки на другом компьютере (или под другим пользователем) их не откроет.
   Просить их может только сайт программы в главном окне. */
const SECRETS = { key: 'key.bin', token: 'token.bin' };
const secretFile = (n) => path.join(app.getPath('userData'), SECRETS[n]);
/* асинхронные функции safeStorage (с Electron 45; прежние синхронные убирают в Electron 46).
   Файлы, зашифрованные прежней версией программы, они читают так же. */
async function secretStoreOk() {
  try { return (await safeStorage.isAsyncEncryptionAvailable()) && !(process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text'); } catch (e) { return false; }
}
ipcMain.handle('secret', async (e, cmd, name, val) => {
  if (!appView || e.sender !== appView.webContents || !e.senderFrame || !isOwn(e.senderFrame.url) || !Object.prototype.hasOwnProperty.call(SECRETS, name)) return { ok: false };
  if (!(await secretStoreOk())) return { ok: false };
  const f = secretFile(name);
  try {
    if (cmd === 'get') return { ok: true, v: fs.existsSync(f) ? (await safeStorage.decryptStringAsync(fs.readFileSync(f))).result : '' };
    if (cmd === 'set') {
      if (typeof val !== 'string' || !val || val.length > 4096) return { ok: false };
      fs.writeFileSync(f + '.tmp', await safeStorage.encryptStringAsync(val));
      fs.renameSync(f + '.tmp', f);
      return { ok: true };
    }
    if (cmd === 'del') { try { fs.unlinkSync(f); } catch (x) {} return { ok: true }; }
  } catch (x) {}
  return { ok: false };
});
ipcMain.on('title', (e, cmd) => {
  if (!titleView || e.sender !== titleView.webContents) return;
  if (cmd === 'menu') { if (menuOpen) closeMenu(); else openMenu(); }
  else if (cmd === 'max') { if (win.isMaximized()) win.unmaximize(); else win.maximize(); }
});
function hotkey(i) {
  const c = i.control || i.meta, k = (i.key || '').toLowerCase();
  if (k === 'f5' || (c && !i.shift && k === 'r')) return () => appView.webContents.reload();
  if (c && i.shift && k === 'r') return () => appView.webContents.reloadIgnoringCache();
  if (c && (k === '=' || k === '+')) return () => zoomBy(0.1);
  if (c && k === '-') return () => zoomBy(-0.1);
  if (c && k === '0') return () => zoomBy(0);
  if (k === 'f11') return () => win.setFullScreen(!win.isFullScreen());
  if (c && i.shift && k === 'i') return USER.role === 'owner' ? () => appView.webContents.toggleDevTools() : null;
  return null;
}
function zoomBy(d) { const w = appView.webContents; w.setZoomFactor(d === 0 ? 1 : Math.max(0.5, Math.min(3, w.getZoomFactor() + d))); setTimeout(() => { placeWa(); saveState(); }, 50); }

async function waLogout() {
  const r = await dialog.showMessageBox(win, { type: 'question', buttons: ['Выйти', 'Отмена'], defaultId: 1, cancelId: 1, title: 'WhatsApp', message: 'Выйти из WhatsApp на этом компьютере?', detail: 'Чтобы снова пользоваться WhatsApp здесь, нужно будет ещё раз отсканировать QR-код телефоном.' });
  if (r.response !== 0) return;
  await session.fromPartition(WA_PART).clearStorageData();
  if (waView) waView.webContents.loadURL(WA_HOME);
}

/* ---------- меню ☰ ----------
   Своё меню в стиле программы (стандартное меню Windows не перекрашивается): прозрачный слой поверх окна,
   пункты рисует menu.html, команды приходят сюда. «Инструменты разработчика» — только у разработчика. */
function openMenu() {
  if (!win || win.isDestroyed()) return;
  if (!menuView) {
    menuView = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'menu-preload.js'), contextIsolation: true, sandbox: true } });
    menuView.setBackgroundColor('#00000000');
    menuView.webContents.loadFile(path.join(__dirname, 'menu.html'));
    menuView.webContents.on('did-finish-load', () => { if (menuOpen) sendMenuState(); });
  }
  const b = win.getContentBounds();
  win.contentView.addChildView(menuView);   /* поверх всего, в том числе WhatsApp */
  menuView.setBounds({ x: 0, y: 0, width: b.width, height: b.height });
  menuOpen = true; sendMenuState(); menuView.webContents.focus(); toTitle({ menu: true });
}
function closeMenu() {
  if (!menuView || !menuOpen) return;
  menuOpen = false;
  try { win.contentView.removeChildView(menuView); } catch (e) {}
  toTitle({ menu: false });
  try { appView.webContents.focus(); } catch (e) {}
}
function sendMenuState() {
  if (!menuView) return;
  menuView.webContents.send('menu-state', { dark, top: TITLE_H, owner: USER.role === 'owner', wa: USER.wa || !!waView, zoom: Math.round(appView.webContents.getZoomFactor() * 100), full: win.isFullScreen(), version: VERSION });
}
ipcMain.on('menu', (e, cmd) => {
  if (!menuView || e.sender !== menuView.webContents) return;
  const keepOpen = cmd === 'zoomIn' || cmd === 'zoomOut' || cmd === 'zoomReset';
  if (!keepOpen) closeMenu();
  const w = appView.webContents;
  switch (cmd) {
    case 'reload': w.reload(); break;
    case 'hard': w.reloadIgnoringCache(); break;
    case 'home': w.loadURL(SITE); break;
    case 'zoomIn': zoomBy(0.1); break;
    case 'zoomOut': zoomBy(-0.1); break;
    case 'zoomReset': zoomBy(0); break;
    case 'full': win.setFullScreen(!win.isFullScreen()); break;
    case 'waReload': ensureWa(); waView.webContents.loadURL(WA_HOME); break;
    case 'waLogout': waLogout(); break;
    case 'update': checkUpdate(true); break;
    case 'site': shell.openExternal(SITE); break;
    case 'about': dialog.showMessageBox(win, { type: 'info', title: 'О программе', message: APP_NAME, detail: 'График смен · Обращения · Запись на сервис · WhatsApp\n\nВерсия программы ' + VERSION + '\nОболочка Electron ' + process.versions.electron + '\n\nИнтерфейс и данные берутся с сайта:\n' + SITE }); break;
    case 'devtools': if (USER.role === 'owner') w.toggleDevTools(); break;
    case 'close': break;
  }
  if (keepOpen) setTimeout(sendMenuState, 60);
});

/* ---------- обновление программы ----------
   На сайте лежит desktop/version.json с номером последней версии и списком файлов (desktop/app/...).
   Если версия новее — спрашиваем, скачиваем файлы в %APPDATA%\ApexService\update\<версия>, проверяем контрольные суммы
   и перезапускаем программу. Сайт (график, запись, обращения) обновляется отдельно и сам — это только оболочка.
   version.json должен быть подписан закрытым ключом разработчика (desktop/sign-update.js), иначе обновление не ставится:
   токена GitHub с правом записи недостаточно, чтобы подсунуть свой код на компьютеры. Контрольные суммы файлов —
   внутри подписанного version.json, поэтому подменить можно только всё сразу, а это без ключа не пройдёт. */
/* открытый ключ проверки (Ed25519, формат JWK «x»); закрытый — только у разработчика.
   Сменить ключ можно лишь обновлением, подписанным старым ключом, или новым установщиком. */
const UPDATE_PUBKEY = 'IrFQkGcuhscIRJtEV3gtjSntnvSpQBKinoI0C4U-1iU';
const SIG_PREFIX = 'apex-desktop-update-v1\n';   /* та же строка и тот же порядок полей, что в desktop/sign-update.js */
function canon(v, top) {
  if (Array.isArray(v)) return '[' + v.map(x => canon(x, false)).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).filter(k => !(top && k === 'sig')).sort().map(k => JSON.stringify(k) + ':' + canon(v[k], false)).join(',') + '}';
  return JSON.stringify(v);
}
function signedOk(m) {
  try {
    if (!/^[A-Za-z0-9_-]{43}$/.test(UPDATE_PUBKEY) || !m || typeof m.sig !== 'string') return false;
    const key = crypto.createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: UPDATE_PUBKEY }, format: 'jwk' });
    return crypto.verify(null, Buffer.from(SIG_PREFIX + canon(m, true), 'utf8'), key, Buffer.from(m.sig, 'base64'));
  } catch (e) { return false; }
}
const MANIFEST = SITE + 'desktop/version.json';
const FILES_URL = SITE + 'desktop/app/';
let updBusy = false, updLater = '';
function updRoot() { return (global.APEX && global.APEX.updRoot) || path.join(app.getPath('userData'), 'update'); }
function newer(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; }
function bootOk() { try { fs.mkdirSync(updRoot(), { recursive: true }); fs.writeFileSync(path.join(updRoot(), 'boot.json'), JSON.stringify({ version: VERSION, tries: 0 })); } catch (e) {} }
async function getJson(url) { const r = await net.fetch(url + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
async function getBuf(url) { const r = await net.fetch(url + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status + ' — ' + url.split('/').pop()); return Buffer.from(await r.arrayBuffer()); }

async function checkUpdate(manual) {
  if (updBusy || !win || win.isDestroyed()) return;
  updBusy = true;
  try {
    let m;
    try { m = await getJson(MANIFEST); } catch (e) { if (manual) dialog.showMessageBox(win, { type: 'warning', title: 'Обновление', message: 'Не удалось проверить обновления', detail: 'Нет связи с сайтом. Попробуйте позже.\n(' + e.message + ')' }); return; }
    if (!m || !m.version || !newer(m.version, VERSION)) { if (manual) dialog.showMessageBox(win, { type: 'info', title: 'Обновление', message: 'У вас последняя версия программы', detail: 'Версия ' + VERSION }); return; }
    /* без верной подписи разработчика — не предлагаем и не ставим (и ссылке на установщик тоже не верим);
       при автоматической проверке молчим, чтобы чужой version.json не показывал окна каждые 3 часа */
    if (!signedOk(m)) {
      if (manual) dialog.showMessageBox(win, { type: 'warning', title: 'Обновление', message: 'Обновление не установлено', detail: 'На сайте лежит версия ' + String(m.version).slice(0, 20) + ', но она не подписана ключом разработчика (или подпись не сходится). Такое обновление программа не ставит.\n\nПрограмма продолжит работать в версии ' + VERSION + '. Сообщите разработчику.' });
      return;
    }
    if (m.minElectron && newer(m.minElectron, process.versions.electron)) {
      const r = await dialog.showMessageBox(win, { type: 'info', title: 'Обновление', message: 'Вышла новая версия программы — ' + m.version, detail: 'Эту версию нужно установить заново: скачайте новый установщик и запустите «Установить» поверх старой версии. Данные и вход сохранятся.' + (m.notes ? '\n\nЧто нового:\n' + m.notes : ''), buttons: m.installer ? ['Скачать установщик', 'Позже'] : ['Понятно'], defaultId: 0, cancelId: m.installer ? 1 : 0 });
      if (m.installer && r.response === 0) shell.openExternal(m.installer);
      return;
    }
    if (!manual && updLater === m.version) return;
    /* эта версия уже пробовала запуститься и сломалась — сами больше не предлагаем, только через «Проверить обновления» */
    let brk = ''; try { brk = JSON.parse(fs.readFileSync(path.join(updRoot(), 'current.json'), 'utf8')).broken || ''; } catch (e) {}
    if (!manual && brk === m.version) return;
    let go = process.env.APEX_AUTOUPDATE === '1';
    if (!go) {
      const r = await dialog.showMessageBox(win, { type: 'info', title: 'Обновление программы', message: 'Вышла новая версия программы — ' + m.version, detail: 'Сейчас у вас версия ' + VERSION + '.' + (m.notes ? '\n\nЧто нового:\n' + m.notes : '') + '\n\nОбновление займёт несколько секунд, после него программа перезапустится.', buttons: ['Обновить', 'Позже'], defaultId: 0, cancelId: 1, noLink: true });
      go = r.response === 0;
    }
    if (!go) { updLater = m.version; return; }
    await installUpdate(m);
  } catch (e) {
    dialog.showMessageBox(win, { type: 'error', title: 'Обновление', message: 'Не удалось обновить программу', detail: e.message + '\n\nПрограмма продолжит работать в текущей версии. Попробуйте позже: меню ☰ → Справка → «Проверить обновления».' });
  } finally { updBusy = false; }
}

async function installUpdate(m) {
  const files = Array.isArray(m.files) ? m.files : [];
  if (!files.some(f => f.name === 'main.js')) throw new Error('В описании обновления нет main.js');
  if (!signedOk(m)) throw new Error('Обновление не подписано ключом разработчика');
  const root = updRoot(), tmp = path.join(root, m.version + '.tmp'), dst = path.join(root, m.version);
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  for (const f of files) {
    if (!/^[\w.-]+$/.test(f.name)) throw new Error('Недопустимое имя файла: ' + f.name);
    if (!/^[0-9a-f]{64}$/i.test(String(f.sha256 || ''))) throw new Error('У файла ' + f.name + ' нет контрольной суммы в описании обновления');
    const buf = await getBuf(FILES_URL + f.name);
    const sum = crypto.createHash('sha256').update(buf).digest('hex');
    if (sum !== String(f.sha256).toLowerCase()) throw new Error('Файл ' + f.name + ' скачался с ошибкой (не совпала контрольная сумма). Возможно, на сайт загружены не все файлы обновления.');
    fs.writeFileSync(path.join(tmp, f.name), buf);
  }
  fs.writeFileSync(path.join(tmp, 'version.json'), JSON.stringify({ version: m.version }));
  fs.rmSync(dst, { recursive: true, force: true });
  fs.renameSync(tmp, dst);
  fs.writeFileSync(path.join(root, 'current.json'), JSON.stringify({ version: m.version }));
  /* старые скачанные версии больше не нужны */
  try { for (const n of fs.readdirSync(root)) { if (/^\d+\.\d+\.\d+(\.tmp)?$/.test(n) && n !== m.version && n !== VERSION) fs.rmSync(path.join(root, n), { recursive: true, force: true }); } } catch (e) {}
  saveState();
  app.relaunch();
  app.exit(0);
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });

app.whenReady().then(() => {
  loadState();
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['clipboard-read', 'clipboard-sanitized-write', 'fullscreen'].includes(perm)));
  Menu.setApplicationMenu(null);
  fixStartShortcut();
  createWindow();
});
app.on('window-all-closed', () => app.quit());
