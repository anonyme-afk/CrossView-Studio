import { AlertCircle, CheckCircle2, GitBranch, MapPin, Smartphone } from 'lucide-react';
import type { Ide } from '../hooks/useIde';

// Bottom status strip, following the workbench template.
export function StatusBar({ ide, landscape }: { ide: Ide; landscape?: boolean }) {
  const errors = ide.logs.filter((l) => l.stream === 'stderr').length;
  return (
    <footer className="flex h-6 shrink-0 items-center gap-3 border-t border-ink-700 bg-ink-900 px-3 text-[10.5px] text-ink-400 no-select">
      <span className="flex items-center gap-1 text-accent-400">
        <GitBranch size={11} /> main
      </span>
      {errors > 0 ? (
        <span className="flex items-center gap-1 text-danger">
          <AlertCircle size={11} /> {errors} erreur{errors > 1 ? 's' : ''}
        </span>
      ) : (
        <span className="flex items-center gap-1 text-ok">
          <CheckCircle2 size={11} /> Prêt
        </span>
      )}
      <span className="flex items-center gap-1">
        <Smartphone size={11} /> {ide.androidFrame ? 'Émulateur connecté' : 'Émulateur hors ligne'}
      </span>
      <span className="flex items-center gap-1">
        <MapPin size={11} /> {landscape ? 'Paysage' : 'Portrait'}
      </span>
      <span className="ml-auto">{ide.project?.detail ?? 'Aucun projet'}</span>
      <span className="text-ink-500">UTF-8</span>
      <span className="text-ink-500">LF</span>
    </footer>
  );
}
