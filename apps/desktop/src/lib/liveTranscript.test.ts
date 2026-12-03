import { describe, expect, it } from "vitest";
import {
  applyLiveTranscriptEvent,
  computeWaveBars,
  EMPTY_LIVE_TRANSCRIPT,
  formatLiveDisplayParts,
  WAVE_PROFILE,
} from "./liveTranscript";

describe("live transcript state & display helpers", () => {
  it("performs atomic handoff from provisional to committed with zero flicker", () => {
    let state = { ...EMPTY_LIVE_TRANSCRIPT };

    // Provisional preview appears while speaking
    state = applyLiveTranscriptEvent(state, {
      kind: "provisional",
      committedText: "",
      provisionalText: "Demat ! Penaos emañ",
    });
    expect(state).toEqual({
      committedText: "",
      provisionalText: "Demat ! Penaos emañ",
    });

    // Finalized VAD segment commits atomically and clears provisionalText in one step
    state = applyLiveTranscriptEvent(state, {
      kind: "committed",
      committedText: "Demat ! Penaos emañ kont gant c'hwi ?",
      provisionalText: "",
      segment: {
        index: 0,
        startMs: 0,
        durationMs: 2400,
        text: "Demat ! Penaos emañ kont gant c'hwi ?",
      },
    });
    expect(state).toEqual({
      committedText: "Demat ! Penaos emañ kont gant c'hwi ?",
      provisionalText: "",
    });
  });

  it("never erases a non-empty provisional preview when an intermediate decode is blank", () => {
    const initial = {
      committedText: "Bonjour.",
      provisionalText: "Kenavo ar wech all",
    };

    const afterEmpty = applyLiveTranscriptEvent(initial, {
      kind: "provisional",
      committedText: "Bonjour.",
      provisionalText: "",
    });
    expect(afterEmpty).toEqual(initial);

    const afterWhitespace = applyLiveTranscriptEvent(initial, {
      kind: "provisional",
      committedText: "Bonjour.",
      provisionalText: "   \t ",
    });
    expect(afterWhitespace).toEqual(initial);
  });

  it("preserves exact Breton and French UTF-8 verbatim without normalizing or double-spacing", () => {
    const committed = "Demat ! Penaos emañ kont gant c'hwi ?";
    const provisional = "N'eus ket a gudenn, ñ ù ê é è à.";

    const parts = formatLiveDisplayParts(committed, provisional);
    expect(parts).toEqual({
      committed,
      separator: " ",
      provisional,
      hasText: true,
    });

    // Already separated by boundary space -> no double space inserted, inner chars intact
    expect(formatLiveDisplayParts("Un  deux ", "Trois")).toEqual({
      committed: "Un  deux ",
      separator: "",
      provisional: "Trois",
      hasText: true,
    });

    // Empty state
    expect(formatLiveDisplayParts("", "")).toEqual({
      committed: "",
      separator: "",
      provisional: "",
      hasText: false,
    });
  });

  it("keeps vumeter alive at recording start, responsive to audio, and calm under reduced motion", () => {
    const quietStart = computeWaveBars({
      audioLevel: 0,
      speechDetected: false,
      isRecording: true,
      isFinalizing: false,
      elapsedMs: 0,
      reducedMotion: false,
    });
    expect(quietStart).toHaveLength(WAVE_PROFILE.length);
    // Center bars show an alive listening state immediately from t=0
    expect(quietStart[9].live).toBe(true);
    expect(quietStart[0].live).toBe(false);

    const loudSpeech = computeWaveBars({
      audioLevel: 0.85,
      speechDetected: true,
      isRecording: true,
      isFinalizing: false,
      elapsedMs: 1200,
      reducedMotion: false,
    });
    expect(loudSpeech[8].heightPx).toBeGreaterThan(quietStart[8].heightPx);
    expect(loudSpeech[8].live).toBe(true);

    // Reduced motion removes time-based oscillation for deterministic calm bars
    const reducedA = computeWaveBars({
      audioLevel: 0.2,
      speechDetected: false,
      isRecording: true,
      isFinalizing: false,
      elapsedMs: 100,
      reducedMotion: true,
    });
    const reducedB = computeWaveBars({
      audioLevel: 0.2,
      speechDetected: false,
      isRecording: true,
      isFinalizing: false,
      elapsedMs: 950,
      reducedMotion: true,
    });
    expect(reducedA).toEqual(reducedB);

    // Finalizing settles bars to inactive calm heights
    const finalizing = computeWaveBars({
      audioLevel: 0.8,
      speechDetected: true,
      isRecording: false,
      isFinalizing: true,
      elapsedMs: 2500,
      reducedMotion: false,
    });
    expect(finalizing.every((b) => !b.live)).toBe(true);
  });
});
