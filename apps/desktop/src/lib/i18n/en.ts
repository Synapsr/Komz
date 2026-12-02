import type { Translations } from "./fr";

export const en: {
  [K in keyof Translations]: Translations[K] extends string
    ? string
    : {
        [P in keyof Translations[K]]: Translations[K][P] extends readonly string[]
          ? readonly string[]
          : string;
      };
} = {
  appName: "Komz",
  tagline: "Offline speech-to-text",

  nav: {
    transcribe: "Transcribe",
    history: "History",
    settings: "Settings",
  },

  common: {
    cancel: "Cancel",
    close: "Close",
    save: "Save",
    delete: "Delete",
    retry: "Retry",
    resume: "Resume",
    copy: "Copy",
    copied: "Copied to clipboard",
    loading: "Loading…",
    offlineBadge: "100% offline",
    recommended: "Recommended",
    installed: "Installed",
    active: "Active",
    useModel: "Set active",
    download: "Download",
    freeSpace: "Free space",
    audioFilesFilter: "Audio files",
  },

  onboarding: {
    welcomeTitle: "Welcome to Komz",
    welcomeBody:
      "Transcribe speech directly on your computer — completely offline and private.",
    chooseModelTitle: "Choose a model pack",
    chooseModelHint:
      "Download a model once. After that, everything works completely offline.",
    temporaryNotice:
      "Note: temporary French models are provided while the open Breton model is being trained.",
    lightDesc: "Compact and fast (~107 MB). Quick to download.",
    proDesc: "Higher accuracy (~670 MB). Recommended on computers.",
    importLocal: "Import a local model folder…",
    downloadReady: "Ready to transcribe",
    continueBtn: "Start transcribing",
    lowDiskWarning: "Low available disk space for this pack.",
    downloadingPhase: "Downloading…",
    verifyingPhase: "Verifying…",
    extractingPhase: "Extracting…",
    finalizingPhase: "Finalizing…",
    cancelledMsg: "Download paused. You can resume anytime.",
  },

  transcribe: {
    noModelTitle: "No active model",
    noModelBody: "Download or import a model pack to start transcribing.",
    openSettings: "Open Settings",
    recordStart: "Click to start speaking",
    recordStop: "Click to stop",
    spaceHint: "Press Space to start or stop",
    listening: "Listening…",
    speechDetected: "Speech detected",
    waitingSpeech: "Waiting for speech…",
    finalizing: "Finalizing transcription…",
    importAudio: "Import an audio file",
    dropOverlayTitle: "Drop your audio file here",
    dropOverlaySub: "WAV, MP3, M4A/AAC, FLAC, or OGG",
    importingFile: "Transcribing",
    transcriptHeading: "Transcript",
    emptyTranscript: "No speech was detected in this recording.",
    exportTxt: "Save (.txt)",
    exportedToast: "Transcript saved",
    newRecording: "New recording",
    sourceMic: "Mic",
    sourceImport: "File",
  },

  feedback: {
    prompt: "Is this transcription good?",
    thumbsUpLabel: "Good transcription",
    thumbsDownLabel: "Needs improvement",
    sheetTitleGood: "Thank you for your feedback",
    sheetTitleBad: "Help improve Komz",
    correctTextLabel: "Correct text (optional)",
    correctTextHint: "Edit the text if any words were transcribed incorrectly.",
    consentLabel:
      "I agree to send this recording and its transcription to the Komz project to improve the open Breton model. They may be published in an open dataset.",
    privacyLink: "Read the privacy notice",
    localOnlyNote:
      "Without checking the consent box above, nothing leaves this device (your rating is kept locally only).",
    sendBtn: "Send",
    saveLocalBtn: "Save locally",
    statusSent: "Feedback sent — thank you!",
    statusQueued: "Offline: feedback queued and will retry automatically later.",
    statusUnconfigured:
      "Feedback server is not configured: your consented feedback is kept in the local queue.",
    statusLocalOnly: "Rating saved locally (nothing was sent).",
    statusFailed: "Upload failed (invalid or too large).",
  },

  history: {
    title: "History",
    emptyTitle: "No transcriptions yet",
    emptyBody: "Your recent transcriptions will appear here, stored locally on your computer.",
    deleteAll: "Delete all",
    confirmDeleteAll: "Delete all transcription history? This cannot be undone.",
    confirmYes: "Yes, delete all",
    backToList: "Back to list",
    badgeSent: "Sent",
    badgeQueued: "Queued",
    badgeLocal: "Local",
    badgeUnconfigured: "Local queue",
    badgeFailed: "Failed",
    correctedLabel: "Your correction",
  },

  settings: {
    title: "Settings",
    modelsSection: "Model packs",
    refreshCatalog: "Refresh catalog",
    importModelFolder: "Import a model folder",
    importModelHint:
      "For custom or development models (encoder.int8.onnx, decoder.int8.onnx, joiner.int8.onnx, tokens.txt).",
    audioSection: "Microphone",
    inputDeviceLabel: "Input device",
    systemDefaultDevice: "System default microphone",
    noMicFound: "No microphone detected on this computer.",
    refreshDevices: "Refresh",
    appearanceSection: "Interface",
    languageLabel: "UI language",
    languageFr: "Français",
    languageEn: "English",
    themeLabel: "Appearance",
    themeSystem: "System",
    themeLight: "Light",
    themeDark: "Dark",
    advancedSection: "Advanced",
    feedbackUrlLabel: "Feedback server URL",
    feedbackUrlPlaceholder: "https://feedback.komz.bzh",
    testConnection: "Test",
    connectionOk: "Server reachable",
    connectionFail: "Server unreachable",
    pendingQueueLabel: "Pending feedback uploads",
    retryQueueBtn: "Retry now",
    catalogUrlLabel: "Custom catalog URL (optional)",
    catalogUrlPlaceholder: "Leave empty to use embedded catalog",
    privacySection: "Privacy & About",
    privacyBtn: "Privacy notice & open-source licenses",
    versionLabel: "Version",
    savedToast: "Settings saved",
  },

  privacy: {
    title: "Privacy & Licenses",
    pledgeTitle: "Your recordings stay on your device",
    pledgePoints: [
      "No analytics, no telemetry, no user accounts.",
      "Speech transcription runs 100% offline on your computer.",
      "The network is used only to download model packs and, when you explicitly tick the consent box, to send voluntary feedback to the Komz project.",
      "Audio from a transcription is kept temporarily only if needed for pending consented feedback, then deleted.",
    ],
    licensesTitle: "Open-source licenses",
    appLicense: "Komz — Apache-2.0 License (Synapsr, Brest).",
    depsList: [
      "sherpa-onnx (Apache-2.0) — k2-fsa",
      "ONNX Runtime (MIT) — Microsoft",
      "Silero VAD (MIT) — Silero Team",
      "Tauri (Apache-2.0 / MIT)",
      "Symphonia (MPL-2.0) & Rubato (MIT) & cpal (Apache-2.0)",
      "Svelte (MIT)",
    ],
  },
};
