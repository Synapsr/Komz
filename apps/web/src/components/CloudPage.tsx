import { useId, useState, type FormEvent, type MouseEvent } from 'react';
import {
  CATALOG_METRICS,
  LINEUP_SPECS,
  TROER_MAX_V3,
  TROER_MINI_V2,
  TTS_MAX_V1,
  TTS_MINI_V1,
} from '../data/modelsData';
import { LINKS, t, type Locale } from '../i18n/translations';
import { getLocalizedPath, scrollToTarget, type AppRoute } from '../lib/router';
import type { ThemeMode } from '../lib/theme';
import { useReveal } from '../lib/useReveal';
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CloudIcon,
  CopyIcon,
  CpuIcon,
  GlobeIcon,
  HeartCommunityIcon,
  KeyIcon,
  MailIcon,
  ServerIcon,
  SpeakerWaveIcon,
  TerminalCodeIcon,
  TranslateIcon,
} from './Icons';
import { SiteHeader } from './SiteHeader';
import { SkySurface } from './SkySurface';
import { SkyWord } from './SkyWord';

export interface CloudPageProps {
  locale: Locale;
  setLocale: (next: Locale) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  route: AppRoute;
  onNavigate: (target: string) => void;
}

type CodeTabId = 'curl' | 'python' | 'javascript';
type AccessUsageType = 'open_source' | 'non_commercial' | 'commercial';
type CloudModelChoice = 'komz-max-v4' | 'komz-mini-v4' | 'komz-pro-v4' | 'komz-tts-v1';
type SubmitState = 'idle' | 'submitting' | 'success' | 'error' | 'fallback';

const CODE_TAB_IDS: readonly CodeTabId[] = ['curl', 'python', 'javascript'] as const;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const API_BASE_URL = (import.meta.env.VITE_KOMZ_API_URL || LINKS.cloudApi).replace(/\/+$/, '');

const CODE_SNIPPETS: Record<CodeTabId, string> = {
  curl: `curl -X POST https://api.komz.bzh/v1/audio/transcriptions \\
  -H "Authorization: Bearer $KOMZ_API_KEY" \\
  -F "file=@brezhoneg.wav" \\
  -F "model=komz-max-v4" \\
  -F "language=br"`,
  python: `from openai import OpenAI

client = OpenAI(base_url="https://api.komz.bzh/v1", api_key="kmz_...")
transcript = client.audio.transcriptions.create(
    model="komz-max-v4", file=open("brezhoneg.wav", "rb"), language="br"
)
print(transcript.text)`,
  javascript: `const form = new FormData();
form.append("file", audioBlob, "brezhoneg.wav");
form.append("model", "komz-max-v4");
form.append("language", "br");

const res = await fetch("https://api.komz.bzh/v1/audio/transcriptions", {
  method: "POST",
  headers: { Authorization: \`Bearer \${process.env.KOMZ_API_KEY}\` },
  body: form,
});
const { text } = await res.json();`,
};

/**
 * Normalize and validate an optional project URL.
 * Prefixes `https://` automatically when the user omits the scheme (e.g. `github.com/org/repo`).
 */
export function normalizeProjectUrl(raw: string): { value: string | null; valid: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, valid: true };
  }
  if (/\s/.test(trimmed)) {
    return { value: null, valid: false };
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    // Reject non-http(s) explicit schemes like ftp:// or javascript:
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
      return { value: null, valid: false };
    }
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
      !parsed.hostname ||
      !parsed.hostname.includes('.')
    ) {
      return { value: null, valid: false };
    }
    return { value: candidate, valid: true };
  } catch {
    return { value: null, valid: false };
  }
}

function parseExpectedMinutes(raw: string): { value: number | null; valid: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null, valid: true };
  if (!/^\d+$/.test(trimmed)) return { value: null, valid: false };
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 10_000_000) {
    return { value: null, valid: false };
  }
  return { value: parsed, valid: true };
}

async function extractApiErrorMessage(response: Response): Promise<string | null> {
  try {
    const data = (await response.json()) as {
      error?: { message?: unknown };
      detail?: unknown;
      message?: unknown;
    };
    if (typeof data?.error?.message === 'string' && data.error.message.trim()) {
      return data.error.message.trim();
    }
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message.trim();
    }
    if (typeof data?.detail === 'string' && data.detail.trim()) {
      return data.detail.trim();
    }
  } catch {
    // Ignore non-JSON error bodies
  }
  return null;
}

function buildMailtoHref(params: {
  locale: Locale;
  profileLabel: string;
  name: string;
  email: string;
  organization: string;
  projectUrl: string;
  models: readonly string[];
  expectedMonthlyMinutes: string;
  notes: string;
}): string {
  const subject = t(params.locale, 'cloud.form.mailtoSubject', {
    profile: params.profileLabel,
    org: params.organization || params.name || 'Komz',
  });
  const bodyLines = [
    `Usage type: ${params.profileLabel}`,
    `Name: ${params.name}`,
    `Email: ${params.email}`,
    ...(params.organization ? [`Organization / Project: ${params.organization}`] : []),
    ...(params.projectUrl ? [`URL: ${params.projectUrl}`] : []),
    `Models: ${params.models.join(', ') || 'komz-max-v4'}`,
    ...(params.expectedMonthlyMinutes
      ? [`Expected monthly minutes: ${params.expectedMonthlyMinutes}`]
      : []),
    '',
    'Notes:',
    params.notes || '-',
  ];
  return `mailto:contact@synapsr.io?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
    bodyLines.join('\n')
  )}`;
}

export function CloudPage({
  locale,
  setLocale,
  theme,
  toggleTheme,
  route,
  onNavigate,
}: CloudPageProps) {
  const [activeCodeTab, setActiveCodeTab] = useState<CodeTabId>('curl');
  const [copiedCode, setCopiedCode] = useState(false);

  const [usageType, setUsageType] = useState<AccessUsageType>('open_source');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [projectUrl, setProjectUrl] = useState('');
  const [expectedMonthlyMinutes, setExpectedMonthlyMinutes] = useState('');
  const [selectedModels, setSelectedModels] = useState<CloudModelChoice[]>([
    'komz-max-v4',
    'komz-mini-v4',
  ]);
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitState, setSubmitState] = useState<SubmitState>('idle');

  const pageRef = useReveal<HTMLDivElement>([locale]);
  const formIdPrefix = useId();
  const modelsHref = getLocalizedPath(locale, 'models');
  const requestHref = getLocalizedPath(locale, 'cloud', '#request-access');
  const activeCodeTabIndex = CODE_TAB_IDS.indexOf(activeCodeTab);

  const handleInternalClick = (target: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    onNavigate(target);
  };

  const handleSelectPlanAndScroll = (nextUsage: AccessUsageType) => () => {
    setUsageType(nextUsage);
    if (submitState === 'success' || submitState === 'fallback' || submitState === 'error') {
      setSubmitState('idle');
      setErrorMessage(null);
    }
    scrollToTarget('#request-access');
  };

  const handleCopySnippet = async () => {
    const snippet = CODE_SNIPPETS[activeCodeTab];
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(snippet);
      }
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const toggleModelChoice = (modelId: CloudModelChoice) => {
    setSelectedModels((prev) =>
      prev.includes(modelId) ? prev.filter((item) => item !== modelId) : [...prev, modelId]
    );
    if (errorMessage) {
      setErrorMessage(null);
      if (submitState === 'error') setSubmitState('idle');
    }
  };

  const clearInlineError = () => {
    if (errorMessage) setErrorMessage(null);
    if (submitState === 'error') setSubmitState('idle');
  };

  const profileOptions: ReadonlyArray<{
    id: AccessUsageType;
    label: string;
    hint: string;
  }> = [
    {
      id: 'open_source',
      label: t(locale, 'cloud.form.profile.openSource'),
      hint: t(locale, 'cloud.form.profile.openSourceHint'),
    },
    {
      id: 'non_commercial',
      label: t(locale, 'cloud.form.profile.nonCommercial'),
      hint: t(locale, 'cloud.form.profile.nonCommercialHint'),
    },
    {
      id: 'commercial',
      label: t(locale, 'cloud.form.profile.commercial'),
      hint: t(locale, 'cloud.form.profile.commercialHint'),
    },
  ];

  const currentProfileLabel =
    profileOptions.find((option) => option.id === usageType)?.label ??
    t(locale, 'cloud.form.profile.openSource');

  const normalizedUrlForMailto = normalizeProjectUrl(projectUrl).value ?? projectUrl.trim();

  const mailtoFallbackHref = buildMailtoHref({
    locale,
    profileLabel: currentProfileLabel,
    name: name.trim(),
    email: email.trim(),
    organization: organization.trim(),
    projectUrl: normalizedUrlForMailto,
    models: selectedModels,
    expectedMonthlyMinutes: expectedMonthlyMinutes.trim(),
    notes: notes.trim(),
  });

  const submitAccessRequest = async () => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedOrg = organization.trim();
    const trimmedNotes = notes.trim();

    if (trimmedName.length < 2 || !EMAIL_RE.test(trimmedEmail)) {
      setErrorMessage(t(locale, 'cloud.form.validationError'));
      setSubmitState('error');
      return;
    }

    const urlCheck = normalizeProjectUrl(projectUrl);
    if (!urlCheck.valid) {
      setErrorMessage(t(locale, 'cloud.form.urlInvalidError'));
      setSubmitState('error');
      return;
    }

    const minutesCheck = parseExpectedMinutes(expectedMonthlyMinutes);
    if (!minutesCheck.valid) {
      setErrorMessage(t(locale, 'cloud.form.minutesInvalidError'));
      setSubmitState('error');
      return;
    }

    if (selectedModels.length === 0) {
      setErrorMessage(t(locale, 'cloud.form.modelsRequiredError'));
      setSubmitState('error');
      return;
    }

    // Reflect normalized URL in the input if scheme was auto-prefixed
    if (urlCheck.value && urlCheck.value !== projectUrl.trim()) {
      setProjectUrl(urlCheck.value);
    }

    setErrorMessage(null);
    setSubmitState('submitting');

    const payload = {
      name: trimmedName,
      email: trimmedEmail,
      organization: trimmedOrg || null,
      project_url: urlCheck.value,
      usage_type: usageType,
      models: selectedModels,
      expected_monthly_minutes: minutesCheck.value,
      notes: trimmedNotes || null,
    };

    try {
      const response = await fetch(`${API_BASE_URL}/v1/access-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (response.status === 201 || response.ok) {
        setSubmitState('success');
        return;
      }

      if (
        response.status === 400 ||
        response.status === 422 ||
        response.status === 429 ||
        (response.status >= 400 && response.status < 500)
      ) {
        const apiMessage = await extractApiErrorMessage(response);
        setErrorMessage(
          apiMessage ??
            (response.status === 429
              ? t(locale, 'cloud.form.rateLimitError')
              : t(locale, 'cloud.form.validationError'))
        );
        setSubmitState('error');
        return;
      }

      // 5xx server error -> show mailto fallback
      setSubmitState('fallback');
    } catch {
      // Real network failure -> show mailto fallback
      setSubmitState('fallback');
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitAccessRequest();
  };

  const heroStats = [
    {
      id: 'free',
      value: t(locale, 'cloud.hero.stat1.value'),
      detail: t(locale, 'cloud.hero.stat1.detail'),
    },
    {
      id: 'openai',
      value: t(locale, 'cloud.hero.stat2.value'),
      detail: t(locale, 'cloud.hero.stat2.detail'),
    },
    {
      id: 'sovereign',
      value: t(locale, 'cloud.hero.stat3.value'),
      detail: t(locale, 'cloud.hero.stat3.detail'),
    },
  ];

  const sttCloudModels = [
    {
      id: LINEUP_SPECS.max.catalogId,
      name: LINEUP_SPECS.max.name,
      icon: ServerIcon,
      featured: true,
      tag: t(locale, 'cloud.models.max.tag'),
      summary: t(locale, 'cloud.models.max.summary'),
      metrics: [
        t(locale, 'cloud.models.max.m1', { gpuSpeed: CATALOG_METRICS.maxGpuFp16Speed[locale] }),
        t(locale, 'cloud.models.max.m2', { selaouWer: CATALOG_METRICS.maxSelaouWer[locale] }),
        t(locale, 'cloud.models.max.m3', { cv22Wer: CATALOG_METRICS.maxCv22Wer[locale] }),
      ],
    },
    {
      id: LINEUP_SPECS.mini.catalogId,
      name: LINEUP_SPECS.mini.name,
      icon: CpuIcon,
      featured: false,
      tag: t(locale, 'cloud.models.mini.tag'),
      summary: t(locale, 'cloud.models.mini.summary'),
      metrics: [
        t(locale, 'cloud.models.mini.m1', { cpuSpeed: CATALOG_METRICS.miniCpuSpeed[locale] }),
        t(locale, 'cloud.models.mini.m2', {
          publicGoldWer: CATALOG_METRICS.miniPublicGoldWer[locale],
        }),
        t(locale, 'cloud.models.mini.m3'),
      ],
    },
    {
      id: LINEUP_SPECS.pro.catalogId,
      name: LINEUP_SPECS.pro.name,
      icon: GlobeIcon,
      featured: false,
      tag: t(locale, 'cloud.models.pro.tag'),
      summary: t(locale, 'cloud.models.pro.summary'),
      metrics: [
        t(locale, 'cloud.models.pro.m1', {
          selaouWer: CATALOG_METRICS.proSelaouWer[locale],
          selaouCer: CATALOG_METRICS.proSelaouCer[locale],
        }),
        t(locale, 'cloud.models.pro.m2', { gpuSpeed: CATALOG_METRICS.proGpuSpeed[locale] }),
        t(locale, 'cloud.models.pro.m3', { cpuSpeed: CATALOG_METRICS.proCpuSpeed[locale] }),
      ],
    },
  ];

  const openWeightsSuiteCards = [
    {
      id: 'komz-tts-v1 · /v1/audio/speech',
      name: t(locale, 'cloud.models.tts.name'),
      icon: SpeakerWaveIcon,
      status: t(locale, 'cloud.models.statusOpenWeightsApiImminent'),
      tag: t(locale, 'cloud.models.tts.tag'),
      summary: t(locale, 'cloud.models.tts.summary'),
      metrics: [
        t(locale, 'cloud.models.tts.m1'),
        t(locale, 'cloud.models.tts.m2'),
        t(locale, 'cloud.models.tts.m3'),
      ],
      hfLinks: [
        { label: TTS_MAX_V1.name, href: TTS_MAX_V1.huggingface_url },
        { label: TTS_MINI_V1.name, href: TTS_MINI_V1.huggingface_url },
      ],
    },
    {
      id: 'troer-max-v3 · troer-mini-v2',
      name: t(locale, 'cloud.models.troer.name'),
      icon: TranslateIcon,
      status: t(locale, 'cloud.models.statusOpenWeights'),
      tag: t(locale, 'cloud.models.troer.tag'),
      summary: t(locale, 'cloud.models.troer.summary'),
      metrics: [
        t(locale, 'cloud.models.troer.m1'),
        t(locale, 'cloud.models.troer.m2'),
        t(locale, 'cloud.models.troer.m3'),
      ],
      hfLinks: [
        { label: TROER_MAX_V3.name, href: TROER_MAX_V3.huggingface_url },
        { label: TROER_MINI_V2.name, href: TROER_MINI_V2.huggingface_url },
      ],
    },
  ];

  const codeTabs: ReadonlyArray<{ id: CodeTabId; label: string }> = [
    { id: 'curl', label: t(locale, 'cloud.code.tab.curl') },
    { id: 'python', label: t(locale, 'cloud.code.tab.python') },
    { id: 'javascript', label: t(locale, 'cloud.code.tab.javascript') },
  ];

  const modelCheckboxes: ReadonlyArray<{ id: CloudModelChoice; label: string }> = [
    { id: 'komz-max-v4', label: LINEUP_SPECS.max.name },
    { id: 'komz-mini-v4', label: LINEUP_SPECS.mini.name },
    { id: 'komz-pro-v4', label: LINEUP_SPECS.pro.name },
    { id: 'komz-tts-v1', label: t(locale, 'cloud.form.modelTts') },
  ];

  return (
    <div ref={pageRef}>
      {/* Hero panel */}
      <section className="px-3 pt-3 sm:px-5 sm:pt-5 lg:px-7 lg:pt-6">
        <div className="relative mx-auto max-w-[1280px]">
          <SkySurface
            theme={theme}
            maxFps={15}
            initialTime={5.1}
            className="land-sky-in rounded-[28px] shadow-[var(--shadow-lg)] sm:rounded-[35px]"
          >
            <SiteHeader
              locale={locale}
              setLocale={setLocale}
              theme={theme}
              toggleTheme={toggleTheme}
              route={route}
              onNavigate={onNavigate}
            />

            <div className="mx-auto max-w-[860px] px-5 pt-12 pb-12 text-center sm:px-8 sm:pt-18 sm:pb-16">
              <p className="land-rise inline-flex max-w-full items-center justify-center gap-2 rounded-full border border-white/22 bg-black/15 px-3.5 py-1.5 text-[11px] leading-[1.35] font-semibold tracking-[0.04em] text-white/92 backdrop-blur-md sm:text-[12px]">
                <CloudIcon className="h-3.5 w-3.5 shrink-0 text-[#99e6d8]" />
                <span>{t(locale, 'cloud.hero.badge')}</span>
              </p>

              <h1 className="land-rise land-delay-1 mx-auto mt-5 max-w-[780px] text-[34px] leading-[1.08] font-semibold tracking-[-0.036em] text-white sm:text-[54px] md:text-[62px]">
                {t(locale, 'cloud.hero.titleBefore')}
                <SkyWord theme={theme}>{t(locale, 'cloud.hero.titleHighlight')}</SkyWord>
                {t(locale, 'cloud.hero.titleAfter')}
              </h1>

              <p className="land-rise land-delay-2 mx-auto mt-5 max-w-[640px] text-[16px] leading-[1.58] text-white/90 sm:mt-6 sm:text-[19px]">
                {t(locale, 'cloud.hero.subtitle')}
              </p>

              <div className="land-rise land-delay-3 mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
                <span className="sky-glow w-full sm:w-auto">
                  <span aria-hidden="true" className="sky-glow-ring" />
                  <a
                    href={requestHref}
                    onClick={handleInternalClick(requestHref)}
                    className="inline-flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-white px-7 text-[15px] font-semibold tracking-[-0.01em] text-[#0A0A0B] shadow-[var(--shadow-md)] transition-transform hover:bg-[#F5F5F7] active:scale-[0.98] sm:w-auto"
                  >
                    <KeyIcon className="h-[18px] w-[18px]" />
                    <span>{t(locale, 'cloud.hero.ctaRequest')}</span>
                  </a>
                </span>

                <a
                  href={LINKS.cloudConsole}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-btn group inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full px-6 text-[15px] font-medium tracking-[-0.01em] sm:w-auto"
                >
                  <span>{t(locale, 'cloud.hero.ctaConsole')}</span>
                  <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              </div>

              {/* 3 headline proof points in a frosted-glass strip */}
              <div className="land-rise land-delay-4 mx-auto mt-8 grid max-w-[820px] grid-cols-1 divide-y divide-white/15 rounded-[22px] border border-white/20 bg-black/18 backdrop-blur-md sm:mt-10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {heroStats.map((stat) => (
                  <div key={stat.id} className="px-5 py-4 sm:px-6 sm:py-5">
                    <p className="text-[22px] leading-[1.15] font-semibold tracking-[-0.028em] text-white sm:text-[25px]">
                      {stat.value}
                    </p>
                    <p className="mt-1 text-[13px] font-medium text-white/80">{stat.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </SkySurface>
        </div>
      </section>

      {/* Section 1: Two balanced offers */}
      <section
        id="offers"
        aria-labelledby="cloud-offers-heading"
        className="mx-auto max-w-[1060px] px-5 pt-12 pb-10 sm:px-6 sm:pt-20 sm:pb-16"
      >
        <div data-reveal="" className="max-w-[680px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'cloud.offers.eyebrow')}
          </p>
          <h2
            id="cloud-offers-heading"
            className="mt-2.5 text-[28px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
          >
            {t(locale, 'cloud.offers.title')}
          </h2>
          <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)] sm:text-[17px]">
            {t(locale, 'cloud.offers.subtitle')}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:mt-10 lg:grid-cols-2">
          {/* Card 1: Open Source & Non-Commercial */}
          <article
            data-cloud-plan="free"
            data-reveal=""
            data-reveal-delay="1"
            className="komz-card-hover flex flex-col justify-between rounded-[28px] bg-[var(--surface)] p-6 shadow-[var(--shadow-md)] ring-2 ring-[var(--signature)] sm:p-8"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--signature-subtle)] px-3.5 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
                  <HeartCommunityIcon className="h-3.5 w-3.5 text-[var(--signature)]" />
                  <span>{t(locale, 'cloud.offers.free.badge')}</span>
                </span>
              </div>

              <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h3 className="text-[32px] leading-[1.1] font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[38px]">
                  {t(locale, 'cloud.offers.free.price')}
                </h3>
                <span className="text-[14px] font-medium text-[var(--text-secondary)]">
                  {t(locale, 'cloud.offers.free.priceSub')}
                </span>
              </div>

              <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)]">
                {t(locale, 'cloud.offers.free.summary')}
              </p>

              <div className="mt-5 rounded-[18px] bg-[var(--surface-variant)] p-4">
                <p className="text-[11.5px] font-semibold tracking-[0.04em] text-[var(--signature)] uppercase">
                  {t(locale, 'cloud.offers.free.quotaTitle')}
                </p>
                <p className="mt-1 font-mono text-[13px] font-semibold text-[var(--text-primary)]">
                  {t(locale, 'cloud.offers.free.quotaValue')}
                </p>
              </div>

              <ul className="mt-5 space-y-2.5 text-[14.5px] leading-[1.55] text-[var(--text-primary)]">
                {(
                  [
                    'cloud.offers.free.p1',
                    'cloud.offers.free.p2',
                    'cloud.offers.free.p3',
                    'cloud.offers.free.p4',
                  ] as const
                ).map((key) => (
                  <li key={key} className="flex items-start gap-2.5">
                    <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signature)]" />
                    <span>{t(locale, key)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-7 pt-2">
              <button
                type="button"
                onClick={handleSelectPlanAndScroll('open_source')}
                className="group inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-[14.5px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
              >
                <span>{t(locale, 'cloud.offers.free.cta')}</span>
                <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </article>

          {/* Card 2: Commercial & Scalable */}
          <article
            data-cloud-plan="commercial"
            data-reveal=""
            data-reveal-delay="2"
            className="komz-card-hover flex flex-col justify-between rounded-[28px] bg-[var(--surface-variant)] p-6 ring-1 ring-[var(--border)] sm:p-8"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--bg)] px-3.5 py-1 text-[12px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)]">
                  <ServerIcon className="h-3.5 w-3.5 text-[var(--signature)]" />
                  <span>{t(locale, 'cloud.offers.pro.badge')}</span>
                </span>
              </div>

              <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h3 className="text-[32px] leading-[1.1] font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[38px]">
                  {t(locale, 'cloud.offers.pro.price')}
                </h3>
                <span className="text-[14px] font-medium text-[var(--text-secondary)]">
                  {t(locale, 'cloud.offers.pro.priceSub')}
                </span>
              </div>

              <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)]">
                {t(locale, 'cloud.offers.pro.summary')}
              </p>

              <div className="mt-5 rounded-[18px] bg-[var(--bg)] p-4 ring-1 ring-[var(--border)]">
                <p className="text-[11.5px] font-semibold tracking-[0.04em] text-[var(--signature)] uppercase">
                  {t(locale, 'cloud.offers.pro.quotaTitle')}
                </p>
                <p className="mt-1 text-[13.5px] font-semibold text-[var(--text-primary)]">
                  {t(locale, 'cloud.offers.pro.quotaValue')}
                </p>
              </div>

              <ul className="mt-5 space-y-2.5 text-[14.5px] leading-[1.55] text-[var(--text-primary)]">
                {(
                  [
                    'cloud.offers.pro.p1',
                    'cloud.offers.pro.p2',
                    'cloud.offers.pro.p3',
                    'cloud.offers.pro.p4',
                  ] as const
                ).map((key) => (
                  <li key={key} className="flex items-start gap-2.5">
                    <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signature)]" />
                    <span>{t(locale, key)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-7 space-y-2.5 pt-2">
              <button
                type="button"
                onClick={handleSelectPlanAndScroll('commercial')}
                className="group inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--bg)] px-6 py-3 text-[14.5px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)] active:scale-[0.98]"
              >
                <span>{t(locale, 'cloud.offers.pro.cta')}</span>
                <ArrowRightIcon className="h-4 w-4 text-[var(--signature)] transition-transform group-hover:translate-x-0.5" />
              </button>
              <a
                href={LINKS.contactEmail}
                className="inline-flex w-full items-center justify-center gap-1.5 py-1 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--signature)]"
              >
                <MailIcon className="h-3.5 w-3.5 shrink-0" />
                <span>contact@synapsr.io</span>
              </a>
            </div>
          </article>
        </div>
      </section>

      {/* Section 2: Models served on Cloud + Upcoming Breton TTS */}
      <section
        id="cloud-models"
        aria-labelledby="cloud-models-heading"
        className="mx-auto max-w-[1060px] px-5 py-10 sm:px-6 sm:py-16"
      >
        <div data-reveal="" className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-[680px]">
            <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
              {t(locale, 'cloud.models.eyebrow')}
            </p>
            <h2
              id="cloud-models-heading"
              className="mt-2.5 text-[28px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
            >
              {t(locale, 'cloud.models.title')}
            </h2>
            <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)] sm:text-[17px]">
              {t(locale, 'cloud.models.subtitle')}
            </p>
          </div>

          <a
            href={modelsHref}
            onClick={handleInternalClick(modelsHref)}
            className="group inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-[var(--surface-variant)] px-4 py-2.5 text-[13.5px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)] sm:self-end"
          >
            <span>{t(locale, 'cloud.models.compareCta')}</span>
            <ArrowRightIcon className="h-4 w-4 text-[var(--signature)] transition-transform group-hover:translate-x-0.5" />
          </a>
        </div>

        {/* Row 1: Live STT API models (3 columns on desktop) */}
        <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-10 lg:grid-cols-3">
          {sttCloudModels.map((item, idx) => {
            const Icon = item.icon;
            return (
              <article
                key={item.id}
                data-cloud-model={item.id}
                data-reveal=""
                data-reveal-delay={String(idx + 1)}
                className={`komz-card-hover flex flex-col justify-between rounded-[26px] p-6 sm:p-7 ${
                  item.featured
                    ? 'bg-[var(--surface)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--signature)]/45'
                    : 'bg-[var(--surface-variant)]'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)] shadow-[var(--shadow-sm)]">
                      <Icon className="h-5 w-5" />
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
                      <CheckIcon className="h-3 w-3 shrink-0 text-[var(--signature)]" />
                      <span>{t(locale, 'cloud.models.statusAvailable')}</span>
                    </span>
                  </div>

                  <p className="mt-4 text-[12px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
                    {item.tag}
                  </p>
                  <h3 className="mt-1 text-[21px] leading-[1.24] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
                    {item.name}
                  </h3>
                  <p className="mt-2.5 text-[14.5px] leading-[1.6] text-[var(--text-secondary)]">
                    {item.summary}
                  </p>

                  <ul className="mt-4 space-y-2 text-[13.5px] leading-[1.5] text-[var(--text-primary)] tabular-nums">
                    {item.metrics.map((metric) => (
                      <li key={metric} className="flex items-start gap-2">
                        <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signature)]" />
                        <span>{metric}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
                  <span className="text-[11.5px] font-semibold tracking-[0.04em] text-[var(--text-secondary)] uppercase">
                    {t(locale, 'cloud.models.modelIdLabel')}
                  </span>
                  <code className="rounded-full bg-[var(--bg)] px-3 py-1 font-mono text-[12px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)]">
                    {item.id}
                  </code>
                </div>
              </article>
            );
          })}
        </div>

        {/* Row 2: Newly released open-weights families (Komz-TTS v1 + Troer #1) */}
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          {openWeightsSuiteCards.map((item, idx) => {
            const Icon = item.icon;
            return (
              <article
                key={item.id}
                data-cloud-model={item.id}
                data-reveal=""
                data-reveal-delay={idx % 2 === 0 ? '1' : '2'}
                className="komz-card-hover flex flex-col justify-between rounded-[26px] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] ring-1 ring-[var(--signature)]/35 sm:p-7"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)] shadow-[var(--shadow-sm)]">
                      <Icon className="h-5 w-5" />
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                      />
                      <span>{item.status}</span>
                    </span>
                  </div>

                  <p className="mt-4 text-[12px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
                    {item.tag}
                  </p>
                  <h3 className="mt-1 text-[21px] leading-[1.24] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
                    {item.name}
                  </h3>
                  <p className="mt-2.5 text-[14.5px] leading-[1.6] text-[var(--text-secondary)]">
                    {item.summary}
                  </p>

                  <ul className="mt-4 space-y-2 text-[13.5px] leading-[1.5] text-[var(--text-primary)] tabular-nums">
                    {item.metrics.map((metric) => (
                      <li key={metric} className="flex items-start gap-2">
                        <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signature)]" />
                        <span>{metric}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 space-y-3 border-t border-[var(--border)] pt-4">
                  <div className="flex flex-wrap gap-2">
                    {item.hfLinks.map((hf) => (
                      <a
                        key={hf.href}
                        href={hf.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex items-center gap-1 rounded-full bg-[var(--surface-variant)] px-3 py-1.5 text-[12px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)]"
                      >
                        <span>{hf.label}</span>
                        <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--signature)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </a>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold tracking-[0.04em] text-[var(--text-secondary)] uppercase">
                      {t(locale, 'cloud.models.modelIdLabel')}
                    </span>
                    <code className="rounded-full bg-[var(--bg)] px-3 py-1 font-mono text-[12px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)]">
                      {item.id}
                    </code>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 3: 3-line Integration (curl / Python / JavaScript) with sliding pill */}
      <section
        id="quickstart"
        aria-labelledby="cloud-code-heading"
        className="mx-auto max-w-[1060px] px-5 py-10 sm:px-6 sm:py-16"
      >
        <div data-reveal="" className="max-w-[700px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'cloud.code.eyebrow')}
          </p>
          <h2
            id="cloud-code-heading"
            className="mt-2.5 text-[28px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
          >
            {t(locale, 'cloud.code.title')}
          </h2>
          <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)] sm:text-[17px]">
            {t(locale, 'cloud.code.subtitle')}
          </p>
        </div>

        <div
          data-reveal=""
          data-reveal-delay="1"
          className="mt-8 overflow-hidden rounded-[26px] border border-[#27272b] bg-[#111317] text-white shadow-[var(--shadow-md)]"
        >
          {/* Code panel top bar with sliding pill tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
            <div
              role="tablist"
              aria-label={t(locale, 'cloud.code.tablistLabel')}
              className="relative grid grid-cols-3 rounded-full bg-white/[0.06] p-1"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full bg-white transition-transform duration-300 ease-out"
                style={{
                  width: 'calc((100% - 8px) / 3)',
                  transform: `translateX(${activeCodeTabIndex * 100}%)`,
                }}
              />
              {codeTabs.map((tab) => {
                const selected = activeCodeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`cloud-tab-${tab.id}`}
                    aria-selected={selected}
                    aria-controls={`cloud-tabpanel-${tab.id}`}
                    onClick={() => {
                      setActiveCodeTab(tab.id);
                      setCopiedCode(false);
                    }}
                    className={`relative z-10 cursor-pointer rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold whitespace-nowrap transition-colors sm:text-[13px] ${
                      selected ? 'text-[#0A0A0B]' : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleCopySnippet}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition-all ${
                copiedCode
                  ? 'border-[#5fd4c4]/50 bg-[#0e3330] text-[#99e6d8]'
                  : 'border-white/15 bg-white/8 text-white hover:bg-white/15'
              }`}
            >
              {copiedCode ? (
                <>
                  <CheckIcon className="h-3.5 w-3.5 text-[#5fd4c4]" />
                  <span>{t(locale, 'cloud.code.copied')}</span>
                </>
              ) : (
                <>
                  <CopyIcon className="h-3.5 w-3.5 text-white/80" />
                  <span>{t(locale, 'cloud.code.copy')}</span>
                </>
              )}
            </button>
          </div>

          {/* Code content */}
          <div
            role="tabpanel"
            id={`cloud-tabpanel-${activeCodeTab}`}
            aria-labelledby={`cloud-tab-${activeCodeTab}`}
            className="overflow-x-auto px-4 py-5 sm:px-6 sm:py-6"
          >
            <pre className="m-0 font-mono text-[13px] leading-[1.68] text-[#e8f1f0] sm:text-[13.5px]">
              <code>{CODE_SNIPPETS[activeCodeTab]}</code>
            </pre>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-white/10 bg-white/[0.03] px-4 py-3 text-[12.5px] text-white/75 sm:px-6">
            <TerminalCodeIcon className="h-4 w-4 shrink-0 text-[#5fd4c4]" />
            <span className="break-all font-mono">{t(locale, 'cloud.code.endpointNote')}</span>
          </div>
        </div>
      </section>

      {/* Section 4: Access Request Form (strictly matched to POST /v1/access-requests) */}
      <section
        id="request-access"
        aria-labelledby="cloud-form-heading"
        className="mx-auto max-w-[1060px] scroll-mt-20 px-5 py-10 sm:px-6 sm:py-16"
      >
        <div
          data-reveal=""
          className="relative overflow-hidden rounded-[28px] bg-[var(--surface-variant)] p-6 sm:p-10 md:p-12"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, var(--signature-mid) 0%, var(--signature-sand) 58%, transparent 78%)',
            }}
          />

          <div className="relative z-10">
            <div className="max-w-[680px]">
              <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
                {t(locale, 'cloud.form.eyebrow')}
              </p>
              <h2
                id="cloud-form-heading"
                className="mt-2.5 text-[28px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[36px]"
              >
                {t(locale, 'cloud.form.title')}
              </h2>
              <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)]">
                {t(locale, 'cloud.form.subtitle')}
              </p>
            </div>

            {submitState === 'success' ? (
              <div
                role="status"
                aria-live="polite"
                data-cloud-form-status="success"
                className="mt-8 rounded-[24px] bg-[var(--bg)] p-6 shadow-[var(--shadow-md)] ring-1 ring-[var(--signature)]/45 sm:p-8"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)]">
                  <CheckIcon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-[22px] font-semibold tracking-[-0.024em] text-[var(--text-primary)] sm:text-[25px]">
                  {t(locale, 'cloud.form.successTitle')}
                </h3>
                <p className="mt-2 max-w-[620px] text-[15px] leading-[1.62] text-[var(--text-secondary)]">
                  {t(locale, 'cloud.form.successBody', {
                    name: name.trim(),
                    email: email.trim(),
                  })}
                </p>
                <p className="mt-3 max-w-[620px] rounded-[14px] bg-[var(--signature-subtle)]/65 px-4 py-3 text-[13.5px] leading-[1.55] font-medium text-[var(--text-on-signature-subtle)]">
                  {t(locale, 'cloud.form.successEmailNote', {
                    email: email.trim(),
                  })}
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <a
                    href={LINKS.cloudConsole}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 py-2.5 text-[14.5px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
                  >
                    <span>{t(locale, 'cloud.form.successConsoleCta')}</span>
                    <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitState('idle');
                      setErrorMessage(null);
                      setNotes('');
                    }}
                    className="inline-flex min-h-[46px] cursor-pointer items-center justify-center rounded-full bg-[var(--surface-variant)] px-5 py-2.5 text-[14px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)]"
                  >
                    {t(locale, 'cloud.form.newRequest')}
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleFormSubmit}
                noValidate
                className="mt-8 space-y-6 rounded-[24px] bg-[var(--bg)] p-5 shadow-[var(--shadow-sm)] ring-1 ring-[var(--border)] sm:p-8"
              >
                {/* Usage type selector */}
                <fieldset>
                  <legend className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                    {t(locale, 'cloud.form.profileLabel')}
                  </legend>
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {profileOptions.map((option) => {
                      const active = usageType === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setUsageType(option.id);
                            clearInlineError();
                          }}
                          className={`flex cursor-pointer flex-col items-start rounded-[16px] px-4 py-3 text-left transition-all ${
                            active
                              ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)] ring-2 ring-[var(--signature)]'
                              : 'bg-[var(--surface-variant)] text-[var(--text-primary)] ring-1 ring-transparent hover:bg-[var(--surface-pressed)]'
                          }`}
                        >
                          <span className="text-[14px] font-semibold">{option.label}</span>
                          <span
                            className={`mt-0.5 text-[12px] ${
                              active
                                ? 'text-[var(--text-on-signature-subtle)]/85'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {option.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Name + Email */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`${formIdPrefix}-name`}
                      className="block text-[13.5px] font-semibold text-[var(--text-primary)]"
                    >
                      {t(locale, 'cloud.form.nameLabel')} <span aria-hidden="true">*</span>
                    </label>
                    <input
                      id={`${formIdPrefix}-name`}
                      name="name"
                      type="text"
                      required
                      minLength={2}
                      autoComplete="name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        clearInlineError();
                      }}
                      placeholder={t(locale, 'cloud.form.namePlaceholder')}
                      className="mt-1.5 w-full rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--signature)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`${formIdPrefix}-email`}
                      className="block text-[13.5px] font-semibold text-[var(--text-primary)]"
                    >
                      {t(locale, 'cloud.form.emailLabel')} <span aria-hidden="true">*</span>
                    </label>
                    <input
                      id={`${formIdPrefix}-email`}
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearInlineError();
                      }}
                      placeholder={t(locale, 'cloud.form.emailPlaceholder')}
                      className="mt-1.5 w-full rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--signature)] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Organization (optional) + Optional Project URL */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`${formIdPrefix}-org`}
                      className="block text-[13.5px] font-semibold text-[var(--text-primary)]"
                    >
                      {t(locale, 'cloud.form.orgLabel')}{' '}
                      <span className="font-normal text-[var(--text-secondary)]">
                        ({t(locale, 'cloud.form.optional')})
                      </span>
                    </label>
                    <input
                      id={`${formIdPrefix}-org`}
                      name="organization"
                      type="text"
                      autoComplete="organization"
                      value={organization}
                      onChange={(e) => {
                        setOrganization(e.target.value);
                        clearInlineError();
                      }}
                      placeholder={t(locale, 'cloud.form.orgPlaceholder')}
                      className="mt-1.5 w-full rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--signature)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`${formIdPrefix}-url`}
                      className="block text-[13.5px] font-semibold text-[var(--text-primary)]"
                    >
                      {t(locale, 'cloud.form.urlLabel')}
                    </label>
                    <input
                      id={`${formIdPrefix}-url`}
                      name="project_url"
                      type="url"
                      value={projectUrl}
                      onChange={(e) => {
                        setProjectUrl(e.target.value);
                        clearInlineError();
                      }}
                      placeholder={t(locale, 'cloud.form.urlPlaceholder')}
                      className="mt-1.5 w-full rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--signature)] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Desired models + optional monthly minutes */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-[1.45fr_1fr] sm:items-start">
                  <fieldset>
                    <legend className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {t(locale, 'cloud.form.modelsLabel')}
                    </legend>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {modelCheckboxes.map((modelOption) => {
                        const checked = selectedModels.includes(modelOption.id);
                        return (
                          <label
                            key={modelOption.id}
                            className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors ${
                              checked
                                ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)] ring-1 ring-[var(--signature)]'
                                : 'bg-[var(--surface-variant)] text-[var(--text-primary)] hover:bg-[var(--surface-pressed)]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              name="models"
                              value={modelOption.id}
                              checked={checked}
                              onChange={() => toggleModelChoice(modelOption.id)}
                              className="h-4 w-4 accent-[var(--signature)]"
                            />
                            <span>{modelOption.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div>
                    <label
                      htmlFor={`${formIdPrefix}-minutes`}
                      className="block text-[13.5px] font-semibold text-[var(--text-primary)]"
                    >
                      {t(locale, 'cloud.form.minutesLabel')}{' '}
                      <span className="font-normal text-[var(--text-secondary)]">
                        ({t(locale, 'cloud.form.optional')})
                      </span>
                    </label>
                    <input
                      id={`${formIdPrefix}-minutes`}
                      name="expected_monthly_minutes"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={10000000}
                      value={expectedMonthlyMinutes}
                      onChange={(e) => {
                        setExpectedMonthlyMinutes(e.target.value);
                        clearInlineError();
                      }}
                      placeholder={t(locale, 'cloud.form.minutesPlaceholder')}
                      className="mt-1.5 w-full rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-[14.5px] text-[var(--text-primary)] tabular-nums placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--signature)] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label
                    htmlFor={`${formIdPrefix}-message`}
                    className="block text-[13.5px] font-semibold text-[var(--text-primary)]"
                  >
                    {t(locale, 'cloud.form.messageLabel')}
                  </label>
                  <textarea
                    id={`${formIdPrefix}-message`}
                    name="notes"
                    rows={4}
                    value={notes}
                    onChange={(e) => {
                      setNotes(e.target.value);
                      clearInlineError();
                    }}
                    placeholder={t(locale, 'cloud.form.messagePlaceholder')}
                    className="mt-1.5 w-full resize-y rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--signature)] focus:outline-none"
                  />
                </div>

                {errorMessage && (
                  <p
                    role="alert"
                    data-cloud-form-status="error"
                    className="rounded-[14px] bg-[var(--recording-dot)]/10 px-4 py-3 text-[13.5px] font-medium text-[var(--recording-dot)] ring-1 ring-[var(--recording-dot)]/25"
                  >
                    {errorMessage}
                  </p>
                )}

                {submitState === 'fallback' && (
                  <div
                    role="status"
                    aria-live="polite"
                    data-cloud-form-status="fallback"
                    className="rounded-[18px] bg-[var(--surface-variant)] p-5 ring-1 ring-[var(--signature)]/45"
                  >
                    <p className="text-[15px] font-semibold text-[var(--text-primary)]">
                      {t(locale, 'cloud.form.fallbackTitle')}
                    </p>
                    <p className="mt-1.5 text-[14px] leading-[1.58] text-[var(--text-secondary)]">
                      {t(locale, 'cloud.form.fallbackBody')}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      <a
                        href={mailtoFallbackHref}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-[14px] font-semibold text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-hover)]"
                      >
                        <MailIcon className="h-4 w-4" />
                        <span>{t(locale, 'cloud.form.fallbackMailtoCta')}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void submitAccessRequest()}
                        className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-[var(--bg)] px-4 py-2 text-[13.5px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)]"
                      >
                        {t(locale, 'cloud.form.fallbackRetry')}
                      </button>
                    </div>
                  </div>
                )}

                {/* Submit bar */}
                <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="submit"
                    disabled={submitState === 'submitting'}
                    aria-busy={submitState === 'submitting'}
                    className="group inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-7 py-3 text-[15px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
                  >
                    <span>
                      {submitState === 'submitting'
                        ? t(locale, 'cloud.form.submitting')
                        : t(locale, 'cloud.form.submit')}
                    </span>
                    <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </button>

                  <p className="text-[13px] text-[var(--text-secondary)]">
                    {t(locale, 'cloud.form.directEmailNote')}{' '}
                    <a
                      href={LINKS.contactEmail}
                      className="font-semibold text-[var(--signature)] underline decoration-[var(--signature)]/35 underline-offset-4 hover:decoration-[var(--signature)]"
                    >
                      contact@synapsr.io
                    </a>
                  </p>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
