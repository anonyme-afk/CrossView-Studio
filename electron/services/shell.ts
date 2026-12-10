import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

// Cross-platform helpers around child processes. Each command is executed
// without a shell so user-provided paths can never be interpreted as commands.

export interface CommandResult {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export interface RunOptions {
  cwd?: string;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
  onLine?: (stream: 'stdout' | 'stderr', line: string) => void;
}

export function run(cmd: string, args: string[], options: RunOptions = {}): Promise<CommandResult> {
  const { cwd, timeoutMs = 30_000, env, onLine } = options;
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;

    const finish = (code: number | null) => {
      if (settled) return;
      settled = true;
      resolve({ code, stdout, stderr, timedOut });
    };

    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn(cmd, args, {
        cwd,
        env: { ...process.env, ...env },
        windowsHide: true,
        shell: false,
      });
    } catch (error) {
      resolve({ code: null, stdout: '', stderr: String(error), timedOut: false });
      return;
    }

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);

    const buf = { out: '', err: '' };
    const flush = (stream: 'stdout' | 'stderr', chunk: string) => {
      if (stream === 'stdout') stdout += chunk;
      else stderr += chunk;
      if (!onLine) return;
      buf[stream === 'stdout' ? 'out' : 'err'] += chunk;
      const parts = buf[stream === 'stdout' ? 'out' : 'err'].split(/\r?\n/);
      buf[stream === 'stdout' ? 'out' : 'err'] = parts.pop() ?? '';
      for (const line of parts) {
        if (line.trim()) onLine(stream, line);
      }
    };

    child.stdout.on('data', (data: Buffer) => flush('stdout', data.toString()));
    child.stderr.on('data', (data: Buffer) => flush('stderr', data.toString()));
    child.on('error', (error) => {
      clearTimeout(timer);
      stderr += String(error);
      finish(null);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (onLine) {
        for (const stream of ['stdout', 'stderr'] as const) {
          const rest = buf[stream === 'stdout' ? 'out' : 'err'];
          if (rest.trim()) onLine(stream, rest);
        }
      }
      finish(code);
    });
  });
}

/** Finds an executable on PATH (or at an absolute path). Returns null when missing. */
export function which(bin: string): string | null {
  const exts =
    process.platform === 'win32'
      ? (process.env.PATHEXT ?? '.EXE;.CMD;.BAT;.COM').split(';')
      : [''];
  const candidates: string[] = [];
  if (path.isAbsolute(bin) || bin.includes('/') || bin.includes('\\')) {
    for (const ext of exts) candidates.push(bin + ext);
    if (process.platform !== 'win32') candidates.push(bin);
  } else {
    const dirs = (process.env.PATH ?? '').split(path.delimiter);
    for (const dir of dirs) {
      for (const ext of exts) candidates.push(path.join(dir, bin + ext));
    }
  }
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    } catch {
      // ignore unreadable PATH entries
    }
  }
  return null;
}

export function guessAndroidSdk(): string | null {
  const fromEnv = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;
  const home = os.homedir();
  const candidates =
    process.platform === 'win32'
      ? [
          path.join(home, 'AppData', 'Local', 'Android', 'Sdk'),
          path.join(home, 'AppData', 'Local', 'Android', 'sdk'),
          'C:\Android\Sdk',
          'C:\Android\android-sdk',
          path.join(process.env.ProgramFiles ?? 'C:\Program Files', 'Android', 'android-sdk'),
          path.join(home, 'Android', 'Sdk'),
        ]
      : process.platform === 'darwin'
        ? [
            path.join(home, 'Library', 'Android', 'sdk'),
            path.join(home, 'Android', 'Sdk'),
            '/usr/local/share/android-sdk',
          ]
        : [
            path.join(home, 'Android', 'Sdk'),
            path.join(home, 'Android', 'sdk'),
            '/usr/lib/android-sdk',
            '/opt/android-sdk',
          ];
  return candidates.find((c) => fs.existsSync(c)) ?? null;
}
