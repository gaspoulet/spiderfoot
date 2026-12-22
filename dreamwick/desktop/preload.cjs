const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  read: (key) => ipcRenderer.sendSync('read', key),
  write: (key, text) => ipcRenderer.send('write', key, text),
  quit: () => ipcRenderer.send('quit'),
  setFullscreen: (on) => ipcRenderer.send('fullscreen', on),
  onFullscreen: (fn) => ipcRenderer.on('fullscreen', (_, on) => fn(on)),
});
