import { useCallback, useEffect, useRef, useState } from 'react';
import { t, type Locale } from '../i18n/translations';
import {
  ApiClientError,
  DEFAULT_PUBLIC_TRANSCRIBE_MODELS,
  fetchPublicTranscribeModels,
  transcribePublicAudio,
  type PublicTranscribeModel,
  type PublicTranscribeResult,
} from '../lib/api';
import {
  ArrowDownIcon,
  CheckIcon,
  CopyIcon,
  MicIcon,
  RefreshIcon,
  ShieldIcon,
  StopIcon,
  UploadIcon,
} from './Icons';

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_DURATION_SECONDS = 120;

export type SttTestSource = 'voice_web' | 'file_web';

export interface SttTesterProps {
  locale: Locale;
  onTested: (source: SttTestSource) => void;
  onGoToStudy: () => void;
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function extensionForMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('wav')) return 'wav';
  return 'webm';
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function SttTester({ locale, onTested, onGoToStudy }: SttTesterProps) {
  const [mode, setMode] = useState<'mic' | 'file'>('mic');
  const [models, setModels] = useState<PublicTranscribeModel[]>(DEFAULT_PUBLIC_TRANSCRIBE_MODELS);
  const [selectedModelId, setSelectedModelId] = useState<string>(
    DEFAULT_PUBLIC_TRANSCRIBE_MODELS[0].id
  );
  const [spokenLang, setSpokenLang] = useState<'br' | 'fr'>('br');
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [result, setResult] = useState<PublicTranscribeResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedModel =
    models.find((m) => m.id === selectedModelId) ??
    models[0] ??
    DEFAULT_PUBLIC_TRANSCRIBE_MODELS[0];
  const supportsMultipleLanguages = selectedModel.languages.length > 1;

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    void fetchPublicTranscribeModels()
      .then((data) => {
        if (!active || !Array.isArray(data.models) || data.models.length === 0) return;
        setModels(data.models);
        setSelectedModelId((current) => {
          if (data.models.some((m) => m.id === current)) return current;
          if (data.default_model && data.models.some((m) => m.id === data.default_model)) {
            return data.default_model;
          }
          return data.models[0].id;
        });
      })
      .catch(() => {
        // Keep built-in default models when offline or unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedModel.languages.includes(spokenLang)) {
      setSpokenLang(selectedModel.default_language);
    }
  }, [selectedModel, spokenLang]);

  const handleSelectModel = useCallback(
    (model: PublicTranscribeModel) => {
      setSelectedModelId(model.id);
      setErrorMessage(null);
      if (!model.languages.includes(spokenLang)) {
        setSpokenLang(model.default_language);
      }
    },
    [spokenLang]
  );

  const stopMediaTracks = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore recorder teardown errors
        }
      }
      stopMediaTracks();
    };
  }, [stopMediaTracks]);

  const mapApiError = useCallback(
    (err: unknown): string => {
      if (err instanceof ApiClientError) {
        if (err.status === 413 || err.code === 'file_too_large') {
          return t(locale, 'tester.errFileTooLarge');
        }
        if (err.code === 'audio_too_long') {
          return t(locale, 'tester.errAudioTooLong');
        }
        if (err.status === 429) {
          return t(locale, 'tester.errRateLimit');
        }
        if (err.code === 'unsupported_language_for_model') {
          return t(locale, 'tester.errUnsupportedLanguageForModel');
        }
      }
      return t(locale, 'tester.errGeneric');
    },
    [locale]
  );

  const runTranscription = useCallback(
    async (blob: File | Blob, filename: string, source: SttTestSource) => {
      setErrorMessage(null);
      setIsTranscribing(true);
      setCopied(false);
      try {
        const effectiveLang = selectedModel.languages.includes(spokenLang)
          ? spokenLang
          : selectedModel.default_language;
        const res = await transcribePublicAudio(blob, filename, effectiveLang, selectedModel.id);
        setResult(res);
        onTested(source);
      } catch (err) {
        setErrorMessage(mapApiError(err));
      } finally {
        setIsTranscribing(false);
      }
    },
    [mapApiError, onTested, selectedModel, spokenLang]
  );

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
    setIsRecording(false);
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startRecording = useCallback(async () => {
    setErrorMessage(null);
    setResult(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMessage(t(locale, 'tester.errMicUnsupported'));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stopMediaTracks();
        const effectiveMime = recorder.mimeType || mimeType || 'audio/webm';
        const audioBlob = new Blob(chunksRef.current, { type: effectiveMime });
        chunksRef.current = [];
        if (audioBlob.size > 0) {
          const ext = extensionForMime(effectiveMime);
          void runTranscription(audioBlob, `enregistrement.${ext}`, 'voice_web');
        }
      };

      recorder.start(250);
      setIsRecording(true);
      setElapsedSeconds(0);

      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_DURATION_SECONDS) {
            stopRecording();
          }
          return next;
        });
      }, 1000);
    } catch {
      stopMediaTracks();
      setErrorMessage(t(locale, 'tester.errMicDenied'));
    }
  }, [locale, runTranscription, stopMediaTracks, stopRecording]);

  const handleFileSelected = useCallback(
    (file: File | null | undefined) => {
      if (!file) return;
      setErrorMessage(null);
      setResult(null);
      if (file.size > MAX_FILE_BYTES) {
        setErrorMessage(t(locale, 'tester.errFileTooLarge'));
        return;
      }
      void runTranscription(file, file.name || 'audio.wav', 'file_web');
    },
    [locale, runTranscription]
  );

  const handleCopy = async () => {
    if (!result?.text) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handleReset = () => {
    setResult(null);
    setErrorMessage(null);
    setCopied(false);
    setElapsedSeconds(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <section id="tester" className="hero-glow scroll-mt-16 pt-12 pb-16 sm:pt-20 sm:pb-24">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-3.5 py-1 text-xs font-medium text-[var(--text-secondary)] shadow-xs">
            <span className="h-2 w-2 rounded-full bg-[var(--signature)]" aria-hidden="true" />
            <span>{t(locale, 'hero.badge')}</span>
          </div>

          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-5xl">
            {t(locale, 'hero.title')}
          </h1>

          <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            {t(locale, 'hero.subtitle')}
          </p>
        </div>

        {/* Interactive STT Test Card */}
        <div
          className="mt-10 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-8"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          {/* Simple 1-click model selector */}
          <div className="pb-4">
            <div className="mb-2 flex items-center justify-between">
              <span
                id="stt-model-selector-label"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                {t(locale, 'tester.modelLabel')}
              </span>
            </div>
            <div
              role="radiogroup"
              aria-labelledby="stt-model-selector-label"
              className="grid grid-cols-1 gap-2 sm:grid-cols-3"
            >
              {models.map((model) => {
                const isSelected = model.id === selectedModel.id;
                const shortDesc =
                  locale === 'fr' ? model.short_description_fr : model.short_description_en;
                return (
                  <button
                    key={model.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isRecording || isTranscribing}
                    onClick={() => handleSelectModel(model)}
                    className={`flex cursor-pointer flex-col items-start rounded-2xl border px-3.5 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      isSelected
                        ? 'border-[var(--signature)] bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)] shadow-xs'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-2 text-sm font-semibold">
                      <span>{model.label}</span>
                      {isSelected && <CheckIcon size={14} className="shrink-0" />}
                    </span>
                    <span
                      className={`mt-0.5 text-xs ${
                        isSelected
                          ? 'text-[var(--text-on-signature-subtle)]/85'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {shortDesc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Top toolbar: Mode switcher + Spoken language */}
          <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Mode de transcription"
              className="inline-flex rounded-2xl bg-[var(--surface-variant)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'mic'}
                disabled={isRecording || isTranscribing}
                onClick={() => {
                  setMode('mic');
                  setErrorMessage(null);
                }}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  mode === 'mic'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <MicIcon size={16} />
                <span>{t(locale, 'tester.modeMic')}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === 'file'}
                disabled={isRecording || isTranscribing}
                onClick={() => {
                  setMode('file');
                  setErrorMessage(null);
                }}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  mode === 'file'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <UploadIcon size={16} />
                <span>{t(locale, 'tester.modeFile')}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-[var(--text-secondary)]">{t(locale, 'tester.langLabel')}</span>
              {supportsMultipleLanguages ? (
                <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg)] p-0.5">
                  {selectedModel.languages.map((code) => (
                    <button
                      key={code}
                      type="button"
                      disabled={isRecording || isTranscribing}
                      onClick={() => setSpokenLang(code)}
                      aria-pressed={spokenLang === code}
                      className={`cursor-pointer rounded-full px-3 py-1 font-medium transition disabled:opacity-60 ${
                        spokenLang === code
                          ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {code === 'br' ? t(locale, 'tester.langBr') : t(locale, 'tester.langFr')}
                    </button>
                  ))}
                </div>
              ) : (
                <span
                  data-testid="language-locked-badge"
                  className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 font-medium text-[var(--text-secondary)]"
                >
                  {t(locale, 'tester.langBretonOnly')}
                </span>
              )}
            </div>
          </div>

          {/* Main interaction area */}
          <div className="pt-6">
            {isTranscribing ? (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-6 py-12 text-center"
              >
                <div className="flex h-12 items-center gap-1.5" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <span
                      key={idx}
                      className="wave-bar block h-9 w-1.5 rounded-full bg-[var(--signature)]"
                      style={{ animationDelay: `${idx * 120}ms` }}
                    />
                  ))}
                </div>
                <p className="mt-4 text-base font-semibold text-[var(--text-primary)]">
                  {t(locale, 'tester.transcribing')}
                </p>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {t(locale, 'tester.transcribingSub')}
                </p>
              </div>
            ) : result ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wider text-[var(--signature)] uppercase">
                      {t(locale, 'tester.resultLabel')}
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {(models.find((m) => m.id === result.model)?.label ?? selectedModel.label)} ·{' '}
                      {result.duration_seconds.toFixed(1)} s
                    </span>
                  </div>

                  <p className="mt-3 text-lg leading-relaxed whitespace-pre-wrap text-[var(--text-primary)] sm:text-xl">
                    {result.text.trim() ? result.text : t(locale, 'tester.resultEmpty')}
                  </p>

                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    {result.text.trim() && (
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
                      >
                        {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                        <span>{copied ? t(locale, 'tester.copied') : t(locale, 'tester.copy')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    >
                      <RefreshIcon size={15} />
                      <span>{t(locale, 'tester.retry')}</span>
                    </button>
                  </div>
                </div>

                {/* Gentle callout to CNRS study */}
                <button
                  type="button"
                  onClick={onGoToStudy}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[var(--signature)]/30 bg-[var(--signature-subtle)] px-5 py-4 text-left text-sm font-semibold text-[var(--text-on-signature-subtle)] transition hover:border-[var(--signature)]"
                >
                  <span>{t(locale, 'tester.studyCta')}</span>
                  <ArrowDownIcon size={16} className="shrink-0" />
                </button>
              </div>
            ) : mode === 'mic' ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-6 py-10 text-center sm:py-12">
                {isRecording ? (
                  <>
                    <div className="flex items-center gap-2 text-sm font-medium text-[var(--danger)]">
                      <span
                        className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--danger)]"
                        aria-hidden="true"
                      />
                      <span>{t(locale, 'tester.recording')}</span>
                      <span className="font-mono">
                        {formatTimer(elapsedSeconds)} / 02:00
                      </span>
                    </div>

                    <div className="mt-5 flex h-10 items-center gap-1.5" aria-hidden="true">
                      {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
                        <span
                          key={idx}
                          className="wave-bar block h-8 w-1.5 rounded-full bg-[var(--danger)]"
                          style={{ animationDelay: `${idx * 95}ms` }}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={stopRecording}
                      className="mt-6 inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-[var(--danger)] px-7 py-3.5 text-base font-semibold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--danger)]"
                    >
                      <StopIcon size={18} />
                      <span>{t(locale, 'tester.micStop')}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void startRecording()}
                      className="group flex h-20 w-20 cursor-pointer items-center justify-center rounded-full bg-[var(--accent)] text-[var(--text-on-accent)] shadow-md transition hover:scale-105 hover:bg-[var(--accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--signature)]"
                      aria-label={t(locale, 'tester.micStart')}
                    >
                      <MicIcon size={30} />
                    </button>
                    <p className="mt-4 text-base font-semibold text-[var(--text-primary)]">
                      {t(locale, 'tester.micStart')}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {t(locale, 'tester.micHint')}
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFileSelected(e.dataTransfer.files?.[0]);
                }}
                className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition sm:py-12 ${
                  isDragging
                    ? 'border-[var(--signature)] bg-[var(--signature-subtle)]/50'
                    : 'border-[var(--border-strong)] bg-[var(--bg)]'
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]">
                  <UploadIcon size={22} />
                </div>
                <p className="mt-4 text-base font-semibold text-[var(--text-primary)]">
                  {t(locale, 'tester.fileTitle')}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {t(locale, 'tester.fileHint')}
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".wav,.mp3,.m4a,.ogg,.webm,.flac,audio/*"
                  aria-label={t(locale, 'tester.fileButton')}
                  className="sr-only"
                  onChange={(e) => handleFileSelected(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-hover)]"
                >
                  <UploadIcon size={15} />
                  <span>{t(locale, 'tester.fileButton')}</span>
                </button>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="mt-4 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-subtle)] px-4 py-3 text-sm text-[var(--danger)]"
              >
                {errorMessage}
              </div>
            )}

            <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs text-[var(--text-secondary)]">
              <ShieldIcon size={14} className="shrink-0 text-[var(--signature)]" />
              <span>{t(locale, 'tester.privacyNote')}</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
