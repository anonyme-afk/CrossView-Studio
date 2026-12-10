import fs from 'node:fs';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { BrowserWindow } from 'electron';
import type {
  AndroidDevice,
  AndroidFrame,
  SwipePoint,
  ToolchainStatus,
} from '../shared/types';
import { guessAndroidSdk, run, which } from './shell';
import { log, logChunk } from './logger';

// Android engine: 100% real device via the Android SDK (adb + emulator).
// Frames are captured with `adb exec-out screencap -p` and polled on a timer;
// input is forwarded through `adb shell input`.

interface AndroidState {
  sdkRoot: string | null;
  adb: string | null;
  emulator: string | null;
  scrcpy: string | null;
  emulatorProc: ChildProcess | null;
  emulatorAvd: string | null;
  pollTimer: NodeJS.Timeout | null;
  polling: boolean;
  lastFrameAt: number;
  packageName: string | null;
  activity: string | null;
}

const state: AndroidState = {
  sdkRoot: null,
  adb: null,
  emulator: null,
  scrcpy: null,
  emulatorProc: null,
  emulatorAvd: null,
  pollTimer: null,
  polling: false,
  lastFrameAt: 0,
  packageName: null,
  activity: null,
};

let windowRef: () => BrowserWindow | null = () => null;

export function getAndroidToolchain(): ToolchainStatus {
  const sdkRoot = guessAndroidSdk();
  state.sdkRoot = sdkRoot;
  const exe = process.platform === 'win32' ? '.exe' : '';
  const adbInSdk = sdkRoot ? path.join(sdkRoot, 'platform-tools', `adb${exe}`) : null;
  const emuInSdk = sdkRoot ? path.join(sdkRoot, 'emulator', `emulator${exe}`) : null;

  state.adb = which('adb') ?? (adbInSdk && fs.existsSync(adbInSdk) ? adbInSdk : null);
  state.emulator =
    which('emulator') ?? (emuInSdk && fs.existsSync(emuInSdk) ? emuInSdk : null);
  state.scrcpy = which('scrcpy');

  const flutter = which('flutter');
  const problems: string[] = [];
  if (!state.adb) problems.push("adb introuvable (Android platform-tools)");
  if (!state.emulator) problems.push("emulator introuvable (Android SDK emulator)");
  if (!flutter) problems.push('flutter introuvable dans le PATH');

  return {
    adb: state.adb,
    emulator: state.emulator,
    scrcpy: state.scrcpy,
    flutter,
    node: !!which('node'),
    expo: false,
    sdkRoot,
    problems,
  };
}

function adb() {
  if (!state.adb) getAndroidToolchain();
  if (!state.adb) throw new Error('adb introuvable');
  return state.adb;
}

async function adbRun(args: string[], timeoutMs = 20_000) {
  return run(adb(), args, { timeoutMs });
}

export async function listAvds(): Promise<string[]> {
  if (!state.emulator) getAndroidToolchain();
  if (!state.emulator) return [];
  const result = await run(state.emulator, ['-list-avds'], { timeoutMs: 10_000 });
  return result.stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('INFO'));
}

export async function listDevices(): Promise<AndroidDevice[]> {
  if (!state.adb) getAndroidToolchain();
  if (!state.adb) return [];
  const result = await adbRun(['devices', '-l']);
  const lines = result.stdout.split(/\r?\n/).slice(1);
  const devices: AndroidDevice[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [id, stateWord] = trimmed.split(/\s+/);
    const model = /model:(\S+)/.exec(trimmed)?.[1] ?? '';
    const product = /product:(\S+)/.exec(trimmed)?.[1] ?? '';
    devices.push({ id, state: stateWord, model: model.replace(/_/g, ' '), product });
  }
  return devices;
}

export async function bootEmulator(avd: string): Promise<{ ok: boolean; message: string }> {
  getAndroidToolchain();
  if (!state.emulator) return { ok: false, message: 'emulator introuvable' };
  if (state.emulatorProc) {
    return { ok: false, message: `Émulateur déjà lancé (${state.emulatorAvd})` };
  }
  log('emulator', `Démarrage de l'AVD ${avd}…`);
  const proc = spawn(
    state.emulator,
    ['-avd', avd, '-no-boot-anim', '-netdelay', 'none', '-netspeed', 'full', '-gpu', 'auto'],
    { windowsHide: false, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  state.emulatorProc = proc;
  state.emulatorAvd = avd;
  proc.stdout?.on('data', (d: Buffer) => logChunk('emulator', d.toString()));
  proc.stderr?.on('data', (d: Buffer) => logChunk('emulator', d.toString()));
  proc.on('exit', (code) => {
    log('emulator', `Émulateur arrêté (code ${code ?? 'null'})`);
    state.emulatorProc = null;
    state.emulatorAvd = null;
    stopFramePolling();
  });
  return { ok: true, message: `AVD ${avd} en cours de démarrage` };
}

export async function shutdownEmulator(_avd?: string): Promise<{ ok: boolean }> {
  // `adb emu kill` is the clean shutdown path for a running AVD.
  try {
    await adbRun(['emu', 'kill']);
  } catch {
    // no device attached: fall back to killing the spawned process
  }
  state.emulatorProc?.kill();
  state.emulatorProc = null;
  state.emulatorAvd = null;
  stopFramePolling();
  log('emulator', "Émulateur arrêté");
  return { ok: true };
}

/** Reads applicationId / package from the opened project (Flutter or RN). */
function detectPackageName(root: string): { pkg: string | null; activity: string | null } {
  const candidates: { file: string; regex: RegExp; activity?: string }[] = [
    { file: 'android/app/build.gradle.kts', regex: /applicationId\s*=\s*"([^"]+)"/ },
    { file: 'android/app/build.gradle', regex: /applicationId\s+["']([^"']+)["']/ },
  ];
  for (const candidate of candidates) {
    const file = path.join(root, candidate.file);
    if (fs.existsSync(file)) {
      const match = candidate.regex.exec(fs.readFileSync(file, 'utf8'));
      if (match) return { pkg: match[1], activity: '.MainActivity' };
    }
  }
  const manifest = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  if (fs.existsSync(manifest)) {
    const match = /package="([^"]+)"/.exec(fs.readFileSync(manifest, 'utf8'));
    if (match) return { pkg: match[1], activity: '.MainActivity' };
  }
  return { pkg: null, activity: null };
}

export async function launchAndroidApp(root: string, deviceId?: string): Promise<{ ok: boolean; message: string }> {
  const device = deviceId ?? (await listDevices()).find((d) => d.state === 'device')?.id;
  if (!device) return { ok: false, message: 'Aucun appareil Android connecté' };

  const { pkg, activity } = detectPackageName(root);
  const isFlutter = fs.existsSync(path.join(root, 'pubspec.yaml'));
  log('adb', `Installation de l'application sur ${device}…`);

  if (isFlutter) {
    const flutter = which('flutter');
    if (!flutter) return { ok: false, message: 'flutter introuvable' };
    // Flutter handles build+install+run, keeping hot reload available.
    const proc = spawn(flutter, ['run', '-d', device], {
      cwd: root,
      shell: false,
      windowsHide: true,
    });
    proc.stdout?.on('data', (d: Buffer) => logChunk('flutter', d.toString()));
    proc.stderr?.on('data', (d: Buffer) => logChunk('flutter', d.toString()));
    return { ok: true, message: `flutter run -d ${device}` };
  }

  if (pkg) {
    state.packageName = pkg;
    state.activity = activity;
    const install = await adbRun(['-s', device, 'install', '-r', path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk')], 120_000);
    logChunk('adb', install.stdout || install.stderr);
    const launch = await adbRun(['-s', device, 'shell', 'am', 'start', '-n', `${pkg}/${pkg}${activity}`]);
    logChunk('adb', launch.stdout || launch.stderr);
    return { ok: launch.code === 0, message: `Lancement ${pkg}` };
  }

  return { ok: false, message: 'Package Android introuvable dans le projet' };
}

async function screencap(deviceId: string): Promise<AndroidFrame | null> {
  const adbPath = adb();
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    const proc = spawn(adbPath, ['-s', deviceId, 'exec-out', 'screencap', '-p'], {
      windowsHide: true,
    });
    proc.stdout.on('data', (c: Buffer) => chunks.push(c));
    proc.on('close', () => {
      const buf = Buffer.concat(chunks);
      if (buf.length < 100) {
        resolve(null);
        return;
      }
      // Parse PNG IHDR for dimensions.
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      resolve({
        deviceId,
        width,
        height,
        mime: 'image/png',
        data: buf.toString('base64'),
        ts: Date.now(),
      });
    });
    proc.on('error', () => resolve(null));
  });
}

export function startFramePolling(intervalMs = 500) {
  if (state.pollTimer) return;
  state.pollTimer = setInterval(async () => {
    if (state.polling) return;
    const win = windowRef();
    if (!win || win.isDestroyed()) return;
    state.polling = true;
    try {
      const device = (await listDevices()).find((d) => d.state === 'device');
      if (device) {
        const frame = await screencap(device.id);
        if (frame) {
          state.lastFrameAt = Date.now();
          win.webContents.send('android:frame', frame);
        }
      }
    } finally {
      state.polling = false;
    }
  }, intervalMs);
}

export function stopFramePolling() {
  if (state.pollTimer) clearInterval(state.pollTimer);
  state.pollTimer = null;
}

export async function tapAndroid(x: number, y: number, width: number, height: number, deviceId?: string) {
  const device = deviceId ?? (await listDevices()).find((d) => d.state === 'device')?.id;
  if (!device) return { ok: false };
  const size = await adbRun(['-s', device, 'shell', 'wm', 'size']);
  const match = /(\d+)x(\d+)/.exec(size.stdout);
  const realW = match ? Number(match[1]) : width;
  const realH = match ? Number(match[2]) : height;
  const px = Math.round((x / width) * realW);
  const py = Math.round((y / height) * realH);
  await adbRun(['-s', device, 'shell', 'input', 'tap', String(px), String(py)]);
  return { ok: true };
}

export async function swipeAndroid(start: SwipePoint, end: SwipePoint, deviceId?: string) {
  const device = deviceId ?? (await listDevices()).find((d) => d.state === 'device')?.id;
  if (!device) return { ok: false };
  const duration = Math.max(120, Math.min(900, Math.hypot(end.x - start.x, end.y - start.y)));
  await adbRun([
    '-s', device, 'shell', 'input', 'swipe',
    String(Math.round(start.x)), String(Math.round(start.y)),
    String(Math.round(end.x)), String(Math.round(end.y)),
    String(Math.round(duration)),
  ]);
  return { ok: true };
}

export async function setGps(lat: number, lng: number, deviceId?: string) {
  const device = deviceId ?? (await listDevices()).find((d) => d.state === 'device')?.id;
  if (!device) return { ok: false, message: 'Aucun appareil' };
  const result = await adbRun(['-s', device, 'emu', 'geo', 'fix', String(lng), String(lat)]);
  log('adb', `GPS → ${lat.toFixed(5)}, ${lng.toFixed(5)} (${result.code === 0 ? 'ok' : 'échec'})`);
  return { ok: result.code === 0, message: result.stderr || result.stdout };
}

export async function rotateAndroid(landscape: boolean, deviceId?: string) {
  const device = deviceId ?? (await listDevices()).find((d) => d.state === 'device')?.id;
  if (!device) return { ok: false };
  await adbRun(['-s', device, 'shell', 'settings', 'put', 'system', 'accelerometer_rotation', '0']);
  await adbRun([
    '-s', device, 'shell', 'settings', 'put', 'system', 'user_rotation', landscape ? '1' : '0',
  ]);
  return { ok: true };
}

export async function screenshotAndroid(deviceId?: string): Promise<AndroidFrame | null> {
  const device = deviceId ?? (await listDevices()).find((d) => d.state === 'device')?.id;
  if (!device) return null;
  return screencap(device);
}

export function bindAndroidWindow(getWindow: () => BrowserWindow | null) {
  windowRef = getWindow;
}
