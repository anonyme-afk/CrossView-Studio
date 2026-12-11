import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import { spawn, type ChildProcess } from 'node:child_process';
import type { PreviewStatus, ProjectKind } from '../shared/types';
import { which } from './shell';
import { log, logChunk } from './logger';

// iOS preview engine: the project runs on a local web dev server
// (flutter web-server with the Cupertino look, expo web, or the built-in
// static server for HTML mockups), embedded in the renderer inside an
// iPhone frame. It is a high-fidelity visual simulation (~90%),
// not a real iOS runtime.

interface PreviewState {
  proc: ChildProcess | null;
  server: http.Server | null;
  url: string | null;
  kind: ProjectKind | null;
  root: string | null;
  port: number | null;
}

const state: PreviewState = {
  proc: null,
  server: null,
  url: null,
  kind: null,
  root: null,
  port: null,
};

/** Asks the OS for an actually free TCP port. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const address = srv.address();
      const port = typeof address === 'object' && address ? address.port : 8611;
      srv.close(() => resolve(port));
    });
  });
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

function startStaticServer(root: string, port: number): Promise<http.Server> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
      let filePath = path.join(root, urlPath);
      // Never escape the project folder.
      if (!filePath.startsWith(path.resolve(root))) {
        res.writeHead(403).end('Forbidden');
        return;
      }
      try {
        if (fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, 'index.html');
      } catch {
        filePath = path.join(root, 'index.html');
      }
      fs.readFile(filePath, (error, data) => {
        if (error) {
          res.writeHead(404).end('Not found');
          return;
        }
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream',
          'Cache-Control': 'no-store',
        });
        res.end(data);
      });
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

export function previewStatus(): PreviewStatus {
  return {
    running: !!state.proc || !!state.server,
    url: state.url,
    kind: state.kind,
    root: state.root,
  };
}

export async function stopPreview(): Promise<PreviewStatus> {
  if (state.proc) {
    state.proc.kill();
    state.proc = null;
    log('preview', 'Serveur de preview arrêté');
  }
  if (state.server) {
    await new Promise<void>((resolve) => state.server?.close(() => resolve()));
    state.server = null;
  }
  state.url = null;
  state.kind = null;
  state.root = null;
  state.port = null;
  return previewStatus();
}

export async function startPreview(root: string, kind: ProjectKind): Promise<PreviewStatus> {
  await stopPreview();
  const port = await freePort();
  state.root = root;
  state.kind = kind;
  state.port = port;

  const hasIndex = fs.existsSync(path.join(root, 'index.html'));

  // Static HTML mockup (or a Flutter/RN web build already produced in build/web).
  if (kind === 'static-web' || (hasIndex && kind === 'unknown')) {
    state.server = await startStaticServer(root, port);
    state.url = `http://127.0.0.1:${port}`;
    log('preview', `Serveur statique : ${state.url}`);
    return previewStatus();
  }

  let cmd: string;
  let args: string[];

  if (kind === 'flutter') {
    const flutter = which('flutter');
    if (!flutter) throw new Error('flutter introuvable dans le PATH');
    cmd = flutter;
    args = [
      'run',
      '-d',
      'web-server',
      '--web-port',
      String(port),
      '--web-hostname',
      '127.0.0.1',
      '--dart-define',
      'CROSSVIEW_PLATFORM=ios',
    ];
    state.url = `http://127.0.0.1:${port}`;
  } else if (kind === 'expo' || kind === 'react-native') {
    if (!fs.existsSync(path.join(root, 'node_modules'))) {
      log('preview', 'node_modules manquant : npm install requis avant la preview', 'stderr');
    }
    const npx = which(process.platform === 'win32' ? 'npx.cmd' : 'npx') ?? 'npx';
    cmd = npx;
    args = ['expo', 'start', '--web', '--port', String(port), '--non-interactive'];
    state.url = `http://127.0.0.1:${port}`;
  } else if (kind === 'swift') {
    // Native Swift UI cannot run in a browser: serve a documentation page
    // explaining what works (editing) and what needs a Mac + Xcode simulator.
    state.server = await startStaticServer(path.join(__dirname, 'swift-preview'), port);
    state.url = `http://127.0.0.1:${port}`;
    log('preview', 'Projet Swift : aperçu informatif (édition complète disponible)');
    return previewStatus();
  } else {
    throw new Error('Projet non reconnu (Flutter / React Native / Expo / HTML / Swift attendu)');
  }

  log('preview', `Démarrage preview iOS : ${path.basename(cmd)} ${args.join(' ')}`);
  const proc = spawn(cmd, args, {
    cwd: root,
    windowsHide: true,
    shell: process.platform === 'win32' && cmd.endsWith('.cmd'),
    env: { ...process.env, BROWSER: 'none', CI: '1' },
  });
  state.proc = proc;
  proc.stdout?.on('data', (d: Buffer) => logChunk('preview', d.toString()));
  proc.stderr?.on('data', (d: Buffer) => logChunk('preview', d.toString()));
  proc.on('error', (error) => log('preview', `Erreur : ${error.message}`, 'stderr'));
  proc.on('exit', (code) => {
    log('preview', `Serveur de preview terminé (code ${code ?? 'null'})`);
    if (state.proc === proc) state.proc = null;
  });

  return previewStatus();
}
