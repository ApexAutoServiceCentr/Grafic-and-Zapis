'use strict';
/* Программа Apex Auto Service для ПК: окно с сайтом (график смен, обращения, запись на сервис) + вкладка WhatsApp.
   Интерфейс берётся с сайта на GitHub Pages и обновляется сам. Данные и синхронизация — те же, что на сайте.
   Вкладка WhatsApp: сайт сообщает, где на экране область для WhatsApp, программа кладёт туда WhatsApp Web. */
const { app, BaseWindow, WebContentsView, Menu, shell, dialog, session, ipcMain, net, nativeTheme } = require('electron');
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
function isLocal(url) { return url.startsWith('file:'); }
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
let dark = true;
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
  wc.on('did-finish-load', () => { waCssKey = null; waCssText = ''; if (/web\.whatsapp\.com/.test(wc.getURL())) { toApp({ status: 'WhatsApp' }); waStyleLoop(); } });
  wc.loadURL(WA_HOME);
}
/* ---------- оформление WhatsApp под программу ----------
   WhatsApp задаёт цвета через CSS-переменные. Читаем их со страницы и перекрашиваем: зелёные — в наш синий,
   зеленовато-серые фоны — в наши нейтральные серые. Имена переменных берём со страницы, поэтому после обновлений
   WhatsApp перекраска в основном продолжает работать; если что-то не перекрасилось — останется как в WhatsApp.
   Выключается в меню: WhatsApp → «Оформление как в программе». */
let waCssKey = null, waCssText = '', waTimer = null;
function waScan() {
  /* выполняется внутри страницы WhatsApp, возвращает готовый CSS */
  var cv = document.createElement('canvas').getContext('2d'), seen = {}, rules = {};
  function norm(v) { try { cv.fillStyle = '#000'; cv.fillStyle = v; return cv.fillStyle; } catch (e) { return null; } }
  function rgb(c) { var m; if (c[0] === '#') return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16), 1]; m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return null; var p = m[1].split(',').map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
  function hsl(r, g, b) { r /= 255; g /= 255; b /= 255; var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2; if (mx !== mn) { var d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
  function out(h, s, l, a) { return 'hsla(' + Math.round(h) + ',' + Math.round(s * 100) + '%,' + Math.round(l * 100) + '%,' + (+a.toFixed(3)) + ')'; }
  function map(v) {
    var c = norm(v); if (!c) return null; var p = rgb(c); if (!p) return null; var q = hsl(p[0], p[1], p[2]), h = q[0], s = q[1], l = q[2];
    if (s < 0.04) return null;                                   /* чистые серые/белые не трогаем */
    if (h >= 85 && h <= 180 && s >= 0.3) {                       /* зелёные WhatsApp → синий программы */
      if (l > 0.25 && l < 0.6) l = Math.max(l, 0.52);
      return out(220, Math.min(s, 0.85), l, p[3]);
    }
    if (s < 0.45) return out(220, Math.min(s, 0.13), l, p[3]);   /* зеленовато-серые фоны → нейтральные */
    return null;
  }
  /* стили WhatsApp лежат на другом сервере и напрямую не читаются, поэтому берём вычисленные значения переменных с верхних элементов */
  var els = [['html', document.documentElement], ['body', document.body], ['#app', document.getElementById('app')], ['#app > div', document.querySelector('#app > div')]];
  els.forEach(function (pair) {
    var el = pair[1]; if (!el) return; var cs = getComputedStyle(el);
    for (var j = 0; j < cs.length; j++) {
      var n = cs[j]; if (n.indexOf('--') !== 0 || seen[pair[0] + n]) continue; seen[pair[0] + n] = 1;
      var m = map(cs.getPropertyValue(n).trim()); if (!m) continue;
      (rules[pair[0]] = rules[pair[0]] || []).push(n + ':' + m + ' !important');
    }
  });
  var css = Object.keys(rules).map(function (sel) { return sel + '{' + rules[sel].join(';') + '}'; }).join('\n');
  return css + '\n[data-testid="intro-md-beta-logo-dark"],[data-testid="intro-md-beta-logo-light"]{display:none!important}';
}
async function waTheme(fresh) {
  if (!waView) return;
  const wc = waView.webContents;
  if (!/^https:\/\/web\.whatsapp\.com\//.test(wc.getURL())) return;
  try {
    /* при смене темы сначала снимаем свою перекраску, чтобы прочитать настоящие цвета новой темы */
    if (fresh && waCssKey) { await wc.removeInsertedCSS(waCssKey).catch(() => {}); waCssKey = null; waCssText = ''; }
    const css = ST.waStyle === false ? '' : await wc.executeJavaScript('(' + waScan.toString() + ')()', true);
    if (css === waCssText) return;
    if (waCssKey) { await wc.removeInsertedCSS(waCssKey).catch(() => {}); waCssKey = null; }
    waCssText = css;
    if (css) waCssKey = await wc.insertCSS(css, { cssOrigin: 'author' });
  } catch (e) {}
}
/* WhatsApp догружает стили частями — первые минуты перепроверяем чаще */
function waStyleLoop() { clearInterval(waTimer); let n = 0; waTimer = setInterval(() => { waTheme(n < 6); if (++n === 24) { clearInterval(waTimer); waTimer = setInterval(() => waTheme(false), 60000); } }, 5000); waTheme(true); }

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

  win.on('resize', () => { layout(); saveSoon(); });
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
  setTimeout(() => waTheme(true), 600);
}
nativeTheme.on('updated', () => { if (win) applyTheme(); });
ipcMain.on('title', (e, cmd) => {
  if (!titleView || e.sender !== titleView.webContents) return;
  if (cmd === 'menu') { const m = Menu.getApplicationMenu(); if (m) m.popup({ window: win, x: 8, y: TITLE_H }); }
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
  if (c && i.shift && k === 'i') return () => appView.webContents.toggleDevTools();
  return null;
}
function zoomBy(d) { const w = appView.webContents; w.setZoomFactor(d === 0 ? 1 : Math.max(0.5, Math.min(3, w.getZoomFactor() + d))); setTimeout(() => { placeWa(); saveState(); }, 50); }

async function waLogout() {
  const r = await dialog.showMessageBox(win, { type: 'question', buttons: ['Выйти', 'Отмена'], defaultId: 1, cancelId: 1, title: 'WhatsApp', message: 'Выйти из WhatsApp на этом компьютере?', detail: 'Чтобы снова пользоваться WhatsApp здесь, нужно будет ещё раз отсканировать QR-код телефоном.' });
  if (r.response !== 0) return;
  await session.fromPartition(WA_PART).clearStorageData();
  if (waView) waView.webContents.loadURL(WA_HOME);
}

function buildMenu() {
  const reload = () => appView && appView.webContents.reload();
  const zoom = zoomBy;
  const tpl = [
    { label: 'Вид', submenu: [
      { label: 'Обновить', accelerator: 'F5', click: reload },
      { label: 'Обновить', accelerator: 'CmdOrCtrl+R', visible: false, acceleratorWorksWhenHidden: true, click: reload },
      { label: 'Обновить полностью (сбросить кэш)', accelerator: 'CmdOrCtrl+Shift+R', click: () => appView && appView.webContents.reloadIgnoringCache() },
      { label: 'На главную', click: () => appView && appView.webContents.loadURL(SITE) },
      { type: 'separator' },
      { label: 'Крупнее', accelerator: 'CmdOrCtrl+=', click: () => zoom(0.1) },
      { label: 'Крупнее', accelerator: 'CmdOrCtrl+Plus', visible: false, acceleratorWorksWhenHidden: true, click: () => zoom(0.1) },
      { label: 'Мельче', accelerator: 'CmdOrCtrl+-', click: () => zoom(-0.1) },
      { label: 'Обычный размер', accelerator: 'CmdOrCtrl+0', click: () => zoom(0) },
      { type: 'separator' },
      { label: 'Во весь экран', accelerator: 'F11', click: () => win && win.setFullScreen(!win.isFullScreen()) },
      { type: 'separator' },
      { label: 'Инструменты разработчика', accelerator: 'CmdOrCtrl+Shift+I', click: () => appView && appView.webContents.toggleDevTools() }
    ] },
    { label: 'WhatsApp', submenu: [
      { label: 'Обновить WhatsApp', click: () => { ensureWa(); waView.webContents.loadURL(WA_HOME); } },
      { label: 'Оформление как в программе', type: 'checkbox', checked: ST.waStyle !== false, click: (it) => { ST.waStyle = it.checked; saveState(); waCssText = '__'; waTheme(); } },
      { label: 'Выйти из WhatsApp на этом компьютере…', click: waLogout }
    ] },
    { label: 'Справка', submenu: [
      { label: 'Проверить обновления', click: () => checkUpdate(true) },
      { label: 'Открыть сайт в браузере', click: () => shell.openExternal(SITE) },
      { label: 'О программе', click: () => dialog.showMessageBox(win, { type: 'info', title: 'О программе', message: APP_NAME, detail: 'График смен · Обращения · Запись на сервис · WhatsApp\n\nВерсия программы ' + VERSION + '\nОболочка Electron ' + process.versions.electron + '\n\nИнтерфейс и данные берутся с сайта:\n' + SITE }) }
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
    dialog.showMessageBox(win, { type: 'error', title: 'Обновление', message: 'Не удалось обновить программу', detail: e.message + '\n\nПрограмма продолжит работать в текущей версии. Попробуйте позже: меню ☰ → Справка → «Проверить обновления».' });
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
  loadState();
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['clipboard-read', 'clipboard-sanitized-write', 'fullscreen'].includes(perm)));
  buildMenu();
  createWindow();
});
app.on('window-all-closed', () => app.quit());
