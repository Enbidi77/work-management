import { contextBridge, ipcRenderer } from 'electron'
import type { Bridge } from '../shared/model'
const api: Bridge = {
  load: () => ipcRenderer.invoke('load'),
  run: (a) => ipcRenderer.invoke('run', a),
  pick: (t) => ipcRenderer.invoke('pick', t),
  search: (q) => ipcRenderer.invoke('search', q),
  listen(fn) {
    const callback = () => fn()
    ipcRenderer.on('changed', callback)
    return () => {
      ipcRenderer.removeListener('changed', callback)
    }
  },
}
contextBridge.exposeInMainWorld('desk', api)
