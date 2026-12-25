const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  downloadImage: (url, defaultFolder, defaultFilename) =>
    ipcRenderer.invoke('download-image', { url, defaultFolder, defaultFilename }),
  isElectron: true,
});
