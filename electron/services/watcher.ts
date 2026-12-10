import path from 'node:path';
import chokidar, { type FSWatcher } from 'chokidar';
import { BrowserWindow } from 'electron';
import type { WatcherEvent } from '../shared/types';
import { log } from './logger';

// File watcher feeding both hot-reload previews. Debounced so a single
// Ctrl+S triggers exactly one reload cycle.

let watcher: FSWatcher | null = null;
let root: string | null = null;
let windowRef: () => BrowserWindow | null = () => null;
let pending: Map<string, WatcherEvent> = new Map();
let timer: NodeJS.Timeout | null = null;

export function bindWatcherWindow(getWindow: () => BrowserWindow | null) {
  windowRef = getWindow;
}

export async function startWatching(projectRoot: string): Promise<{ ok: boolean; root: string }> {
  await stopWatching();
  root = projectRoot;
  watcher = chokidar.watch(projectRoot, {
    ignored: [
      /(^|[/\\])\../,
      /node_modules/,
      /[/\\]build[/\\]/,
      /[/\\]\.dart_tool[/\\]/,
      /[/\\]dist[/\\]/,
      /[/\\]\.expo[/\\]/,
      /\.g\.dart$/,
    ],
    ignoreInitial: true,
    persistent: true,
    awaitWriteFinish: { stabilityThreshold: 120, pollInterval: 40 },
  });

  const push = (event: WatcherEvent['event'], full: string) => {
    const rel = path.relative(projectRoot, full);
    pending.set(full, { event, path: full, rel, ext: path.extname(full).toLowerCase() });
  };

  watcher.on('add', (p) => push('add', p));
  watcher.on('change', (p) => push('change', p));
  watcher.on('unlink', (p) => push('unlink', p));

  // Debounce burst events into a single reload notification.
  const flushLoop = setInterval(() => {
    if (pending.size === 0) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      const win = windowRef();
      const events = [...pending.values()];
      pending = new Map();
      if (win && !win.isDestroyed()) win.webContents.send('watcher:changed', events);
      log('watcher', `${events.length} fichier(s) modifié(s) → hot reload`);
    }, 220);
  }, 260);
  watcher.on('close', () => clearInterval(flushLoop));

  log('watcher', `Surveillance de ${projectRoot}`);
  return { ok: true, root: projectRoot };
}

export async function stopWatching(): Promise<{ ok: boolean }> {
  if (watcher) {
    await watcher.close();
    watcher = null;
  }
  root = null;
  pending = new Map();
  if (timer) clearTimeout(timer);
  timer = null;
  return { ok: true };
}
