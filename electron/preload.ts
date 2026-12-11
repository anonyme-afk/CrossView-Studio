import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

// Narrow, typed bridge. The renderer never gets Node access directly.
function on<T>(channel: string, cb: (payload: T) => void) {
  const listener = (_event: IpcRendererEvent, payload: T) => cb(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

const invoke = <T>(channel: string, ...args: unknown[]) =>
  ipcRenderer.invoke(channel, ...args) as Promise<T>;

const crossView = {
  appVersion: () => ipcRenderer.sendSync('app:version') as string,

  workspace: {
    openFolder: () => invoke<{ canceled: boolean; root?: string }>('workspace:openFolder'),
    tree: (root: string) => invoke<unknown>('workspace:tree', root),
    readFile: (filePath: string) => invoke<string | null>('workspace:readFile', filePath),
    writeFile: (filePath: string, content: string) =>
      invoke<boolean>('workspace:writeFile', filePath, content),
    create: (parent: string, name: string, kind: 'file' | 'directory') =>
      invoke<unknown>('workspace:create', parent, name, kind),
    rename: (target: string, newName: string) => invoke<unknown>('workspace:rename', target, newName),
    remove: (target: string) => invoke<unknown>('workspace:remove', target),
    detectProject: (root: string) => invoke<unknown>('workspace:detect', root),
  },

  android: {
    toolchain: () => invoke<unknown>('android:toolchain'),
    avds: () => invoke<unknown>('android:avds'),
    devices: () => invoke<unknown>('android:devices'),
    boot: (avd: string) => invoke<unknown>('android:boot', avd),
    shutdown: (avd: string) => invoke<unknown>('android:shutdown', avd),
    launchApp: (root: string, deviceId?: string) =>
      invoke<unknown>('android:launchApp', root, deviceId),
    tap: (x: number, y: number, width: number, height: number, deviceId?: string) =>
      invoke<unknown>('android:tap', x, y, width, height, deviceId),
    swipe: (start: unknown, end: unknown, deviceId?: string) =>
      invoke<unknown>('android:swipe', start, end, deviceId),
    setGps: (lat: number, lng: number, deviceId?: string) =>
      invoke<unknown>('android:setGps', lat, lng, deviceId),
    rotate: (landscape: boolean, deviceId?: string) =>
      invoke<unknown>('android:rotate', landscape, deviceId),
    screenshot: (deviceId?: string) => invoke<unknown>('android:screenshot', deviceId),
    onFrame: (cb: (frame: unknown) => void) => on('android:frame', cb),
  },

  preview: {
    start: (root: string, kind: string) => invoke<unknown>('preview:start', root, kind),
    stop: () => invoke<unknown>('preview:stop'),
    status: () => invoke<unknown>('preview:status'),
    openExternal: (url: string) => invoke<boolean>('preview:openExternal', url),
  },

  watcher: {
    start: (root: string) => invoke<unknown>('watcher:start', root),
    stop: () => invoke<unknown>('watcher:stop'),
    onChanged: (cb: (payload: unknown) => void) => on('watcher:changed', cb),
  },

  logs: {
    write: (source: string, text: string) => invoke<boolean>('logs:write', source, text),
    onLine: (cb: (line: unknown) => void) => on('logs:line', cb),
  },

  dialog: {
    saveFile: (defaultName: string) => invoke<string | null>('dialog:saveFile', defaultName),
  },

  app: {
    onOpen: (cb: (payload: unknown) => void) => on('app:open', cb),
  },

  agent: {
    info: () => invoke<{ url: string; token: string } | null>('agent:info'),
    onProject: (cb: (payload: { root: string }) => void) => on('agent:project', cb),
    onFile: (cb: (payload: { path: string; content: string }) => void) => on('agent:file', cb),
    onFileSaved: (cb: (payload: { path: string }) => void) => on('agent:file-saved', cb),
    onPreview: (cb: (payload: { url: string | null; running: boolean }) => void) => on('agent:preview', cb),
    onReload: (cb: (payload: { ts: number }) => void) => on('agent:reload', cb),
    onGps: (cb: (payload: { lat: number; lng: number }) => void) => on('agent:gps', cb),
    onRotate: (cb: (payload: { landscape: boolean }) => void) => on('agent:rotate', cb),
    onCaptureRequest: (cb: (payload: { id: number }) => void) => on('agent:capture', cb),
    captureReply: (id: number, rect: { x: number; y: number; width: number; height: number } | null) =>
      ipcRenderer.send('agent:capture-reply', { id, rect }),
  },

  screenshot: {
    save: (target: string, base64Png: string) =>
      invoke<boolean>('screenshot:save', target, base64Png),
  },

  window: {
    minimize: () => invoke<void>('window:minimize'),
    toggleMaximize: () => invoke<boolean>('window:toggleMaximize'),
    close: () => invoke<void>('window:close'),
    isMaximized: () => invoke<boolean>('window:isMaximized'),
    confirmClose: (detail: string) => invoke<boolean>('window:confirmClose', detail),
  },
};

contextBridge.exposeInMainWorld('crossView', crossView);

export type CrossViewBridge = typeof crossView;
