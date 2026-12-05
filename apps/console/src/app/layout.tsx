import type { Metadata } from 'next';
import React from 'react';
import { ConsoleProvider } from '@/components/ConsoleProvider';
import { ConsoleShell } from '@/components/ConsoleShell';
import './globals.css';

export const metadata: Metadata = {
  title: 'Komz Cloud — Breton Voice Studio & Developer Console',
  description:
    'Live Breton Speech-to-Text studio, OpenAI-compatible API keys & quotas, model catalog, and upcoming Breton TTS roadmap on Komz Cloud.',
  icons: {
    icon: '/favicon.svg',
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('komz_console_theme');var r=(t==='dark'||t==='light')?t:(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');var el=document.documentElement;el.dataset.theme=r;el.classList.toggle('dark',r==='dark');el.classList.toggle('light',r==='light');}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ConsoleProvider>
          <ConsoleShell>{children}</ConsoleShell>
        </ConsoleProvider>
      </body>
    </html>
  );
}
