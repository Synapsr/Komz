import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SkySurface } from '../components/SkySurface';
import { SkyWord } from '../components/SkyWord';
import { getReducedMotionPreference } from '../lib/skyShader';

function mockMatchMedia(reducedMotion: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' ? reducedMotion : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('SkySurface and SkyWord fallbacks & reduced motion', () => {
  it('renders SkySurface CSS fallback when WebGL2 is unavailable and renders SkyWord in pure CSS with zero canvas or rAF', () => {
    mockMatchMedia(false);
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame');
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    const { container } = render(
      <SkySurface theme="light">
        <h1>
          Parlez, <SkyWord theme="light">hors ligne</SkyWord>.
        </h1>
      </SkySurface>
    );

    const surface = container.querySelector('[data-sky-surface]');
    const word = container.querySelector('[data-sky-word]');

    expect(surface).not.toBeNull();
    expect(surface?.getAttribute('data-sky-state')).toBe('fallback');
    expect(surface?.className).toContain('sky-surface-fallback');

    expect(word).not.toBeNull();
    expect(word?.getAttribute('data-sky-state')).toBe('css');
    expect(word?.className).toContain('sky-word-text');
    expect(word?.textContent).toBe('hors ligne');
    expect(word?.querySelector('canvas')).toBeNull();
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it('respects prefers-reduced-motion: reduce without scheduling continuous animation', () => {
    mockMatchMedia(true);
    expect(getReducedMotionPreference()).toBe(true);

    const rafSpy = vi.spyOn(window, 'requestAnimationFrame');
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    const { container } = render(
      <SkySurface theme="dark">
        <SkyWord theme="dark">offline</SkyWord>
      </SkySurface>
    );

    const surface = container.querySelector('[data-sky-surface]');
    const word = container.querySelector('[data-sky-word]');

    expect(surface?.getAttribute('data-reduced-motion')).toBe('true');
    expect(word?.getAttribute('data-reduced-motion')).toBe('true');
    expect(rafSpy).not.toHaveBeenCalled();
  });
});
