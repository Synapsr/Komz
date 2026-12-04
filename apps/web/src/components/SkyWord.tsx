import { useEffect, useRef, useState } from 'react';
import {
  createSkyProgram,
  drawSkyFrame,
  getReducedMotionPreference,
} from '../lib/skyShader';
import type { ThemeMode } from '../lib/theme';

export interface SkyWordProps {
  children: string;
  theme: ThemeMode;
  className?: string;
  maxFps?: number;
}

/**
 * Keyword filled with an animated WebGL2 coastal gradient via background-clip: text (~30 fps).
 * - Decodes each rendered frame via Image.decode() before swapping backgroundImage
 *   to avoid Safari / iOS frame flicker.
 * - Falls back seamlessly to a matching CSS gradient when WebGL2 is unavailable.
 * - Freezes cleanly under prefers-reduced-motion: reduce and pauses offscreen.
 */
export function SkyWord({
  children,
  theme,
  className = '',
  maxFps = 30,
}: SkyWordProps) {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  const [skyState, setSkyState] = useState<'fallback' | 'webgl'>('fallback');
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  themeRef.current = theme;

  useEffect(() => {
    setReducedMotion(getReducedMotionPreference());
  }, []);

  useEffect(() => {
    const span = spanRef.current;
    if (!span || typeof document === 'undefined') return;

    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 64;

    const compiled = createSkyProgram(canvas);
    if (!compiled) {
      setSkyState('fallback');
      return;
    }

    setSkyState('webgl');

    const frameIntervalMs = 1000 / Math.max(1, maxFps);
    let elapsed = 1.4;
    let lastTickMs = 0;
    let rafId = 0;
    let isVisible = true;
    let isHidden = document.hidden;
    let isReduced = getReducedMotionPreference();
    let destroyed = false;
    let decoding = false;
    let currentBlobUrl: string | null = null;

    const applyDecodedUrl = (url: string, isBlob: boolean) => {
      if (destroyed) {
        if (isBlob) URL.revokeObjectURL(url);
        return;
      }
      const img = new Image();
      img.src = url;
      const finish = () => {
        decoding = false;
        if (destroyed) {
          if (isBlob) URL.revokeObjectURL(url);
          return;
        }
        span.style.backgroundImage = `url("${url}")`;
        span.style.backgroundSize = '100% 100%';
        if (currentBlobUrl && currentBlobUrl !== url) {
          URL.revokeObjectURL(currentBlobUrl);
        }
        currentBlobUrl = isBlob ? url : null;
      };

      if (typeof img.decode === 'function') {
        img.decode().then(finish, () => {
          decoding = false;
          if (isBlob) URL.revokeObjectURL(url);
        });
      } else {
        img.onload = finish;
        img.onerror = () => {
          decoding = false;
          if (isBlob) URL.revokeObjectURL(url);
        };
      }
    };

    const renderFrame = (timeSec: number) => {
      if (destroyed || decoding) return;
      drawSkyFrame(compiled, {
        width: canvas.width,
        height: canvas.height,
        timeSeconds: timeSec,
        dark: themeRef.current === 'dark',
        grain: 0.0,
        mode: 'word',
      });

      decoding = true;
      if (typeof canvas.toBlob === 'function' && typeof URL.createObjectURL === 'function') {
        canvas.toBlob(
          (blob) => {
            if (!blob || destroyed) {
              decoding = false;
              return;
            }
            const url = URL.createObjectURL(blob);
            applyDecodedUrl(url, true);
          },
          'image/png'
        );
      } else {
        try {
          const dataUrl = canvas.toDataURL('image/png');
          applyDecodedUrl(dataUrl, false);
        } catch {
          decoding = false;
        }
      }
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
        elapsed += Math.min(deltaMs, 80) / 1000;
        lastTickMs = nowMs - (deltaMs % frameIntervalMs);
        renderFrame(elapsed);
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
        renderFrame(elapsed);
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

    motionQuery?.addEventListener?.('change', onMotionChange);
    document.addEventListener('visibilitychange', onVisibilityChange);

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
    intersectionObserver?.observe(span);

    renderFrame(elapsed);
    updateLoop();

    return () => {
      destroyed = true;
      stopLoop();
      intersectionObserver?.disconnect();
      motionQuery?.removeEventListener?.('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (currentBlobUrl) {
        URL.revokeObjectURL(currentBlobUrl);
        currentBlobUrl = null;
      }
      compiled.destroy();
    };
  }, [maxFps]);

  return (
    <span
      ref={spanRef}
      data-sky-word=""
      data-sky-state={skyState}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className={`sky-word-text inline-block bg-clip-text text-transparent ${className}`}
    >
      {children}
    </span>
  );
}
