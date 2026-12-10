import { Files, MonitorPlay, Search, Settings, TerminalSquare } from 'lucide-react';

// Workbench activity bar (VS Code/Xcode template): the far-left rail that
// switches the primary views of the IDE.

export type Activity = 'explorer' | 'preview' | 'terminal' | 'search' | 'settings';

interface ActivityBarProps {
  active: Activity;
  onSelect: (activity: Activity) => void;
}

const ITEMS: { id: Activity; icon: React.ReactNode; label: string }[] = [
  { id: 'explorer', icon: <Files size={18} />, label: 'Explorateur' },
  { id: 'search', icon: <Search size={18} />, label: 'Recherche' },
  { id: 'preview', icon: <MonitorPlay size={18} />, label: 'Aperçu' },
  { id: 'terminal', icon: <TerminalSquare size={18} />, label: 'Terminal' },
];

export function ActivityBar({ active, onSelect }: ActivityBarProps) {
  return (
    <nav
      aria-label="Barre d'activité"
      className="flex w-11 shrink-0 flex-col items-center gap-0.5 border-r border-ink-700 bg-ink-900 py-1.5 no-select"
    >
      {ITEMS.map((item) => {
        const isActive = active === item.id;
        return (
          <button
            key={item.id}
            type="button"
            title={item.label}
            aria-label={item.label}
            aria-pressed={isActive}
            onClick={() => onSelect(item.id)}
            className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
              isActive
                ? 'bg-ink-700 text-white'
                : 'text-ink-400 hover:bg-ink-800 hover:text-ink-200'
            }`}
          >
            {isActive && (
              <span className="absolute -left-1.5 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-accent-500" />
            )}
            {item.icon}
          </button>
        );
      })}
      <div className="flex-1" />
      <button
        type="button"
        title="Paramètres"
        aria-label="Paramètres"
        onClick={() => onSelect('settings')}
        className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
          active === 'settings' ? 'bg-ink-700 text-white' : 'text-ink-400 hover:bg-ink-800 hover:text-ink-200'
        }`}
      >
        <Settings size={18} />
      </button>
    </nav>
  );
}
