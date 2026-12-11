import { app, BrowserWindow, shell, ipcMain } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { registerIpcHandlers } from './services/ipc';
import { startPreview } from './services/preview';
import { detectProject } from './services/filesystem';
import { startAgentServer } from './services/agentServer';
import { openProject } from './services/actions';
import { runCli } from './cli';

const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL'];

let mainWindow: BrowserWindow | null = null;

/**
 * Command line options:
 *   crossview-studio [projectPath]  open a folder (or the folder of a file) at startup
 *   --capture <file.png>      hidden: screenshot the window and quit (docs)
 *   --preview                hidden: also start the preview before capturing
 *   --preview-dir <dir>      hidden: serve this folder as the iOS preview
 */
interface CliOptions {
  project: { root: string; file: string | null } | null;
  capture: string | null;
  preview: boolean;
  previewDir: string | null;
}

function cliOptions(): CliOptions {
  const argv = process.argv.slice(app.isPackaged ? 1 : 2);
  let projectPath: string | null = null;
  let capture: string | null = null;
  let preview = false;
  let previewDir: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--capture') capture = argv[++i] ?? null;
    else if (arg === '--preview') preview = true;
    else if (arg === '--preview-dir') previewDir = argv[++i] ?? null;
    else if (!arg.startsWith('-')) projectPath = arg;
  }
  let project: CliOptions['project'] = null;
  if (projectPath) {
    const resolved = path.resolve(projectPath);
    if (fs.existsSync(resolved)) {
      project = fs.statSync(resolved).isDirectory()
        ? { root: resolved, file: null }
        : { root: path.dirname(resolved), file: resolved };
    }
  }
  return { project, capture, preview, previewDir };
}

const options = cliOptions();

function createWindow() {
  const captureMode = !!options.capture;
  mainWindow = new BrowserWindow({
    width: 1500,
    height: 940,
    // Custom title bar rendered in the app (controls exposed via the bridge).
    frame: false,
    hasShadow: true,
    show: !captureMode,
    minWidth: 1100,
    minHeight: 680,
    backgroundColor: '#0d1117',
    title: 'CrossView Studio',
    icon: path.join(__dirname, '../build/icon.png'),
    autoHideMenuBar: true,
    // Paint only once React has rendered: avoids the white flash on startup.
    paintWhenInitiallyHidden: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      // Capture mode renders offscreen: independent from window focus and
      // GPU composition, which is what makes the snapshot reliable.
      offscreen: captureMode,
      backgroundThrottling: false,
    },
  });

  // Show the window as soon as the first frame is ready (faster perceived startup).
  mainWindow.once('ready-to-show', () => {
    if (!captureMode) mainWindow?.show();
  });

  if (VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(VITE_DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // External links (docs, play store...) open in the user browser, never inside the IDE.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-finish-load', async () => {
    if (!mainWindow) return;
    if (options.project) {
      let previewUrl: string | null = null;
      try {
        if (options.previewDir) {
          previewUrl = (await startPreview(path.resolve(options.previewDir), 'static-web')).url;
        } else if (options.preview || options.capture) {
          const info = await detectProject(options.project.root);
          previewUrl = (await startPreview(options.project.root, info.kind)).url;
        }
      } catch (error) {
        console.error('preview at startup failed:', error);
      }
      mainWindow.webContents.send('app:open', {
        root: options.project.root,
        file: options.project.file,
        previewUrl,
      });
    }
    if (options.capture) {
      // Give React, Monaco and the preview server time to settle, then snapshot.
      setTimeout(async () => {
        if (!mainWindow) return;
        if (process.env['CROSSVIEW_DEBUG_DOM']) {
          const info = await mainWindow.webContents.executeJavaScript(
            `JSON.stringify({ html: document.body.innerHTML.length, panels: document.querySelectorAll('.panel').length, text: document.body.innerText.slice(0, 300), ios: document.querySelector('.k-page, [class*=navbar]')?.innerText?.slice(0,200) ?? null })`,
          );
          console.log('DOM DEBUG:', info);
        }
        await new Promise((resolve) => setTimeout(resolve, 1200));
        // capturePage() can return a black bitmap when the window is occluded;
        // the DevTools protocol renders straight from the compositor instead.
        const debuggerSession = mainWindow.webContents.debugger;
        let png: Buffer | null = null;
        try {
          debuggerSession.attach('1.3');
          const result = (await debuggerSession.sendCommand('Page.captureScreenshot', {
            format: 'png',
            captureBeyondViewport: false,
          })) as { data: string };
          png = Buffer.from(result.data, 'base64');
        } catch (error) {
          console.error('CDP capture failed, falling back:', error);
        } finally {
          if (debuggerSession.isAttached()) debuggerSession.detach();
        }
        const image = png ? null : await mainWindow.webContents.capturePage();
        fs.mkdirSync(path.dirname(path.resolve(options.capture!)), { recursive: true });
        fs.writeFileSync(path.resolve(options.capture!), png ?? image!.toPNG());
        // exit() rather than quit(): long-lived servers (preview, adb) must not
        // keep the capture process alive.
        app.exit(0);
      }, 9000);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// --cli <commande> ... drives a running instance from the terminal and exits.
if (process.argv.includes('--cli')) {
  const index = process.argv.indexOf('--cli');
  app.whenReady().then(async () => {
    await runCli(process.argv.slice(index + 1));
    app.exit(0);
  });
} else app.whenReady().then(async () => {
  registerIpcHandlers(() => mainWindow);
  ipcMain.on('app:version', (event) => {
    event.returnValue = app.getVersion();
  });
  createWindow();

  try {
    const agent = await startAgentServer();
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'agent.json'),
      JSON.stringify({ url: agent.url, token: agent.token }, null, 2),
    );
  } catch (error) {
    console.error('agent server failed:', error);
  }

  // A folder passed on the command line opens in the shared session too,
  // so agents and the UI agree on the current project.
  if (options.project) {
    void openProject(options.project.root).catch(() => undefined);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
