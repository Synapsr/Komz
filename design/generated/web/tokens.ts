// GENERATED FILE — DO NOT EDIT DIRECTLY.
// Source: design/tokens.json & design/strings/*.json
// Regenerate with: pnpm --dir design build

export type KomzThemeMode = 'light' | 'dark';

export const komzBrandColors = {
  "50": "#EFF5FC",
  "100": "#DDEAF8",
  "200": "#BBD4F1",
  "300": "#8CB6E8",
  "400": "#5D96DC",
  "500": "#3370BD",
  "600": "#1E4E8C",
  "700": "#173D70",
  "800": "#123059",
  "900": "#0D2240",
  "950": "#071529"
} as const;

export const komzColors = {
  light: {
  "accent": "#1E4E8C",
  "accent-hover": "#173D70",
  "accent-subtle": "#E6EFFA",
  "text-on-accent": "#FFFFFF",
  "text-on-accent-subtle": "#143561",
  "background": "#F7F9FC",
  "surface": "#FFFFFF",
  "surface-variant": "#EAF0F6",
  "border": "#D3DDE8",
  "border-strong": "#6C819A",
  "control-border": "#6C819A",
  "text-primary": "#111B27",
  "text-secondary": "#44556B",
  "recording": "#C43425",
  "recording-hover": "#A6281B",
  "recording-subtle": "#FDECE9",
  "text-on-recording": "#FFFFFF",
  "text-on-recording-subtle": "#8F1F14",
  "success": "#176B3E",
  "success-subtle": "#E6F5EC",
  "text-on-success": "#FFFFFF",
  "text-on-success-subtle": "#0E4D2B",
  "warning": "#8A4F00",
  "warning-subtle": "#FEF3DC",
  "text-on-warning": "#FFFFFF",
  "text-on-warning-subtle": "#6B3C00",
  "danger": "#B52622",
  "danger-subtle": "#FDEBEB",
  "text-on-danger": "#FFFFFF",
  "text-on-danger-subtle": "#8A1916",
  "focus-ring": "#1E4E8C",
  "meter-inactive": "#D3DDE8",
  "meter-active": "#1E4E8C",
  "meter-peak": "#C43425",
  "scrim": "#111B276B"
},
  dark: {
  "accent": "#7BB3F5",
  "accent-hover": "#9AC6F8",
  "accent-subtle": "#1A3861",
  "text-on-accent": "#071529",
  "text-on-accent-subtle": "#DDEAF8",
  "background": "#0E131A",
  "surface": "#161E29",
  "surface-variant": "#202B3A",
  "border": "#324155",
  "border-strong": "#6E85A3",
  "control-border": "#6E85A3",
  "text-primary": "#F1F5FA",
  "text-secondary": "#A6B7CC",
  "recording": "#F47A6B",
  "recording-hover": "#F7968A",
  "recording-subtle": "#441814",
  "text-on-recording": "#1E0705",
  "text-on-recording-subtle": "#FAD4CE",
  "success": "#5ED492",
  "success-subtle": "#113823",
  "text-on-success": "#062414",
  "text-on-success-subtle": "#CCF2DC",
  "warning": "#F0B64D",
  "warning-subtle": "#3E2A09",
  "text-on-warning": "#241602",
  "text-on-warning-subtle": "#FCE6BA",
  "danger": "#F57B74",
  "danger-subtle": "#471614",
  "text-on-danger": "#240605",
  "text-on-danger-subtle": "#FBD5D2",
  "focus-ring": "#7BB3F5",
  "meter-inactive": "#324155",
  "meter-active": "#7BB3F5",
  "meter-peak": "#F47A6B",
  "scrim": "#000000A3"
},
} as const;

export type KomzColorToken = keyof typeof komzColors.light;

export const komzSpacing = {
  "0": 0,
  "1": 4,
  "2": 8,
  "3": 12,
  "4": 16,
  "5": 20,
  "6": 24,
  "8": 32,
  "10": 40,
  "12": 48,
  "16": 64
} as const;

export const komzRadii = {
  "none": 0,
  "sm": 8,
  "md": 12,
  "lg": 16,
  "xl": 24,
  "full": 9999
} as const;

export const komzSizes = {
  "record-button": 96,
  "record-button-stop": 32,
  "record-button-ring": 116,
  "min-touch-target": 48,
  "button-height": 52,
  "level-meter-height": 48,
  "level-meter-bar-width": 6,
  "level-meter-bar-gap": 4,
  "card-padding": 20,
  "sheet-max-width": 520,
  "sheet-handle-width": 36,
  "sheet-handle-height": 4,
  "max-content-width-desktop": 720,
  "progress-bar-height": 8,
  "icon-sm": 18,
  "icon-md": 24,
  "icon-lg": 32
} as const;

export const komzTypography = {
  fontFamily: {
    sans: ["-apple-system","BlinkMacSystemFont","Segoe UI","Roboto","Helvetica Neue","Arial","sans-serif"],
    mono: ["ui-monospace","SFMono-Regular","Menlo","Consolas","Liberation Mono","monospace"],
  },
  scale: {
  "display": {
    "fontSizePx": 32,
    "lineHeightPx": 40,
    "fontWeight": 700,
    "letterSpacingEm": -0.02
  },
  "title": {
    "fontSizePx": 24,
    "lineHeightPx": 32,
    "fontWeight": 700,
    "letterSpacingEm": -0.01
  },
  "headline": {
    "fontSizePx": 18,
    "lineHeightPx": 25,
    "fontWeight": 600,
    "letterSpacingEm": 0
  },
  "body": {
    "fontSizePx": 17,
    "lineHeightPx": 26,
    "fontWeight": 400,
    "letterSpacingEm": 0
  },
  "callout": {
    "fontSizePx": 15,
    "lineHeightPx": 22,
    "fontWeight": 500,
    "letterSpacingEm": 0
  },
  "caption": {
    "fontSizePx": 13,
    "lineHeightPx": 18,
    "fontWeight": 400,
    "letterSpacingEm": 0.01
  }
},
} as const;

export const komzElevation = {
  "none": {
    "dp": 0,
    "light": "0px 0px 0px 0px rgba(0, 0, 0, 0)",
    "dark": "0px 0px 0px 0px rgba(0, 0, 0, 0)"
  },
  "sm": {
    "dp": 1,
    "light": "0px 1px 3px 0px rgba(17, 27, 39, 0.08)",
    "dark": "0px 1px 3px 0px rgba(0, 0, 0, 0.3)"
  },
  "md": {
    "dp": 4,
    "light": "0px 4px 12px 0px rgba(17, 27, 39, 0.12)",
    "dark": "0px 4px 12px 0px rgba(0, 0, 0, 0.4)"
  },
  "lg": {
    "dp": 12,
    "light": "0px 12px 32px 0px rgba(17, 27, 39, 0.18)",
    "dark": "0px 12px 32px 0px rgba(0, 0, 0, 0.5)"
  }
} as const;

export const komzMotion = {
  durationMs: {
  "instant": 0,
  "fast": 150,
  "normal": 250,
  "slow": 400,
  "pulse": 1400
},
  easing: {
  "standard": [
    0.2,
    0,
    0,
    1
  ],
  "decelerate": [
    0,
    0,
    0.2,
    1
  ],
  "accelerate": [
    0.3,
    0,
    1,
    1
  ]
},
  reducedMotion: "disable-non-essential",
} as const;

export const komzTokens = {
  brand: komzBrandColors,
  colors: komzColors,
  spacing: komzSpacing,
  radii: komzRadii,
  sizes: komzSizes,
  typography: komzTypography,
  elevation: komzElevation,
  motion: komzMotion,
} as const;

export type KomzStringKey =
  | "a11y.back"
  | "a11y.close_sheet"
  | "a11y.consent_checkbox"
  | "a11y.copy_transcript"
  | "a11y.delete_item"
  | "a11y.download_progress"
  | "a11y.feedback_bad"
  | "a11y.feedback_good"
  | "a11y.import_audio"
  | "a11y.level_meter"
  | "a11y.record_button_processing"
  | "a11y.record_button_start"
  | "a11y.record_button_stop"
  | "a11y.recording_timer"
  | "a11y.share_transcript"
  | "errors.dismiss"
  | "errors.download_failed.action"
  | "errors.download_failed.body"
  | "errors.download_failed.title"
  | "errors.feedback_too_large.body"
  | "errors.feedback_too_large.title"
  | "errors.invalid_model_folder.body"
  | "errors.invalid_model_folder.title"
  | "errors.mic_denied.action"
  | "errors.mic_denied.body"
  | "errors.mic_denied.title"
  | "errors.model_load_failed.action"
  | "errors.model_load_failed.body"
  | "errors.model_load_failed.title"
  | "errors.storage_full.action"
  | "errors.storage_full.body"
  | "errors.storage_full.title"
  | "errors.unsupported_file.action"
  | "errors.unsupported_file.body"
  | "errors.unsupported_file.title"
  | "feedback.cancel"
  | "feedback.consent.label"
  | "feedback.consent.local_note"
  | "feedback.consent.privacy_link"
  | "feedback.correct_text.label"
  | "feedback.correct_text.placeholder"
  | "feedback.done"
  | "feedback.prompt"
  | "feedback.queue.pending"
  | "feedback.save_local"
  | "feedback.send"
  | "feedback.sheet.subtitle"
  | "feedback.sheet.title_bad"
  | "feedback.sheet.title_good"
  | "feedback.status.local_saved_body"
  | "feedback.status.local_saved_title"
  | "feedback.status.queued_body"
  | "feedback.status.queued_title"
  | "feedback.status.sending"
  | "feedback.status.sent_body"
  | "feedback.status.sent_title"
  | "feedback.status.unconfigured_body"
  | "feedback.status.unconfigured_title"
  | "feedback.thumb_down"
  | "feedback.thumb_up"
  | "history.action.copy"
  | "history.action.delete"
  | "history.action.open"
  | "history.count"
  | "history.delete_all"
  | "history.delete_all.cancel"
  | "history.delete_all.confirm_body"
  | "history.delete_all.confirm_cta"
  | "history.delete_all.confirm_title"
  | "history.empty.body"
  | "history.empty.cta"
  | "history.empty.title"
  | "history.pending_feedback"
  | "history.source.import"
  | "history.source.mic"
  | "history.title"
  | "import.cancel"
  | "import.drop_overlay"
  | "import.file_label"
  | "import.progress"
  | "import.supported_formats"
  | "import.title"
  | "main.active_pack"
  | "main.app_name"
  | "main.idle.desktop_shortcut"
  | "main.idle.drop_hint"
  | "main.idle.hint"
  | "main.import_button"
  | "main.nav.history"
  | "main.nav.record"
  | "main.nav.settings"
  | "main.offline_badge"
  | "main.record_button"
  | "onboarding.choose_pack.download_cta"
  | "onboarding.choose_pack.subtitle"
  | "onboarding.choose_pack.title"
  | "onboarding.choose_pack.wifi_hint"
  | "onboarding.done.start_cta"
  | "onboarding.done.subtitle"
  | "onboarding.done.title"
  | "onboarding.downloading.cancel"
  | "onboarding.downloading.progress"
  | "onboarding.downloading.resume"
  | "onboarding.downloading.subtitle"
  | "onboarding.downloading.title"
  | "onboarding.downloading.verifying"
  | "onboarding.welcome.subtitle"
  | "onboarding.welcome.temp_model_note"
  | "onboarding.welcome.title"
  | "packs.action.cancel"
  | "packs.action.delete"
  | "packs.action.download"
  | "packs.action.retry"
  | "packs.action.set_active"
  | "packs.delete.cancel"
  | "packs.delete.confirm_body"
  | "packs.delete.confirm_cta"
  | "packs.delete.confirm_title"
  | "packs.import_folder.cta"
  | "packs.import_folder.description"
  | "packs.import_folder.title"
  | "packs.light.badge"
  | "packs.light.description"
  | "packs.light.full_name"
  | "packs.light.name"
  | "packs.pro.badge"
  | "packs.pro.description"
  | "packs.pro.full_name"
  | "packs.pro.name"
  | "packs.status.active"
  | "packs.status.available"
  | "packs.status.downloading"
  | "packs.status.installed"
  | "packs.temp_banner"
  | "packs.title"
  | "privacy.close"
  | "privacy.point_dataset.body"
  | "privacy.point_dataset.title"
  | "privacy.point_network.body"
  | "privacy.point_network.title"
  | "privacy.point_no_tracking.body"
  | "privacy.point_no_tracking.title"
  | "privacy.point_offline.body"
  | "privacy.point_offline.title"
  | "privacy.title"
  | "recording.live_placeholder"
  | "recording.silence_hint"
  | "recording.status.finalizing"
  | "recording.status.listening"
  | "recording.status.transcribing"
  | "recording.stop_button"
  | "result.copied_toast"
  | "result.copy"
  | "result.empty_speech"
  | "result.meta"
  | "result.new_recording"
  | "result.share"
  | "result.title"
  | "settings.about.body"
  | "settings.about.title"
  | "settings.about.version"
  | "settings.appearance.dark"
  | "settings.appearance.label"
  | "settings.appearance.light"
  | "settings.appearance.system"
  | "settings.feedback_url.helper"
  | "settings.feedback_url.label"
  | "settings.feedback_url.placeholder"
  | "settings.feedback_url.save"
  | "settings.language.en"
  | "settings.language.fr"
  | "settings.language.label"
  | "settings.licenses.link"
  | "settings.privacy.link"
  | "settings.section.feedback"
  | "settings.section.models"
  | "settings.section.preferences"
  | "settings.section.privacy_about"
  | "settings.title";
