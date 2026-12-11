// crossview: command line client for a running CrossView Studio app.
// Lets a human or an AI agent drive the IDE from a terminal.
//
//   crossview status
//   crossview open "C:\\projet"
//   crossview preview start
//   crossview build
//   crossview logs --follow
//   crossview screenshot --save shot.png
//
// The URL and token are read from --url/--token, CROSSVIEW_AGENT_URL /
// CROSSVIEW_AGENT_TOKEN, or the file written by the app in the user data dir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

interface Config {
  url: string;
  token: string;
}

function configPath(): string {
  if (process.platform === 'win32') {
    return path.join(process.env.APPDATA ?? path.join(os.homedir(), 'AppData', 'Roaming'), 'CrossView Studio', 'agent.json');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'CrossView Studio', 'agent.json');
  }
  return path.join(process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), '.config'), 'CrossView Studio', 'agent.json');
}

export function readAgentConfig(): Config | null {
  const args = process.argv;
  const urlArg = valueOf(args, '--url') ?? process.env.CROSSVIEW_AGENT_URL;
  const tokenArg = valueOf(args, '--token') ?? process.env.CROSSVIEW_AGENT_TOKEN;
  if (urlArg && tokenArg) return { url: urlArg, token: tokenArg };
  try {
    const file = JSON.parse(fs.readFileSync(configPath(), 'utf8')) as Config;
    if (file.url && file.token) return file;
  } catch {
    // not running, or no config yet
  }
  return null;
}

function valueOf(args: string[], flag: string): string | null {
  const index = args.indexOf(flag);
  return index >= 0 ? (args[index + 1] ?? null) : null;
}

function printHelp() {
  console.log(`crossview <commande> [options]

Commandes :
  status                  état de l'IDE (projet, fichiers, preview)
  open <chemin>           ouvrir un dossier ou un fichier
  tree                    arborescence du projet
  preview start|stop      aperçu iOS
  build                   preview + lancement sur l'émulateur Android
  reload                  hot reload
  logs [--follow] [--limit n]
  screenshot [--save fichier.png] [--raw fichier.png]
  android avds|devices|boot <avd>|gps <lat> <lng>|rotate <portrait|paysage>
  api <GET|POST> <route> [json]   appel brut de l'API agent

Options :
  --url <url> --token <token>     connexion explicite (sinon config de l'app)`);
}

async function call(method: string, route: string, body?: unknown): Promise<unknown> {
  const config = readAgentConfig();
  if (!config) {
    console.error('CrossView Studio ne répond pas : lancez l\'application, ou passez --url et --token.');
    process.exit(2);
  }
  const response = await fetch(`${config.url}${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function followLogs(limit: number) {
  const config = readAgentConfig();
  if (!config) {
    console.error('CrossView Studio ne répond pas.');
    process.exit(2);
  }
  let since = 0;
  const first = (await call('GET', `/logs?limit=${limit}`)) as { id: number; text: string }[];
  for (const line of first) console.log(line.text);
  since = first.at(-1)?.id ?? 0;
  const response = await fetch(`${config.url}/events`, {
    headers: { Authorization: `Bearer ${config.token}` },
  });
  const reader = response.body?.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';
    for (const part of parts) {
      const data = part.replace(/^data: /, '');
      if (!data) continue;
      try {
        const event = JSON.parse(data) as { type: string; line?: { id: number; text: string } };
        if (event.type === 'log' && event.line && event.line.id > since) {
          since = event.line.id;
          console.log(event.line.text);
        }
      } catch {
        // ignore malformed frames
      }
    }
  }
}

export async function runCli(argv: string[]): Promise<void> {
  const [command, ...rest] = argv;
  switch (command) {
    case 'status':
      console.log(JSON.stringify(await call('GET', '/state'), null, 2));
      return;
    case 'open':
      if (!rest[0]) return printHelp();
      console.log(JSON.stringify(await call('POST', '/open', { path: path.resolve(rest[0]) }), null, 2));
      return;
    case 'tree':
      console.log(JSON.stringify(await call('GET', '/tree'), null, 2));
      return;
    case 'preview':
      console.log(JSON.stringify(await call('POST', `/preview/${rest[0] === 'stop' ? 'stop' : 'start'}`), null, 2));
      return;
    case 'build':
      console.log(JSON.stringify(await call('POST', '/build'), null, 2));
      return;
    case 'reload':
      console.log(JSON.stringify(await call('POST', '/reload'), null, 2));
      return;
    case 'logs': {
      if (rest.includes('--follow')) return followLogs(Number(valueOf(rest, '--limit') ?? 50));
      const limit = Number(valueOf(rest, '--limit') ?? 100);
      const lines = (await call('GET', `/logs?limit=${limit}`)) as { ts: number; source: string; text: string }[];
      for (const line of lines) console.log(`${new Date(line.ts).toLocaleTimeString()} [${line.source}] ${line.text}`);
      return;
    }
    case 'screenshot': {
      const save = valueOf(rest, '--save');
      const raw = valueOf(rest, '--raw');
      const query = save ? `?save=${encodeURIComponent(path.resolve(save))}` : '';
      const shot = (await call('GET', `/screenshot${query}`)) as { base64: string; width: number; height: number };
      if (raw) {
        fs.mkdirSync(path.dirname(path.resolve(raw)), { recursive: true });
        fs.writeFileSync(path.resolve(raw), Buffer.from(shot.base64, 'base64'));
      }
      console.log(`Capture ${shot.width}x${shot.height}${save ? ` enregistrée : ${path.resolve(save)}` : ''}${raw ? ` (brut : ${path.resolve(raw)})` : ''}`);
      return;
    }
    case 'android': {
      const [sub, ...args] = rest;
      if (sub === 'avds') return void console.log(JSON.stringify(await call('GET', '/android/avds'), null, 2));
      if (sub === 'devices') return void console.log(JSON.stringify(await call('GET', '/android/devices'), null, 2));
      if (sub === 'boot' && args[0]) return void console.log(JSON.stringify(await call('POST', '/android/boot', { avd: args[0] }), null, 2));
      if (sub === 'gps' && args[0] && args[1]) return void console.log(JSON.stringify(await call('POST', '/android/gps', { lat: Number(args[0]), lng: Number(args[1]) }), null, 2));
      if (sub === 'rotate') return void console.log(JSON.stringify(await call('POST', '/android/rotate', { landscape: args[0] === 'paysage' }), null, 2));
      return printHelp();
    }
    case 'api': {
      const [method, route, body] = rest;
      console.log(JSON.stringify(await call(method ?? 'GET', route ?? '/', body ? JSON.parse(body) : undefined), null, 2));
      return;
    }
    default:
      printHelp();
  }
}
