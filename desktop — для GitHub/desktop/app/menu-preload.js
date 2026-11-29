'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mn', {
  send: (cmd) => ipcRenderer.send('menu', cmd),
  on: (cb) => ipcRenderer.on('menu-state', (e, m) => { try { cb(m); } catch (x) {} })
});
