'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ui', {
  send: (cmd, arg) => ipcRenderer.send('ui', cmd, arg),
  on: (ch, cb) => ipcRenderer.on(ch, (e, v) => cb(v))
});
