import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Eraser, Terminal } from 'lucide-react';
import type { Ide } from '../hooks/useIde';
import type { LogLine } from '../lib/bridge';
import { formatTime } from '../lib/utils';

const SOURCE_COLORS: Record<LogLine['source'], string> = {
  flutter: 'text-[#54c5f8]',
  expo: 'text-[#c7a1ff]',
  adb: 'text-android',
  emulator: 'text-[#8fe388]',
  preview: 'text-accent-400',
  watcher: 'text-warn',
  system: 'text-ink-300',
};

export function TerminalDrawer({ ide }: { ide: Ide }) {
  const [open, setOpen] = useState(true);
  const [height, setHeight] = useState(190);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragging = useRef<{ y: number; h: number } | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [ide.logs, open]);

  // Vertical resize by dragging the top edge.
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current) return;
      const delta = dragging.current.y - e.clientY;
      setHeight(Math.max(90, Math.min(460, dragging.current.h + delta)));
    };
    const onUp = () => {
      dragging.current = null;
      document.body.style.cursor = '';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const errorCount = ide.logs.filter((l) => l.stream === 'stderr').length;

  return (
    <div className="panel flex shrink-0 flex-col">
      {open && (
        <div
          className="h-1 cursor-row-resize bg-transparent transition-colors hover:bg-accent-600/60"
          onMouseDown={(e) => {
            dragging.current = { y: e.clientY, h: height };
            document.body.style.cursor = 'row-resize';
          }}
        />
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-8 w-full items-center gap-2 px-3 text-left no-select hover:bg-ink-850"
      >
        <Terminal size={13} className="text-ink-300" />
        <span className="text-[11px] font-medium text-ink-200">Terminal · Logs</span>
        {errorCount > 0 && (
          <span className="rounded-full bg-danger/15 px-1.5 text-[9px] font-semibold text-danger">
            {errorCount}
          </span>
        )}
        <span className="ml-auto flex items-center gap-2">
          {open && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                ide.clearLogs();
              }}
              onKeyDown={() => undefined}
              className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-ink-400 hover:bg-ink-700 hover:text-white"
            >
              <Eraser size={10} /> Effacer
            </span>
          )}
          {open ? <ChevronDown size={13} className="text-ink-400" /> : <ChevronUp size={13} className="text-ink-400" />}
        </span>
      </button>

      {open && (
        <div ref={scrollRef} style={{ height }} className="overflow-auto px-3 pb-2 font-mono text-[11px] leading-[1.55]">
          {ide.logs.length === 0 && <div className="py-2 text-ink-500">Aucun log.</div>}
          {ide.logs.map((line) => (
            <div key={line.id} className="flex gap-2 whitespace-pre-wrap break-all">
              <span className="shrink-0 text-ink-600">{formatTime(line.ts)}</span>
              <span className={`w-16 shrink-0 truncate ${SOURCE_COLORS[line.source]}`}>{line.source}</span>
              <span
                className={
                  line.stream === 'stderr'
                    ? 'text-danger'
                    : line.stream === 'stdout'
                      ? 'text-ink-300'
                      : 'text-ink-200'
                }
              >
                {line.text}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
