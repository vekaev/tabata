import { contextBridge, ipcRenderer } from 'electron'

// A narrow bridge: the renderer learns it runs inside Electron (so it can
// switch to hash-history routing), is told when a routine link was opened, and
// can ask for a finished routine's link to be opened. Nothing else crosses
// over, and nodeIntegration stays off.
contextBridge.exposeInMainWorld('electron', {
  isElectron: true,
  platform: process.platform,
  onOpenRoutine: (handler: (json: string, start: boolean) => void) => {
    ipcRenderer.on('open-routine', (_event, json: string, start: boolean) => handler(json, start))
    // Ask for a link that arrived before this page was ready.
    void ipcRenderer.invoke('routine:pending')
  },
  openDoneUrl: (url: string): Promise<void> => ipcRenderer.invoke('done:open', url),
})
