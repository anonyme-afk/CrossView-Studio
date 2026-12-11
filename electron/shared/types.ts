// Shared contracts between the Electron main process and the React renderer.

export type ProjectKind =
  | 'flutter'
  | 'react-native'
  | 'expo'
  | 'static-web'
  | 'swift'
  | 'unknown';

export interface ProjectInfo {
  root: string;
  name: string;
  kind: ProjectKind;
  detail: string;
  entryHint: string;
}

export interface FileNode {
  name: string;
  path: string;
  kind: 'file' | 'directory';
  children?: FileNode[];
}

export interface ToolchainStatus {
  adb: string | null;
  emulator: string | null;
  scrcpy: string | null;
  flutter: string | null;
  node: boolean;
  expo: boolean;
  sdkRoot: string | null;
  problems: string[];
}

export interface AndroidDevice {
  id: string;
  state: string;
  model: string;
  product: string;
}

export interface AndroidFrame {
  deviceId: string;
  width: number;
  height: number;
  mime: string;
  data: string; // base64 png
  ts: number;
}

export interface PreviewStatus {
  running: boolean;
  url: string | null;
  kind: ProjectKind | null;
  root: string | null;
}

export interface LogLine {
  id: number;
  source: 'flutter' | 'expo' | 'adb' | 'emulator' | 'preview' | 'watcher' | 'system';
  stream: 'stdout' | 'stderr' | 'info';
  text: string;
  ts: number;
}

export interface WatcherEvent {
  event: 'add' | 'change' | 'unlink';
  path: string;
  rel: string;
  ext: string;
}

export interface FileOperationResult {
  ok: boolean;
  error?: string;
  node?: FileNode;
}

export interface SwipePoint {
  x: number;
  y: number;
}
