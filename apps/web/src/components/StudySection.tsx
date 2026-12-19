import { useEffect, useState } from 'react';
import { t, type Locale } from '../i18n/translations';
import {
  ApiClientError,
  DEFAULT_STUDY_CONFIG,
  fetchPublicStudy,
  submitStudyResponse,
  type StudyConfig,
  type StudyQuestion,
} from '../lib/api';
import { getLocalizedPath } from '../lib/router';
import { CheckIcon } from './Icons';
import type { SttTestSource } from './SttTester';

export interface StudySectionProps {
  locale: Locale;
  standalone?: boolean;
  testedStt: boolean;
  testedSource: SttTestSource | null;
  onNavigate?: (target: string) => void;
}

function getLabel(question: StudyQuestion, locale: Locale): string {
  return locale === 'en' ? question.label_en : question.label_fr;
}

function getHelp(question: StudyQuestion, locale: Locale): string | null {
  const val = locale === 'en' ? question.help_en : question.help_fr;
  return val && val.trim() ? val : null;
}

export function StudySection({
  locale,
  standalone = false,
  testedStt,
  testedSource,
  onNavigate,
}: StudySectionProps) {
  const [config, setConfig] = useState<StudyConfig>(DEFAULT_STUDY_CONFIG);
  const [usingFallback, setUsingFallback] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [touchedTestedTool, setTouchedTestedTool] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [contactEmail, setContactEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublicStudy()
      .then((liveConfig) => {
        if (active) {
          setConfig(liveConfig);
          setUsingFallback(false);
        }
      })
      .catch(() => {
        if (active) {
          setUsingFallback(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Pre-fill tested_tool cleanly if user tested STT on this page and hasn't manually changed it
  useEffect(() => {
    if (!testedSource || touchedTestedTool) return;
    const testedQ = config.questions.find((q) => q.id === 'tested_tool');
    if (!testedQ) return;
    const hasMatchingOpt = testedQ.options?.some((o) => o.value === testedSource);
    if (!hasMatchingOpt) return;
    setAnswers((prev) => ({
      ...prev,
      tested_tool: testedSource,
    }));
  }, [testedSource, touchedTestedTool, config.questions]);

  const setSingleAnswer = (questionId: string, value: string) => {
    if (questionId === 'tested_tool') {
      setTouchedTestedTool(true);
    }
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const toggleMultiAnswer = (questionId: string, optionValue: string) => {
    setAnswers((prev) => {
      const current = Array.isArray(prev[questionId]) ? (prev[questionId] as string[]) : [];
      const next = current.includes(optionValue)
        ? current.filter((v) => v !== optionValue)
        : [...current, optionValue];
      return { ...prev, [questionId]: next };
    });
  };

  const validateBeforeSubmit = (): string | null => {
    for (const q of config.questions) {
      if (!q.required) continue;
      const val = answers[q.id];
      if (q.type === 'multi_choice') {
        if (!Array.isArray(val) || val.length === 0) {
          return t(locale, 'study.errRequired');
        }
      } else if (typeof val !== 'string' || !val.trim()) {
        return t(locale, 'study.errRequired');
      }
    }

    if (!consentAccepted) {
      return t(locale, 'study.errConsent');
    }

    const trimmedEmail = contactEmail.trim();
    if (trimmedEmail && (!trimmedEmail.includes('@') || !trimmedEmail.split('@')[1]?.includes('.'))) {
      return t(locale, 'study.errEmail');
    }

    return null;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);

    const validationError = validateBeforeSubmit();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const cleanedAnswers: Record<string, string | string[]> = {};
      for (const q of config.questions) {
        const val = answers[q.id];
        if (q.type === 'multi_choice') {
          if (Array.isArray(val) && val.length > 0) {
            cleanedAnswers[q.id] = val;
          }
        } else if (typeof val === 'string' && val.trim()) {
          cleanedAnswers[q.id] = val.trim();
        }
      }

      const res = await submitStudyResponse({
        locale,
        answers: cleanedAnswers,
        tested_stt: testedStt,
        consent_accepted: true,
        contact_email: contactEmail.trim() || null,
      });
      setSubmittedId(res.id);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 429) {
          setErrorMsg(t(locale, 'study.errRateLimit'));
        } else if (err.code === 'consent_required') {
          setErrorMsg(t(locale, 'study.errConsent'));
        } else if (err.code === 'missing_required_answer') {
          setErrorMsg(t(locale, 'study.errRequired'));
        } else if (err.code === 'invalid_email') {
          setErrorMsg(t(locale, 'study.errEmail'));
        } else if (err.code === 'study_closed') {
          setConfig((prev) => ({ ...prev, is_open: false }));
          setErrorMsg(t(locale, 'study.closedTitle'));
        } else {
          setErrorMsg(t(locale, 'study.errSubmit'));
        }
      } else {
        setErrorMsg(t(locale, 'study.errSubmit'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setAnswers({});
    setConsentAccepted(false);
    setContactEmail('');
    setSubmittedId(null);
    setErrorMsg(null);
    setTouchedTestedTool(false);
  };

  const studyTitle = locale === 'en' ? config.title_en : config.title_fr;
  const studyIntro = locale === 'en' ? config.intro_en : config.intro_fr;
  const consentLabel = locale === 'en' ? config.consent_en : config.consent_fr;

  const HeadingTag = standalone ? 'h1' : 'h2';

  return (
    <section
      id="etude"
      className={`scroll-mt-20 border-t border-[var(--border)] bg-[var(--bg)] ${
        standalone ? 'py-12 sm:py-16' : 'py-16 sm:py-24'
      }`}
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        {standalone && onNavigate && (
          <a
            href={getLocalizedPath(locale, 'home')}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              onNavigate(getLocalizedPath(locale, 'home'));
            }}
            className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--signature)] hover:underline"
          >
            ← {t(locale, 'study.backHome')}
          </a>
        )}

        <div
          role="note"
          data-testid="study-draft-notice"
          className="mb-6 rounded-2xl border border-amber-400 bg-amber-100/85 px-4 py-3.5 text-sm leading-relaxed text-amber-950 dark:border-amber-600 dark:bg-amber-950/90 dark:text-amber-50"
        >
          <p className="font-semibold">{t(locale, 'study.draftReminderTitle')}</p>
          <p className="mt-1 text-amber-900 dark:text-amber-200">
            {t(locale, 'study.draftReminderBody')}
          </p>
        </div>

        <p className="text-xs font-semibold tracking-wider text-[var(--signature)] uppercase">
          {t(locale, 'study.eyebrow')}
        </p>

        <HeadingTag className="mt-2 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          {studyTitle}
        </HeadingTag>

        <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)]">
          {studyIntro}
        </p>

        <div className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          {t(locale, 'study.pilotNote')}
        </div>

        {testedStt && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--signature-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-on-signature-subtle)]">
            <CheckIcon size={13} />
            <span>{t(locale, 'study.testedPill')}</span>
          </div>
        )}

        {usingFallback && (
          <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-variant)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
            {t(locale, 'study.fallbackNotice')}
          </div>
        )}

        <div
          className="mt-8 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          {!config.is_open ? (
            <div className="py-8 text-center">
              <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                {t(locale, 'study.closedTitle')}
              </h3>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                {t(locale, 'study.closedBody')}
              </p>
            </div>
          ) : submittedId ? (
            <div role="status" className="py-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]">
                <CheckIcon size={22} />
              </div>
              <h3 className="mt-4 text-2xl font-semibold text-[var(--text-primary)]">
                {t(locale, 'study.successTitle')}
              </h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[var(--text-secondary)]">
                {t(locale, 'study.successBody')}
              </p>
              <button
                type="button"
                onClick={resetForm}
                className="mt-6 inline-flex cursor-pointer items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg)] px-5 py-2.5 text-sm font-medium text-[var(--text-primary)] transition hover:border-[var(--signature)]"
              >
                {t(locale, 'study.successAnother')}
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-7">
              {config.questions.map((question, idx) => {
                const label = getLabel(question, locale);
                const help = getHelp(question, locale);
                const inputId = `study-q-${question.id}`;
                const val = answers[question.id];

                return (
                  <div key={question.id} className="space-y-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <label
                        htmlFor={
                          question.type === 'short_text' || question.type === 'long_text'
                            ? inputId
                            : undefined
                        }
                        className="text-sm font-semibold leading-snug text-[var(--text-primary)] sm:text-base"
                      >
                        <span className="mr-1.5 text-[var(--signature)]">{idx + 1}.</span>
                        {label}
                      </label>
                      <span
                        className={`text-xs font-medium ${
                          question.required
                            ? 'text-[var(--signature)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {question.required
                          ? t(locale, 'study.requiredBadge')
                          : t(locale, 'study.optionalBadge')}
                      </span>
                    </div>

                    {help && (
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        {help}
                      </p>
                    )}

                    {question.type === 'short_text' && (
                      <input
                        id={inputId}
                        type="text"
                        required={question.required}
                        value={typeof val === 'string' ? val : ''}
                        onChange={(e) => setSingleAnswer(question.id, e.target.value)}
                        placeholder={t(locale, 'study.shortPlaceholder')}
                        className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--signature)] focus:outline-none"
                      />
                    )}

                    {question.type === 'long_text' && (
                      <textarea
                        id={inputId}
                        rows={4}
                        required={question.required}
                        value={typeof val === 'string' ? val : ''}
                        onChange={(e) => setSingleAnswer(question.id, e.target.value)}
                        placeholder={t(locale, 'study.longPlaceholder')}
                        className="w-full resize-y rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--signature)] focus:outline-none"
                      />
                    )}

                    {question.type === 'single_choice' && (
                      <div role="radiogroup" aria-label={label} className="grid gap-2">
                        {(question.options ?? []).map((opt) => {
                          const selected = val === opt.value;
                          const optLabel = locale === 'en' ? opt.label_en : opt.label_fr;
                          return (
                            <label
                              key={opt.value}
                              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                                selected
                                  ? 'border-[var(--signature)] bg-[var(--signature-subtle)]/70 text-[var(--text-primary)]'
                                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={inputId}
                                value={opt.value}
                                checked={selected}
                                onChange={() => setSingleAnswer(question.id, opt.value)}
                                className="mt-0.5 accent-[var(--signature)]"
                              />
                              <span>{optLabel}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {question.type === 'multi_choice' && (
                      <div role="group" aria-label={label} className="grid gap-2">
                        {(question.options ?? []).map((opt) => {
                          const list = Array.isArray(val) ? val : [];
                          const checked = list.includes(opt.value);
                          const optLabel = locale === 'en' ? opt.label_en : opt.label_fr;
                          return (
                            <label
                              key={opt.value}
                              className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                                checked
                                  ? 'border-[var(--signature)] bg-[var(--signature-subtle)]/70 text-[var(--text-primary)]'
                                  : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                value={opt.value}
                                checked={checked}
                                onChange={() => toggleMultiAnswer(question.id, opt.value)}
                                className="mt-0.5 accent-[var(--signature)]"
                              />
                              <span>{optLabel}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Optional email */}
              <div className="space-y-1.5 border-t border-[var(--border)] pt-6">
                <label
                  htmlFor="study-contact-email"
                  className="block text-sm font-semibold text-[var(--text-primary)]"
                >
                  {t(locale, 'study.emailLabel')}
                </label>
                <p className="text-xs text-[var(--text-secondary)]">
                  {t(locale, 'study.emailHelp')}
                </p>
                <input
                  id="study-contact-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder={t(locale, 'study.emailPlaceholder')}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--signature)] focus:outline-none"
                />
              </div>

              {/* Consent */}
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-sm leading-relaxed text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-1 accent-[var(--signature)]"
                />
                <span>{consentLabel}</span>
              </label>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-subtle)] px-4 py-3 text-sm text-[var(--danger)]"
                >
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex cursor-pointer items-center justify-center rounded-full bg-[var(--accent)] px-7 py-3 text-sm font-semibold text-[var(--text-on-accent)] shadow-sm transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? t(locale, 'study.submitting') : t(locale, 'study.submit')}
                </button>

                {!standalone && onNavigate && (
                  <a
                    href={getLocalizedPath(locale, 'study')}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      e.preventDefault();
                      onNavigate(getLocalizedPath(locale, 'study'));
                    }}
                    className="text-xs font-medium text-[var(--text-secondary)] underline-offset-4 hover:text-[var(--text-primary)] hover:underline"
                  >
                    {t(locale, 'study.dedicatedLink')}
                  </a>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
