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
  it('starts on keyboard with tab order keyboard -> app -> desktop and switches manually', () => {
    mockMedia({ mobile: false, reducedMotion: false });
    const { container, getAllByRole, getByRole, getByTestId, queryByTestId } = render(
      <AppPreview locale="fr" />
    );

    const tabs = getAllByRole('tab');
    expect(tabs.map((tab) => tab.getAttribute('data-preview-tab'))).toEqual([
      'keyboard',
      'app',
      'desktop',
    ]);
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual([
      'Clavier',
      'Application',
      'Ordinateur',
    ]);

    const root = container.firstElementChild;
    expect(root?.getAttribute('data-preview-mode')).toBe('keyboard');
    expect(root?.getAttribute('data-auto-play')).toBe('false');
    expect(getByTestId('keyboard-preview')).toBeTruthy();
    expect(getByTestId('keyboard-stage')).toBeTruthy();
    expect(queryByTestId('app-preview')).toBeNull();
    expect(queryByTestId('desktop-preview')).toBeNull();
    expect(container.textContent).toContain('Clavier Komz');
    expect(container.textContent).toContain('T’arrives vers quelle heure ?');

    // Manual tab click switches to Mobile App
    fireEvent.click(getByRole('tab', { name: 'Application' }));
    expect(root?.getAttribute('data-preview-mode')).toBe('app');
    expect(root?.getAttribute('data-auto-play')).toBe('false');
    expect(getByTestId('app-preview')).toBeTruthy();
    expect(queryByTestId('keyboard-preview')).toBeNull();
    expect(container.textContent).toContain('9:41');
    expect(container.textContent).toContain('Local');

    // Manual tab click switches to Desktop scene
    fireEvent.click(getByRole('tab', { name: 'Ordinateur' }));
    expect(root?.getAttribute('data-preview-mode')).toBe('desktop');
    expect(getByTestId('desktop-preview')).toBeTruthy();
    expect(queryByTestId('app-preview')).toBeNull();
    expect(container.textContent).toContain('Liste du marché');
    expect(container.textContent).toContain('100 % sur l’appareil');
  });

  it('also defaults to keyboard on narrow mobile screens (< 640px)', () => {
    mockMedia({ mobile: true, reducedMotion: false });
    const { container, getByTestId, queryByTestId } = render(<AppPreview locale="en" />);

    expect(container.firstElementChild?.getAttribute('data-preview-mode')).toBe('keyboard');
    expect(getByTestId('keyboard-preview')).toBeTruthy();
    expect(queryByTestId('app-preview')).toBeNull();
    expect(queryByTestId('desktop-preview')).toBeNull();
  });

  it('rests calmly on Keyboard by default and runs one clean guided pass when auto-play is toggled on', () => {
    vi.useFakeTimers();
    mockMedia({ mobile: false, reducedMotion: false });

    const { container, getByRole, getByTestId, queryByTestId } = render(<AppPreview locale="fr" />);
    expect(getByTestId('keyboard-preview')).toBeTruthy();
    expect(queryByTestId('scene-progress-bar')).toBeNull();

    // Stays calmly on Keyboard without forced tab rotation
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(getByTestId('keyboard-preview')).toBeTruthy();

    // User opts into guided tour -> progresses keyboard -> app -> desktop then stops cleanly
    fireEvent.click(getByTestId('preview-autoplay-toggle'));
    expect(container.firstElementChild?.getAttribute('data-auto-play')).toBe('true');
    expect(getByTestId('scene-progress-bar')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(7650);
    });
    expect(getByTestId('app-preview')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(7650);
    });
    expect(getByTestId('desktop-preview')).toBeTruthy();

    // Finishes single pass and pauses cleanly instead of looping infinitely
    act(() => {
      vi.advanceTimersByTime(7650);
    });
    expect(getByTestId('desktop-preview')).toBeTruthy();
    expect(container.firstElementChild?.getAttribute('data-auto-play')).toBe('false');
    expect(queryByTestId('scene-progress-bar')).toBeNull();

    // Clicking a tab keeps auto-play off
    fireEvent.click(getByRole('tab', { name: 'Clavier' }));
    expect(getByTestId('keyboard-preview')).toBeTruthy();
    expect(container.firstElementChild?.getAttribute('data-auto-play')).toBe('false');
  });

  it('composes the whole device family on one stage and moves the camera to the selected device', () => {
    mockMedia({ mobile: false, reducedMotion: false });
    const { container, getByRole, getByTestId } = render(<AppPreview locale="fr" />);

    const stage = getByTestId('preview-stage');
    expect(stage.classList.contains('komz-stage')).toBe(true);
    expect(stage.getAttribute('data-focus')).toBe('keyboard');

    // Laptop painted first (behind), then both phones
    const devices = Array.from(stage.querySelectorAll('[data-device]'));
    expect(devices.map((el) => el.getAttribute('data-device'))).toEqual(['desktop', 'keyboard', 'app']);

    const focusOf = () =>
      Object.fromEntries(
        Array.from(stage.querySelectorAll('[data-device]')).map((el) => [
          el.getAttribute('data-device'),
          el.getAttribute('data-focused'),
        ])
      );
    expect(focusOf()).toEqual({ desktop: 'false', keyboard: 'true', app: 'false' });

    // Background devices are decorative: hidden from assistive tech and not focusable
    const laptop = stage.querySelector('[data-device="desktop"]') as HTMLElement;
    expect(laptop.getAttribute('aria-hidden')).toBe('true');
    expect(laptop.querySelector('.komz-device-body')?.hasAttribute('inert')).toBe(true);
    const kbDevice = stage.querySelector('[data-device="keyboard"]') as HTMLElement;
    expect(kbDevice.hasAttribute('aria-hidden')).toBe(false);
    expect(kbDevice.querySelector('.komz-device-body')?.hasAttribute('inert')).toBe(false);

    // Real laptop + phone hardware
    expect(stage.querySelectorAll('.komz-phone')).toHaveLength(2);
    expect(stage.querySelectorAll('.komz-laptop')).toHaveLength(1);

    // Tab selection moves the camera
    fireEvent.click(getByRole('tab', { name: 'Application' }));
    expect(stage.getAttribute('data-focus')).toBe('app');
    expect(focusOf()).toEqual({ desktop: 'false', keyboard: 'false', app: 'true' });

    // Clicking a background device brings it to the front too
    fireEvent.click(laptop);
    expect(stage.getAttribute('data-focus')).toBe('desktop');
    expect(container.firstElementChild?.getAttribute('data-preview-mode')).toBe('desktop');
    expect(getByRole('tab', { name: 'Ordinateur' }).getAttribute('aria-selected')).toBe('true');
    expect(getByTestId('desktop-preview')).toBeTruthy();
  });

  it('shows an airplane-mode status bar on both phones and the on-device badge in every locale', () => {
    mockMedia({ mobile: false, reducedMotion: false });

    const cases: Array<{ locale: 'fr' | 'br' | 'en'; appTab: string }> = [
      { locale: 'fr', appTab: 'Application' },
      { locale: 'br', appTab: 'Arload' },
      { locale: 'en', appTab: 'App' },
    ];

    for (const { locale, appTab } of cases) {
      const { container, getByRole, getByTestId, unmount } = render(<AppPreview locale={locale} />);

      // Komz works fully offline: both phones show airplane mode, never a network label
      expect(container.querySelectorAll('[data-phone-status="airplane"]')).toHaveLength(2);

      fireEvent.click(getByRole('tab', { name: appTab }));
      const badge = translations[locale]['preview.offlineBadge'];
      expect(getByTestId('app-preview').textContent).toContain(badge);

      unmount();
    }
  });

  it('settles the laptop dictation on its own: mic back to Speak and Copy lights up briefly', () => {
    vi.useFakeTimers();
    mockMedia({ mobile: false, reducedMotion: false });

    const { container, getByRole, getByTestId } = render(<AppPreview locale="fr" />);
    fireEvent.click(getByRole('tab', { name: 'Ordinateur' }));
    expect(getByTestId('preview-record-toggle').textContent).toContain('Arrêter');

    for (let step = 0; step < 40; step += 1) {
      if (getByTestId('preview-record-toggle').textContent?.includes('Parler')) break;
      act(() => {
        vi.advanceTimersByTime(300);
      });
    }

    expect(getByTestId('preview-record-toggle').textContent).toContain('Parler');
    expect(container.textContent).toContain('Texte prêt');
    expect(getByTestId('preview-copy-button').getAttribute('data-copied')).toBe('true');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(getByTestId('preview-copy-button').getAttribute('data-copied')).toBe('false');
  });

  it('streams Breton words progressively and crystallizes provisional words into committed text', () => {
    vi.useFakeTimers();
    mockMedia({ mobile: false, reducedMotion: false });

    const { container, getByRole } = render(<AppPreview locale="fr" />);
    fireEvent.click(getByRole('tab', { name: 'Ordinateur' }));

    // Let several words stream in so both committed and provisional words are visible
    for (let step = 0; step < 5; step += 1) {
      act(() => {
        vi.advanceTimersByTime(420);
      });
    }

    const streamingWords = container.querySelectorAll('[data-word-state]');
    const streamingProvisional = container.querySelectorAll('[data-word-state="provisional"]');
    expect(streamingWords.length).toBeGreaterThan(3);
    expect(streamingProvisional.length).toBeGreaterThan(0);

    // Advance word-by-word until the full Breton sentence crystallizes
    for (let step = 0; step < 30; step += 1) {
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

  it('choreographs the Keyboard scene immediately on mount from mic tap to sent Breton bubble', () => {
    vi.useFakeTimers();
    mockMedia({ mobile: false, reducedMotion: false });

    const { container, getByTestId, queryByTestId } = render(<AppPreview locale="br" />);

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
      translations.br['preview.keyboardSentCaption']
    );
  });

  it('pauses recording to show ready state and shows Copied! feedback for 2 seconds', () => {
    vi.useFakeTimers();
    mockMedia({ mobile: false, reducedMotion: false });

    const { getByRole, getByTestId, container } = render(<AppPreview locale="fr" />);
    fireEvent.click(getByRole('tab', { name: 'Ordinateur' }));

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

    // Default keyboard scene immediately renders the completed conversation & caption
    expect(getByTestId('keyboard-preview').getAttribute('data-keyboard-phase')).toBe('sent');
    expect(getByTestId('keyboard-sent-bubble').textContent).toBe(
      translations.en['preview.keyboardDictation']
    );
    expect(getByTestId('keyboard-sent-caption').textContent).toContain(
      translations.en['preview.keyboardSentCaption']
    );

    // Desktop scene also renders settled static transcript immediately
    fireEvent.click(getByRole('tab', { name: 'Computer' }));
    const transcript = container.querySelector('[data-testid="preview-transcript"]');
    const provisional = container.querySelectorAll('[data-word-state="provisional"]');
    expect(transcript?.textContent).toBe(translations.en['preview.sample1']);
    expect(provisional.length).toBe(0);
    expect(container.textContent).toContain('Text ready');
  });
});
