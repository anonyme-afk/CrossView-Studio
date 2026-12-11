import {
  Columns2,
  FolderOpen,
  LayoutPanelLeft,
  Play,
  RefreshCw,
  Smartphone,
  Square,
  ChevronDown,
} from 'lucide-react';
import { Logo } from './Logo';
import type { Ide } from '../hooks/useIde';
import { DEVICES } from '../lib/utils';

interface ToolbarProps {
  ide: Ide;
  deviceId: string;
  onDeviceChange: (id: string) => void;
  viewMode: 'ide' | 'live';
  onViewModeChange: (mode: 'ide' | 'live') => void;
}

export function Toolbar({ ide, deviceId, onDeviceChange, viewMode, onViewModeChange }: ToolbarProps) {
  const { project, previewUrl } = ide;
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 px-3 no-select">
      <div className="flex items-center gap-2 pr-2">
        <Logo size={24} />
        <div className="leading-tight">
          <div className="text-[13px] font-semibold tracking-wide text-ink-100">CrossView Studio</div>
          <div className="text-[10px] text-ink-400">CrossView Studio</div>
        </div>
      </div>

      <div className="mx-1 h-6 w-px bg-ink-700" />

      <ToolButton icon={<FolderOpen size={15} />} label="Ouvrir un dossier" onClick={() => void ide.openFolder()} primary />

      <div className="flex min-w-0 items-center gap-2 rounded-md border border-ink-700 bg-ink-850 px-2.5 py-1.5">
        <span className={`h-2 w-2 shrink-0 rounded-full ${project ? 'bg-ok' : 'bg-ink-500'}`} />
        <span className="truncate text-xs text-ink-200">
          {project ? `${project.name} · ${project.detail}` : 'Aucun projet ouvert'}
        </span>
      </div>

      <div className="ml-auto flex items-center gap-2">
        {/* Layout switch: IDE 3 columns or Live (preview | edit | logs). */}
        <div className="flex items-center rounded-md border border-ink-700 bg-ink-850 p-0.5">
          <button
            type="button"
            title="Disposition IDE (explorateur | éditeur | aperçu)"
            aria-pressed={viewMode === 'ide'}
            onClick={() => onViewModeChange('ide')}
            className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] ${
              viewMode === 'ide' ? 'bg-ink-700 text-white' : 'text-ink-400 hover:text-ink-200'
            }`}
          >
            <LayoutPanelLeft size={12} /> IDE
          </button>
          <button
            type="button"
            title="Disposition Live (aperçu | édition | logs)"
            aria-pressed={viewMode === 'live'}
            onClick={() => onViewModeChange('live')}
            className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] ${
              viewMode === 'live' ? 'bg-ink-700 text-white' : 'text-ink-400 hover:text-ink-200'
            }`}
          >
            <Columns2 size={12} /> Live
          </button>
        </div>
        <div className="flex items-center gap-1.5 rounded-md border border-ink-700 bg-ink-850 px-2 py-1">
          <Smartphone size={13} className="text-ink-300" />
          <select
            value={deviceId}
            onChange={(e) => onDeviceChange(e.target.value)}
            className="cursor-pointer bg-transparent text-xs text-ink-200 outline-none"
            aria-label="Sélecteur d'appareil"
          >
            {DEVICES.map((d) => (
              <option key={d.id} value={d.id} className="bg-ink-800">
                {d.label}
              </option>
            ))}
          </select>
          <ChevronDown size={12} className="text-ink-400" />
        </div>

        <div className="flex items-center gap-1.5 rounded-md border border-ink-700 bg-ink-850 px-2 py-1">
          <span className="text-[10px] uppercase tracking-wide text-ink-400">AVD</span>
          <select
            value={ide.selectedAvd ?? ''}
            onChange={(e) => ide.setSelectedAvd(e.target.value || null)}
            className="max-w-36 cursor-pointer bg-transparent text-xs text-ink-200 outline-none"
            aria-label="Android Virtual Device"
          >
            {ide.avds.length === 0 && <option value="" className="bg-ink-800">Aucun AVD</option>}
            {ide.avds.map((avd) => (
              <option key={avd} value={avd} className="bg-ink-800">
                {avd}
              </option>
            ))}
          </select>
        </div>

        <ToolButton
          icon={<Play size={14} />}
          label={previewUrl ? 'Relancer la build' : 'Lancer la Build / Preview'}
          onClick={() => {
            if (previewUrl) void ide.stopPreview().then(() => ide.startPreview());
            else void ide.startPreview();
            void ide.bootAndroid();
            void ide.launchAndroidApp();
          }}
          primary
        />
        {previewUrl && (
          <ToolButton icon={<Square size={13} />} label="Arrêter" onClick={() => void ide.stopPreview()} />
        )}
        <ToolButton icon={<RefreshCw size={14} />} label="Hot Reload" onClick={ide.reloadNow} title="Hot Reload manuel (Ctrl+Shift+R)" />
      </div>
    </header>
  );
}

function ToolButton({
  icon,
  label,
  onClick,
  primary,
  title,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  primary?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? label}
      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
        primary
          ? 'bg-accent-600 text-white hover:bg-accent-500'
          : 'border border-ink-700 bg-ink-850 text-ink-200 hover:border-ink-500 hover:text-white'
      }`}
    >
      {icon}
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}
