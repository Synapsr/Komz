import { useEffect, useRef, type RefObject } from 'react';
import { getReducedMotionPreference } from './skyShader';

/**
 * Progressive, SSG-safe scroll reveal hook (Sondine pattern).
 *
 * - Without JS (SSG HTML) or under `prefers-reduced-motion: reduce`, all
 *   `[data-reveal]` elements stay fully visible (`opacity: 1`).
 * - Once hydrated client-side, elements below the viewport are marked
 *   `data-reveal="hidden"` and smoothly transition to `data-reveal="visible"`
 *   when they enter the viewport via IntersectionObserver.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>(
  deps: readonly unknown[] = []
): RefObject<T | null> {
  const containerRef = useRef<T | null>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root || typeof window === 'undefined') return;

    const elements = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (elements.length === 0) return;

    const reduced = getReducedMotionPreference();
    if (reduced || typeof IntersectionObserver === 'undefined') {
      for (const el of elements) {
        el.setAttribute('data-reveal', 'visible');
      }
      return;
    }

    const viewportH = window.innerHeight || 900;
    const toObserve: HTMLElement[] = [];

    for (const el of elements) {
      const rect = el.getBoundingClientRect();
      // Keep elements already in or above the current viewport visible immediately (no flash)
      if (rect.top < viewportH * 0.96) {
        el.setAttribute('data-reveal', 'visible');
      } else {
        el.setAttribute('data-reveal', 'hidden');
        toObserve.push(el);
      }
    }

    if (toObserve.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-reveal', 'visible');
            observer.unobserve(entry.target);
          }
        }
      },
      {
        rootMargin: '0px 0px -6% 0px',
        threshold: 0.08,
      }
    );

    for (const el of toObserve) {
      observer.observe(el);
    }

    return () => {
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return containerRef;
}
