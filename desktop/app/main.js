'use strict';
/* Программа для ПК: окно с сайтом «График смен · Запись · Обращения» + WhatsApp Web (панель справа или отдельное окно).
   Интерфейс берётся с сайта на GitHub Pages, поэтому обновляется сам, как только вы загрузите новые файлы в репозиторий.
   Данные и синхронизация — те же, что на сайте: все компьютеры и телефоны видят одно и то же. */
const { app, BaseWindow, WebContentsView, Menu, shell, dialog, session, ipcMain, net } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const VERSION = (global.APEX && global.APEX.version) || app.getVersion();

const SITE = 'https://apexautoservicecentr.github.io/Grafic-and-Zapis/';
const ORIGIN = new URL(SITE).origin;
const APP_PATH = new URL(SITE).pathname;
const WA_HOME = 'https://web.whatsapp.com/';
const WA_PART = 'persist:whatsapp';
const ICON = path.join(__dirname, 'icon.ico');
const TAB_W = 26;      /* закрытая панель: узкая вкладка «WhatsApp» у правого края */
const SPLIT_W = 6;     /* разделитель между таблицей и панелью */
const BAR_H = 34;      /* полоска с кнопками над WhatsApp */
const PANEL_MIN = 320, APP_MIN = 420;

/* настройки программы (вход, тема, размер окна, вход в WhatsApp) — в %APPDATA%\ApexService */
app.setName('График смен');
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
    if (waWin && !waWin.isDestroyed() && !waWin.isMinimized()) ST.waBounds = waWin.getBounds();
    if (appView) ST.zoom = appView.webContents.getZoomFactor();
    ST.panel = mode === 'panel'; ST.detached = mode === 'window'; ST.panelW = panelW;
    fs.writeFileSync(stateFile(), JSON.stringify(ST));
  } catch (e) {}
}
let saveT = null;
function saveSoon() { clearTimeout(saveT); saveT = setTimeout(saveState, 400); }

/* ---------- помощники ---------- */
function isOwn(url) { try { const u = new URL(url); return u.origin === ORIGIN && u.pathname.startsWith(APP_PATH); } catch (e) { return false; } }
function isLocal(url) { return url.startsWith('file:'); }
function isWa(url) { try { const h = new URL(url).hostname; return h === 'web.whatsapp.com' || h === 'wa.me' || h === 'api.whatsapp.com' || h === 'whatsapp.com' || h === 'www.whatsapp.com'; } catch (e) { return /^whatsapp:/i.test(url); } }
/* любая ссылка WhatsApp → адрес WhatsApp Web с тем же номером и текстом */
function waUrl(url) {
  try {
    if (/^whatsapp:/i.test(url)) url = url.replace(/^whatsapp:\/\//i, 'https://api.whatsapp.com/');
    const u = new URL(url); let phone = u.searchParams.get('phone') || ''; const text = u.searchParams.get('text') || '';
    if (u.hostname === 'wa.me') phone = u.pathname.replace(/\D/g, '');
    phone = phone.replace(/\D/g, '');
    if (!phone) return WA_HOME;
    return WA_HOME + 'send?phone=' + phone + (text ? '&text=' + encodeURIComponent(text) : '');
  } catch (e) { return WA_HOME; }
}
function openOutside(url) { if (/^(https?|mailto|tel):/i.test(url)) shell.openExternal(url); }
function uiPrefs(file, q) { return { file: path.join(__dirname, file), query: q || {} }; }

/* ---------- окна и области ---------- */
let win = null, appView = null, edge = null;   /* главное окно, сайт, разделитель/вкладка */
let waView = null, waBar = null;               /* WhatsApp и полоска кнопок над ним */
let waWin = null, waWinBar = null;             /* открепленное окно WhatsApp */
let mode = 'closed';                           /* closed | panel | window */
let panelW = 440, dragging = false;

function contentSize() { const b = win.getContentBounds(); return { w: b.width, h: b.height }; }
function clampPanel(w) { const { w: W } = contentSize(); return Math.max(PANEL_MIN, Math.min(w, W - APP_MIN - SPLIT_W)); }

function layout() {
  if (!win || win.isDestroyed()) return;
  const { w: W, h: H } = contentSize();
  if (dragging) { edge.setBounds({ x: 0, y: 0, width: W, height: H }); return; }
  if (mode === 'panel') {
    const p = clampPanel(panelW);
    appView.setBounds({ x: 0, y: 0, width: W - p - SPLIT_W, height: H });
    edge.setBounds({ x: W - p - SPLIT_W, y: 0, width: SPLIT_W, height: H });
    waBar.setBounds({ x: W - p, y: 0, width: p, height: BAR_H });
    waView.setBounds({ x: W - p, y: BAR_H, width: p, height: Math.max(0, H - BAR_H) });
  } else {
    appView.setBounds({ x: 0, y: 0, width: W - TAB_W, height: H });
    edge.setBounds({ x: W - TAB_W, y: 0, width: TAB_W, height: H });
  }
}
function edgeMode() { if (edge) edge.webContents.send('mode', mode); }

function ensureWa() {
  if (waView) return;
  const ses = session.fromPartition(WA_PART);
  /* WhatsApp Web пускает только «обычный» Chrome — убираем из подписи браузера слово Electron */
  const os = process.platform === 'win32' ? 'Windows NT 10.0; Win64; x64' : process.platform === 'darwin' ? 'Macintosh; Intel Mac OS X 10_15_7' : 'X11; Linux x86_64';
  ses.setUserAgent('Mozilla/5.0 (' + os + ') AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + process.versions.chrome + ' Safari/537.36');
  ses.setPermissionRequestHandler((wc, perm, cb) => cb(['notifications', 'media', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen'].includes(perm)));
  waView = new WebContentsView({ webPreferences: { partition: WA_PART, contextIsolation: true, sandbox: true, spellcheck: true } });
  waView.setBackgroundColor('#111b21');
  const wc = waView.webContents;
  wc.setWindowOpenHandler(({ url }) => { if (isWa(url) && !/web\.whatsapp\.com/.test(url)) wc.loadURL(waUrl(url)); else openOutside(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => { if (!/^https:\/\/web\.whatsapp\.com\//.test(url)) { e.preventDefault(); openOutside(url); } });
  wc.on('context-menu', (e, p) => editMenu(p, waParent()));
  wc.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return;
    wc.loadFile(path.join(__dirname, 'wa-offline.html'), { query: { e: desc || '' } });
  });
  wc.loadURL(WA_HOME);
  waBar = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'ui-preload.js'), contextIsolation: true, sandbox: true } });
  waBar.setBackgroundColor('#00000000');
  const bp = uiPrefs('wa-bar.html', { where: 'panel' }); waBar.webContents.loadFile(bp.file, { query: bp.query });
}
function waParent() { return mode === 'window' && waWin && !waWin.isDestroyed() ? waWin : win; }

function detachFromAll() {
  if (!waView) return;
  try { win.contentView.removeChildView(waView); } catch (e) {}
  try { win.contentView.removeChildView(waBar); } catch (e) {}
  if (waWin && !waWin.isDestroyed()) { try { waWin.contentView.removeChildView(waView); } catch (e) {} }
}

function setMode(m) {
  if (!win || win.isDestroyed()) return;
  if (m !== 'closed') ensureWa();
  const prev = mode;
  detachFromAll();
  if (prev === 'window' && m !== 'window' && waWin && !waWin.isDestroyed()) { const w = waWin; waWin = null; w.destroy(); }
  mode = m;
  if (m === 'panel') {
    win.contentView.addChildView(waBar);
    win.contentView.addChildView(waView);
    waView.webContents.focus();
  } else if (m === 'window') {
    openWaWindow();
  }
  layout(); edgeMode(); saveSoon();
}

function openWaWindow() {
  if (waWin && !waWin.isDestroyed()) { waWin.show(); waWin.focus(); return; }
  const b = ST.waBounds || (() => { const m = win.getBounds(); return { x: m.x + m.width - 480, y: m.y + 40, width: 480, height: Math.min(860, m.height) }; })();
  waWin = new BaseWindow({ ...b, minWidth: PANEL_MIN, minHeight: 400, title: 'WhatsApp — График смен', icon: ICON, autoHideMenuBar: true, backgroundColor: '#111b21' });
  waWin.setMenu(null);
  waWinBar = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'ui-preload.js'), contextIsolation: true, sandbox: true } });
  const bp = uiPrefs('wa-bar.html', { where: 'window' }); waWinBar.webContents.loadFile(bp.file, { query: bp.query });
  waWin.contentView.addChildView(waWinBar);
  waWin.contentView.addChildView(waView);
  const lay = () => { if (!waWin || waWin.isDestroyed()) return; const c = waWin.getContentBounds(); waWinBar.setBounds({ x: 0, y: 0, width: c.width, height: BAR_H }); waView.setBounds({ x: 0, y: BAR_H, width: c.width, height: Math.max(0, c.height - BAR_H) }); };
  waWin.on('resize', () => { lay(); saveSoon(); });
  waWin.on('move', saveSoon);
  /* закрыли открепленное окно — WhatsApp не выходит из аккаунта, просто прячется до следующего открытия */
  waWin.on('close', () => { saveState(); if (waView) { try { waWin.contentView.removeChildView(waView); } catch (e) {} } if (mode === 'window') { mode = 'closed'; layout(); edgeMode(); saveSoon(); } });
  waWin.on('closed', () => { if (waWinBar) { try { waWinBar.webContents.close(); } catch (e) {} } waWin = null; waWinBar = null; });
  lay(); waView.webContents.focus();
}

/* кнопка WhatsApp на сайте → нужный чат в панели (или в открепленном окне, если оно открыто) */
function openChat(url) {
  ensureWa();
  const target = waUrl(url);
  if (mode === 'closed') setMode(ST.detached ? 'window' : 'panel');
  else if (mode === 'window' && waWin) { waWin.show(); waWin.focus(); }
  if (target !== WA_HOME || !/web\.whatsapp\.com/.test(waView.webContents.getURL())) waView.webContents.loadURL(target);
}

/* ---------- меню правой кнопки (в Electron по умолчанию его нет) ---------- */
function editMenu(p, parent) {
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
  if (t.length) Menu.buildFromTemplate(t).popup({ window: parent });
}

/* ---------- главное окно ---------- */
function createWindow() {
  loadState();
  panelW = ST.panelW || 440;
  win = new BaseWindow({ width: 1366, height: 860, minWidth: 380, minHeight: 500, ...(ST.bounds || {}), show: false, autoHideMenuBar: true, backgroundColor: '#14161a', icon: ICON, title: 'График смен' });
  if (ST.max) win.maximize();

  appView = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  appView.setBackgroundColor('#14161a');
  edge = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'ui-preload.js'), contextIsolation: true, sandbox: true } });
  edge.setBackgroundColor('#00000000');
  win.contentView.addChildView(appView);
  win.contentView.addChildView(edge);
  edge.webContents.loadFile(path.join(__dirname, 'edge.html'));
  edge.webContents.on('did-finish-load', edgeMode);

  const wc = appView.webContents;
  let shown = false; const show = () => { if (!shown) { shown = true; win.show(); wc.focus(); } };
  wc.once('did-finish-load', show); setTimeout(show, 4000);
  wc.once('did-finish-load', () => { bootOk(); setTimeout(() => checkUpdate(false), 15000); setInterval(() => checkUpdate(false), 3 * 3600 * 1000); });
  if (ST.zoom) wc.once('did-finish-load', () => wc.setZoomFactor(ST.zoom));
  wc.on('page-title-updated', (e, t) => win.setTitle(t || 'График смен'));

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
  wc.on('context-menu', (e, p) => editMenu(p, win));
  wc.on('zoom-changed', () => setTimeout(saveState, 100));

  win.on('resize', () => { layout(); saveSoon(); });
  win.on('maximize', layout); win.on('unmaximize', layout);
  win.on('move', saveSoon);
  win.on('close', () => { saveState(); if (waWin && !waWin.isDestroyed()) { try { waWin.contentView.removeChildView(waView); } catch (e) {} waWin.destroy(); } });
  win.on('closed', () => { win = null; app.quit(); });

  layout();
  wc.loadURL(SITE);
  /* WhatsApp загружаем сразу, если в прошлый раз он был открыт — тогда приходят уведомления о новых сообщениях */
  if (ST.panel) setMode('panel'); else if (ST.detached) setMode('window');
}

/* ---------- сигналы от разделителя и полоски кнопок ---------- */
let dragStartX = 0, dragStartW = 0;
ipcMain.on('ui', (e, cmd, arg) => {
  if (!win || win.isDestroyed()) return;
  if (cmd === 'toggle') setMode(mode === 'panel' ? 'closed' : mode === 'window' ? 'panel' : (ST.detached ? 'window' : 'panel'));
  else if (cmd === 'open') setMode('panel');
  else if (cmd === 'close') setMode('closed');
  else if (cmd === 'detach') setMode('window');
  else if (cmd === 'attach') setMode('panel');
  else if (cmd === 'focuswin') { if (waWin) { waWin.show(); waWin.focus(); } }
  else if (cmd === 'reload') { if (waView) waView.webContents.loadURL(WA_HOME); }
  else if (cmd === 'drag-start') { if (mode !== 'panel') return; dragging = true; dragStartX = arg; dragStartW = clampPanel(panelW); win.contentView.addChildView(edge); layout(); edge.webContents.send('dragging', true); }
  else if (cmd === 'drag-move') { if (!dragging) return; const { w: W } = contentSize(); panelW = clampPanel(W - arg - SPLIT_W / 2); /* показываем, где встанет граница */ edge.webContents.send('guide', W - panelW - SPLIT_W); }
  else if (cmd === 'drag-end') { if (!dragging) return; dragging = false; edge.webContents.send('dragging', false); layout(); saveSoon(); }
});

async function waLogout() {
  const r = await dialog.showMessageBox(win, { type: 'question', buttons: ['Выйти', 'Отмена'], defaultId: 1, cancelId: 1, title: 'WhatsApp', message: 'Выйти из WhatsApp на этом компьютере?', detail: 'Чтобы снова пользоваться WhatsApp здесь, нужно будет ещё раз отсканировать QR-код телефоном.' });
  if (r.response !== 0) return;
  await session.fromPartition(WA_PART).clearStorageData();
  if (waView) waView.webContents.loadURL(WA_HOME);
}

function buildMenu() {
  const reload = () => appView && appView.webContents.reload();
  const tpl = [
    { label: 'Вид', submenu: [
      { label: 'Обновить', accelerator: 'F5', click: reload },
      { label: 'Обновить', accelerator: 'CmdOrCtrl+R', visible: false, acceleratorWorksWhenHidden: true, click: reload },
      { label: 'Обновить полностью (сбросить кэш)', accelerator: 'CmdOrCtrl+Shift+R', click: () => appView && appView.webContents.reloadIgnoringCache() },
      { label: 'На главную', click: () => appView && appView.webContents.loadURL(SITE) },
      { type: 'separator' },
      { label: 'Крупнее', accelerator: 'CmdOrCtrl+=', click: () => { const w = appView.webContents; w.setZoomFactor(Math.min(3, w.getZoomFactor() + 0.1)); saveSoon(); } },
      { label: 'Крупнее', accelerator: 'CmdOrCtrl+Plus', visible: false, acceleratorWorksWhenHidden: true, click: () => { const w = appView.webContents; w.setZoomFactor(Math.min(3, w.getZoomFactor() + 0.1)); saveSoon(); } },
      { label: 'Мельче', accelerator: 'CmdOrCtrl+-', click: () => { const w = appView.webContents; w.setZoomFactor(Math.max(0.5, w.getZoomFactor() - 0.1)); saveSoon(); } },
      { label: 'Обычный размер', accelerator: 'CmdOrCtrl+0', click: () => { appView.webContents.setZoomFactor(1); saveSoon(); } },
      { type: 'separator' },
      { label: 'Во весь экран', accelerator: 'F11', click: () => win && win.setFullScreen(!win.isFullScreen()) },
      { type: 'separator' },
      { label: 'Инструменты разработчика', accelerator: 'CmdOrCtrl+Shift+I', click: () => appView && appView.webContents.toggleDevTools() }
    ] },
    { label: 'WhatsApp', submenu: [
      { label: 'Показать или скрыть панель', accelerator: 'CmdOrCtrl+Shift+W', click: () => setMode(mode === 'panel' ? 'closed' : 'panel') },
      { label: 'Открепить в отдельное окно', click: () => setMode('window') },
      { label: 'Вернуть в панель', click: () => setMode('panel') },
      { type: 'separator' },
      { label: 'Обновить WhatsApp', click: () => { ensureWa(); waView.webContents.loadURL(WA_HOME); } },
      { label: 'Выйти из WhatsApp на этом компьютере…', click: waLogout }
    ] },
    { label: 'Справка', submenu: [
      { label: 'Проверить обновления', click: () => checkUpdate(true) },
      { label: 'Открыть сайт в браузере', click: () => shell.openExternal(SITE) },
      { label: 'О программе', click: () => dialog.showMessageBox(win, { type: 'info', title: 'О программе', message: 'График смен · Запись · Обращения', detail: 'Версия программы ' + VERSION + '\nОболочка Electron ' + process.versions.electron + '\n\nИнтерфейс и данные берутся с сайта:\n' + SITE + '\nОбновления приходят сами — достаточно перезапустить программу или нажать F5.\n\nWhatsApp: панель справа (Ctrl+Shift+W) или отдельное окно.' }) }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}


/* ---------- обновление программы ----------
   На сайте лежит desktop/version.json с номером последней версии и списком файлов (desktop/app/...).
   Если версия новее — спрашиваем, скачиваем файлы в %APPDATA%\ApexService\update\<версия>, проверяем контрольные суммы
   и перезапускаем программу. Сайт (график, запись, обращения) обновляется отдельно и сам — это только оболочка. */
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
    dialog.showMessageBox(win, { type: 'error', title: 'Обновление', message: 'Не удалось обновить программу', detail: e.message + '\n\nПрограмма продолжит работать в текущей версии. Попробуйте позже: меню (Alt) → Справка → «Проверить обновления».' });
  } finally { updBusy = false; }
}

async function installUpdate(m) {
  const files = Array.isArray(m.files) ? m.files : [];
  if (!files.some(f => f.name === 'main.js')) throw new Error('В описании обновления нет main.js');
  const root = updRoot(), tmp = path.join(root, m.version + '.tmp'), dst = path.join(root, m.version);
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  for (const f of files) {
    if (!/^[\w.-]+$/.test(f.name)) throw new Error('Недопустимое имя файла: ' + f.name);
    const buf = await getBuf(FILES_URL + f.name);
    const sum = crypto.createHash('sha256').update(buf).digest('hex');
    if (f.sha256 && sum !== String(f.sha256).toLowerCase()) throw new Error('Файл ' + f.name + ' скачался с ошибкой (не совпала контрольная сумма). Возможно, на сайт загружены не все файлы обновления.');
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
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['clipboard-read', 'clipboard-sanitized-write', 'fullscreen'].includes(perm)));
  buildMenu();
  createWindow();
});
app.on('window-all-closed', () => app.quit());
