// Theme manager: persists 'light' | 'dark' | 'system' in localStorage
// and synchronizes header toggle + footer 3-state segmented control.

export type ThemeChoice = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'komz-theme';

function getStoredTheme(): ThemeChoice {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // Ignore storage errors (private mode / disabled storage)
  }
  return 'system';
}

function getEffectiveTheme(choice: ThemeChoice): 'light' | 'dark' {
  if (choice === 'light' || choice === 'dark') return choice;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(choice: ThemeChoice): void {
  try {
    if (choice === 'system') {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, choice);
    }
  } catch {
    // Ignore storage errors
  }

  if (choice === 'light' || choice === 'dark') {
    document.documentElement.dataset.theme = choice;
  } else {
    delete document.documentElement.dataset.theme;
  }

  syncThemeControls(choice);
  window.dispatchEvent(new CustomEvent('komz:theme-change', { detail: { choice } }));
}

function syncThemeControls(choice: ThemeChoice): void {
  const effective = getEffectiveTheme(choice);

  // Sync segmented footer buttons
  document.querySelectorAll<HTMLButtonElement>('[data-theme-choice]').forEach((btn) => {
    const isActive = btn.dataset.themeChoice === choice;
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    btn.classList.toggle('is-active', isActive);
  });

  // Sync compact header toggle button
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
    btn.dataset.effectiveTheme = effective;
    const labelLight = btn.dataset.labelToLight ?? 'Switch to light theme';
    const labelDark = btn.dataset.labelToDark ?? 'Switch to dark theme';
    btn.setAttribute('aria-label', effective === 'dark' ? labelLight : labelDark);
    btn.setAttribute('title', effective === 'dark' ? labelLight : labelDark);
  });
}

export function initThemeControls(): void {
  const initial = getStoredTheme();
  syncThemeControls(initial);

  document.querySelectorAll<HTMLButtonElement>('[data-theme-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.themeChoice;
      if (next === 'light' || next === 'dark' || next === 'system') {
        applyTheme(next);
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const current = getEffectiveTheme(getStoredTheme());
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
  });

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener?.('change', () => {
    if (getStoredTheme() === 'system') {
      syncThemeControls('system');
      window.dispatchEvent(new CustomEvent('komz:theme-change', { detail: { choice: 'system' } }));
    }
  });
}
