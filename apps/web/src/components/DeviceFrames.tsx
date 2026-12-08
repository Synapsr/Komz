import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { KomzMark } from './KomzLogo';

/**
 * Realistic, brand-neutral device hardware used by the Hero showcase.
 * Pure CSS (see `.komz-phone*` / `.komz-laptop*` in index.css): no images, no
 * extra dependency, crisp at any scale and in both light and dark themes.
 */

const ISLAND_BARS = [
  { height: 7, delay: '0.00s', duration: '0.78s' },
  { height: 12, delay: '0.14s', duration: '0.66s' },
  { height: 9, delay: '0.28s', duration: '0.84s' },
  { height: 13, delay: '0.06s', duration: '0.72s' },
  { height: 6, delay: '0.20s', duration: '0.8s' },
] as const;

function AirplaneGlyph({ className = 'h-3 w-3' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M21.2 15.6v-1.9l-7.9-4.9V3.4a1.3 1.3 0 0 0-2.6 0v5.4l-7.9 4.9v1.9l7.9-2.4v5.2l-2.1 1.6v1.6l3.4-1 3.4 1V20l-2.1-1.6v-5.2z" />
    </svg>
  );
}

function BatteryGlyph({ className = 'h-[11px] w-[24px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 27 13" fill="none" aria-hidden="true" className={className}>
      <rect x="0.6" y="0.6" width="23" height="11.8" rx="3.6" stroke="currentColor" strokeOpacity="0.38" strokeWidth="1.1" />
      <rect x="2.3" y="2.3" width="17.4" height="8.4" rx="2.1" fill="currentColor" />
      <path d="M25.2 4.6v3.8c.8-.3 1.3-1.1 1.3-1.9s-.5-1.6-1.3-1.9Z" fill="currentColor" fillOpacity="0.42" />
    </svg>
  );
}

interface DynamicIslandProps {
  active: boolean;
  reducedMotion: boolean;
}

/** Dynamic Island that morphs into a Komz "live activity" while dictating. */
export function DynamicIsland({ active, reducedMotion }: DynamicIslandProps) {
  const showActive = active && !reducedMotion;
  return (
    <div
      aria-hidden="true"
      data-dynamic-island-active={showActive ? 'true' : 'false'}
      className="komz-island"
      data-active={showActive ? 'true' : 'false'}
    >
      <span className="komz-island-content">
        <span className="flex items-center gap-1.5">
          <span className="flex h-[17px] w-[17px] items-center justify-center rounded-[5px] bg-gradient-to-br from-[#118A80] to-[#0B4F4C] text-white">
            <KomzMark variant="bars" size={13} />
          </span>
        </span>
        <span className="flex items-center gap-[2.5px]">
          {ISLAND_BARS.map((bar, idx) => (
            <span
              key={idx}
              className={`block w-[2.5px] rounded-full bg-gradient-to-t from-[#118A80] to-[#5FD4C4] ${
                showActive ? 'komz-island-bar' : ''
              }`}
              style={
                {
                  height: `${bar.height}px`,
                  animationDelay: bar.delay,
                  '--island-duration': bar.duration,
                } as CSSProperties
              }
            />
          ))}
        </span>
      </span>
    </div>
  );
}

interface PhoneFrameProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  islandActive: boolean;
  reducedMotion: boolean;
  /** Tints the status bar to sit on a translucent header (e.g. Messages). */
  statusBarClassName?: string;
}

/**
 * Modern edge-to-edge phone: graphite titanium band, side buttons, black inner
 * bezel, Dynamic Island, airplane-mode status bar (Komz works fully offline),
 * home indicator and a soft glass reflection.
 */
export function PhoneFrame({
  children,
  islandActive,
  reducedMotion,
  statusBarClassName = '',
  className = '',
  ...rest
}: PhoneFrameProps) {
  return (
    <div className={`komz-phone ${className}`} {...rest}>
      <span aria-hidden="true" className="komz-phone-btn komz-phone-btn-left" style={{ top: 118, height: 26 }} />
      <span aria-hidden="true" className="komz-phone-btn komz-phone-btn-left" style={{ top: 164, height: 46 }} />
      <span aria-hidden="true" className="komz-phone-btn komz-phone-btn-left" style={{ top: 220, height: 46 }} />
      <span aria-hidden="true" className="komz-phone-btn komz-phone-btn-right" style={{ top: 182, height: 74 }} />

      <div className="komz-phone-bezel">
        <div className="komz-phone-screen">
          <div
            aria-hidden="true"
            className={`relative z-20 flex h-[46px] shrink-0 items-center justify-between px-[26px] pt-[3px] text-[var(--text-primary)] ${statusBarClassName}`}
          >
            <span className="text-[14px] font-semibold tracking-[-0.01em] tabular-nums">9:41</span>
            <span data-phone-status="airplane" className="flex items-center gap-[5px]">
              <AirplaneGlyph className="h-[13px] w-[13px]" />
              <BatteryGlyph />
            </span>
          </div>

          <DynamicIsland active={islandActive} reducedMotion={reducedMotion} />

          <div className="relative flex min-h-0 flex-1 flex-col">{children}</div>

          <span aria-hidden="true" className="komz-phone-home" />
          <span aria-hidden="true" className="komz-device-dim" />
        </div>
      </div>
    </div>
  );
}

interface LaptopFrameProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  /** Lights up the Komz menu-bar extra while dictating. */
  recording: boolean;
}

/**
 * Brand-neutral laptop: thin black bezel with camera, aluminium edge, wallpaper,
 * minimal menu bar and an aluminium base with its opening lip.
 */
export function LaptopFrame({ children, recording, className = '', ...rest }: LaptopFrameProps) {
  return (
    <div className={`komz-laptop ${className}`} {...rest}>
      <div className="komz-laptop-lid">
        <span aria-hidden="true" className="komz-laptop-cam" />
        <div className="komz-laptop-display">
          <div
            aria-hidden="true"
            className="komz-laptop-menubar relative z-10 flex h-[22px] shrink-0 items-center justify-between px-3 text-[11px] font-medium"
          >
            <span className="flex items-center gap-3">
              <KomzMark variant="bars" size={13} />
              <span className="font-semibold">Komz</span>
            </span>
            <span className="flex items-center gap-2.5 tabular-nums">
              <span
                className={`flex h-[15px] items-center rounded-[4px] px-1 transition-colors duration-300 ${
                  recording ? 'bg-[#118A80] text-white' : ''
                }`}
              >
                <KomzMark variant="bars" size={12} />
              </span>
              <BatteryGlyph className="h-[10px] w-[22px]" />
              <span>9:41</span>
            </span>
          </div>
          <div className="komz-laptop-workspace">{children}</div>
          <span aria-hidden="true" className="komz-device-dim" />
        </div>
      </div>
      <div aria-hidden="true" className="komz-laptop-base" />
    </div>
  );
}
