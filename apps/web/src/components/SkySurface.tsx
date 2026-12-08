import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  createSkyProgram,
  drawSkyFrame,
  getReducedMotionPreference,
  type CompiledSkyProgram,
  type SkyPalette,
} from '../lib/skyShader';
import type { ThemeMode } from '../lib/theme';

export interface SkySurfaceProps {
  theme: ThemeMode;
  palette?: SkyPalette;
  className?: string;
  contentClassName?: string;
  children?: ReactNode;
  maxFps?: number;
  grain?: number;
  initialTime?: number;
  id?: string;
}

/**
 * Animated organic Breton coastal WebGL2 gradient surface (~15 fps).
 * - Automatically pauses offscreen (IntersectionObserver) and when tab is hidden
 * - Freezes cleanly on one harmonious frame under prefers-reduced-motion: reduce
 * - Renders an immediate CSS fallback gradient before JS init or when WebGL2 is absent
 */
export function SkySurface({
  theme,
  palette = 'ocean',
  className = '',
  contentClassName = '',
  children,
  maxFps = 15,
  grain = 0.042,
  initialTime = 2.8,
  id,
}: SkySurfaceProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  const paletteRef = useRef<SkyPalette>(palette);
  const renderNowRef = useRef<(() => void) | null>(null);
  const [skyState, setSkyState] = useState<'fallback' | 'webgl'>('fallback');
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  themeRef.current = theme;
  paletteRef.current = palette;

  useEffect(() => {
    setReducedMotion(getReducedMotionPreference());
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const compiled: CompiledSkyProgram | null = createSkyProgram(canvas);
    if (!compiled) {
      setSkyState('fallback');
      return;
    }

    setSkyState('webgl');

    const frameIntervalMs = 1000 / Math.max(1, maxFps);
    let elapsed = initialTime;
    let lastTickMs = 0;
    let rafId = 0;
    let isVisible = true;
    let isHidden = typeof document !== 'undefined' ? document.hidden : false;
    let isReduced = getReducedMotionPreference();
    let destroyed = false;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(2, Math.round(rect.width || container.clientWidth || 360));
      const cssH = Math.max(2, Math.round(rect.height || container.clientHeight || 240));
      // Half-resolution backing buffer keeps film grain organic and GPU load feather-light
      const targetW = Math.max(1, Math.round(cssW * 0.5));
      const targetH = Math.max(1, Math.round(cssH * 0.5));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    const render = (timeSec: number) => {
      if (destroyed) return;
      syncSize();
      drawSkyFrame(compiled, {
        width: canvas.width,
        height: canvas.height,
        timeSeconds: timeSec,
        dark: themeRef.current === 'dark',
        grain,
        mode: 'surface',
        palette: paletteRef.current,
      });
    };

    const shouldAnimate = () => !destroyed && isVisible && !isHidden && !isReduced;

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (nowMs: number) => {
      rafId = 0;
      if (!shouldAnimate()) return;
      if (lastTickMs === 0) lastTickMs = nowMs;
      const deltaMs = nowMs - lastTickMs;
      if (deltaMs >= frameIntervalMs) {
        elapsed += Math.min(deltaMs, 120) / 1000;
        lastTickMs = nowMs - (deltaMs % frameIntervalMs);
        render(elapsed);
      }
      rafId = requestAnimationFrame(tick);
    };

    const updateLoop = () => {
      if (shouldAnimate()) {
        if (!rafId) {
          lastTickMs = 0;
          rafId = requestAnimationFrame(tick);
        }
      } else {
        stopLoop();
        render(elapsed);
      }
    };

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    const onMotionChange = (event: MediaQueryListEvent) => {
      isReduced = event.matches;
      setReducedMotion(event.matches);
      updateLoop();
    };

    const onVisibilityChange = () => {
      isHidden = document.hidden;
      updateLoop();
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      stopLoop();
      setSkyState('fallback');
    };

    motionQuery?.addEventListener?.('change', onMotionChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('webglcontextlost', onContextLost);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => render(elapsed))
        : null;
    resizeObserver?.observe(container);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = entries.some((entry) => entry.isIntersecting);
              updateLoop();
            },
            { threshold: 0.01 }
          )
        : null;
    intersectionObserver?.observe(container);

    renderNowRef.current = () => render(elapsed);
    render(elapsed);
    updateLoop();

    return () => {
      destroyed = true;
      renderNowRef.current = null;
      stopLoop();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      motionQuery?.removeEventListener?.('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      compiled.destroy();
    };
  }, [maxFps, grain, initialTime]);

  // Trigger immediate repaint when theme or palette flips (including static / reduced-motion mode)
  useEffect(() => {
    renderNowRef.current?.();
  }, [theme, palette]);

  const fallbackPaletteClass =
    palette === 'ocean' ? '' : `sky-surface-fallback-${palette}`;

  return (
    <div
      id={id}
      ref={containerRef}
      data-sky-surface=""
      data-sky-palette={palette}
      data-sky-state={skyState}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className={`sky-surface-fallback ${fallbackPaletteClass} relative overflow-hidden ${className}`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-500 ${
          skyState === 'webgl' ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {/* Subtle atmospheric contrast veil so hero & footer white typography always exceeds WCAG AA */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            theme === 'dark'
              ? 'linear-gradient(180deg, rgba(8, 12, 16, 0.32) 0%, rgba(8, 12, 16, 0.14) 55%, rgba(8, 12, 16, 0.30) 100%)'
              : 'linear-gradient(180deg, rgba(6, 18, 30, 0.30) 0%, rgba(6, 18, 30, 0.16) 52%, rgba(6, 18, 30, 0.24) 100%)',
        }}
      />
      <div className={`relative z-10 ${contentClassName}`}>{children}</div>
    </div>
  );
}
