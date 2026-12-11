import fs from 'node:fs';
import path from 'node:path';
import { BrowserWindow } from 'electron';
import { session } from './session';
import {
  createEntry,
  detectProject,
  readTextFile,
  readTree,
  removeEntry,
  renameEntry,
  writeTextFile,
} from './filesystem';
import { startPreview, stopPreview } from './preview';
import { startWatching } from './watcher';
import {
  bootEmulator,
  launchAndroidApp,
  startFramePolling,
  listAvds,
  listDevices,
  rotateAndroid,
  setGps,
  swipeAndroid,
  tapAndroid,
} from './android';
import type { SwipePoint } from '../shared/types';

// Actions shared by the IPC layer, the agent HTTP server and the CLI.
// Every function updates the shared session so all clients stay in sync.

let windowRef: () => BrowserWindow | null = () => null;
export function bindActionsWindow(getWindow: () => BrowserWindow | null) {
  windowRef = getWindow;
}

function broadcast(channel: string, payload: unknown) {
  const win = windowRef();
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

export async function openProject(root: string) {
  const info = await detectProject(root);
  session.reset();
  session.root = root;
  session.project = { name: info.name, kind: info.kind, detail: info.detail };
  await startWatching(root);
  session.pushLog('system', `Projet ouvert : ${root}`);
  session.emitEvent({ type: 'project:opened', root, kind: info.kind });
  broadcast('agent:project', { root });
  return info;
}

export async function openFile(filePath: string) {
  const content = await readTextFile(filePath);
  if (content === null) throw new Error(`Fichier non lisible : ${filePath}`);
  const file = { path: filePath, name: path.basename(filePath), content, dirty: false };
  session.files.set(filePath, file);
  session.activePath = filePath;
  session.emitEvent({ type: 'file:opened', path: filePath });
  broadcast('agent:file', { path: filePath, content });
  return { path: filePath, name: file.name, content };
}

export async function saveFile(filePath: string, content?: string) {
  const file = session.files.get(filePath);
  const text = content ?? file?.content;
  if (text === undefined) throw new Error(`Fichier non ouvert : ${filePath}`);
  const ok = await writeTextFile(filePath, text);
  if (!ok) throw new Error(`Écriture impossible : ${filePath}`);
  if (file) {
    file.content = text;
    file.dirty = false;
  }
  session.pushLog('system', `Fichier sauvegardé : ${path.basename(filePath)}`);
  session.emitEvent({ type: 'file:saved', path: filePath });
  broadcast('agent:file-saved', { path: filePath });
  return { ok, path: filePath };
}

export async function closeFile(filePath: string) {
  session.files.delete(filePath);
  if (session.activePath === filePath) {
    session.activePath = [...session.files.keys()].pop() ?? null;
  }
  session.emitEvent({ type: 'file:closed', path: filePath });
  return { ok: true };
}

export async function previewStart() {
  if (!session.root || !session.project) throw new Error('Aucun projet ouvert');
  const status = await startPreview(session.root, session.project.kind as never);
  session.previewUrl = status.url;
  session.emitEvent({ type: 'preview:started', url: status.url });
  broadcast('agent:preview', { url: status.url, running: status.running });
  return status;
}

export async function previewStop() {
  const status = await stopPreview();
  session.previewUrl = null;
  session.emitEvent({ type: 'preview:stopped' });
  broadcast('agent:preview', { url: null, running: false });
  return status;
}

export async function buildProject() {
  if (!session.root) throw new Error('Aucun projet ouvert');
  const info = session.project;
  if (!info) throw new Error('Aucun projet ouvert');
  session.pushLog('system', `Build demandée (${info.kind})`);
  const status = await previewStart();
  return { preview: status, android: await launchAndroidApp(session.root).catch(() => null) };
}

export function reloadPreview() {
  session.pushLog('system', 'Hot reload demandé');
  broadcast('agent:reload', { ts: Date.now() });
  return { ok: true };
}

export function tree() {
  if (!session.root) throw new Error('Aucun projet ouvert');
  return readTree(session.root);
}

export function createFile(parent: string, name: string, kind: 'file' | 'directory') {
  const result = createEntry(parent, name, kind);
  broadcast('agent:tree', { parent });
  return result;
}

export function renamePath(target: string, newName: string) {
  if (!session.root) throw new Error('Aucun projet ouvert');
  return renameEntry(session.root, target, newName);
}

export function removePath(target: string) {
  if (!session.root) throw new Error('Aucun projet ouvert');
  return removeEntry(session.root, target);
}

export async function avds() {
  return listAvds();
}

export async function devices() {
  return listDevices();
}

export async function bootAvd(avd: string) {
  const result = await bootEmulator(avd);
  if (result.ok) startFramePolling(600);
  return result;
}

export async function tap(x: number, y: number, width: number, height: number) {
  return tapAndroid(x, y, width, height);
}

export async function swipe(start: SwipePoint, end: SwipePoint) {
  return swipeAndroid(start, end);
}

export async function gps(lat: number, lng: number) {
  broadcast('agent:gps', { lat, lng });
  return setGps(lat, lng);
}

export async function rotate(landscape: boolean) {
  broadcast('agent:rotate', { landscape });
  return rotateAndroid(landscape);
}

// ---- screenshot of the preview area ----
// The renderer reports the preview panel bounds, then the main process
// captures exactly that region of the window (iframe content included).

interface PendingCapture {
  resolve: (rect: { x: number; y: number; width: number; height: number } | null) => void;
}
const pendingCaptures = new Map<number, PendingCapture>();
let captureCounter = 0;

export function captureReply(id: number, rect: { x: number; y: number; width: number; height: number } | null) {
  pendingCaptures.get(id)?.resolve(rect);
  pendingCaptures.delete(id);
}

function requestRect(timeoutMs = 2500): Promise<{ x: number; y: number; width: number; height: number } | null> {
  const win = windowRef();
  if (!win || win.isDestroyed()) return Promise.resolve(null);
  const id = ++captureCounter;
  return new Promise((resolve) => {
    pendingCaptures.set(id, { resolve });
    win.webContents.send('agent:capture', { id });
    setTimeout(() => {
      if (pendingCaptures.has(id)) {
        pendingCaptures.delete(id);
        resolve(null);
      }
    }, timeoutMs);
  });
}

export async function screenshotPreview(): Promise<{ base64: string; width: number; height: number }> {
  const win = windowRef();
  if (!win || win.isDestroyed()) throw new Error('Fenêtre indisponible');
  const rect = await requestRect();
  const image = await win.webContents.capturePage(
    rect ? { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) } : undefined,
  );
  const size = image.getSize();
  return { base64: image.toPNG().toString('base64'), width: size.width, height: size.height };
}

export function saveScreenshot(target: string, base64: string) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, Buffer.from(base64, 'base64'));
  return { ok: true, path: target };
}
