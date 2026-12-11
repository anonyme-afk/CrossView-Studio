import { FolderOpen, Image as ImageIcon, Play, Smartphone, TerminalSquare } from 'lucide-react';
import { Logo } from './Logo';
import type { Ide } from '../hooks/useIde';

// Welcome screen shown when no project is open, in the spirit of a fresh
// VS Code window: one clear call to action, recent paths and shortcuts.
// No emoji: lucide icons only.

interface WelcomeScreenProps {
  ide: Ide;
}

export function WelcomeScreen({ ide }: WelcomeScreenProps) {
  const recent = recentProjects();
  return (
    <div className="panel flex h-full min-h-0 items-center justify-center overflow-auto bg-ink-900">
      <div className="w-full max-w-md px-8 py-10">
        <div className="flex items-center gap-3">
          <Logo size={34} />
          <div>
            <div className="text-[19px] font-semibold tracking-tight text-ink-100">CrossView Studio</div>
            <div className="text-[11px] text-ink-400">Développement mobile · Android + iOS</div>
          </div>
        </div>

        <div className="mt-8 space-y-2 text-[13px]">
          <WelcomeAction
            label="Ouvrir un dossier"
            hint="Ctrl+O"
            icon={<FolderOpen size={15} />}
            onClick={() => void ide.openFolder()}
          />
          <WelcomeAction
            label="Lancer la build / aperçu"
            hint="Ctrl+Entrée"
            icon={<Play size={15} />}
            onClick={() => void ide.startPreview()}
          />
          <WelcomeAction
            label="Ouvrir l'émulateur Android"
            hint="AVD"
            icon={<Smartphone size={15} />}
            onClick={() => void ide.bootAndroid()}
          />
          <WelcomeAction
            label="Terminal de logs"
            hint="Ctrl+`"
            icon={<TerminalSquare size={15} />}
            onClick={() => undefined}
          />
        </div>

        {recent.length > 0 && (
          <div className="mt-8">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-500">
              Récents
            </div>
            <ul className="space-y-1">
              {recent.map((item) => (
                <li key={item}>
                  <button
                    type="button"
                    onClick={() => void ide.openRoot(item, null)}
                    className="w-full truncate rounded px-2 py-1 text-left text-[12px] text-ink-300 hover:bg-ink-800 hover:text-ink-100"
                    title={item}
                  >
                    {item}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-8 rounded-lg border border-ink-700 bg-ink-850 p-3">
          <div className="flex items-center gap-2 text-[11px] font-medium text-ink-200">
            <ImageIcon size={13} className="text-accent-400" />
            Piloter l'IDE par IA
          </div>
          {ide.agentInfo ? (
            <>
              <p className="mt-1.5 text-[11px] leading-relaxed text-ink-400">
                Une API locale permet à un agent de modifier les fichiers, lancer les aperçus,
                lire les logs et prendre des captures.
              </p>
              <div className="mt-2 space-y-1 font-mono text-[10.5px] text-ink-300">
                <div className="truncate">
                  <span className="text-ink-500">URL </span>
                  {ide.agentInfo.url}
                </div>
                <div className="truncate">
                  <span className="text-ink-500">TOKEN </span>
                  {ide.agentInfo.token.slice(0, 10)}…
                </div>
              </div>
              <p className="mt-2 text-[10.5px] text-ink-500">
                Les détails complets sont dans <span className="text-ink-300">agent.json</span> et
                dans le README.
              </p>
            </>
          ) : (
            <p className="mt-1.5 text-[11px] text-ink-400">
              L'API locale démarre avec l'application.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function WelcomeAction({
  label,
  hint,
  icon,
  onClick,
}: {
  label: string;
  hint: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-ink-300 transition-colors hover:bg-ink-800 hover:text-ink-100"
    >
      <span className="text-accent-400">{icon}</span>
      <span className="flex-1">{label}</span>
      <span className="text-[10.5px] text-ink-500 group-hover:text-ink-400">{hint}</span>
    </button>
  );
}

// Persisted "recent projects" list, kept small and local to the renderer.
function recentProjects(): string[] {
  try {
    const raw = localStorage.getItem('crossview:recent');
    return raw ? (JSON.parse(raw) as string[]).slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function rememberProject(root: string) {
  try {
    const list = recentProjects().filter((p) => p !== root);
    localStorage.setItem('crossview:recent', JSON.stringify([root, ...list].slice(0, 5)));
  } catch {
    // storage unavailable: recents are a convenience only
  }
}
