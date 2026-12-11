import { useCallback } from 'react';
import { Logo } from './Logo';
import { X, Square, Minus } from 'lucide-react';
import type { Ide } from '../hooks/useIde';

// Custom title bar: the app window has no native frame, so the IDE draws
// its own control cluster (minimise / maximise / close) plus the logo and
// the unsaved-changes guard. Actions go through the typed preload bridge.

interface TitleBarProps {
  ide: Ide;
  maximized: boolean;
  onToggleMaximize: () => void;
}

export function TitleBar({ ide, maximized, onToggleMaximize }: TitleBarProps) {
  const dirtyCount = ide.openFiles.filter((f) => f.dirty).length;

  const handleClose = useCallback(async () => {
    if (!window.crossView) return;
    if (dirtyCount > 0) {
      const detail = `${dirtyCount} fichier${dirtyCount > 1 ? 's' : ''} modifié${
        dirtyCount > 1 ? 's' : ''
      } non sauvegardé${dirtyCount > 1 ? 's' : ''}.`;
      const confirmed = await window.crossView.window.confirmClose(detail);
      if (!confirmed) return;
    }
    await window.crossView.window.close();
  }, [dirtyCount]);

  return (
    <div
      className="drag-region flex h-10 shrink-0 items-stretch border-b border-ink-800 bg-ink-900"
      onDoubleClick={onToggleMaximize}
    >
      <div className="flex items-center gap-2 px-3">
        <Logo size={18} />
        <span className="text-[12px] font-semibold tracking-wide text-ink-100">
          CrossView Studio
        </span>
        {ide.project && (
          <span className="text-[11px] text-ink-400">· {ide.project.name}</span>
        )}
        {dirtyCount > 0 && (
          <span className="text-[10px] text-warn">• {dirtyCount} non sauvegardé</span>
        )}
      </div>

      <div className="ml-auto flex h-full items-stretch no-drag">
        <WindowButton
          title="Réduire"
          onClick={() => void window.crossView?.window.minimize()}
        >
          <Minus size={13} />
        </WindowButton>
        <WindowButton title={maximized ? 'Restaurer' : 'Agrandir'} onClick={onToggleMaximize}>
          {maximized ? <RestoreIcon /> : <Square size={11} />}
        </WindowButton>
        <WindowButton danger title="Fermer" onClick={() => void handleClose()}>
          <X size={14} />
        </WindowButton>
      </div>
    </div>
  );
}

function WindowButton({
  children,
  title,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  title: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`flex h-full w-[46px] items-center justify-center border-l border-ink-800 transition-colors ${
        danger
          ? 'text-ink-200 hover:bg-danger hover:text-white'
          : 'text-ink-200 hover:bg-ink-700 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

function RestoreIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 11 11" fill="none" aria-hidden="true">
      <rect x="1" y="3" width="7" height="7" stroke="currentColor" strokeWidth="1.2" />
      <path d="M3 3V1h7v7H8" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
