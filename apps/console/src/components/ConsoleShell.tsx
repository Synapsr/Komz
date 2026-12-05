'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AudioLines,
  Boxes,
  ExternalLink,
  KeyRound,
  Menu,
  Mic,
  Moon,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { getKomzWebUrl } from '@/lib/config';
import { LOCALE_LABELS, SUPPORTED_LOCALES, type TranslationKey } from '@/lib/i18n';
import { maskApiKey } from '@/lib/snippets';

interface NavItem {
  href: string;
  labelKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: TranslationKey;
}

const STUDIO_NAV: readonly NavItem[] = [
  { href: '/', labelKey: 'nav.stt', icon: Mic },
  { href: '/tts', labelKey: 'nav.tts', icon: AudioLines, badgeKey: 'nav.badge.soon' },
];

const PLATFORM_NAV: readonly NavItem[] = [
  { href: '/keys', labelKey: 'nav.keys', icon: KeyRound },
  { href: '/models', labelKey: 'nav.models', icon: Boxes },
  { href: '/admin', labelKey: 'nav.admin', icon: ShieldCheck },
];

function KomzMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1024 1024"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="komz-console-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0B4F4C" />
          <stop offset="52%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#99E6D8" />
        </linearGradient>
        <radialGradient id="komz-console-sun" cx="85%" cy="15%" r="60%">
          <stop offset="0%" stopColor="#F0D5B8" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#14B8A6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1024" height="1024" rx="236" fill="url(#komz-console-mark)" />
      <rect width="1024" height="1024" rx="236" fill="url(#komz-console-sun)" />
      <g fill="#FFFFFF">
        <rect x="254" y="438" width="64" height="148" rx="32" />
        <rect x="366" y="358" width="64" height="308" rx="32" />
        <rect x="480" y="294" width="64" height="436" rx="32" />
        <rect x="594" y="358" width="64" height="308" rx="32" />
        <rect x="706" y="438" width="64" height="148" rx="32" />
      </g>
    </svg>
  );
}

export function ConsoleShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const { locale, setLocale, t, theme, toggleTheme, apiKey } = useConsole();
  const [mobileOpen, setMobileOpen] = useState(false);

  const webUrl = getKomzWebUrl();
  const isConnected = apiKey.length > 0;

  const isRouteActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderNavGroup = (sectionKey: TranslationKey, items: readonly NavItem[]) => (
    <div className="space-y-1">
      <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
        {t(sectionKey)}
      </p>
      {items.map((item) => {
        const Icon = item.icon;
        const active = isRouteActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            aria-current={active ? 'page' : undefined}
            className={`group flex items-center justify-between gap-2 rounded-[12px] px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? 'bg-[var(--surface-variant)] text-[var(--text-primary)] shadow-[inset_0_0_0_1px_var(--border)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--surface-variant)]/70 hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  active
                    ? 'text-[var(--signature)]'
                    : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                }`}
              />
              <span className="truncate">{t(item.labelKey)}</span>
            </span>
            {item.badgeKey && (
              <span className="shrink-0 rounded-full bg-[var(--signature-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-on-signature-subtle)]">
                {t(item.badgeKey)}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-6 p-4">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-between gap-2 px-1">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 text-[var(--text-primary)]"
          >
            <KomzMark className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[16px] font-semibold tracking-tight">Komz</span>
                <span className="rounded-full bg-[var(--signature-subtle)] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--text-on-signature-subtle)] uppercase">
                  Cloud
                </span>
              </div>
              <p className="truncate text-[11px] text-[var(--text-secondary)]">
                {t('brand.tagline')}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={t('nav.closeMenu')}
            className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-variant)] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Console navigation" className="space-y-5">
          {renderNavGroup('nav.section.studio', STUDIO_NAV)}
          {renderNavGroup('nav.section.platform', PLATFORM_NAV)}
        </nav>
      </div>

      {/* Footer: API key indicator, language/theme switchers, site link */}
      <div className="space-y-3 border-t border-[var(--border)] pt-4">
        <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isConnected ? 'bg-[var(--success)]' : 'bg-[var(--text-secondary)]/40'
                }`}
              />
              {isConnected ? t('nav.apiKey.connected') : t('nav.apiKey.disconnected')}
            </span>
          </div>
          {isConnected ? (
            <div className="mt-2 space-y-2">
              <p className="truncate rounded-[8px] bg-[var(--surface-variant)] px-2 py-1 font-mono text-[11px] text-[var(--text-secondary)]">
                {maskApiKey(apiKey)}
              </p>
              <Link
                href="/keys"
                onClick={() => setMobileOpen(false)}
                className="komz-pill-secondary w-full px-3 py-1.5 text-xs"
              >
                {t('nav.apiKey.manageCta')}
              </Link>
            </div>
          ) : (
            <Link
              href="/keys"
              onClick={() => setMobileOpen(false)}
              className="komz-pill-primary mt-2.5 w-full px-3 py-2 text-center text-xs"
            >
              {t('nav.apiKey.connectCta')}
            </Link>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label={t('nav.languageLabel')}
            className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg)] p-0.5"
          >
            {SUPPORTED_LOCALES.map((loc) => {
              const selected = locale === loc;
              return (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocale(loc)}
                  aria-pressed={selected}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    selected
                      ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {LOCALE_LABELS[loc]}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t('nav.themeToLight') : t('nav.themeToDark')}
            title={theme === 'dark' ? t('nav.themeToLight') : t('nav.themeToDark')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-variant)] hover:text-[var(--text-primary)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <a
          href={webUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-[10px] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-variant)] hover:text-[var(--text-primary)]"
        >
          <span className="truncate">{t('nav.backToSite')}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
        </a>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[272px] shrink-0 border-r border-[var(--border)] bg-[var(--surface)] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[288px] max-w-[85vw] border-r border-[var(--border)] bg-[var(--surface)] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t('nav.openMenu')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text-primary)]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/" className="flex items-center gap-2">
              <KomzMark className="h-6 w-6" />
              <span className="text-sm font-semibold tracking-tight">Komz Cloud</span>
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/keys"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isConnected ? 'bg-[var(--success)]' : 'bg-[var(--text-secondary)]/40'
                }`}
              />
              <span>{isConnected ? 'API' : t('nav.keys')}</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t('nav.themeToLight') : t('nav.themeToDark')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
