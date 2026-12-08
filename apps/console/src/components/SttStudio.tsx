'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Code2,
  Cpu,
  Download,
  FileAudio,
  KeyRound,
  Loader2,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { CodeSnippetTabs, CopyButton } from './CodeSnippetTabs';
import { KomzApiError, transcribeAudio } from '@/lib/api';
import type { TranslationKey } from '@/lib/i18n';
import {
  buildSttSnippet,
  formatFileSize,
  formatSecondsToTimer,
  formatTimestampCompact,
  getDownloadMetaForFormat,
} from '@/lib/snippets';
import type {
  TranscriptionLanguageOption,
  TranscriptionResponseFormat,
  TranscriptionResultData,
} from '@/lib/types';

type InputMode = 'upload' | 'record';

interface SttModelCardDef {
  id: 'komz-max-v5' | 'komz-mini-v4' | 'komz-pro-v4';
  name: string;
  badgeKey: TranslationKey;
  metricKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
}

const STT_MODELS: readonly SttModelCardDef[] = [
  {
    id: 'komz-max-v5',
    name: 'Komz Max v5',
    badgeKey: 'stt.model.max.badge',
    metricKey: 'stt.model.max.metric',
    icon: Sparkles,
  },
  {
    id: 'komz-mini-v4',
    name: 'Komz Mini v4',
    badgeKey: 'stt.model.mini.badge',
    metricKey: 'stt.model.mini.metric',
    icon: Zap,
  },
  {
    id: 'komz-pro-v4',
    name: 'Komz Pro v4',
    badgeKey: 'stt.model.pro.badge',
    metricKey: 'stt.model.pro.metric',
    icon: Cpu,
  },
];

const RESPONSE_FORMATS: readonly TranscriptionResponseFormat[] = [
  'json',
  'verbose_json',
  'text',
  'srt',
  'vtt',
];

const ACCEPTED_AUDIO = '.wav,.mp3,.m4a,.flac,.ogg,.webm,audio/*';

function normalizeRequestedSttModel(value: string | null): SttModelCardDef['id'] | null {
  if (value === 'komz-max-v5' || value === 'komz-max' || value === 'komz-max-v4') {
    return 'komz-max-v5';
  }
  if (value === 'komz-mini-v4' || value === 'komz-mini') return 'komz-mini-v4';
  if (value === 'komz-pro-v4' || value === 'komz-pro-v3' || value === 'komz-pro') {
    return 'komz-pro-v4';
  }
  return null;
}

export function SttStudio() {
  const {
    t,
    apiKey,
    sessionToken,
    activeUserKeys,
    selectedKeyId,
    setSelectedKeyId,
    selfServeEnabled,
    createPersonalKey,
    refreshAccount,
  } = useConsole();
  const searchParams = useSearchParams();
  const requestedModel = searchParams.get('model');

  const [model, setModel] = useState<SttModelCardDef['id']>(
    normalizeRequestedSttModel(requestedModel) ?? 'komz-max-v5'
  );
  const [inputMode, setInputMode] = useState<InputMode>('upload');
  const [language, setLanguage] = useState<TranscriptionLanguageOption>('br');
  const [responseFormat, setResponseFormat] = useState<TranscriptionResponseFormat>('json');

  // Audio state
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioName, setAudioName] = useState<string>('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Recorder state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recorderError, setRecorderError] = useState<string | null>(null);

  // Transcription state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<TranscriptionResultData | null>(null);
  const [verboseView, setVerboseView] = useState<'segments' | 'raw'>('segments');
  const [showSnippetPreview, setShowSnippetPreview] = useState(false);
  const [creatingKey, setCreatingKey] = useState(false);
  const [createdKeySecret, setCreatedKeySecret] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const normalized = normalizeRequestedSttModel(requestedModel);
    if (normalized) {
      setModel(normalized);
    }
  }, [requestedModel]);

  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [audioUrl]);

  const setSelectedAudio = (blob: Blob, name: string) => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    const nextUrl = URL.createObjectURL(blob);
    setAudioBlob(blob);
    setAudioName(name);
    setAudioUrl(nextUrl);
    setErrorMessage(null);
  };

  const clearAudio = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setAudioBlob(null);
    setAudioName('');
    setAudioUrl(null);
    setRecordingSeconds(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFilePicked = (file: File | undefined) => {
    if (!file) return;
    setSelectedAudio(file, file.name);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    handleFilePicked(file);
  };

  const stopMediaTracks = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const handleStartRecording = async () => {
    setRecorderError(null);
    setErrorMessage(null);

    if (
      typeof window === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setRecorderError(t('stt.recorder.unsupported'));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
      const supportedMime = mimeCandidates.find(
        (candidate) =>
          typeof MediaRecorder.isTypeSupported === 'function' &&
          MediaRecorder.isTypeSupported(candidate)
      );

      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || supportedMime || 'audio/webm';
        const ext = mime.includes('ogg') ? 'ogg' : 'webm';
        const recordedBlob = new Blob(chunksRef.current, { type: mime });
        if (recordedBlob.size > 0) {
          setSelectedAudio(recordedBlob, `komz-mic-recording.${ext}`);
        }
        stopMediaTracks();
        setIsRecording(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecordingSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      stopMediaTracks();
      setIsRecording(false);
      setRecorderError(t('stt.recorder.denied'));
    }
  };

  const handleStopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      stopMediaTracks();
      setIsRecording(false);
    }
  };

  const hasSessionKey = Boolean(sessionToken) && activeUserKeys.length > 0;
  const hasDirectKey = apiKey.trim().length > 0;
  const canTranscribe = hasSessionKey || hasDirectKey;

  const handleQuickCreateKey = async () => {
    setCreatingKey(true);
    setErrorMessage(null);
    try {
      const created = await createPersonalKey();
      setCreatedKeySecret(created.api_key);
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : t('stt.error.generic'));
    } finally {
      setCreatingKey(false);
    }
  };

  const handleTranscribe = async () => {
    setErrorMessage(null);
    if (!audioBlob) {
      setErrorMessage(t('stt.error.noAudio'));
      return;
    }
    if (!canTranscribe) {
      setErrorMessage(t('stt.accountNoKey.title'));
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await transcribeAudio({
        apiKey: hasSessionKey ? undefined : apiKey,
        sessionToken: hasSessionKey ? sessionToken : undefined,
        keyId: hasSessionKey ? selectedKeyId : undefined,
        file: audioBlob,
        filename: audioName || 'audio.wav',
        model,
        language,
        responseFormat,
      });
      setResult(data);
      setVerboseView('segments');
      if (hasSessionKey) {
        void refreshAccount();
      }
    } catch (err) {
      if (err instanceof KomzApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(t('stt.error.generic'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadResult = () => {
    if (!result) return;
    const { extension, mimeType } = getDownloadMetaForFormat(result.format);
    const content =
      result.format === 'json' || result.format === 'verbose_json'
        ? result.rawOutput
        : result.text;
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `komz-${result.model}.${extension}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const snippets = useMemo(
    () => ({
      curl: buildSttSnippet('curl', { model, language, responseFormat }),
      python: buildSttSnippet('python', { model, language, responseFormat }),
      javascript: buildSttSnippet('javascript', { model, language, responseFormat }),
    }),
    [model, language, responseFormat]
  );

  const selectedKey = activeUserKeys.find((k) => k.id === selectedKeyId) ?? activeUserKeys[0] ?? null;
  const copyPayload =
    result && result.format === 'verbose_json' && verboseView === 'raw'
      ? result.rawOutput
      : (result?.text ?? '');

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-0.5">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            {t('stt.title')}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">{t('stt.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasSessionKey && activeUserKeys.length > 1 ? (
            <label className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-primary)]">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--success)]" />
              <span className="sr-only">{t('stt.header.keySelectLabel')}</span>
              <select
                value={selectedKey?.id ?? ''}
                onChange={(e) => setSelectedKeyId(e.target.value)}
                aria-label={t('stt.header.keySelectLabel')}
                className="bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none"
              >
                {activeUserKeys.map((keyItem) => (
                  <option key={keyItem.id} value={keyItem.id}>
                    {keyItem.name} ({keyItem.key_prefix}…)
                  </option>
                ))}
              </select>
            </label>
          ) : canTranscribe ? (
            <Link
              href="/keys"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--success)]" />
              <span>
                {selectedKey ? `${selectedKey.key_prefix}…` : t('stt.header.keyConnected')}
              </span>
            </Link>
          ) : (
            <Link
              href="/keys"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--signature)] hover:text-[var(--text-primary)]"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--warning)]" />
              <span>{t('stt.header.keyRequired')}</span>
              <ArrowRight className="h-3 w-3 shrink-0 text-[var(--signature)]" />
            </Link>
          )}

          <button
            type="button"
            onClick={() => setShowSnippetPreview((prev) => !prev)}
            aria-expanded={showSnippetPreview}
            className={`komz-pill-secondary px-3 py-1.5 text-xs ${
              showSnippetPreview
                ? 'border-[var(--signature)] bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                : ''
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>{t('stt.header.codeApi')}</span>
          </button>
        </div>
      </div>

      {/* 1-click key creation banner if signed in without any active API key */}
      {sessionToken && !canTranscribe && (
        <div className="flex flex-col gap-3 rounded-[14px] border border-[var(--signature)]/40 bg-[var(--signature-tint)] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signature)]" />
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                {t('stt.accountNoKey.title')}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {t('stt.accountNoKey.body')}
              </p>
            </div>
          </div>
          {selfServeEnabled ? (
            <button
              type="button"
              disabled={creatingKey}
              onClick={() => void handleQuickCreateKey()}
              className="komz-pill-primary shrink-0 px-4 py-2 text-xs"
            >
              {creatingKey ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{t('stt.accountNoKey.creating')}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t('stt.accountNoKey.createCta')}</span>
                </>
              )}
            </button>
          ) : (
            <Link href="/keys" className="komz-pill-primary shrink-0 px-4 py-2 text-xs">
              <span>{t('stt.noKey.cta')}</span>
            </Link>
          )}
        </div>
      )}

      {/* One-time reveal strip when a key was just minted from the Studio */}
      {createdKeySecret && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--signature)] bg-[var(--signature-subtle)] px-4 py-3 text-xs text-[var(--text-on-signature-subtle)]"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="font-medium">{t('stt.accountNoKey.createdBanner')}</span>
            <code className="break-all rounded bg-[var(--bg)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-primary)]">
              {createdKeySecret}
            </code>
          </div>
          <div className="flex items-center gap-1.5">
            <CopyButton text={createdKeySecret} size="xs" />
            <button
              type="button"
              onClick={() => setCreatedKeySecret(null)}
              aria-label={t('common.clear')}
              className="rounded-full p-1 hover:bg-[var(--bg)]/40"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Collapsible API Code Panel */}
      {showSnippetPreview && (
        <section className="komz-card space-y-2.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {t('stt.header.codeApi')}
            </span>
            <code className="font-mono text-[11px] text-[var(--text-secondary)]">
              POST /v1/audio/transcriptions
            </code>
          </div>
          <CodeSnippetTabs snippets={snippets} />
        </section>
      )}

      {/* Compact Model Selector (~78px height) */}
      <section aria-label={t('stt.modelSection')}>
        <div className="grid gap-2.5 md:grid-cols-3">
          {STT_MODELS.map((item) => {
            const Icon = item.icon;
            const selected = model === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setModel(item.id)}
                aria-pressed={selected}
                className={`group flex min-h-[78px] flex-col justify-between rounded-[14px] border px-3.5 py-3 text-left transition-colors ${
                  selected
                    ? 'border-[var(--signature)] bg-[var(--signature-tint)]'
                    : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        selected ? 'text-[var(--signature)]' : 'text-[var(--text-secondary)]'
                      }`}
                    />
                    <span className="whitespace-nowrap">{item.name}</span>
                  </span>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full transition-colors ${
                      selected ? 'bg-[var(--signature)]' : 'bg-[var(--border-strong)]/60'
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-2 flex items-center justify-between gap-1.5">
                  <span
                    className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      selected
                        ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {t(item.badgeKey)}
                  </span>
                  <span className="truncate font-mono text-[10.5px] text-[var(--text-secondary)]">
                    {t(item.metricKey)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main 2-Column Workspace — fits cleanly above the fold on 1440×900 */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left: Audio Input + Options + Transcribe CTA */}
        <div className="komz-card flex flex-col justify-between space-y-4 p-4 sm:p-5 lg:col-span-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {t('stt.inputSection')}
              </h2>
              <div
                role="tablist"
                className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg)] p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={inputMode === 'upload'}
                  onClick={() => setInputMode('upload')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    inputMode === 'upload'
                      ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t('stt.mode.upload')}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={inputMode === 'record'}
                  onClick={() => setInputMode('record')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    inputMode === 'record'
                      ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>{t('stt.mode.record')}</span>
                </button>
              </div>
            </div>

            {inputMode === 'upload' ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-[14px] border border-dashed px-4 py-6 text-center transition-colors ${
                  isDragging
                    ? 'border-[var(--signature)] bg-[var(--signature-tint)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg)]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_AUDIO}
                  onChange={(e) => handleFilePicked(e.target.files?.[0])}
                  className="sr-only"
                  aria-label={t('stt.dropzone.choose')}
                />
                <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)]">
                  <FileAudio className="h-4 w-4" />
                </div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {t('stt.dropzone.title')}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {t('stt.dropzone.hint')}
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="komz-pill-secondary mt-3.5 px-4 py-1.5 text-xs"
                >
                  {audioBlob ? t('stt.dropzone.replace') : t('stt.dropzone.choose')}
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 py-5 text-center">
                {/* Waveform bars */}
                <div
                  className="mb-3 flex h-9 items-center justify-center gap-1.5"
                  aria-hidden="true"
                >
                  {[0.45, 0.75, 1, 0.65, 0.9, 0.55, 0.85, 0.4].map((scale, idx) => (
                    <span
                      key={idx}
                      style={{
                        height: `${Math.round(scale * 32)}px`,
                        animationDelay: `${idx * 95}ms`,
                      }}
                      className={`w-1.5 rounded-full transition-colors ${
                        isRecording
                          ? 'komz-wave-live bg-[var(--signature)]'
                          : 'bg-[var(--border-strong)]/60'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2 font-mono text-lg font-semibold tabular-nums">
                  {isRecording && (
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--recording-dot)] animate-pulse" />
                  )}
                  <span>{formatSecondsToTimer(recordingSeconds)}</span>
                </div>

                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {isRecording
                    ? t('stt.recorder.recording')
                    : audioBlob
                      ? t('stt.recorder.recorded')
                      : t('stt.recorder.idle')}
                </p>

                <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={handleStartRecording}
                      className="komz-pill-primary px-5 py-2 text-xs"
                    >
                      {audioBlob ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{t('stt.recorder.rerecord')}</span>
                        </>
                      ) : (
                        <>
                          <Mic className="h-3.5 w-3.5" />
                          <span>{t('stt.recorder.start')}</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStopRecording}
                      className="inline-flex items-center gap-2 rounded-full bg-[var(--signature)] px-5 py-2 text-xs font-semibold text-[var(--text-on-signature)] transition-opacity hover:opacity-90"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                      <span>{t('stt.recorder.stop')}</span>
                    </button>
                  )}
                </div>

                {recorderError && (
                  <p
                    role="alert"
                    className="mt-3.5 flex items-center gap-2 rounded-[10px] bg-[var(--warning-subtle)] px-3 py-2 text-left text-xs text-[var(--text-on-warning-subtle)]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{recorderError}</span>
                  </p>
                )}
              </div>
            )}

            {/* Attached audio player preview */}
            {audioBlob && audioUrl && (
              <div className="space-y-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <FileAudio className="h-4 w-4 shrink-0 text-[var(--signature)]" />
                    <span className="truncate text-xs font-medium text-[var(--text-primary)]">
                      {audioName}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-[var(--text-secondary)]">
                      ({formatFileSize(audioBlob.size)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={clearAudio}
                    aria-label={t('common.clear')}
                    className="rounded-full p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <audio controls src={audioUrl} className="h-9 w-full" />
              </div>
            )}

            {/* Language + Format side-by-side */}
            <div className="grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-3.5">
              <label className="space-y-1">
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  {t('stt.option.language')}
                </span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as TranscriptionLanguageOption)}
                  className="komz-input px-3 py-2 text-xs sm:text-sm"
                >
                  <option value="br">{t('stt.option.lang.br')}</option>
                  <option value="auto">{t('stt.option.lang.auto')}</option>
                  <option value="fr">{t('stt.option.lang.fr')}</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  {t('stt.option.format')}
                </span>
                <select
                  value={responseFormat}
                  onChange={(e) =>
                    setResponseFormat(e.target.value as TranscriptionResponseFormat)
                  }
                  className="komz-input px-3 py-2 font-mono text-xs sm:text-sm"
                >
                  {RESPONSE_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[10px] bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--text-on-danger-subtle)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}
          </div>

          {/* Submit CTA — cleanly visible above the fold */}
          <button
            type="button"
            onClick={handleTranscribe}
            disabled={isSubmitting || isRecording || !audioBlob || !canTranscribe}
            className="komz-pill-primary w-full px-5 py-2.5 text-sm"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t('stt.action.transcribing')}</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>{t('stt.action.transcribe')}</span>
              </>
            )}
          </button>
        </div>

        {/* Right: Transcription Output */}
        <div className="komz-card flex flex-col p-4 sm:p-5 lg:col-span-6">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t('stt.result.title')}
            </h2>

            {result && (
              <div className="flex items-center gap-2">
                <CopyButton text={copyPayload} size="xs" />
                <button
                  type="button"
                  onClick={handleDownloadResult}
                  className="komz-pill-secondary px-2.5 py-1 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t('common.download')}</span>
                </button>
              </div>
            )}
          </div>

          {result ? (
            <div className="flex flex-1 flex-col space-y-3.5">
              {/* Result telemetry */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)]">
                  <Cpu className="h-3 w-3 text-[var(--signature)]" />
                  {t('stt.result.model')}:{' '}
                  <strong className="text-[var(--text-primary)]">{result.model}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-on-signature-subtle)]">
                  <Zap className="h-3 w-3" />
                  {t('stt.result.latency')}: <strong>{result.latencyMs} ms</strong>
                </span>
                {typeof result.durationSeconds === 'number' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)]">
                    {t('stt.result.duration')}:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {result.durationSeconds.toFixed(1)}s
                    </strong>
                  </span>
                )}
              </div>

              {/* Verbose JSON switcher */}
              {result.format === 'verbose_json' && result.verbose && (
                <div className="inline-flex self-start rounded-full border border-[var(--border)] bg-[var(--bg)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setVerboseView('segments')}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      verboseView === 'segments'
                        ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {t('stt.result.viewFormatted')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVerboseView('raw')}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      verboseView === 'raw'
                        ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {t('stt.result.viewRaw')}
                  </button>
                </div>
              )}

              {/* Result body */}
              {result.format === 'verbose_json' && result.verbose && verboseView === 'segments' ? (
                <div className="max-h-[380px] flex-1 space-y-2 overflow-y-auto rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3.5">
                  {result.verbose.segments.length > 0 ? (
                    result.verbose.segments.map((seg) => (
                      <div
                        key={`${seg.id}-${seg.start}`}
                        className="flex items-start gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2"
                      >
                        <span className="mt-0.5 shrink-0 rounded-md bg-[var(--signature-subtle)] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[var(--text-on-signature-subtle)]">
                          {formatTimestampCompact(seg.start)} → {formatTimestampCompact(seg.end)}
                        </span>
                        <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                          {seg.text}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[var(--text-secondary)]">
                      {t('stt.result.noSegments')}
                    </p>
                  )}
                </div>
              ) : result.format === 'srt' ||
                result.format === 'vtt' ||
                (result.format === 'verbose_json' && verboseView === 'raw') ? (
                <pre className="max-h-[380px] flex-1 overflow-auto rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
                  <code>{result.format === 'verbose_json' ? result.rawOutput : result.text}</code>
                </pre>
              ) : (
                <div className="min-h-[220px] flex-1 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4 text-[16px] leading-relaxed text-[var(--text-primary)]">
                  {result.text}
                </div>
              )}
            </div>
          ) : (
            <div className="flex min-h-[260px] flex-1 flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--border)] bg-[var(--bg)] px-6 py-8 text-center">
              <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                <Mic className="h-4 w-4" />
              </div>
              <p className="text-sm font-medium text-[var(--text-secondary)]">
                {t('stt.result.emptyTitle')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
