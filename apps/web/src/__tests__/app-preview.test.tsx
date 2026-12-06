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
  it('defaults to desktop on wide screens and switches manually across desktop, app, and keyboard', () => {
    mockMedia({ mobile: false, reducedMotion: false });
    const { container, getByRole, getByTestId, queryByTestId } = render(<AppPreview locale="fr" />);

    const root = container.firstElementChild;
    expect(root?.getAttribute('data-preview-mode')).toBe('desktop');
    expect(root?.getAttribute('data-auto-play')).toBe('true');
    expect(getByTestId('desktop-preview')).toBeTruthy();
    expect(queryByTestId('app-preview')).toBeNull();
    expect(queryByTestId('keyboard-preview')).toBeNull();
    expect(container.textContent).toContain('Liste du marché');
    expect(container.textContent).toContain('100 % hors ligne · Sans Internet');

    // Manual tab click switches to Mobile App and pauses auto-play
    fireEvent.click(getByRole('tab', { name: 'Application' }));
    expect(root?.getAttribute('data-preview-mode')).toBe('app');
    expect(root?.getAttribute('data-auto-play')).toBe('false');
    expect(getByTestId('app-preview')).toBeTruthy();
    expect(queryByTestId('desktop-preview')).toBeNull();
    expect(container.textContent).toContain('09:41');
    expect(container.textContent).toContain('Hors ligne');

    // Manual tab click switches to Keyboard scene
    fireEvent.click(getByRole('tab', { name: 'Clavier' }));
    expect(root?.getAttribute('data-preview-mode')).toBe('keyboard');
    expect(getByTestId('keyboard-preview')).toBeTruthy();
    expect(getByTestId('keyboard-stage')).toBeTruthy();
    expect(container.textContent).toContain('Komz · Hors ligne');
    expect(container.textContent).toContain('T’arrives vers quelle heure ?');
  });

  it('defaults to mobile app scene on narrow mobile screens (< 640px)', () => {
    mockMedia({ mobile: true, reducedMotion: false });
    const { getByTestId, queryByTestId } = render(<AppPreview locale="en" />);

    expect(getByTestId('app-preview')).toBeTruthy();
    expect(queryByTestId('desktop-preview')).toBeNull();
  });

  it('auto-cycles through desktop -> app -> keyboard -> desktop and pauses cleanly on tab click', () => {
    vi.useFakeTimers();
    mockMedia({ mobile: false, reducedMotion: false });

    const { container, getByRole, getByTestId, queryByTestId } = render(<AppPreview locale="fr" />);
    expect(getByTestId('desktop-preview')).toBeTruthy();
    expect(getByTestId('scene-progress-bar')).toBeTruthy();

    // Advance past 7.6s -> auto-advances to App scene
    act(() => {
      vi.advanceTimersByTime(7650);
    });
    expect(getByTestId('app-preview')).toBeTruthy();

    // Advance another 7.6s -> auto-advances to Keyboard scene
    act(() => {
      vi.advanceTimersByTime(7650);
    });
    expect(getByTestId('keyboard-preview')).toBeTruthy();

    // Advance another 7.6s -> loops back to Desktop
    act(() => {
      vi.advanceTimersByTime(7650);
    });
    expect(getByTestId('desktop-preview')).toBeTruthy();

    // Clicking a tab pauses auto-cycle so it stays locked on Keyboard
    fireEvent.click(getByRole('tab', { name: 'Clavier' }));
    expect(queryByTestId('scene-progress-bar')).toBeNull();
    expect(container.firstElementChild?.getAttribute('data-auto-play')).toBe('false');

    act(() => {
      vi.advanceTimersByTime(16000);
    });
    expect(getByTestId('keyboard-preview')).toBeTruthy();

    // Clicking the auto-play toggle resumes cycling
    fireEvent.click(getByTestId('preview-autoplay-toggle'));
    expect(container.firstElementChild?.getAttribute('data-auto-play')).toBe('true');
    expect(getByTestId('scene-progress-bar')).toBeTruthy();
  });

  it('streams Breton words progressively and crystallizes provisional words into committed text', () => {
    vi.useFakeTimers();
    mockMedia({ mobile: false, reducedMotion: false });

    const { container } = render(<AppPreview locale="fr" />);
    const initialWords = container.querySelectorAll('[data-word-state]');
    const initialProvisional = container.querySelectorAll('[data-word-state="provisional"]');

    expect(initialWords.length).toBeGreaterThan(3);
    expect(initialProvisional.length).toBeGreaterThan(0);

    // Advance word-by-word until the full Breton sentence crystallizes
    for (let step = 0; step < 25; step += 1) {
      if (container.querySelectorAll('[data-word-state="provisional"]').length === 0) break;
      act(() => {
        vi.advanceTimersByTime(420);
      });
    }

    const settledProvisional = container.querySelectorAll('[data-word-state="provisional"]');
    const transcript = container.querySelector('[data-testid="preview-transcript"]');
    expect(settledProvisional.length).toBe(0);
    expect(transcript?.textContent).toBe(translations.fr['preview.sample1']);
  });

  it('choreographs the Keyboard scene step by step from mic tap to sent Breton bubble', () => {
    vi.useFakeTimers();
    mockMedia({ mobile: false, reducedMotion: false });

    const { container, getByRole, getByTestId, queryByTestId } = render(<AppPreview locale="br" />);

    fireEvent.click(getByRole('tab', { name: 'Klavier' }));

    const kbPreview = getByTestId('keyboard-preview');
    expect(kbPreview.getAttribute('data-keyboard-phase')).toBe('tap-mic');
    expect(getByTestId('keyboard-mic-tap-halo')).toBeTruthy();
    expect(queryByTestId('keyboard-sent-bubble')).toBeNull();
    expect(container.textContent).toContain('Da bet eur e tegouezhez ?');

    // Step 2: listening (Dynamic Island activates)
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(kbPreview.getAttribute('data-keyboard-phase')).toBe('listening');
    expect(
      container.querySelector('[data-dynamic-island-active="true"]')
    ).not.toBeNull();

    // Step 3: dictating Breton words directly into the message input field
    act(() => {
      vi.advanceTimersByTime(450);
    });
    expect(kbPreview.getAttribute('data-keyboard-phase')).toBe('dictating');
    expect(getByTestId('keyboard-composer-text').textContent).toContain('Demat');

    // Advance through all dictated words, send tap halo, and sent state
    for (let step = 0; step < 24; step += 1) {
      if (kbPreview.getAttribute('data-keyboard-phase') === 'sent') break;
      act(() => {
        vi.advanceTimersByTime(400);
      });
    }

    expect(kbPreview.getAttribute('data-keyboard-phase')).toBe('sent');
    expect(getByTestId('keyboard-sent-bubble').textContent).toBe(
      translations.br['preview.keyboardDictation']
    );
    expect(getByTestId('keyboard-sent-caption').textContent).toContain(
      'Diktet er c’hlavier · 100 % ezlinenn'
    );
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

  it('disables auto-rotation and shows full static content immediately under prefers-reduced-motion: reduce', () => {
    mockMedia({ mobile: false, reducedMotion: true });
    const { container, getByRole, getByTestId, queryByTestId } = render(<AppPreview locale="en" />);

    expect(container.firstElementChild?.getAttribute('data-auto-play')).toBe('false');
    expect(queryByTestId('scene-progress-bar')).toBeNull();
    expect(queryByTestId('preview-autoplay-toggle')).toBeNull();

    const transcript = container.querySelector('[data-testid="preview-transcript"]');
    const provisional = container.querySelectorAll('[data-word-state="provisional"]');
    expect(transcript?.textContent).toBe(translations.en['preview.sample1']);
    expect(provisional.length).toBe(0);
    expect(container.textContent).toContain('Text ready');

    // Keyboard scene immediately renders the completed conversation & caption
    fireEvent.click(getByRole('tab', { name: 'Keyboard' }));
    expect(getByTestId('keyboard-preview').getAttribute('data-keyboard-phase')).toBe('sent');
    expect(getByTestId('keyboard-sent-bubble').textContent).toBe(
      translations.en['preview.keyboardDictation']
    );
    expect(getByTestId('keyboard-sent-caption').textContent).toContain(
      'Dictated in keyboard · 100% offline'
    );
  });
});
