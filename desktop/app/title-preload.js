'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('tb', {
  send: (cmd) => ipcRenderer.send('title', cmd),
  on: (cb) => ipcRenderer.on('title-msg', (e, m) => { try { cb(m); } catch (x) {} })
});
