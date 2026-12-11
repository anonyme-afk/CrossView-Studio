import http from 'node:http';
import crypto from 'node:crypto';
import { session } from './session';
import * as actions from './actions';

// Local agent API: lets an AI agent (or any script) drive the IDE over HTTP.
// Bound to 127.0.0.1 only, protected by a per-run bearer token.

export interface AgentServerInfo {
  url: string;
  token: string;
  cli: string;
}

let server: http.Server | null = null;
let info: AgentServerInfo | null = null;

export function agentInfo(): AgentServerInfo | null {
  return info;
}

function json(res: http.ServerResponse, status: number, body: unknown) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

async function readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    chunks.push(chunk as Buffer);
    size += (chunk as Buffer).length;
    if (size > 8 * 1024 * 1024) throw new Error('Corps de requête trop volumineux');
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
  } catch {
    throw new Error('JSON invalide');
  }
}

function authorize(req: http.IncomingMessage, token: string) {
  const header = req.headers.authorization ?? '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7) : '';
  const given = bearer || (req.headers['x-agent-token'] as string | undefined) || '';
  const a = Buffer.from(given);
  const b = Buffer.from(token);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const HELP = {
  name: 'CrossView Studio agent API',
  auth: 'Authorization: Bearer <token>',
  endpoints: {
    'GET  /': 'this help',
    'GET  /state': 'project, open files and recent logs',
    'POST /open {path}': 'open a project folder or a file',
    'GET  /tree': 'project file tree',
    'POST /file/new {parent,name,kind}': 'create a file or directory',
    'POST /file/rename {path,newName}': 'rename',
    'POST /file/delete {path}': 'delete',
    'POST /preview/start': 'start the iOS web preview',
    'POST /preview/stop': 'stop it',
    'POST /build': 'preview + launch on the Android emulator',
    'POST /reload': 'trigger a hot reload',
    'POST /android/boot {avd}': 'boot an Android Virtual Device',
    'POST /android/tap {x,y,width,height}': 'tap the emulator',
    'POST /android/swipe {start:{x,y},end:{x,y}}': 'swipe the emulator',
    'POST /android/gps {lat,lng}': 'set the GPS position',
    'POST /android/rotate {landscape}': 'rotate the emulator',
    'GET  /screenshot?save=path.png': 'capture the preview area (PNG)',
    'GET  /logs?since=<id>&limit=<n>': 'incremental logs',
    'GET  /events': 'server-sent events stream',
  },
};

export function startAgentServer(port = 47823): Promise<AgentServerInfo> {
  if (server && info) return Promise.resolve(info);
  const token = crypto.randomBytes(24).toString('hex');

  server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (url.pathname === '/health') {
      json(res, 200, { ok: true, app: 'CrossView Studio' });
      return;
    }
    if (!authorize(req, token)) {
      json(res, 401, { error: 'Token invalide. En-tête attendu : Authorization: Bearer <token>' });
      return;
    }
    try {
      const route = `${req.method} ${url.pathname}`;
      if (route === 'GET /') return json(res, 200, HELP);
      if (route === 'GET /state') return json(res, 200, session.snapshot());
      if (route === 'GET /tree') return json(res, 200, await actions.tree());

      if (route === 'POST /open') {
        const body = await readBody(req);
        const target = String(body.path ?? '');
        if (!target) return json(res, 400, { error: 'path requis' });
        const fs = await import('node:fs');
        if (fs.statSync(target).isDirectory()) {
          const project = await actions.openProject(target);
          return json(res, 200, { ok: true, project });
        }
        const file = await actions.openFile(target);
        return json(res, 200, { ok: true, file: { path: file.path, name: file.name, content: file.content } });
      }

      if (route === 'POST /file/save') {
        const body = await readBody(req);
        return json(res, 200, await actions.saveFile(String(body.path), body.content as string | undefined));
      }
      if (route === 'POST /file/close') {
        const body = await readBody(req);
        return json(res, 200, await actions.closeFile(String(body.path)));
      }
      if (route === 'POST /file/new') {
        const body = await readBody(req);
        return json(res, 200, actions.createFile(String(body.parent), String(body.name), (body.kind as 'file' | 'directory') ?? 'file'));
      }
      if (route === 'POST /file/rename') {
        const body = await readBody(req);
        return json(res, 200, actions.renamePath(String(body.path), String(body.newName)));
      }
      if (route === 'POST /file/delete') {
        const body = await readBody(req);
        return json(res, 200, actions.removePath(String(body.path)));
      }
      if (route === 'POST /preview/start') return json(res, 200, await actions.previewStart());
      if (route === 'POST /preview/stop') return json(res, 200, await actions.previewStop());
      if (route === 'POST /build') return json(res, 200, await actions.buildProject());
      if (route === 'POST /reload') return json(res, 200, actions.reloadPreview());

      if (route === 'GET /android/avds') return json(res, 200, await actions.avds());
      if (route === 'GET /android/devices') return json(res, 200, await actions.devices());
      if (route === 'POST /android/boot') {
        const body = await readBody(req);
        return json(res, 200, await actions.bootAvd(String(body.avd)));
      }
      if (route === 'POST /android/tap') {
        const body = await readBody(req);
        return json(res, 200, await actions.tap(Number(body.x), Number(body.y), Number(body.width), Number(body.height)));
      }
      if (route === 'POST /android/swipe') {
        const body = await readBody(req);
        return json(res, 200, await actions.swipe(body.start as never, body.end as never));
      }
      if (route === 'POST /android/gps') {
        const body = await readBody(req);
        return json(res, 200, await actions.gps(Number(body.lat), Number(body.lng)));
      }
      if (route === 'POST /android/rotate') {
        const body = await readBody(req);
        return json(res, 200, await actions.rotate(Boolean(body.landscape)));
      }

      if (route === 'GET /screenshot') {
        const shot = await actions.screenshotPreview();
        const save = url.searchParams.get('save');
        if (save) actions.saveScreenshot(save, shot.base64);
        if (url.searchParams.get('format') === 'png') {
          res.writeHead(200, { 'Content-Type': 'image/png' });
          res.end(Buffer.from(shot.base64, 'base64'));
          return;
        }
        return json(res, 200, { width: shot.width, height: shot.height, base64: shot.base64, saved: save });
      }

      if (route === 'GET /logs') {
        const since = Number(url.searchParams.get('since') ?? 0);
        const limit = Number(url.searchParams.get('limit') ?? 200);
        return json(res, 200, session.logs.filter((l: { id: number }) => l.id > since).slice(-limit));
      }

      if (route === 'GET /events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });
        const send = (event: unknown) => res.write(`data: ${JSON.stringify(event)}\n\n`);
        session.on('event', send);
        req.on('close', () => session.off('event', send));
        return;
      }

      json(res, 404, { error: `Route inconnue : ${route}`, help: 'GET /' });
    } catch (error) {
      json(res, 500, { error: (error as Error).message });
    }
  });

  return new Promise((resolve, reject) => {
    server!.once('error', reject);
    server!.listen(port, '127.0.0.1', () => {
      const appPath = process.execPath;
      info = {
        url: `http://127.0.0.1:${port}`,
        token,
        cli: `"${appPath}" --cli`,
      };
      session.pushLog('system', `API agent : http://127.0.0.1:${port}`);
      resolve(info);
    });
  });
}

export function stopAgentServer() {
  server?.close();
  server = null;
  info = null;
}
