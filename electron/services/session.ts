import { EventEmitter } from 'node:events';
import type { LogLine } from '../shared/types';

// Shared IDE session state. The desktop UI, the agent HTTP server and the
// CLI all read and drive the same object, so an AI agent can act on exactly
// what the user sees.

export interface SharedFile {
  path: string;
  name: string;
  content: string;
  dirty: boolean;
}

export interface AgentEvent {
  type:
    | 'project:opened'
    | 'file:opened'
    | 'file:saved'
    | 'file:closed'
    | 'preview:started'
    | 'preview:stopped'
    | 'log';
  ts: number;
  [key: string]: unknown;
}

class Session extends EventEmitter {
  root: string | null = null;
  project: { name: string; kind: string; detail: string } | null = null;
  files: Map<string, SharedFile> = new Map();
  activePath: string | null = null;
  previewUrl: string | null = null;
  logs: LogLine[] = [];
  private logCounter = 0;
  private readonly maxLogs = 2000;

  reset() {
    this.root = null;
    this.project = null;
    this.files.clear();
    this.activePath = null;
    this.previewUrl = null;
  }

  pushLog(source: LogLine['source'], text: string, stream: LogLine['stream'] = 'info') {
    const line: LogLine = { id: ++this.logCounter, source, stream, text, ts: Date.now() };
    this.logs.push(line);
    if (this.logs.length > this.maxLogs) this.logs.splice(0, this.logs.length - this.maxLogs);
    this.emitEvent({ type: 'log', line });
    return line;
  }

  emitEvent(event: Omit<AgentEvent, 'ts'>) {
    this.emit('event', { ...event, ts: Date.now() } as AgentEvent);
  }

  snapshot() {
    return {
      root: this.root,
      project: this.project,
      activePath: this.activePath,
      previewUrl: this.previewUrl,
      openFiles: [...this.files.values()].map((f) => ({
        path: f.path,
        name: f.name,
        dirty: f.dirty,
      })),
      recentLogs: this.logs.slice(-40),
    };
  }
}

export const session = new Session();
