import { useMemo } from 'react';
import { AboutSection } from './components/AboutSection';
import { DownloadSection } from './components/DownloadSection';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { ModelsPage } from './components/ModelsPage';
import { OpenSourceSection } from './components/OpenSourceSection';
import { SimplicitySection } from './components/SimplicitySection';
import { useLocale } from './i18n/useLocale';
import { detectPlatform } from './lib/platform';
import { useRouter } from './lib/router';
import { useTheme } from './lib/theme';

export function App() {
  const { route, navigate } = useRouter();
  const { locale, setLocale } = useLocale(route);
  const { theme, toggleTheme } = useTheme();
  const platform = useMemo(() => detectPlatform(), []);

  return (
    <div id="top" className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      <main>
        {route === 'models' ? (
          <ModelsPage
            locale={locale}
            setLocale={setLocale}
            theme={theme}
            toggleTheme={toggleTheme}
            route={route}
            onNavigate={navigate}
          />
        ) : (
          <>
            <Hero
              locale={locale}
              setLocale={setLocale}
              theme={theme}
              toggleTheme={toggleTheme}
              platform={platform}
              route={route}
              onNavigate={navigate}
            />
            <SimplicitySection locale={locale} />
            <DownloadSection locale={locale} platform={platform} onNavigate={navigate} />
            <OpenSourceSection locale={locale} onNavigate={navigate} />
            <AboutSection locale={locale} />
          </>
        )}
      </main>
      <Footer
        locale={locale}
        setLocale={setLocale}
        theme={theme}
        toggleTheme={toggleTheme}
        onNavigate={navigate}
      />
    </div>
  );
}

export default App;
