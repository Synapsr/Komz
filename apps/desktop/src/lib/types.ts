export type UiLanguage = "fr" | "br" | "en";
export type Locale = UiLanguage;
export type ThemeMode = "system" | "light" | "dark";
export type FeedbackRating = "good" | "bad";
export type AudioSource = "mic" | "import";
export type FeedbackStatus =
  | "none"
  | "local_only"
  | "queued"
  | "unconfigured"
  | "sent"
  | "failed";

export interface AppSettings {
  activePackId: string | null;
  uiLanguage: UiLanguage;
  uiLanguageExplicit?: boolean;
  theme: ThemeMode;
  inputDevice: string | null;
  feedbackUrl: string;
  catalogUrl: string;
  onboardingCompleted: boolean;
  feedbackConsentAccepted: boolean;
  feedbackConsentAcceptedAt?: string | null;
  telemetryEnabled: boolean;
  clientId: string;
}

export interface VadEntry {
  name: string;
  url: string;
  size: number;
  sha256?: string;
}

export interface ArchiveSource {
  format: string;
  url: string;
  sha256?: string;
}

export interface FileSource {
  name: string;
  size: number;
  url: string;
  sha256?: string;
}

export interface ModelPack {
  id: string;
  name: string;
  names?: Record<string, string> | null;
  language: string;
  tier?: string | null;
  version?: string | null;
  featureDim: number;
  sampleRate: number;
  modelType: string;
  downloadSize: number;
  recommendedFor: string[];
  huggingfaceUrl?: string | null;
  archive?: ArchiveSource | null;
  files?: FileSource[] | null;
}

export interface Catalog {
  version: number;
  vad: VadEntry;
  packs: ModelPack[];
}

export interface InstalledPack {
  id: string;
  name: string;
  names?: Record<string, string> | null;
  language: string;
  tier?: string | null;
  version?: string | null;
  featureDim: number;
  sampleRate: number;
  modelType: string;
  sizeBytes: number;
  path: string;
}

export interface HistoryItem {
  id: string;
  createdAt: string;
  transcript: string;
  correctedText?: string | null;
  rating?: FeedbackRating | null;
  feedbackStatus: FeedbackStatus;
  modelId: string;
  modelVersion?: string | null;
  source: AudioSource;
  durationMs: number;
  sourceFilename?: string | null;
}

export interface AppBootstrapState {
  settings: AppSettings;
  installedPacks: InstalledPack[];
  catalog: Catalog;
  history: HistoryItem[];
  pendingFeedbackCount: number;
  availableDiskBytes: number;
  platform: string;
  appVersion: string;
  isRecording: boolean;
}

export interface AudioDeviceInfo {
  name: string;
  isDefault: boolean;
}

export type InstallPhase = "downloading" | "verifying" | "extracting" | "finalizing";

export interface DownloadProgress {
  packId: string;
  phase: InstallPhase;
  downloadedBytes: number;
  totalBytes: number;
  currentFile: string;
  percent: number;
}

export interface AudioLevelEvent {
  level: number;
  elapsedMs: number;
  speechDetected: boolean;
}

export interface TranscriptSegment {
  index: number;
  startMs: number;
  durationMs: number;
  text: string;
}

export interface SegmentEvent {
  segment: TranscriptSegment;
  fullText: string;
}

export type LiveUpdateKind = "provisional" | "committed";

export interface LiveTranscriptEvent {
  kind: LiveUpdateKind;
  committedText: string;
  provisionalText: string;
  segment?: TranscriptSegment | null;
}

export interface ImportProgressEvent {
  progress: number;
  filename: string;
}

export interface FeedbackQueueEvent {
  pendingCount: number;
}

export interface FeedbackSubmitResponse {
  historyItem: HistoryItem;
  pendingCount: number;
  serverUnconfigured: boolean;
}

export interface QueueFlushReport {
  sent: string[];
  failedPermanently: string[];
  remaining: number;
  unconfigured: boolean;
}

export interface SettingsPatch {
  uiLanguage?: UiLanguage;
  theme?: ThemeMode;
  inputDevice?: string | null;
  feedbackUrl?: string;
  catalogUrl?: string;
  onboardingCompleted?: boolean;
  feedbackConsentAccepted?: boolean;
  telemetryEnabled?: boolean;
}
