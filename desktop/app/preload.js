'use strict';
/* сайт может узнать, что открыт в программе для ПК (пригодится для связи с 1С) */
const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('apexDesktop', { isDesktop: true, electron: process.versions.electron });
