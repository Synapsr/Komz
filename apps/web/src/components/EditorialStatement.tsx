import { CATALOG_METRICS } from '../data/modelsData';
import { t, type Locale } from '../i18n/translations';

export interface EditorialStatementProps {
  locale: Locale;
}

/**
 * Centered Sondine-style editorial statement paired with bold Apple-keynote
 * headline proof figures (48× faster, 9× lighter, #1 for Breton, 0 € free & open).
 */
export function EditorialStatement({ locale }: EditorialStatementProps) {
  const highlights = [
    {
      id: 'faster',
      value: `${CATALOG_METRICS.cpuRatio}×`,
      label: t(locale, 'editorial.stat1.label'),
      detail: t(locale, 'editorial.stat1.detail'),
      statClass: 'komz-stat-ocean',
      barClass: 'komz-frame-ocean',
      glow: 'radial-gradient(circle at 80% 10%, rgba(45, 212, 191, 0.22), transparent 65%)',
    },
    {
      id: 'lighter',
      value: `${CATALOG_METRICS.sizeRatio}×`,
      label: t(locale, 'editorial.stat2.label'),
      detail: t(locale, 'editorial.stat2.detail'),
      statClass: 'komz-stat-sunset',
      barClass: 'komz-frame-sunset',
      glow: 'radial-gradient(circle at 80% 10%, rgba(235, 134, 48, 0.22), transparent 65%)',
    },
    {
      id: 'best',
      value: t(locale, 'editorial.stat3.value'),
      label: t(locale, 'editorial.stat3.label'),
      detail: t(locale, 'editorial.stat3.detail'),
      statClass: 'komz-stat-twilight',
      barClass: 'komz-frame-twilight',
      glow: 'radial-gradient(circle at 80% 10%, rgba(109, 92, 224, 0.2), transparent 65%)',
    },
    {
      id: 'free',
      value: t(locale, 'editorial.stat4.value'),
      label: t(locale, 'editorial.stat4.label'),
      detail: t(locale, 'editorial.stat4.detail'),
      statClass: 'komz-stat-emerald',
      barClass: 'komz-frame-emerald',
      glow: 'radial-gradient(circle at 80% 10%, rgba(20, 163, 127, 0.22), transparent 65%)',
    },
  ];

  return (
    <section
      aria-labelledby="editorial-statement-heading"
      className="relative mx-auto max-w-[1060px] px-6 pt-20 pb-12 sm:pt-28 sm:pb-16"
    >
      {/* Warm Finistère sunset + sea-glass ambient aura behind statement */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-14 left-1/2 -z-10 h-72 w-[min(92vw,760px)] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{
          background:
            'radial-gradient(ellipse at 30% 50%, rgba(234, 147, 60, 0.55) 0%, transparent 58%), radial-gradient(ellipse at 72% 50%, rgba(45, 212, 191, 0.6) 0%, transparent 60%)',
        }}
      />

      <div className="mx-auto max-w-[820px] text-center">
        <p
          data-reveal=""
          className="inline-flex items-center gap-2 rounded-full bg-[var(--signature-subtle)] px-4 py-1.5 text-[12px] font-semibold tracking-[0.04em] text-[var(--text-on-signature-subtle)] uppercase"
        >
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]" />
          <span>{t(locale, 'editorial.eyebrow')}</span>
        </p>

        <h2
          id="editorial-statement-heading"
          data-reveal=""
          data-reveal-delay="1"
          className="mx-auto mt-5 text-[30px] leading-[1.12] font-semibold tracking-[-0.036em] text-[var(--text-primary)] sm:text-[46px] md:text-[52px]"
        >
          {t(locale, 'editorial.titleBefore')}
          <span className="komz-stat-sunset">{t(locale, 'editorial.titleHighlight')}</span>
          {t(locale, 'editorial.titleAfter')}
        </h2>

        <p
          data-reveal=""
          data-reveal-delay="2"
          className="mx-auto mt-5 max-w-[600px] text-[16px] leading-[1.62] text-[var(--text-secondary)] sm:text-[18px]"
        >
          {t(locale, 'editorial.body')}
        </p>
      </div>

      {/* Apple-keynote big marketing figures */}
      <div
        data-apple-stats=""
        className="mt-12 grid grid-cols-2 gap-4 sm:mt-14 lg:grid-cols-4 lg:gap-5"
      >
        {highlights.map((item, idx) => (
          <article
            key={item.id}
            data-apple-stat={item.id}
            data-reveal=""
            data-reveal-delay={String((idx % 3) + 1)}
            className="komz-card-hover relative overflow-hidden rounded-[26px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
            style={{ backgroundImage: item.glow }}
          >
            <div
              aria-hidden="true"
              className={`h-1 w-10 rounded-full ${item.barClass}`}
            />
            <p
              className={`mt-4 text-[40px] leading-none font-semibold tracking-[-0.045em] tabular-nums sm:text-[52px] ${item.statClass}`}
            >
              {item.value}
            </p>
            <p className="mt-3 text-[16px] leading-[1.25] font-semibold tracking-[-0.018em] text-[var(--text-primary)] sm:text-[17px]">
              {item.label}
            </p>
            <p className="mt-1 text-[13.5px] leading-[1.45] text-[var(--text-secondary)]">
              {item.detail}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
