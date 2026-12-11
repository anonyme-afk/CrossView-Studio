import type { ReactNode } from 'react';

// Realistic device shells drawn with CSS/SVG (no copyrighted assets).
// iPhone: Dynamic Island / notch / home indicator. Android: punch-hole camera.

interface FrameProps {
  children: ReactNode;
  width: number;
  height: number;
  landscape?: boolean;
  label: string;
  platform: 'ios' | 'android';
  deviceName: string;
  notch: 'island' | 'notch' | 'punch' | 'home';
  onScreenshot?: () => void;
}

export function DeviceFrame({
  children,
  width,
  height,
  landscape,
  label,
  platform,
  deviceName,
  notch,
  onScreenshot,
}: FrameProps) {
  const w = landscape ? height : width;
  const h = landscape ? width : height;
  // Scale the device down so it always fits the pane.
  const scale = Math.min(1, 360 / w, 560 / h);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-ink-400 no-select">
        <span className={platform === 'ios' ? 'text-ios' : 'text-android'}>{label}</span>
        <span className="text-ink-600">·</span>
        <span>{deviceName}</span>
        {onScreenshot && (
          <button
            type="button"
            onClick={onScreenshot}
            className="rounded px-1 text-ink-400 hover:bg-ink-700 hover:text-white"
            title="Capture d'écran"
          >
            ⤓
          </button>
        )}
      </div>

      <div
        style={{ width: w * scale, height: h * scale }}
        className="relative"
      >
        <div
          style={{
            width: w,
            height: h,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
          className={`relative overflow-hidden ${
            platform === 'ios'
              ? 'rounded-[44px] border-[10px] border-[#2a2f36] bg-black shadow-[0_0_0_2px_#3d444d,0_24px_60px_-12px_rgba(0,0,0,0.8)]'
              : 'rounded-[26px] border-[7px] border-[#1d2126] bg-black shadow-[0_0_0_2px_#333a42,0_20px_50px_-12px_rgba(0,0,0,0.8)]'
          }`}
        >
          {/* Screen content */}
          <div className="absolute inset-0 overflow-hidden bg-white">{children}</div>

          {/* iOS status bar */}
          {platform === 'ios' && (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-7 pt-2.5 text-[11px] font-semibold text-black">
              <span>9:41</span>
              <span className="flex items-center gap-1">
                <SignalIcon />
                <WifiIcon />
                <BatteryIcon />
              </span>
            </div>
          )}

          {/* Notch / Dynamic Island */}
          {platform === 'ios' && notch === 'island' && (
            <div className="pointer-events-none absolute left-1/2 top-2 z-30 h-[26px] w-[92px] -translate-x-1/2 rounded-full bg-black" />
          )}
          {platform === 'ios' && notch === 'notch' && (
            <div className="pointer-events-none absolute left-1/2 top-0 z-30 h-[24px] w-[150px] -translate-x-1/2 rounded-b-2xl bg-black" />
          )}
          {platform === 'ios' && notch === 'home' && (
            <div className="pointer-events-none absolute left-1/2 top-0 z-30 h-[22px] w-[130px] -translate-x-1/2 rounded-b-2xl bg-black" />
          )}
          {platform === 'android' && (
            <div className="pointer-events-none absolute left-1/2 top-2.5 z-30 h-3 w-3 -translate-x-1/2 rounded-full bg-black ring-1 ring-black/40" />
          )}

          {/* iOS home indicator */}
          {platform === 'ios' && notch !== 'home' && (
            <div className="pointer-events-none absolute bottom-1.5 left-1/2 z-30 h-[5px] w-[120px] -translate-x-1/2 rounded-full bg-black/80" />
          )}
        </div>
      </div>
    </div>
  );
}

function SignalIcon() {
  return (
    <svg width="15" height="10" viewBox="0 0 15 10" fill="currentColor" aria-hidden="true">
      <rect x="0" y="6" width="2.5" height="4" rx="0.6" />
      <rect x="4" y="4" width="2.5" height="6" rx="0.6" />
      <rect x="8" y="2" width="2.5" height="8" rx="0.6" />
      <rect x="12" y="0" width="2.5" height="10" rx="0.6" />
    </svg>
  );
}

function WifiIcon() {
  return (
    <svg width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M1 3.2a9 9 0 0 1 12 0" />
      <path d="M3.4 5.7a5.6 5.6 0 0 1 7.2 0" />
      <circle cx="7" cy="8.4" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function BatteryIcon() {
  return (
    <svg width="22" height="11" viewBox="0 0 22 11" fill="none" aria-hidden="true">
      <rect x="0.5" y="0.5" width="18" height="10" rx="2.6" stroke="currentColor" opacity="0.5" />
      <rect x="2" y="2" width="14" height="7" rx="1.4" fill="currentColor" />
      <path d="M20 3.6v3.8a2 2 0 0 0 0-3.8Z" fill="currentColor" opacity="0.5" />
    </svg>
  );
}
