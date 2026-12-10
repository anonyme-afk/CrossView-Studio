import { useState } from 'react';
import { Toolbar } from './components/Toolbar';
import { ActivityBar, type Activity } from './components/ActivityBar';
import { FileExplorer } from './components/FileExplorer';
import { CodeEditor } from './components/CodeEditor';
import { PreviewPanel } from './components/PreviewPanel';
import { TerminalDrawer } from './components/TerminalDrawer';
import { StatusBar } from './components/StatusBar';
import { useIde } from './hooks/useIde';
import { isElectron } from './lib/bridge';
import { DEVICES } from './lib/utils';

// Workbench shell (VS Code / Xcode template adapted to a dual-preview IDE):
//   toolbar
//   activity bar | explorer | editor | preview   <- three columns
//   terminal drawer
//   status bar
export default function App() {
  const ide = useIde();
  const [deviceId, setDeviceId] = useState(DEVICES[0].id);
  const [activity, setActivity] = useState<Activity>('explorer');

  const explorerWide = activity === 'explorer' || activity === 'search';

  return (
    <div className="flex h-full flex-col overflow-hidden bg-ink-950 text-ink-100">
      {!isElectron() && (
        <div className="mx-2 mt-2 rounded-md border border-warn/30 bg-warn/10 px-3 py-1.5 text-[11px] text-warn">
          Mode navigateur : les fonctions fichiers, ADB et preview nécessitent l'application
          Electron.
        </div>
      )}
      <Toolbar ide={ide} deviceId={deviceId} onDeviceChange={setDeviceId} />

      <div className="flex min-h-0 flex-1">
        <ActivityBar active={activity} onSelect={setActivity} />

        <div className="flex min-h-0 flex-1 gap-2 p-2">
          <div className={explorerWide ? 'w-[20%] min-w-52 max-w-[340px]' : 'hidden'}>
            <FileExplorer ide={ide} />
          </div>
          <div className="w-[40%] min-w-0">
            <CodeEditor ide={ide} />
          </div>
          <div className="min-w-0 flex-1">
            <PreviewPanel ide={ide} deviceId={deviceId} />
          </div>
        </div>
      </div>

      <div className="px-2 pb-1">
        <TerminalDrawer ide={ide} />
      </div>
      <StatusBar ide={ide} />
    </div>
  );
}
