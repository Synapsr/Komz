import type { LiveTranscriptEvent } from "./types";

export interface LiveTranscriptState {
  committedText: string;
  provisionalText: string;
}

export interface LiveDisplayParts {
  committed: string;
  separator: string;
  provisional: string;
  hasText: boolean;
}

export interface WaveBarState {
  heightPx: number;
  live: boolean;
}

export const EMPTY_LIVE_TRANSCRIPT: LiveTranscriptState = {
  committedText: "",
  provisionalText: "",
};

/**
 * 19-bar symmetric sea-glass waveform profile matching Komz Design v2.
 */
export const WAVE_PROFILE = [
  0.18, 0.22, 0.36, 0.62, 0.48, 0.74, 0.88, 0.66, 0.96, 0.72, 0.92, 0.64, 0.82, 0.56, 0.68, 0.42,
  0.32, 0.22, 0.18,
] as const;

/**
 * Apply an atomic live transcription update without flicker and with strict verbatim UTF-8
 * preservation (no lowercasing, normalization, or character stripping).
 */
export function applyLiveTranscriptEvent(
  state: LiveTranscriptState,
  event: LiveTranscriptEvent,
): LiveTranscriptState {
  if (event.kind === "committed") {
    return {
      committedText: event.committedText,
      provisionalText: "",
    };
  }

  // Provisional update: never erase an existing non-empty preview if an intermediate decode
  // returned empty or whitespace-only text during active speech.
  const isBlankProvisional =
    event.provisionalText.length === 0 || event.provisionalText.trim().length === 0;
  if (isBlankProvisional) {
    return {
      committedText: event.committedText,
      provisionalText: state.provisionalText,
    };
  }

  return {
    committedText: event.committedText,
    provisionalText: event.provisionalText,
  };
}

/**
 * Split committed and provisional live text into inline display parts joined by at most
 * a single space, preserving all model UTF-8 characters verbatim.
 */
export function formatLiveDisplayParts(
  committedText: string,
  provisionalText: string,
): LiveDisplayParts {
  const hasCommitted = committedText.length > 0;
  const hasProvisional = provisionalText.length > 0;
  const needsSpace =
    hasCommitted &&
    hasProvisional &&
    !committedText.endsWith(" ") &&
    !provisionalText.startsWith(" ");

  return {
    committed: committedText,
    separator: needsSpace ? " " : "",
    provisional: provisionalText,
    hasText: hasCommitted || hasProvisional,
  };
}

/**
 * Compute smooth, organic 19-bar waveform heights for the Komz v2 live level meter.
 * Keeps a calm breathing presence immediately when listening starts (unless reduced motion is enabled)
 * and responds fluidly to live microphone RMS levels without coupling to ASR decoding.
 */
export function computeWaveBars(params: {
  audioLevel: number;
  speechDetected: boolean;
  isRecording: boolean;
  isFinalizing: boolean;
  elapsedMs: number;
  reducedMotion?: boolean;
}): WaveBarState[] {
  const {
    audioLevel,
    speechDetected,
    isRecording,
    isFinalizing,
    elapsedMs,
    reducedMotion = false,
  } = params;

  const clampedLevel = Number.isFinite(audioLevel) ? Math.max(0, Math.min(1, audioLevel)) : 0;
  const activeListening = isRecording && !isFinalizing;
  const phaseSec = Math.max(0, elapsedMs) / 1000;

  return WAVE_PROFILE.map((shape, i) => {
    const isEdge = i < 2 || i >= WAVE_PROFILE.length - 2;
    if (isEdge) {
      return {
        heightPx: Math.max(6, Math.round(shape * 42)),
        live: false,
      };
    }

    if (!activeListening) {
      return {
        heightPx: Math.max(8, Math.round(shape * 0.32 * 44)),
        live: false,
      };
    }

    // Gentle breathing ripple when listening quietly, stronger organic modulation on voice.
    const ripple = reducedMotion
      ? 0
      : Math.sin(phaseSec * 4.2 + i * 0.65) * (clampedLevel > 0.04 || speechDetected ? 0.1 : 0.06);
    const voiceEnergy = Math.min(1, clampedLevel * 1.18 + (speechDetected ? 0.16 : 0));
    const pulse = Math.max(0.14, Math.min(1, Math.max(0.16, voiceEnergy) + ripple));
    const heightPx = Math.max(8, Math.round(shape * (0.32 + pulse * 0.68) * 44));

    const isCenterListening = !isEdge && i >= 6 && i <= 12;
    const live = clampedLevel > 0.03 || speechDetected || isCenterListening;

    return {
      heightPx,
      live,
    };
  });
}
