import type { Ide } from '../hooks/useIde';
import { PreviewPanel } from './PreviewPanel';
import { CodeEditor } from './CodeEditor';
import { TerminalDrawer } from './TerminalDrawer';

// Live layout, in the user's order: preview first, then edit in real time,
// then the logs. Everything stays driven by the same IDE state.

interface LiveLayoutProps {
  ide: Ide;
  deviceId: string;
}

export function LiveLayout({ ide, deviceId }: LiveLayoutProps) {
  return (
    <div className="flex min-h-0 flex-1 gap-2 p-2">
      <div className="w-[46%] min-w-0">
        <PreviewPanel ide={ide} deviceId={deviceId} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="min-h-0 flex-1">
          <CodeEditor ide={ide} />
        </div>
        <div className="shrink-0">
          <TerminalDrawer ide={ide} />
        </div>
      </div>
    </div>
  );
}
