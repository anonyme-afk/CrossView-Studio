import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Crosshair,
  LocateFixed,
  Maximize2,
  Minimize2,
  RotateCcw,
  RotateCw,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { DeviceFrame } from './DeviceFrames';
import type { Ide } from '../hooks/useIde';
import { api } from '../lib/bridge';
import { DEVICES } from '../lib/utils';

type Tab = 'dual' | 'android' | 'ios';

interface PreviewPanelProps {
  ide: Ide;
  deviceId: string;
}

export function PreviewPanel({ ide, deviceId }: PreviewPanelProps) {
  const [tab, setTab] = useState<Tab>('dual');
  const [fullscreen, setFullscreen] = useState(false);
  const [landscape, setLandscape] = useState(false);
  const [gps, setGps] = useState({ lat: 48.8566, lng: 2.3522 });
  const [gpsEnabled, setGpsEnabled] = useState(true);
  const device = DEVICES.find((d) => d.id === deviceId) ?? DEVICES[0];
  const emulatorOnline = !!ide.androidFrame;

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const sendGps = async (lat: number, lng: number) => {
    if (!gpsEnabled || !window.crossView) return;
    await api().android.setGps(lat, lng);
  };

  const rotate = async () => {
    const next = !landscape;
    setLandscape(next);
    if (window.crossView) await api().android.rotate(next);
    ide.localLog(`Rotation ${next ? 'paysage' : 'portrait'}`);
  };

  const screenshot = async () => {
    if (!window.crossView) return;
    const frame = await api().android.screenshot();
    if (!frame) {
      ide.localLog('Capture impossible : aucun appareil Android connecté', 'stderr');
      return;
    }
    const target = await api().dialog.saveFile(`crossview-android-${Date.now()}.png`);
    if (!target) return;
    const ok = await api().screenshot.save(target, frame.data);
    ide.localLog(
      ok ? `Capture enregistrée : ${target} (${frame.width}×${frame.height})` : `Échec d'écriture : ${target}`,
      ok ? 'info' : 'stderr',
    );
  };

  const showDual = tab === 'dual';
  const showAndroid = tab === 'android' || showDual;
  const showIos = tab === 'ios' || showDual;

  return (
    <section
      className={
        fullscreen
          ? 'fixed inset-0 z-50 flex min-h-0 min-w-0 flex-col border border-ink-700 bg-ink-950'
          : 'panel flex h-full min-h-0 min-w-0 flex-col'
      }
    >
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-ink-700 bg-ink-900 px-2 no-select">
        {(['dual', 'android', 'ios'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
              tab === t ? 'bg-ink-700 text-white' : 'text-ink-400 hover:text-ink-200'
            }`}
          >
            {t === 'dual' ? 'Dual' : t === 'android' ? 'Android' : 'iOS'}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-1">
          <ControlBtn
            title={fullscreen ? 'Quitter le plein écran' : 'Plein écran'}
            onClick={() => setFullscreen((v) => !v)}
          >
            {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </ControlBtn>
          <ControlBtn title={landscape ? 'Passer en portrait' : 'Passer en paysage'} onClick={() => void rotate()}>
            {landscape ? <RotateCcw size={13} /> : <RotateCw size={13} />}
          </ControlBtn>
          <ControlBtn title="Capture d'écran" onClick={() => void screenshot()}>
            <Camera size={13} />
          </ControlBtn>
          <span
            className={`ml-1 flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] ${
              emulatorOnline ? 'bg-ok/15 text-ok' : 'bg-ink-700 text-ink-400'
            }`}
            title={emulatorOnline ? 'Émulateur Android connecté' : 'Aucun émulateur connecté'}
          >
            {emulatorOnline ? <Wifi size={10} /> : <WifiOff size={10} />}
            {emulatorOnline ? 'ADB en ligne' : 'ADB hors ligne'}
          </span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-3">
        <div className={`grid h-full gap-3 ${showDual ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {showAndroid && (
            <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-ink-700 bg-ink-900">
              <PaneHeader platform="android" title="Android · Émulateur réel" subtitle={ide.deviceLabel ?? 'ADB / scrcpy'} />
              <div className="flex flex-1 items-center justify-center overflow-auto p-3">
                <DeviceFrame
                  platform="android"
                  label="Android"
                  deviceName="Émulateur AVD"
                  width={device.id.startsWith('iphone') ? 412 : device.w}
                  height={device.id.startsWith('iphone') ? 892 : device.h}
                  notch="punch"
                  landscape={landscape}
                >
                  <AndroidLiveView ide={ide} />
                </DeviceFrame>
              </div>
            </div>
          )}

          {showIos && (
            <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-ink-700 bg-ink-900">
              <PaneHeader platform="ios" title="iOS · Simulateur haute fidélité" subtitle={device.label} />
              <div className="flex flex-1 items-center justify-center overflow-auto p-3">
                <DeviceFrame
                  platform="ios"
                  label="iOS"
                  deviceName={device.label}
                  width={device.w}
                  height={device.h}
                  notch={device.notch}
                  landscape={landscape}
                >
                  <IosPreview ide={ide} />
                </DeviceFrame>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* GPS simulation strip */}
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-t border-ink-700 bg-ink-900 px-3 py-2 text-[11px] no-select">
        <button
          type="button"
          onClick={() => setGpsEnabled((v) => !v)}
          className={`flex items-center gap-1 rounded px-1.5 py-0.5 ${
            gpsEnabled ? 'bg-accent-600/20 text-accent-400' : 'bg-ink-700 text-ink-400'
          }`}
          title="Envoyer les coordonnées à l'émulateur Android (adb emu geo fix)"
        >
          <Crosshair size={11} /> GPS {gpsEnabled ? 'actif' : 'inactif'}
        </button>

        <GpsField
          label="Lat"
          value={gps.lat}
          min={-90}
          max={90}
          onChange={(lat) => {
            setGps((g) => ({ ...g, lat }));
            void sendGps(lat, gps.lng);
          }}
        />
        <GpsField
          label="Lng"
          value={gps.lng}
          min={-180}
          max={180}
          onChange={(lng) => {
            setGps((g) => ({ ...g, lng }));
            void sendGps(gps.lat, lng);
          }}
        />

        <button
          type="button"
          onClick={() => void sendGps(gps.lat, gps.lng)}
          className="flex items-center gap-1 rounded border border-ink-600 px-1.5 py-0.5 text-ink-300 hover:border-accent-600 hover:text-white"
        >
          <LocateFixed size={11} /> Envoyer
        </button>

        <div className="ml-auto flex items-center gap-2 text-[10px] text-ink-500">
          <Smartphone size={11} />
          {landscape ? 'Paysage' : 'Portrait'} · {device.label}
        </div>
      </div>
    </section>
  );
}

function PaneHeader({
  platform,
  title,
  subtitle,
}: {
  platform: 'ios' | 'android';
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-ink-800 bg-ink-850 px-3 py-1.5">
      <span className={`h-1.5 w-1.5 rounded-full ${platform === 'ios' ? 'bg-ios' : 'bg-android'}`} />
      <span className="text-[11px] font-medium text-ink-200">{title}</span>
      <span className="ml-auto truncate text-[10px] text-ink-500">{subtitle}</span>
    </div>
  );
}

function ControlBtn({
  children,
  title,
  onClick,
}: {
  children: React.ReactNode;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className="rounded p-1 text-ink-300 hover:bg-ink-700 hover:text-white"
    >
      {children}
    </button>
  );
}

function GpsField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-1 text-ink-400">
      {label}
      <input
        type="number"
        step={0.0001}
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (!Number.isNaN(v)) onChange(Math.max(min, Math.min(max, v)));
        }}
        className="w-24 rounded border border-ink-700 bg-ink-850 px-1.5 py-0.5 font-mono text-[11px] text-ink-100 outline-none focus:border-accent-600"
      />
    </label>
  );
}

function AndroidLiveView({ ide }: { ide: Ide }) {
  const ref = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  const toLocal = (e: React.MouseEvent) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0, w: 1, h: 1 };
    return { x: e.clientX - rect.left, y: e.clientY - rect.top, w: rect.width, h: rect.height };
  };

  if (!ide.androidFrame) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#101820] to-[#0a0f14] px-6 text-center text-white">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-android/15">
          <Smartphone size={22} className="text-android" />
        </div>
        <div className="text-[13px] font-semibold">Aucun émulateur connecté</div>
        <p className="max-w-56 text-[10.5px] leading-relaxed text-white/50">
          Démarrez un AVD depuis la barre supérieure. Le flux vidéo apparaîtra ici dès que ADB
          répond, avec clics et défilement à la souris.
        </p>
        {ide.toolchainProblems.length > 0 && (
          <div className="max-w-64 rounded border border-warn/30 bg-warn/10 px-2 py-1.5 text-left text-[9.5px] leading-relaxed text-warn">
            {ide.toolchainProblems.slice(0, 3).map((p) => (
              <div key={p}>• {p}</div>
            ))}
            <div className="mt-1 text-white/50">
              Installez le SDK Android (platform-tools + emulator) puis définissez ANDROID_HOME.
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className="h-full w-full cursor-pointer touch-none select-none"
      onClick={(e) => {
        const { x, y, w, h } = toLocal(e);
        if (window.crossView) void api().android.tap(x, y, w, h);
      }}
      onMouseDown={(e) => {
        const { x, y } = toLocal(e);
        dragStart.current = { x, y };
      }}
      onMouseUp={(e) => {
        const start = dragStart.current;
        dragStart.current = null;
        if (!start || !window.crossView) return;
        const { x, y } = toLocal(e);
        if (Math.hypot(x - start.x, y - start.y) > 18) {
          void api().android.swipe(start, { x, y });
        }
      }}
      title="Cliquer pour taper · glisser pour défiler"
    >
      <img
        src={`data:image/png;base64,${ide.androidFrame.data}`}
        alt="Écran de l'émulateur Android"
        className="h-full w-full object-contain"
        draggable={false}
      />
    </div>
  );
}

function IosPreview({ ide }: { ide: Ide }) {
  const [loading, setLoading] = useState(true);
  const url = ide.previewUrl;

  useEffect(() => {
    if (!url) return;
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), 4000);
    return () => clearTimeout(timer);
  }, [url, ide.hotReloadKey]);

  if (!url) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#f7f8fa] to-[#e9edf2] px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-gradient-to-br from-accent-500 to-accent-600 shadow-lg">
          <span className="text-2xl font-bold text-white">T</span>
        </div>
        <div className="text-[14px] font-semibold text-[#111827]">CrossView Preview</div>
        <p className="max-w-52 text-[10.5px] leading-relaxed text-[#6b7280]">
          Lancez la build pour afficher ici le rendu Cupertino de votre application dans un cadre
          iPhone.
        </p>
        <div className="flex gap-1.5">
          {['Cupertino', 'Hot Reload', 'Safe Area'].map((tag) => (
            <span key={tag} className="rounded-full bg-[#e5e7eb] px-2 py-0.5 text-[9px] text-[#4b5563]">
              {tag}
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-white">
      {loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white text-[11px] text-gray-500">
          Chargement du rendu iOS…
        </div>
      )}
      <iframe
        key={`${url}-${ide.hotReloadKey}`}
        src={url}
        title="Preview iOS"
        className="h-full w-full border-0 bg-white"
        onLoad={() => setLoading(false)}
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      />
    </div>
  );
}
