import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppPreview } from '../components/AppPreview';
import { translations } from '../i18n/translations';

function mockMedia({ mobile = false, reducedMotion = false } = {}) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches:
        query === '(max-width: 639px)'
          ? mobile
          : query === '(prefers-reduced-motion: reduce)'
            ? reducedMotion
            : false,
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
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('AppPreview', () => {
  it('defaults to Computer on wide screens and switches cleanly to Phone', () => {
    mockMedia({ mobile: false, reducedMotion: false });
    const { container, getByRole, getByTestId, queryByTestId } = render(<AppPreview locale="fr" />);

    expect(getByTestId('desktop-preview')).toBeTruthy();
    expect(queryByTestId('phone-preview')).toBeNull();
    expect(container.textContent).toContain('Liste du marché');
    expect(container.textContent).toContain('100 % hors ligne · Sans Internet');

    fireEvent.click(getByRole('tab', { name: 'Téléphone' }));

    expect(getByTestId('phone-preview')).toBeTruthy();
    expect(queryByTestId('desktop-preview')).toBeNull();
    expect(container.textContent).toContain('09:41');
    expect(container.textContent).toContain('Hors ligne');
  });

  it('defaults to Phone on narrow mobile screens (< 640px)', () => {
    mockMedia({ mobile: true, reducedMotion: false });
    const { getByTestId, queryByTestId } = render(<AppPreview locale="en" />);

    expect(getByTestId('phone-preview')).toBeTruthy();
    expect(queryByTestId('desktop-preview')).toBeNull();
  });

  it('streams words progressively and crystallizes provisional words into committed text', () => {
    vi.useFakeTimers();
    mockMedia({ mobile: false, reducedMotion: false });

    const { container } = render(<AppPreview locale="fr" />);
    const initialWords = container.querySelectorAll('[data-word-state]');
    const initialProvisional = container.querySelectorAll('[data-word-state="provisional"]');

    expect(initialWords.length).toBeGreaterThan(5);
    expect(initialProvisional.length).toBeGreaterThan(0);

    // Advance one word/settle step at a time until the sentence settles cleanly
    for (let step = 0; step < 12; step += 1) {
      if (container.querySelectorAll('[data-word-state="provisional"]').length === 0) break;
      act(() => {
        vi.advanceTimersByTime(450);
      });
    }

    const settledProvisional = container.querySelectorAll('[data-word-state="provisional"]');
    const transcript = container.querySelector('[data-testid="preview-transcript"]');
    expect(settledProvisional.length).toBe(0);
    expect(transcript?.textContent).toBe(translations.fr['preview.sample1']);
  });

  it('pauses recording to show ready state and shows Copied! feedback for 2 seconds', () => {
    vi.useFakeTimers();
    mockMedia({ mobile: false, reducedMotion: false });

    const { getByTestId, container } = render(<AppPreview locale="fr" />);

    fireEvent.click(getByTestId('preview-record-toggle'));
    expect(container.textContent).toContain('Texte prêt');
    expect(getByTestId('preview-record-toggle').textContent).toContain('Parler');

    const copyButton = getByTestId('preview-copy-button');
    fireEvent.click(copyButton);
    expect(copyButton.textContent).toContain('Copié !');

    act(() => {
      vi.advanceTimersByTime(2100);
    });

    expect(copyButton.textContent).toContain('Copier le texte');
  });

  it('shows full static text immediately under prefers-reduced-motion: reduce', () => {
    mockMedia({ mobile: false, reducedMotion: true });
    const { container } = render(<AppPreview locale="en" />);

    const transcript = container.querySelector('[data-testid="preview-transcript"]');
    const provisional = container.querySelectorAll('[data-word-state="provisional"]');

    expect(transcript?.textContent).toBe(translations.en['preview.sample1']);
    expect(provisional.length).toBe(0);
    expect(container.textContent).toContain('Text ready');
  });
});
