// GENERATED FILE — DO NOT EDIT DIRECTLY.
// Source: design/tokens.json & design/strings/*.json
// Regenerate with: pnpm --dir design build

export type KomzThemeMode = 'light' | 'dark';

export const komzBrandColors = {
  "50": "#EFFAF7",
  "100": "#D4F4EC",
  "200": "#99E6D8",
  "300": "#5EEAD4",
  "400": "#2DD4BF",
  "500": "#14B8A6",
  "600": "#0F766E",
  "700": "#0B5C56",
  "800": "#0A4643",
  "900": "#073131",
  "950": "#052020"
} as const;

export const komzColors = {
  light: {
  "accent": "#0A0A0B",
  "accent-hover": "#262629",
  "accent-subtle": "#F4F4F4",
  "text-on-accent": "#FFFFFF",
  "text-on-accent-subtle": "#0A0A0B",
  "background": "#FFFFFF",
  "surface": "#FBFBFB",
  "surface-variant": "#F4F4F4",
  "surface-pressed": "#E7E7E7",
  "border": "#ECECEE",
  "border-strong": "#76767C",
  "control-border": "#76767C",
  "text-primary": "#0A0A0B",
  "text-secondary": "#636369",
  "signature": "#0F766E",
  "signature-mid": "#14B8A6",
  "signature-mist": "#99E6D8",
  "signature-sand": "#F0D5B8",
  "text-on-signature": "#FFFFFF",
  "recording": "#0F766E",
  "recording-hover": "#0B5C56",
  "recording-subtle": "#E6F6F3",
  "text-on-recording": "#FFFFFF",
  "text-on-recording-subtle": "#0B534D",
  "recording-dot": "#D9383E",
  "success": "#16794B",
  "success-subtle": "#E7F6EE",
  "text-on-success": "#FFFFFF",
  "text-on-success-subtle": "#0E5434",
  "warning": "#9A5800",
  "warning-subtle": "#FEF4E0",
  "text-on-warning": "#FFFFFF",
  "text-on-warning-subtle": "#6B3D00",
  "danger": "#C92A2A",
  "danger-subtle": "#FDECEC",
  "text-on-danger": "#FFFFFF",
  "text-on-danger-subtle": "#8F1B1B",
  "focus-ring": "#0A0A0B",
  "meter-inactive": "#C7C7CC",
  "meter-active": "#0F766E",
  "meter-peak": "#0D8A7E",
  "scrim": "#0A0A0B66"
},
  dark: {
  "accent": "#FFFFFF",
  "accent-hover": "#E5E5EA",
  "accent-subtle": "#232326",
  "text-on-accent": "#141416",
  "text-on-accent-subtle": "#FFFFFF",
  "background": "#141416",
  "surface": "#1B1B1E",
  "surface-variant": "#232326",
  "surface-pressed": "#2C2C30",
  "border": "#27272B",
  "border-strong": "#7A7A82",
  "control-border": "#7A7A82",
  "text-primary": "#FFFFFF",
  "text-secondary": "#A1A1A6",
  "signature": "#2DD4BF",
  "signature-mid": "#14B8A6",
  "signature-mist": "#5EEAD4",
  "signature-sand": "#E7CAA6",
  "text-on-signature": "#06211E",
  "recording": "#2DD4BF",
  "recording-hover": "#5EEAD4",
  "recording-subtle": "#0E3330",
  "text-on-recording": "#06211E",
  "text-on-recording-subtle": "#B5F5EB",
  "recording-dot": "#FF6B6B",
  "success": "#4CD495",
  "success-subtle": "#113525",
  "text-on-success": "#062114",
  "text-on-success-subtle": "#C7F5DE",
  "warning": "#F0B94D",
  "warning-subtle": "#3A290B",
  "text-on-warning": "#241702",
  "text-on-warning-subtle": "#FDE8BC",
  "danger": "#F57670",
  "danger-subtle": "#421716",
  "text-on-danger": "#240605",
  "text-on-danger-subtle": "#FBD5D2",
  "focus-ring": "#FFFFFF",
  "meter-inactive": "#46464C",
  "meter-active": "#2DD4BF",
  "meter-peak": "#5EEAD4",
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
  "xs": 8,
  "sm": 12,
  "md": 18,
  "lg": 28,
  "xl": 35,
  "full": 9999
} as const;

export const komzSizes = {
  "record-button": 96,
  "record-button-idle": 104,
  "record-button-stop": 26,
  "record-button-ring": 148,
  "min-touch-target": 48,
  "button-height": 52,
  "level-meter-height": 44,
  "level-meter-bar-width": 5,
  "level-meter-bar-gap": 5,
  "card-padding": 20,
  "sheet-max-width": 500,
  "sheet-handle-width": 36,
  "sheet-handle-height": 4,
  "max-content-width-desktop": 640,
  "progress-bar-height": 6,
  "icon-sm": 19,
  "icon-md": 22,
  "icon-lg": 34
} as const;

export const komzTypography = {
  fontFamily: {
    sans: ["Allo","-apple-system","BlinkMacSystemFont","Segoe UI","Roboto","Helvetica Neue","Arial","sans-serif"],
    mono: ["Allo","ui-monospace","SFMono-Regular","Menlo","Consolas","monospace"],
  },
  scale: {
  "display": {
    "fontSizePx": 32,
    "lineHeightPx": 38,
    "fontWeight": 640,
    "letterSpacingEm": -0.035
  },
  "title": {
    "fontSizePx": 24,
    "lineHeightPx": 29,
    "fontWeight": 640,
    "letterSpacingEm": -0.028
  },
  "headline": {
    "fontSizePx": 18,
    "lineHeightPx": 24,
    "fontWeight": 600,
    "letterSpacingEm": -0.015
  },
  "transcript": {
    "fontSizePx": 20,
    "lineHeightPx": 32,
    "fontWeight": 400,
    "letterSpacingEm": -0.008
  },
  "body": {
    "fontSizePx": 17,
    "lineHeightPx": 26,
    "fontWeight": 400,
    "letterSpacingEm": -0.005
  },
  "callout": {
    "fontSizePx": 15,
    "lineHeightPx": 21,
    "fontWeight": 500,
    "letterSpacingEm": 0
  },
  "caption": {
    "fontSizePx": 13,
    "lineHeightPx": 18,
    "fontWeight": 400,
    "letterSpacingEm": 0.005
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
    "light": "0px 1px 3px 0px rgba(0, 0, 0, 0.06)",
    "dark": "0px 1px 3px 0px rgba(0, 0, 0, 0.35)"
  },
  "md": {
    "dp": 6,
    "light": "0px 12px 32px -8px rgba(0, 0, 0, 0.12)",
    "dark": "0px 12px 32px -8px rgba(0, 0, 0, 0.5)"
  },
  "lg": {
    "dp": 14,
    "light": "0px 24px 64px -16px rgba(0, 0, 0, 0.16)",
    "dark": "0px 24px 64px -16px rgba(0, 0, 0, 0.65)"
  }
} as const;

export const komzMotion = {
  durationMs: {
  "instant": 0,
  "fast": 200,
  "normal": 250,
  "slow": 360,
  "pulse": 1400
},
  easing: {
  "standard": [
    0.16,
    1,
    0.3,
    1
  ],
  "large": [
    0.22,
    1,
    0.36,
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
  | "history.delete_one.confirm_body"
  | "history.delete_one.confirm_title"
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
  | "main.no_model.subtitle"
  | "main.no_model.title"
  | "main.offline_badge"
  | "main.record_button"
  | "onboarding.choose_pack.download_cta"
  | "onboarding.choose_pack.later"
  | "onboarding.choose_pack.other_model"
  | "onboarding.choose_pack.subtitle"
  | "onboarding.choose_pack.title"
  | "onboarding.choose_pack.wifi_hint"
  | "onboarding.done.start_cta"
  | "onboarding.done.subtitle"
  | "onboarding.done.title"
  | "onboarding.downloading.cancel"
  | "onboarding.downloading.pause"
  | "onboarding.downloading.paused"
  | "onboarding.downloading.progress"
  | "onboarding.downloading.resume"
  | "onboarding.downloading.subtitle"
  | "onboarding.downloading.title"
  | "onboarding.downloading.verifying"
  | "onboarding.install_cta_with_size"
  | "onboarding.welcome.subtitle"
  | "onboarding.welcome.temp_model_note"
  | "onboarding.welcome.title"
  | "packs.action.cancel"
  | "packs.action.delete"
  | "packs.action.download"
  | "packs.action.retry"
  | "packs.action.set_active"
  | "packs.action.update_with_size"
  | "packs.delete.cancel"
  | "packs.delete.confirm_body"
  | "packs.delete.confirm_cta"
  | "packs.delete.confirm_title"
  | "packs.download.confirm_body"
  | "packs.download.confirm_cta"
  | "packs.download.confirm_title"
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
  | "result.new_short"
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
  | "settings.language.br"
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
