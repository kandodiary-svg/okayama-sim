'use strict';
/* ゲームのページに渡す窓口。ここに並べた関数だけが使え、ipcRenderer そのものや Node の機能は渡さない */
const { contextBridge, ipcRenderer } = require('electron');

const call = (channel) => (arg) => ipcRenderer.invoke(channel, arg);

contextBridge.exposeInMainWorld('okaDesktop', {
  boot: ipcRenderer.sendSync('oka:boot'),
  save: {
    put: call('oka:save-put'),
    putNow: (data) => ipcRenderer.sendSync('oka:save-put-sync', data),
    applied: () => ipcRenderer.sendSync('oka:save-applied'),
    backups: () => ipcRenderer.invoke('oka:save-backups'),
    backup: () => ipcRenderer.invoke('oka:save-backup'),
    restore: call('oka:save-restore'),
    exportFile: () => ipcRenderer.invoke('oka:save-export'),
    importFile: () => ipcRenderer.invoke('oka:save-import'),
  },
  win: {
    get: () => ipcRenderer.invoke('oka:win-get'),
    set: call('oka:win-set'),
    quit: () => ipcRenderer.invoke('oka:quit'),
  },
  perf: () => ipcRenderer.invoke('oka:perf'),
  perfLog: call('oka:perf-log'),
  models: () => ipcRenderer.invoke('oka:models'),
  openFolder: call('oka:open-folder'),
  update: {
    state: () => ipcRenderer.invoke('oka:update-state'),
    check: () => ipcRenderer.invoke('oka:update-check'),
    download: () => ipcRenderer.invoke('oka:update-download'),
    install: () => ipcRenderer.invoke('oka:update-install'),
    onChange: (fn) => { ipcRenderer.on('oka:update', (_event, state) => fn(state)); },
  },
});
