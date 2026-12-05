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

function formatSidebarKeyPrefix(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 12) return `${trimmed}…`;
  return `${trimmed.slice(0, 12)}…`;
}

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
            className={`group flex items-center justify-between gap-2 rounded-[11px] px-3 py-2 text-[13.5px] font-medium transition-colors ${
              active
                ? 'bg-[var(--surface-subtle)] text-[var(--text-primary)] shadow-[inset_0_0_0_1px_var(--border)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  active
                    ? 'text-[var(--signature)]'
                    : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                }`}
              />
              <span className="whitespace-nowrap">{t(item.labelKey)}</span>
            </span>
            {item.badgeKey && (
              <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--signature-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-on-signature-subtle)]">
                {t(item.badgeKey)}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-5 p-4">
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
                <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight">
                  Komz
                </span>
                <span className="shrink-0 rounded-full bg-[var(--signature-subtle)] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--text-on-signature-subtle)] uppercase">
                  Cloud
                </span>
              </div>
              <p className="whitespace-nowrap text-[11px] text-[var(--text-secondary)]">
                {t('brand.tagline')}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={t('nav.closeMenu')}
            className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] lg:hidden"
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

      {/* Footer: API key button, language/theme switchers, site link */}
      <div className="space-y-3 border-t border-[var(--border)] pt-3.5">
        {isConnected ? (
          <Link
            href="/keys"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--success)]" />
              <span className="truncate font-mono text-[11px] font-medium text-[var(--text-primary)]">
                {formatSidebarKeyPrefix(apiKey)}
              </span>
            </span>
            <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-[var(--text-secondary)]">
              {t('nav.apiKey.manageCta')}
            </span>
          </Link>
        ) : (
          <Link
            href="/keys"
            onClick={() => setMobileOpen(false)}
            className="komz-pill-primary w-full px-3.5 py-2 text-xs whitespace-nowrap"
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0" />
            <span>{t('nav.apiKey.connectCta')}</span>
          </Link>
        )}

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
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <a
          href={webUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-[10px] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
        >
          <span className="whitespace-nowrap">{t('nav.backToSite')}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
        </a>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 border-r border-[var(--border)] bg-[var(--surface)] lg:block">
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
          <aside className="relative z-10 h-full w-[264px] max-w-[85vw] border-r border-[var(--border)] bg-[var(--surface)] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar — strictly 1 slim single-line row */}
        <header className="sticky top-0 z-30 flex h-14 flex-nowrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)]/95 px-3.5 backdrop-blur-md lg:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t('nav.openMenu')}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-primary)]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap">
              <KomzMark className="h-6 w-6 shrink-0" />
              <span className="whitespace-nowrap text-sm font-semibold tracking-tight">
                Komz Cloud
              </span>
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href="/keys"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  isConnected ? 'bg-[var(--success)]' : 'bg-[var(--text-secondary)]/50'
                }`}
              />
              <span className="whitespace-nowrap">{t('nav.keysShort')}</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t('nav.themeToLight') : t('nav.themeToDark')}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-8 sm:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
