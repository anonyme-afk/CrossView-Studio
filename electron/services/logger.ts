import { BrowserWindow } from 'electron';
import type { LogLine } from '../shared/types';

let counter = 0;
let windowRef: (() => BrowserWindow | null) | null = null;

export function bindLogWindow(getWindow: () => BrowserWindow | null) {
  windowRef = getWindow;
}

export function log(
  source: LogLine['source'],
  text: string,
  stream: LogLine['stream'] = 'info',
) {
  const line: LogLine = {
    id: ++counter,
    source,
    stream,
    text,
    ts: Date.now(),
  };
  const win = windowRef?.();
  if (win && !win.isDestroyed()) win.webContents.send('logs:line', line);
  else console.log(`[${source}] ${text}`);
  return line;
}

export function logChunk(source: LogLine['source'], text: string) {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (!line) continue;
    const stream = /error|exception|failed|fatal|✗|cannot|denied/i.test(line)
      ? 'stderr'
      : 'stdout';
    log(source, line, stream);
  }
}
