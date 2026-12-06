import { t, type Locale } from '../i18n/translations';

export interface EditorialStatementProps {
  locale: Locale;
}

/**
 * Centered Sondine-style editorial statement with subtle ambient ocean halo
 * and generous vertical rhythm.
 */
export function EditorialStatement({ locale }: EditorialStatementProps) {
  return (
    <section
      aria-labelledby="editorial-statement-heading"
      className="relative mx-auto max-w-[960px] px-6 pt-20 pb-12 text-center sm:pt-28 sm:pb-16"
    >
      {/* Subtle Mer d'Iroise ambient glow behind statement */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-64 w-[min(90vw,640px)] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-20 blur-3xl"
        style={{
          background:
            'radial-gradient(ellipse at center, var(--signature-bright) 0%, var(--signature-mid) 45%, transparent 76%)',
        }}
      />

      <p
        data-reveal=""
        className="inline-flex items-center gap-2 rounded-full bg-[var(--signature-subtle)] px-3.5 py-1 text-[12px] font-semibold tracking-[0.04em] text-[var(--text-on-signature-subtle)] uppercase"
      >
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]" />
        <span>{t(locale, 'editorial.eyebrow')}</span>
      </p>

      <h2
        id="editorial-statement-heading"
        data-reveal=""
        data-reveal-delay="1"
        className="mx-auto mt-5 max-w-[820px] text-[28px] leading-[1.18] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[42px] md:text-[46px]"
      >
        {t(locale, 'editorial.titleBefore')}
        <span className="text-[var(--signature)]">{t(locale, 'editorial.titleHighlight')}</span>
        {t(locale, 'editorial.titleAfter')}
      </h2>

      <p
        data-reveal=""
        data-reveal-delay="2"
        className="mx-auto mt-5 max-w-[620px] text-[16px] leading-[1.64] text-[var(--text-secondary)] sm:text-[18px]"
      >
        {t(locale, 'editorial.body')}
      </p>
    </section>
  );
}
