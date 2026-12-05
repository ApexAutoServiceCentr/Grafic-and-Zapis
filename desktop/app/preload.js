'use strict';
/* сайт узнаёт, что открыт в программе для ПК, и управляет вкладкой WhatsApp */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('apexDesktop', {
  isDesktop: true,
  electron: process.versions.electron,
  wa: {
    enable: () => ipcRenderer.send('wa', 'enable'),
    show: (r) => ipcRenderer.send('wa', 'show', r && { x: +r.x || 0, y: +r.y || 0, width: +r.width || 0, height: +r.height || 0 }),
    hide: () => ipcRenderer.send('wa', 'hide'),
    reload: () => ipcRenderer.send('wa', 'reload')
  },
  notify: (title, body, id) => ipcRenderer.send('notify', { title: String(title || ''), body: String(body || ''), id: String(id || '') }),
  theme: (t) => ipcRenderer.send('theme', t === 'dark' || t === 'light' ? t : ''),
  user: (u) => ipcRenderer.send('user', { role: String(u && u.role || ''), wa: !!(u && u.wa) }),
  /* ключ данных — в защищённом хранилище Windows (см. main.js) */
  keyStore: {
    get: () => ipcRenderer.invoke('key', 'get'),
    set: (v) => ipcRenderer.invoke('key', 'set', String(v)),
    del: () => ipcRenderer.invoke('key', 'del')
  },
  onWa: (cb) => ipcRenderer.on('wa-msg', (e, m) => { try { cb(m); } catch (x) {} })
});
