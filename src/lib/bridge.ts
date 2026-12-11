import type {
  AndroidDevice,
  AndroidFrame,
  FileNode,
  FileOperationResult,
  LogLine,
  PreviewStatus,
  ProjectInfo,
  SwipePoint,
  ToolchainStatus,
  WatcherEvent,
} from '../../electron/shared/types';

export interface AppOpenPayload {
  root: string;
  file: string | null;
  previewUrl: string | null;
}

export type {
  AndroidDevice,
  AndroidFrame,
  FileNode,
  FileOperationResult,
  LogLine,
  PreviewStatus,
  ProjectInfo,
  SwipePoint,
  ToolchainStatus,
  WatcherEvent,
};

// Typed facade of the preload bridge (window.crossView).

export interface CrossViewApi {
  appVersion: () => string;
  workspace: {
    openFolder: () => Promise<{ canceled: boolean; root?: string }>;
    tree: (root: string) => Promise<FileNode>;
    readFile: (path: string) => Promise<string | null>;
    writeFile: (path: string, content: string) => Promise<boolean>;
    create: (parent: string, name: string, kind: 'file' | 'directory') => Promise<FileOperationResult>;
    rename: (target: string, newName: string) => Promise<FileOperationResult>;
    remove: (target: string) => Promise<FileOperationResult>;
    detectProject: (root: string) => Promise<ProjectInfo>;
  };
  android: {
    toolchain: () => Promise<ToolchainStatus>;
    avds: () => Promise<string[]>;
    devices: () => Promise<AndroidDevice[]>;
    boot: (avd: string) => Promise<{ ok: boolean; message: string }>;
    shutdown: (avd?: string) => Promise<{ ok: boolean }>;
    launchApp: (root: string, deviceId?: string) => Promise<{ ok: boolean; message: string }>;
    tap: (x: number, y: number, w: number, h: number, deviceId?: string) => Promise<{ ok: boolean }>;
    swipe: (start: SwipePoint, end: SwipePoint, deviceId?: string) => Promise<{ ok: boolean }>;
    setGps: (lat: number, lng: number, deviceId?: string) => Promise<{ ok: boolean; message: string }>;
    rotate: (landscape: boolean, deviceId?: string) => Promise<{ ok: boolean }>;
    screenshot: (deviceId?: string) => Promise<AndroidFrame | null>;
    onFrame: (cb: (frame: AndroidFrame) => void) => () => void;
  };
  preview: {
    start: (root: string, kind: string) => Promise<PreviewStatus>;
    stop: () => Promise<PreviewStatus>;
    status: () => Promise<PreviewStatus>;
    openExternal: (url: string) => Promise<boolean>;
  };
  watcher: {
    start: (root: string) => Promise<{ ok: boolean; root: string }>;
    stop: () => Promise<{ ok: boolean }>;
    onChanged: (cb: (events: WatcherEvent[]) => void) => () => void;
  };
  logs: {
    write: (source: LogLine['source'], text: string) => Promise<boolean>;
    onLine: (cb: (line: LogLine) => void) => () => void;
  };
  dialog: { saveFile: (defaultName: string) => Promise<string | null> };
  app: { onOpen: (cb: (payload: AppOpenPayload) => void) => () => void };
  agent: {
    info: () => Promise<{ url: string; token: string } | null>;
    onProject: (cb: (payload: { root: string }) => void) => () => void;
    onFile: (cb: (payload: { path: string; content: string }) => void) => () => void;
    onFileSaved: (cb: (payload: { path: string }) => void) => () => void;
    onPreview: (cb: (payload: { url: string | null; running: boolean }) => void) => () => void;
    onReload: (cb: (payload: { ts: number }) => void) => () => void;
    onGps: (cb: (payload: { lat: number; lng: number }) => void) => () => void;
    onRotate: (cb: (payload: { landscape: boolean }) => void) => () => void;
    onCaptureRequest: (cb: (payload: { id: number }) => void) => () => void;
    captureReply: (id: number, rect: { x: number; y: number; width: number; height: number } | null) => void;
  };
  screenshot: { save: (target: string, base64Png: string) => Promise<boolean> };
  window: {
    minimize: () => Promise<void>;
    toggleMaximize: () => Promise<boolean>;
    close: () => Promise<void>;
    isMaximized: () => Promise<boolean>;
    confirmClose: (detail: string) => Promise<boolean>;
  };
}

declare global {
  interface Window {
    crossView?: CrossViewApi;
  }
}

export const api = (): CrossViewApi => {
  if (!window.crossView) throw new Error('Bridge Electron indisponible (mode navigateur ?)');
  return window.crossView;
};

export const isElectron = () => typeof window !== 'undefined' && !!window.crossView;
