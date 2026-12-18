import { useCallback, useEffect, useState } from 'react';
import { t, type Locale } from '../i18n/translations';
import {
  ApiClientError,
  deleteAdminStudyResponse,
  downloadAdminStudyExport,
  fetchAdminStudyConfig,
  fetchAdminStudyResponses,
  saveAdminStudyConfig,
  type StudyConfig,
  type StudyQuestion,
  type StudyQuestionType,
  type StudyResponseItem,
} from '../lib/api';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  DownloadIcon,
  LockIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
} from './Icons';

const SESSION_STORAGE_KEY = 'komz-study-admin-token';

export interface StudyAdminPageProps {
  locale: Locale;
}

function getStoredToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(SESSION_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function storeToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore restricted sessionStorage
  }
}

function createNewQuestion(existing: StudyQuestion[]): StudyQuestion {
  let counter = existing.length + 1;
  const ids = new Set(existing.map((q) => q.id));
  while (ids.has(`question_${counter}`)) {
    counter += 1;
  }
  return {
    id: `question_${counter}`,
    type: 'long_text',
    required: false,
    label_fr: 'Nouvelle question',
    label_en: 'New question',
    help_fr: '',
    help_en: '',
    options: null,
  };
}

export function StudyAdminPage({ locale }: StudyAdminPageProps) {
  const [token, setToken] = useState<string>('');
  const [tokenInput, setTokenInput] = useState<string>('');
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'questions' | 'responses'>('questions');
  const [config, setConfig] = useState<StudyConfig | null>(null);
  const [responses, setResponses] = useState<StudyResponseItem[]>([]);
  const [loadingResponses, setLoadingResponses] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadAdminData = useCallback(
    async (candidateToken: string) => {
      setIsCheckingAuth(true);
      setAuthError(null);
      try {
        const [cfg, respList] = await Promise.all([
          fetchAdminStudyConfig(candidateToken),
          fetchAdminStudyResponses(candidateToken),
        ]);
        storeToken(candidateToken);
        setToken(candidateToken);
        setConfig(cfg);
        setResponses(respList.responses);
      } catch (err) {
        storeToken('');
        setToken('');
        setConfig(null);
        if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
          setAuthError(t(locale, 'admin.errUnauthorized'));
        } else {
          setAuthError(t(locale, 'admin.errUnavailable'));
        }
      } finally {
        setIsCheckingAuth(false);
      }
    },
    [locale]
  );

  useEffect(() => {
    const existing = getStoredToken();
    if (existing) {
      void loadAdminData(existing);
    }
  }, [loadAdminData]);

  const handleLogin = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = tokenInput.trim();
    if (!trimmed) return;
    void loadAdminData(trimmed);
  };

  const handleLogout = () => {
    storeToken('');
    setToken('');
    setTokenInput('');
    setConfig(null);
    setResponses([]);
    setSaveMessage(null);
  };

  const refreshResponses = async () => {
    if (!token) return;
    setLoadingResponses(true);
    try {
      const respList = await fetchAdminStudyResponses(token);
      setResponses(respList.responses);
    } finally {
      setLoadingResponses(false);
    }
  };

  const updateQuestion = (index: number, patch: Partial<StudyQuestion>) => {
    setConfig((prev) => {
      if (!prev) return prev;
      const nextQuestions = prev.questions.map((q, i) => {
        if (i !== index) return q;
        const merged: StudyQuestion = { ...q, ...patch };
        if (
          (merged.type === 'single_choice' || merged.type === 'multi_choice') &&
          (!merged.options || merged.options.length === 0)
        ) {
          merged.options = [{ value: 'option_1', label_fr: 'Option 1', label_en: 'Option 1' }];
        }
        if (merged.type === 'short_text' || merged.type === 'long_text') {
          merged.options = null;
        }
        return merged;
      });
      return { ...prev, questions: nextQuestions };
    });
  };

  const moveQuestion = (index: number, direction: -1 | 1) => {
    setConfig((prev) => {
      if (!prev) return prev;
      const target = index + direction;
      if (target < 0 || target >= prev.questions.length) return prev;
      const copy = [...prev.questions];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return { ...prev, questions: copy };
    });
  };

  const removeQuestion = (index: number) => {
    setConfig((prev) => {
      if (!prev || prev.questions.length <= 1) return prev;
      return { ...prev, questions: prev.questions.filter((_, i) => i !== index) };
    });
  };

  const addQuestion = () => {
    setConfig((prev) => {
      if (!prev) return prev;
      return { ...prev, questions: [...prev.questions, createNewQuestion(prev.questions)] };
    });
  };

  const handleSaveConfig = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token || !config) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const payload = {
        title_fr: config.title_fr,
        title_en: config.title_en,
        intro_fr: config.intro_fr,
        intro_en: config.intro_en,
        consent_fr: config.consent_fr,
        consent_en: config.consent_en,
        is_open: config.is_open,
        questions: config.questions.map((q) => ({
          id: q.id.trim(),
          type: q.type,
          required: q.required,
          label_fr: q.label_fr,
          label_en: q.label_en,
          help_fr: q.help_fr?.trim() || null,
          help_en: q.help_en?.trim() || null,
          options:
            q.type === 'single_choice' || q.type === 'multi_choice'
              ? (q.options ?? []).map((o) => ({
                  value: o.value.trim(),
                  label_fr: o.label_fr,
                  label_en: o.label_en,
                }))
              : null,
        })),
      };
      const saved = await saveAdminStudyConfig(token, payload);
      setConfig(saved);
      setSaveMessage({ kind: 'ok', text: t(locale, 'admin.savedSuccess') });
    } catch (err) {
      const detail = err instanceof ApiClientError ? err.message : t(locale, 'admin.saveError');
      setSaveMessage({ kind: 'err', text: detail });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteResponse = async (id: string) => {
    if (!token) return;
    setDeletingId(id);
    try {
      await deleteAdminStudyResponse(token, id);
      setResponses((prev) => prev.filter((r) => r.id !== id));
    } finally {
      setDeletingId(null);
    }
  };

  const questionLabelMap = new Map<string, string>();
  for (const q of config?.questions ?? []) {
    questionLabelMap.set(q.id, locale === 'en' ? q.label_en : q.label_fr);
  }

  // Login screen
  if (!token || !config) {
    return (
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-md px-4 sm:px-6">
          <div
            className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
            style={{ boxShadow: 'var(--shadow-card)' }}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]">
              <LockIcon size={20} />
            </div>
            <p className="mt-4 text-xs font-semibold tracking-wider text-[var(--signature)] uppercase">
              {t(locale, 'admin.eyebrow')}
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">
              {t(locale, 'admin.title')}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {t(locale, 'admin.loginSubtitle')}
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="study-admin-token"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  {t(locale, 'admin.tokenLabel')}
                </label>
                <input
                  id="study-admin-token"
                  type="password"
                  required
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder={t(locale, 'admin.tokenPlaceholder')}
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--signature)] focus:outline-none"
                />
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-subtle)] px-3.5 py-2.5 text-sm text-[var(--danger)]"
                >
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={isCheckingAuth}
                className="w-full cursor-pointer rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {isCheckingAuth ? t(locale, 'admin.loggingIn') : t(locale, 'admin.loginButton')}
              </button>
            </form>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-10 sm:py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[var(--signature)] uppercase">
              {t(locale, 'admin.eyebrow')}
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
              {t(locale, 'admin.title')}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="cursor-pointer rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
          >
            {t(locale, 'admin.logout')}
          </button>
        </div>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'questions'
                ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t(locale, 'admin.tabQuestions')} ({config.questions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('responses')}
            className={`cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'responses'
                ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t(locale, 'admin.tabResponses')} ({responses.length})
          </button>
        </div>

        {activeTab === 'questions' ? (
          <form onSubmit={(e) => void handleSaveConfig(e)} className="mt-6 space-y-6">
            {/* Open/closed & Intro texts */}
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  {t(locale, 'admin.studyTextsHeading')}
                </h2>
                <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-1.5 text-sm font-medium text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={config.is_open}
                    onChange={(e) =>
                      setConfig((prev) => (prev ? { ...prev, is_open: e.target.checked } : prev))
                    }
                    className="accent-[var(--signature)]"
                  />
                  <span>
                    {config.is_open
                      ? t(locale, 'admin.statusOpen')
                      : t(locale, 'admin.statusClosed')}
                  </span>
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t(locale, 'admin.titleFr')}
                  </label>
                  <input
                    type="text"
                    required
                    value={config.title_fr}
                    onChange={(e) =>
                      setConfig((prev) => (prev ? { ...prev, title_fr: e.target.value } : prev))
                    }
                    className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t(locale, 'admin.titleEn')}
                  </label>
                  <input
                    type="text"
                    required
                    value={config.title_en}
                    onChange={(e) =>
                      setConfig((prev) => (prev ? { ...prev, title_en: e.target.value } : prev))
                    }
                    className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t(locale, 'admin.introFr')}
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={config.intro_fr}
                    onChange={(e) =>
                      setConfig((prev) => (prev ? { ...prev, intro_fr: e.target.value } : prev))
                    }
                    className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t(locale, 'admin.introEn')}
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={config.intro_en}
                    onChange={(e) =>
                      setConfig((prev) => (prev ? { ...prev, intro_en: e.target.value } : prev))
                    }
                    className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t(locale, 'admin.consentFr')}
                  </label>
                  <input
                    type="text"
                    required
                    value={config.consent_fr}
                    onChange={(e) =>
                      setConfig((prev) => (prev ? { ...prev, consent_fr: e.target.value } : prev))
                    }
                    className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    {t(locale, 'admin.consentEn')}
                  </label>
                  <input
                    type="text"
                    required
                    value={config.consent_en}
                    onChange={(e) =>
                      setConfig((prev) => (prev ? { ...prev, consent_en: e.target.value } : prev))
                    }
                    className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </div>

            {/* Questions Editor */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                  {t(locale, 'admin.questionsHeading')}
                </h2>
                <button
                  type="button"
                  onClick={addQuestion}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--signature)]"
                >
                  <PlusIcon size={14} />
                  <span>{t(locale, 'admin.addQuestion')}</span>
                </button>
              </div>

              {config.questions.map((question, idx) => (
                <div
                  key={`${question.id}-${idx}`}
                  className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                    <span className="text-xs font-semibold text-[var(--signature)]">
                      #{idx + 1} · {question.id}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveQuestion(idx, -1)}
                        aria-label={t(locale, 'admin.moveUp')}
                        className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35"
                      >
                        <ArrowUpIcon size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === config.questions.length - 1}
                        onClick={() => moveQuestion(idx, 1)}
                        aria-label={t(locale, 'admin.moveDown')}
                        className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35"
                      >
                        <ArrowDownIcon size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={config.questions.length <= 1}
                        onClick={() => removeQuestion(idx)}
                        aria-label={t(locale, 'admin.deleteQuestion')}
                        className="cursor-pointer rounded-lg border border-[var(--border)] p-1.5 text-[var(--danger)] hover:bg-[var(--danger-subtle)] disabled:opacity-35"
                      >
                        <TrashIcon size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {t(locale, 'admin.qId')}
                      </label>
                      <input
                        type="text"
                        required
                        value={question.id}
                        onChange={(e) => updateQuestion(idx, { id: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {t(locale, 'admin.qType')}
                      </label>
                      <select
                        value={question.type}
                        onChange={(e) =>
                          updateQuestion(idx, { type: e.target.value as StudyQuestionType })
                        }
                        className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
                      >
                        <option value="short_text">{t(locale, 'admin.typeShortText')}</option>
                        <option value="long_text">{t(locale, 'admin.typeLongText')}</option>
                        <option value="single_choice">{t(locale, 'admin.typeSingleChoice')}</option>
                        <option value="multi_choice">{t(locale, 'admin.typeMultiChoice')}</option>
                      </select>
                    </div>

                    <div className="flex items-end pb-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                        <input
                          type="checkbox"
                          checked={question.required}
                          onChange={(e) => updateQuestion(idx, { required: e.target.checked })}
                          className="accent-[var(--signature)]"
                        />
                        <span>{t(locale, 'admin.qRequired')}</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {t(locale, 'admin.qLabelFr')}
                      </label>
                      <input
                        type="text"
                        required
                        value={question.label_fr}
                        onChange={(e) => updateQuestion(idx, { label_fr: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {t(locale, 'admin.qLabelEn')}
                      </label>
                      <input
                        type="text"
                        required
                        value={question.label_en}
                        onChange={(e) => updateQuestion(idx, { label_en: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {t(locale, 'admin.qHelpFr')}
                      </label>
                      <input
                        type="text"
                        value={question.help_fr ?? ''}
                        onChange={(e) => updateQuestion(idx, { help_fr: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {t(locale, 'admin.qHelpEn')}
                      </label>
                      <input
                        type="text"
                        value={question.help_en ?? ''}
                        onChange={(e) => updateQuestion(idx, { help_en: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                  </div>

                  {(question.type === 'single_choice' || question.type === 'multi_choice') && (
                    <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                          {t(locale, 'admin.qOptions')}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const opts = question.options ?? [];
                            updateQuestion(idx, {
                              options: [
                                ...opts,
                                {
                                  value: `option_${opts.length + 1}`,
                                  label_fr: `Option ${opts.length + 1}`,
                                  label_en: `Option ${opts.length + 1}`,
                                },
                              ],
                            });
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--signature)] hover:underline"
                        >
                          <PlusIcon size={12} />
                          <span>{t(locale, 'admin.addOption')}</span>
                        </button>
                      </div>

                      {(question.options ?? []).map((opt, optIdx) => (
                        <div
                          key={`${opt.value}-${optIdx}`}
                          className="grid gap-2 sm:grid-cols-[120px_1fr_1fr_auto]"
                        >
                          <input
                            type="text"
                            required
                            aria-label={t(locale, 'admin.optValue')}
                            placeholder={t(locale, 'admin.optValue')}
                            value={opt.value}
                            onChange={(e) => {
                              const nextOpts = (question.options ?? []).map((item, j) =>
                                j === optIdx ? { ...item, value: e.target.value } : item
                              );
                              updateQuestion(idx, { options: nextOpts });
                            }}
                            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                          />
                          <input
                            type="text"
                            required
                            aria-label={t(locale, 'admin.optFr')}
                            placeholder={t(locale, 'admin.optFr')}
                            value={opt.label_fr}
                            onChange={(e) => {
                              const nextOpts = (question.options ?? []).map((item, j) =>
                                j === optIdx ? { ...item, label_fr: e.target.value } : item
                              );
                              updateQuestion(idx, { options: nextOpts });
                            }}
                            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          />
                          <input
                            type="text"
                            required
                            aria-label={t(locale, 'admin.optEn')}
                            placeholder={t(locale, 'admin.optEn')}
                            value={opt.label_en}
                            onChange={(e) => {
                              const nextOpts = (question.options ?? []).map((item, j) =>
                                j === optIdx ? { ...item, label_en: e.target.value } : item
                              );
                              updateQuestion(idx, { options: nextOpts });
                            }}
                            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                          />
                          <button
                            type="button"
                            disabled={(question.options ?? []).length <= 1}
                            onClick={() => {
                              const nextOpts = (question.options ?? []).filter(
                                (_, j) => j !== optIdx
                              );
                              updateQuestion(idx, { options: nextOpts });
                            }}
                            aria-label={t(locale, 'admin.deleteQuestion')}
                            className="cursor-pointer rounded-lg border border-[var(--border)] px-2 py-1.5 text-[var(--danger)] hover:bg-[var(--danger-subtle)] disabled:opacity-35"
                          >
                            <TrashIcon size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {saveMessage && (
              <div
                role="status"
                className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm ${
                  saveMessage.kind === 'ok'
                    ? 'border-[var(--signature)]/40 bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                    : 'border-[var(--danger)]/30 bg-[var(--danger-subtle)] text-[var(--danger)]'
                }`}
              >
                {saveMessage.kind === 'ok' && <CheckIcon size={16} />}
                <span>{saveMessage.text}</span>
              </div>
            )}

            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={saving}
                className="cursor-pointer rounded-full bg-[var(--accent)] px-7 py-3 text-sm font-semibold text-[var(--text-on-accent)] shadow-sm transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {saving ? t(locale, 'admin.saving') : t(locale, 'admin.saveConfig')}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-6 space-y-5">
            {/* Responses toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {responses.length}{' '}
                {responses.length === 1
                  ? t(locale, 'admin.responseSingle')
                  : t(locale, 'admin.responsesCount')}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={loadingResponses}
                  onClick={() => void refreshResponses()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--signature)]"
                >
                  <RefreshIcon size={14} />
                  <span>{t(locale, 'admin.refresh')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void downloadAdminStudyExport(token, 'csv')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)]"
                >
                  <DownloadIcon size={14} />
                  <span>{t(locale, 'admin.exportCsv')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void downloadAdminStudyExport(token, 'json')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--signature)]"
                >
                  <DownloadIcon size={14} />
                  <span>{t(locale, 'admin.exportJson')}</span>
                </button>
              </div>
            </div>

            {responses.length === 0 ? (
              <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
                {t(locale, 'admin.noResponses')}
              </div>
            ) : (
              <div className="space-y-4">
                {responses.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                        <span className="font-mono">{item.created_at}</span>
                        <span className="rounded-full bg-[var(--surface-variant)] px-2 py-0.5 uppercase">
                          {item.locale}
                        </span>
                        <span className="rounded-full bg-[var(--signature-subtle)] px-2.5 py-0.5 font-medium text-[var(--text-on-signature-subtle)]">
                          {item.tested_stt
                            ? t(locale, 'admin.testedYes')
                            : t(locale, 'admin.testedNo')}
                        </span>
                        {item.contact_email && (
                          <span className="font-medium text-[var(--text-primary)]">
                            {item.contact_email}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => {
                          if (
                            typeof window === 'undefined' ||
                            window.confirm(t(locale, 'admin.confirmDelete'))
                          ) {
                            void handleDeleteResponse(item.id);
                          }
                        }}
                        aria-label={t(locale, 'admin.deleteResponse')}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-subtle)] disabled:opacity-50"
                      >
                        <TrashIcon size={13} />
                        <span>{t(locale, 'admin.deleteQuestion')}</span>
                      </button>
                    </div>

                    <dl className="mt-4 space-y-3">
                      {Object.entries(item.answers).map(([qId, ans]) => (
                        <div key={qId} className="text-sm">
                          <dt className="text-xs font-semibold text-[var(--text-secondary)]">
                            {questionLabelMap.get(qId) ?? qId}
                          </dt>
                          <dd className="mt-0.5 whitespace-pre-wrap text-[var(--text-primary)]">
                            {Array.isArray(ans) ? ans.join(', ') : ans}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
