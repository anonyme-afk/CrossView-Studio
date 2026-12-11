import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/bridge';
import type { LogLine, WatcherEvent } from '../lib/bridge';

// Central IDE state: project, open files, logs, preview engines.

export interface OpenFile {
  path: string;
  name: string;
  content: string;
  saved: string;
  dirty: boolean;
}

export interface AndroidRuntime {
  avds: string[];
  selectedAvd: string | null;
  frame: { data: string; width: number; height: number } | null;
  toolchainProblems: string[];
  deviceLabel: string | null;
}

const MAX_LOGS = 600;

export function useIde() {
  const [root, setRoot] = useState<string | null>(null);
  const [project, setProject] = useState<{ kind: string; detail: string; name: string } | null>(null);
  const [treeVersion, setTreeVersion] = useState(0);
  const [openFiles, setOpenFiles] = useState<OpenFile[]>([]);
  const [activePath, setActivePath] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogLine[]>([
    { id: 0, source: 'system', stream: 'info', text: 'CrossView Studio prêt.', ts: Date.now() },
  ]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [androidFrame, setAndroidFrame] = useState<AndroidRuntime['frame']>(null);
  const [hotReloadKey, setHotReloadKey] = useState(0);
  const [avds, setAvds] = useState<string[]>([]);
  const [selectedAvd, setSelectedAvd] = useState<string | null>(null);
  const [toolchainProblems, setToolchainProblems] = useState<string[]>([]);
  const [deviceLabel, setDeviceLabel] = useState<string | null>(null);
  const [agentInfo, setAgentInfo] = useState<{ url: string; token: string } | null>(null);
  const rootRef = useRef<string | null>(null);
  rootRef.current = root;

  const pushLog = useCallback((line: LogLine) => {
    setLogs((prev) => [...prev.slice(-MAX_LOGS), line]);
  }, []);

  const localLog = useCallback(
    (text: string, stream: LogLine['stream'] = 'info') =>
      pushLog({ id: Date.now() + Math.random(), source: 'system', stream, text, ts: Date.now() }),
    [pushLog],
  );

  // ---- bridge subscriptions ----
  useEffect(() => {
    if (!window.crossView) return;
    void api().agent.info().then(setAgentInfo);
    const offLog = api().logs.onLine(pushLog);
    const offFrame = api().android.onFrame((frame) => {
      setAndroidFrame({ data: frame.data, width: frame.width, height: frame.height });
    });
    // Agent-driven changes (CLI or AI) update the visible UI as well.
    const offAgentProject = api().agent.onProject(({ root }) => {
      setRoot(root);
      setTreeVersion((v) => v + 1);
    });
    const offAgentFile = api().agent.onFile(({ path, content }) => {
      const name = path.split(/[\/]/).pop() ?? path;
      setOpenFiles((prev) => {
        const existing = prev.find((f) => f.path === path);
        if (existing) return prev.map((f) => (f.path === path ? { ...f, content, saved: content, dirty: false } : f));
        return [...prev, { path, name, content, saved: content, dirty: false }];
      });
      setActivePath(path);
    });
    const offAgentSaved = api().agent.onFileSaved(({ path }) => {
      setOpenFiles((prev) => prev.map((f) => (f.path === path ? { ...f, saved: f.content, dirty: false } : f)));
    });
    const offAgentPreview = api().agent.onPreview(({ url }) => setPreviewUrl(url));
    const offAgentReload = api().agent.onReload(() => setHotReloadKey((k) => k + 1));
    // Region capture: report the preview area bounds to the main process.
    const offCapture = api().agent.onCaptureRequest(({ id }) => {
      const el = document.querySelector('[data-preview-area]');
      const rect = el?.getBoundingClientRect();
      api().agent.captureReply(
        id,
        rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null,
      );
    });
    const offWatch = api().watcher.onChanged((events: WatcherEvent[]) => {
      // Auto hot-reload: refresh the preview iframe and the tree.
      if (events.some((e) => ['add', 'unlink'].includes(e.event))) setTreeVersion((v) => v + 1);
      setHotReloadKey((k) => k + 1);
    });
    return () => {
      offLog();
      offFrame();
      offWatch();
      offAgentProject();
      offAgentFile();
      offAgentSaved();
      offAgentPreview();
      offAgentReload();
      offCapture();
    };
  }, [pushLog]);

  const refreshTree = useCallback(() => setTreeVersion((v) => v + 1), []);

  const openRoot = useCallback(
    async (rootPath: string, previewUrl?: string | null): Promise<string> => {
      const detected = await api().workspace.detectProject(rootPath);
      setRoot(rootPath);
      setProject({ kind: detected.kind, detail: detected.detail, name: detected.name });
      setOpenFiles([]);
      setActivePath(null);
      setTreeVersion((v) => v + 1);
      if (previewUrl !== undefined) setPreviewUrl(previewUrl);
      await api().watcher.start(rootPath);
      const list = await api().android.avds();
      setAvds(list);
      setSelectedAvd((prev) => prev ?? list[0] ?? null);
      const toolchain = await api().android.toolchain();
      setToolchainProblems(toolchain.problems);
      localLog(`Projet détecté : ${detected.detail}`);
      return rootPath;
    },
    [localLog],
  );

  // Project opened from the command line (or a future "open with" integration).
  useEffect(() => {
    if (!window.crossView) return;
    const off = api().app.onOpen((payload) => {
      void (async () => {
        await openRoot(payload.root, payload.previewUrl);
        if (payload.file) {
          const name = payload.file.split(/[\/]/).pop() ?? payload.file;
          await openFile(payload.file, name);
        }
      })();
    });
    return off;
    // openFile is stable enough through openFiles state; re-subscribing once is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRoot]);

  const openFolder = useCallback(async (): Promise<string | null> => {
    if (!window.crossView) {
      localLog('Bridge Electron indisponible', 'stderr');
      return null;
    }
    const result = await api().workspace.openFolder();
    if (result.canceled || !result.root) return null;
    const rootPath = result.root;
    await openRoot(rootPath, null);
    return rootPath;
  }, [openRoot, localLog]);

  const openFile = useCallback(
    async (filePath: string, name: string) => {
      const existing = openFiles.find((f) => f.path === filePath);
      if (existing) {
        setActivePath(filePath);
        return;
      }
      if (!window.crossView) return;
      const content = await api().workspace.readFile(filePath);
      if (content === null) {
        localLog(`Impossible d'ouvrir ${name} (binaire ou trop volumineux)`, 'stderr');
        return;
      }
      setOpenFiles((prev) => [...prev, { path: filePath, name, content, saved: content, dirty: false }]);
      setActivePath(filePath);
    },
    [openFiles, localLog],
  );

  const closeFile = useCallback(
    (filePath: string) => {
      setOpenFiles((prev) => {
        const next = prev.filter((f) => f.path !== filePath);
        if (activePath === filePath) setActivePath(next[next.length - 1]?.path ?? null);
        return next;
      });
    },
    [activePath],
  );

  const updateFileContent = useCallback((filePath: string, content: string) => {
    setOpenFiles((prev) =>
      prev.map((f) =>
        f.path === filePath ? { ...f, content, dirty: content !== f.saved } : f,
      ),
    );
  }, []);

  const saveFile = useCallback(
    async (filePath?: string) => {
      const target = filePath ?? activePath;
      if (!target || !window.crossView) return;
      const file = openFiles.find((f) => f.path === target);
      if (!file || !file.dirty) return;
      const ok = await api().workspace.writeFile(target, file.content);
      if (ok) {
        setOpenFiles((prev) =>
          prev.map((f) => (f.path === target ? { ...f, saved: f.content, dirty: false } : f)),
        );
        setHotReloadKey((k) => k + 1);
      } else localLog(`Échec de sauvegarde : ${file.name}`, 'stderr');
    },
    [activePath, openFiles, localLog],
  );

  const saveAll = useCallback(async () => {
    for (const f of openFiles.filter((x) => x.dirty)) await saveFile(f.path);
  }, [openFiles, saveFile]);

  const createEntry = useCallback(
    async (parent: string, name: string, kind: 'file' | 'directory') => {
      if (!window.crossView) return;
      const res = await api().workspace.create(parent, name, kind);
      if (res.ok) refreshTree();
      else localLog(res.error ?? 'Création impossible', 'stderr');
    },
    [refreshTree, localLog],
  );

  const renameEntry = useCallback(
    async (target: string, newName: string) => {
      if (!window.crossView) return;
      const res = await api().workspace.rename(target, newName);
      if (res.ok) {
        refreshTree();
        setOpenFiles((prev) => prev.filter((f) => !f.path.startsWith(target)));
      } else localLog(res.error ?? 'Renommage impossible', 'stderr');
    },
    [refreshTree, localLog],
  );

  const removeEntry = useCallback(
    async (target: string) => {
      if (!window.crossView) return;
      const res = await api().workspace.remove(target);
      if (res.ok) {
        refreshTree();
        setOpenFiles((prev) => prev.filter((f) => !f.path.startsWith(target)));
      } else localLog(res.error ?? 'Suppression impossible', 'stderr');
    },
    [refreshTree, localLog],
  );

  // ---- engines ----
  const startPreview = useCallback(async () => {
    if (!root || !project || !window.crossView) return;
    try {
      const status = await api().preview.start(root, project.kind);
      setPreviewUrl(status.url);
      localLog(`Preview iOS : ${status.url ?? 'en attente du serveur'}`);
    } catch (error) {
      localLog(`Preview impossible : ${(error as Error).message}`, 'stderr');
    }
  }, [root, project, localLog]);

  const stopPreview = useCallback(async () => {
    if (!window.crossView) return;
    await api().preview.stop();
    setPreviewUrl(null);
    localLog('Preview arrêtée');
  }, [localLog]);

  const bootAndroid = useCallback(async () => {
    if (!window.crossView) return;
    const avd = selectedAvd ?? avds[0];
    if (!avd) {
      localLog('Aucun AVD détecté : créez un émulateur dans Android Studio', 'stderr');
      return;
    }
    const res = await api().android.boot(avd);
    localLog(res.message, res.ok ? 'info' : 'stderr');
  }, [selectedAvd, avds, localLog]);

  const launchAndroidApp = useCallback(async () => {
    if (!root || !window.crossView) return;
    const devices = await api().android.devices();
    const device = devices.find((d) => d.state === 'device');
    setDeviceLabel(device ? `${device.model || device.id}` : null);
    const res = await api().android.launchApp(root, device?.id);
    localLog(res.message, res.ok ? 'info' : 'stderr');
  }, [root, localLog]);

  const reloadNow = useCallback(() => {
    setHotReloadKey((k) => k + 1);
    localLog('Hot reload manuel déclenché');
  }, [localLog]);

  const clearLogs = useCallback(() => setLogs([]), []);

  return {
    root,
    project,
    treeVersion,
    openFiles,
    activePath,
    logs,
    previewUrl,
    androidFrame,
    hotReloadKey,
    avds,
    selectedAvd,
    toolchainProblems,
    deviceLabel,
    agentInfo,
    setSelectedAvd,
    setActivePath,
    openFolder,
    openRoot,
    openFile,
    closeFile,
    updateFileContent,
    saveFile,
    saveAll,
    createEntry,
    renameEntry,
    removeEntry,
    refreshTree,
    startPreview,
    stopPreview,
    bootAndroid,
    launchAndroidApp,
    reloadNow,
    clearLogs,
    localLog,
  };
}

export type Ide = ReturnType<typeof useIde>;
