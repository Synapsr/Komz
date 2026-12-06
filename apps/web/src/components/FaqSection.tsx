import { t, type Locale, type TranslationKey } from '../i18n/translations';
import { ChevronDownIcon } from './Icons';

export interface FaqSectionProps {
  locale: Locale;
}

const FAQ_ITEMS: ReadonlyArray<{ id: string; q: TranslationKey; a: TranslationKey }> = [
  { id: 'offline', q: 'faq.q1', a: 'faq.a1' },
  { id: 'free', q: 'faq.q2', a: 'faq.a2' },
  { id: 'privacy', q: 'faq.q3', a: 'faq.a3' },
  { id: 'dialects', q: 'faq.q4', a: 'faq.a4' },
  { id: 'devices', q: 'faq.q5', a: 'faq.a5' },
  { id: 'models', q: 'faq.q6', a: 'faq.a6' },
];

export function FaqSection({ locale }: FaqSectionProps) {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="mx-auto max-w-[1060px] scroll-mt-10 px-6 py-14 sm:py-20"
    >
      <div data-reveal="" className="max-w-[660px]">
        <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
          {t(locale, 'faq.eyebrow')}
        </p>
        <h2
          id="faq-heading"
          className="mt-2.5 text-[30px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
        >
          {t(locale, 'faq.title')}
        </h2>
      </div>

      <div data-reveal="" data-reveal-delay="1" className="mt-9 space-y-3">
        {FAQ_ITEMS.map((item, index) => (
          <details
            key={item.id}
            open={index === 0 ? true : undefined}
            className="group rounded-[22px] bg-[var(--surface-variant)] px-6 py-5 transition-colors"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] leading-[1.4] font-semibold tracking-[-0.015em] text-[var(--text-primary)] sm:text-[17px] [&::-webkit-details-marker]:hidden">
              <span>{t(locale, item.q)}</span>
              <ChevronDownIcon className="h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <p className="mt-3 max-w-[820px] text-[15px] leading-[1.62] text-[var(--text-secondary)]">
              {t(locale, item.a)}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
