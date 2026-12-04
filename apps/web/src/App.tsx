import { useMemo } from 'react';
import { AboutSection } from './components/AboutSection';
import { DownloadSection } from './components/DownloadSection';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { OpenSourceSection } from './components/OpenSourceSection';
import { SimplicitySection } from './components/SimplicitySection';
import { useLocale } from './i18n/useLocale';
import { detectPlatform } from './lib/platform';
import { useTheme } from './lib/theme';

export function App() {
  const { locale, setLocale } = useLocale();
  const { theme, toggleTheme } = useTheme();
  const platform = useMemo(() => detectPlatform(), []);

  return (
    <div id="top" className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      <main>
        <Hero
          locale={locale}
          setLocale={setLocale}
          theme={theme}
          toggleTheme={toggleTheme}
          platform={platform}
        />
        <SimplicitySection locale={locale} />
        <DownloadSection locale={locale} platform={platform} />
        <OpenSourceSection locale={locale} />
        <AboutSection locale={locale} />
      </main>
      <Footer
        locale={locale}
        setLocale={setLocale}
        theme={theme}
        toggleTheme={toggleTheme}
      />
    </div>
  );
}

export default App;
