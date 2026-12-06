import { useEffect, useState } from 'react';
import { getReducedMotionPreference } from '../lib/skyShader';
import type { ThemeMode } from '../lib/theme';

export interface SkyWordProps {
  children: string;
  theme: ThemeMode;
  className?: string;
  maxFps?: number;
}

/**
 * Pure CSS coastal gradient text highlight for hero and closing headings.
 * Zero WebGL2 / canvas.toBlob overhead — crisp typography at 0% CPU cost.
 */
export function SkyWord({
  children,
  theme,
  className = '',
}: SkyWordProps) {
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    setReducedMotion(getReducedMotionPreference());

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  return (
    <span
      data-sky-word=""
      data-sky-state="css"
      data-theme-mode={theme}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className={`sky-word-text inline-block bg-clip-text text-transparent ${className}`}
    >
      {children}
    </span>
  );
}
