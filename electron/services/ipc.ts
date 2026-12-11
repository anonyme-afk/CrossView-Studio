import { BrowserWindow, dialog, ipcMain, shell } from 'electron';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type {
  AndroidDevice,
  AndroidFrame,
  FileNode,
  LogLine,
  PreviewStatus,
  ProjectInfo,
  SwipePoint,
  ToolchainStatus,
  WatcherEvent,
} from '../shared/types';
import { bindLogWindow, log } from './logger';
import {
  createEntry,
  detectProject,
  readTextFile,
  readTree,
  removeEntry,
  renameEntry,
  writeTextFile,
} from './filesystem';
import {
  bindAndroidWindow,
  bootEmulator,
  getAndroidToolchain,
  launchAndroidApp,
  listAvds,
  listDevices,
  rotateAndroid,
  screenshotAndroid,
  setGps,
  shutdownEmulator,
  startFramePolling,
  stopFramePolling,
  swipeAndroid,
  tapAndroid,
} from './android';
import { previewStatus, startPreview, stopPreview } from './preview';
import { bindActionsWindow, captureReply, openProject } from './actions';
import { agentInfo } from './agentServer';
import { bindWatcherWindow, startWatching, stopWatching } from './watcher';

// Central IPC registration: every channel exposed in preload.ts is handled here.

export function registerIpcHandlers(getWindow: () => BrowserWindow | null) {
  // The opened project root guards every destructive file operation.
  let currentRoot: string | null = null;

  bindLogWindow(getWindow);
  bindAndroidWindow(getWindow);
  bindWatcherWindow(getWindow);
  bindActionsWindow(getWindow);

  // ---- workspace ----
  ipcMain.handle('workspace:openFolder', async () => {
    const win = getWindow();
    if (!win) return { canceled: true };
    const result = await dialog.showOpenDialog(win, {
      title: 'Ouvrir un dossier de projet mobile',
      properties: ['openDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) return { canceled: true };
    const root = result.filePaths[0];
    currentRoot = root;
    await openProject(root);
    return { canceled: false, root };
  });

  ipcMain.handle('workspace:tree', (_e, root: string) => readTree(root) as Promise<FileNode>);
  ipcMain.handle('workspace:readFile', (_e, file: string) => readTextFile(file));
  ipcMain.handle('workspace:writeFile', async (_e, file: string, content: string) => {
    const ok = await writeTextFile(file, content);
    if (ok) log('system', `Sauvegardé : ${path.basename(file)}`);
    return ok;
  });
  ipcMain.handle('workspace:create', (_e, parent: string, name: string, kind: 'file' | 'directory') =>
    createEntry(parent, name, kind),
  );
  ipcMain.handle('workspace:rename', (_e, target: string, newName: string) =>
    renameEntry(currentRoot ?? path.dirname(target), target, newName),
  );
  ipcMain.handle('workspace:remove', (_e, target: string) => {
    if (!currentRoot) return { ok: false, error: 'Aucun projet ouvert' };
    return removeEntry(currentRoot, target);
  });
  ipcMain.handle('workspace:detect', (_e, root: string) => detectProject(root) as Promise<ProjectInfo>);

  // ---- android ----
  ipcMain.handle('android:toolchain', () => getAndroidToolchain() as ToolchainStatus);
  ipcMain.handle('android:avds', () => listAvds());
  ipcMain.handle('android:devices', () => listDevices() as Promise<AndroidDevice[]>);
  ipcMain.handle('android:boot', async (_e, avd: string) => {
    const res = await bootEmulator(avd);
    if (res.ok) startFramePolling(600);
    return res;
  });
  ipcMain.handle('android:shutdown', async (_e, avd?: string) => shutdownEmulator(avd));
  ipcMain.handle('android:launchApp', (_e, root: string, device?: string) =>
    launchAndroidApp(root, device),
  );
  ipcMain.handle('android:tap', (_e, x: number, y: number, w: number, h: number, device?: string) =>
    tapAndroid(x, y, w, h, device),
  );
  ipcMain.handle('android:swipe', (_e, start: SwipePoint, end: SwipePoint, device?: string) =>
    swipeAndroid(start, end, device),
  );
  ipcMain.handle('android:setGps', (_e, lat: number, lng: number, device?: string) =>
    setGps(lat, lng, device),
  );
  ipcMain.handle('android:rotate', (_e, landscape: boolean, device?: string) =>
    rotateAndroid(landscape, device),
  );
  ipcMain.handle('android:screenshot', (_e, device?: string) =>
    screenshotAndroid(device) as Promise<AndroidFrame | null>,
  );

  // ---- preview ----
  ipcMain.handle('preview:start', (_e, root: string, kind: string) =>
    startPreview(root, kind as ProjectInfo['kind']) as Promise<PreviewStatus>,
  );
  ipcMain.handle('preview:stop', () => stopPreview() as Promise<PreviewStatus>);
  ipcMain.handle('preview:status', () => previewStatus() as PreviewStatus);
  ipcMain.handle('preview:openExternal', async (_e, url: string) => {
    await shell.openExternal(url);
    return true;
  });

  // ---- watcher ----
  ipcMain.handle('watcher:start', (_e, root: string) => startWatching(root));
  ipcMain.handle('watcher:stop', () => stopWatching());

  // ---- logs ----
  ipcMain.handle('logs:write', (_e, source: LogLine['source'], text: string) => {
    log(source, text);
    return true;
  });

  // ---- dialog ----
  ipcMain.handle('screenshot:save', async (_e, target: string, base64Png: string) => {
    try {
      await fsp.writeFile(target, Buffer.from(base64Png, 'base64'));
      log('system', `Capture enregistrée : ${target}`);
      return true;
    } catch (error) {
      log('system', `Capture échouée : ${(error as Error).message}`, 'stderr');
      return false;
    }
  });

  ipcMain.handle('dialog:saveFile', async (_e, defaultName: string) => {
    const win = getWindow();
    const options = {
      defaultPath: defaultName,
      filters: [{ name: 'PNG', extensions: ['png'] }],
    };
    const result = win
      ? await dialog.showSaveDialog(win, options)
      : await dialog.showSaveDialog(options);
    return result.canceled ? null : result.filePath;
  });

  // ---- window controls ----
  ipcMain.handle('window:minimize', () => getWindow()?.minimize());
  ipcMain.handle('window:toggleMaximize', () => {
    const win = getWindow();
    if (!win) return false;
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
    return win.isMaximized();
  });
  ipcMain.handle('window:close', () => getWindow()?.close());
  // The renderer answers the screenshot request with the preview panel bounds.
  ipcMain.on('agent:capture-reply', (_e, payload: { id: number; rect: { x: number; y: number; width: number; height: number } | null }) => {
    captureReply(payload.id, payload.rect);
  });
  ipcMain.handle('agent:info', () => agentInfo());
  ipcMain.handle('window:isMaximized', () => getWindow()?.isMaximized() ?? false);
  ipcMain.handle('window:confirmClose', async (_e, detail: string) => {
    const win = getWindow();
    if (!win) return true;
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning',
      buttons: ['Annuler', 'Fermer'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
      message: 'Fermer CrossView Studio ?',
      detail,
    });
    return response === 1;
  });
}

/** Exported for tests / future integrations that need a detached process. */
export function spawnDetached(cmd: string, args: string[], cwd?: string) {
  return spawn(cmd, args, { cwd, detached: true, stdio: 'ignore' }).unref();
}

export type { WatcherEvent };
