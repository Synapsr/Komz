'use client';

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import type { SnippetLang } from '@/lib/snippets';

export function CopyButton({
  text,
  className = '',
  size = 'sm',
}: {
  text: string;
  className?: string;
  size?: 'xs' | 'sm';
}) {
  const { t } = useConsole();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in non-HTTPS contexts.
    }
  };

  const sizeClass = size === 'xs' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-xs';

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`komz-pill-secondary ${sizeClass} ${className}`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[var(--success)]" />
          <span>{t('common.copied')}</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>{t('common.copy')}</span>
        </>
      )}
    </button>
  );
}

const SNIPPET_TABS: readonly { id: SnippetLang; label: string }[] = [
  { id: 'curl', label: 'curl' },
  { id: 'python', label: 'Python (OpenAI SDK)' },
  { id: 'javascript', label: 'Node / TypeScript' },
];

export function CodeSnippetTabs({
  snippets,
  defaultTab = 'curl',
}: {
  snippets: Record<SnippetLang, string>;
  defaultTab?: SnippetLang;
}) {
  const [active, setActive] = useState<SnippetLang>(defaultTab);
  const currentCode = snippets[active];

  return (
    <div className="overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--bg)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-variant)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1" role="tablist">
          {SNIPPET_TABS.map((tab) => {
            const isSelected = active === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActive(tab.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  isSelected
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-pressed)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <CopyButton text={currentCode} size="xs" />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
        <code>{currentCode}</code>
      </pre>
    </div>
  );
}
