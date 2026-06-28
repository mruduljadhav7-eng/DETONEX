import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("detonex", {
  getVersion: (): Promise<string> => ipcRenderer.invoke("app:getVersion"),
  getEdition: (): Promise<string> => ipcRenderer.invoke("app:getEdition"),
  getModel:   (): Promise<string> => ipcRenderer.invoke("app:getModel"),
  getApiPort: (): Promise<number> => ipcRenderer.invoke("app:getApiPort"),
});

// Make the API base URL available so the renderer can resolve API calls
ipcRenderer.invoke("app:getApiPort").then((port: number) => {
  (window as Window & { DETONEX_API_BASE?: string }).DETONEX_API_BASE =
    `http://localhost:${port}`;
}).catch(() => {
  // dev: no-op, Vite proxy handles it
});
