const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('TfarajDesktop', {
  isWindowsApp: () => true,
  setAdBlockEnabled: (enabled) => ipcRenderer.send('tfaraj:set-adblock', Boolean(enabled)),
  toggleFullscreen: () => ipcRenderer.send('tfaraj:toggle-fullscreen')
});
