import { t, type Locale, type TranslationKey } from '../i18n/translations';

export interface CapabilityMarqueeProps {
  locale: Locale;
}

const MARQUEE_KEYS: readonly TranslationKey[] = [
  'marquee.item1',
  'marquee.item2',
  'marquee.item3',
  'marquee.item4',
  'marquee.item5',
  'marquee.item6',
  'marquee.item7',
  'marquee.item8',
  'marquee.item9',
  'marquee.item10',
  'marquee.item11',
  'marquee.item12',
] as const;

/**
 * Smooth, hover-pausable horizontal capability marquee with gradient edge masks.
 * Falls back to a calm wrapped pill list under `prefers-reduced-motion: reduce`.
 */
export function CapabilityMarquee({ locale }: CapabilityMarqueeProps) {
  const items = MARQUEE_KEYS.map((key) => t(locale, key));

  return (
    <section
      aria-label={t(locale, 'marquee.ariaLabel')}
      className="mx-auto max-w-[1280px] px-3 py-6 sm:px-6 sm:py-8"
    >
      <div className="komz-marquee-container komz-marquee-mask overflow-hidden py-2">
        <div className="komz-marquee-track motion-reduce:!w-auto motion-reduce:!flex-wrap motion-reduce:!justify-center motion-reduce:gap-2">
          {[0, 1].map((dup) => (
            <div
              key={dup}
              aria-hidden={dup === 1 ? true : undefined}
              className={`flex shrink-0 items-center gap-2.5 pr-2.5 ${
                dup === 1 ? 'motion-reduce:hidden' : 'motion-reduce:flex-wrap motion-reduce:justify-center'
              }`}
            >
              {items.map((label) => (
                <span
                  key={`${dup}-${label}`}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-[13px] font-medium whitespace-nowrap text-[var(--text-primary)] shadow-[var(--shadow-sm)]"
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                  />
                  <span>{label}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
