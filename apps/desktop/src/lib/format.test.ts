import { describe, expect, it } from "vitest";
import {
  formatBytes,
  formatDuration,
  formatNumber,
  formatPercent,
  formatRelativeDay,
} from "./format";

describe("format helpers", () => {
  it("formats decimal byte sizes using active UI locale in English, French, and Breton", () => {
    expect(formatBytes(0, "en")).toBe("0 B");
    expect(formatBytes(0, "fr")).toBe("0 o");
    expect(formatBytes(0, "br")).toBe("0 o");
    expect(formatBytes(512, "en")).toBe("512 B");
    expect(formatBytes(512, "fr")).toBe("512 o");
    expect(formatBytes(512, "br")).toBe("512 o");
    expect(formatBytes(1_000, "en")).toBe("1 KB");
    expect(formatBytes(1_000, "fr")).toBe("1 ko");
    expect(formatBytes(1_000, "br")).toBe("1 ko");
    expect(formatBytes(1_500_000, "en")).toBe("1.5 MB");
    expect(formatBytes(1_500_000, "fr")).toBe("1,5 Mo");
    expect(formatBytes(1_500_000, "br")).toBe("1,5 Mo");
    expect(formatBytes(999_999, "en")).toBe("1 MB");
    expect(formatBytes(999_999, "fr")).toBe("1 Mo");
    expect(formatBytes(106_902_947, "en")).toBe("107 MB");
    expect(formatBytes(106_902_947, "fr")).toBe("107 Mo");
    expect(formatBytes(106_902_947, "br")).toBe("107 Mo");
    expect(formatBytes(670_576_784, "en")).toBe("671 MB");
    expect(formatBytes(670_576_784, "fr")).toBe("671 Mo");
    expect(formatBytes(2_000_000_000, "en")).toBe("2 GB");
    expect(formatBytes(2_000_000_000, "fr")).toBe("2 Go");
    expect(formatBytes(2_000_000_000, "br")).toBe("2 Go");
    expect(formatBytes(68_719_476_736, "en")).toBe("68.7 GB");
    expect(formatBytes(68_719_476_736, "fr")).toBe("68,7 Go");
    expect(formatBytes(68_719_476_736, "br")).toBe("68,7 Go");
  });

  it("formats numbers and percentages using active UI locale", () => {
    expect(formatNumber(68.7, "en", { maximumFractionDigits: 1 })).toBe("68.7");
    expect(formatNumber(68.7, "fr", { maximumFractionDigits: 1 })).toBe("68,7");
    expect(formatNumber(68.7, "br", { maximumFractionDigits: 1 })).toBe("68,7");
    expect(formatPercent(42.4, "en")).toBe("42");
    expect(formatPercent(42.4, "fr")).toBe("42");
    expect(formatPercent(42.4, "br")).toBe("42");
    expect(formatPercent(42.5, "en", 1)).toBe("42.5");
    expect(formatPercent(42.5, "fr", 1)).toBe("42,5");
    expect(formatPercent(42.5, "br", 1)).toBe("42,5");
    expect(formatPercent(-5, "fr")).toBe("0");
    expect(formatPercent(140, "en")).toBe("100");
  });

  it("formats durations in mm:ss and h:mm:ss for English, French, and Breton", () => {
    expect(formatDuration(0, "en")).toBe("00:00");
    expect(formatDuration(0, "fr")).toBe("00:00");
    expect(formatDuration(0, "br")).toBe("00:00");
    expect(formatDuration(5_400, "en")).toBe("00:05");
    expect(formatDuration(5_400, "fr")).toBe("00:05");
    expect(formatDuration(125_000, "en")).toBe("02:05");
    expect(formatDuration(125_000, "fr")).toBe("02:05");
    expect(formatDuration(3_661_000, "en")).toBe("1:01:01");
    expect(formatDuration(3_661_000, "fr")).toBe("1:01:01");
    expect(formatDuration(3_661_000, "br")).toBe("1:01:01");
  });

  it("formats relative days cleanly in French, Breton, and English", () => {
    const now = new Date(2026, 11, 3, 12, 0, 0);
    const todayIso = new Date(2026, 11, 3, 9, 30, 0).toISOString();
    const yesterdayIso = new Date(2026, 11, 2, 16, 15, 0).toISOString();
    expect(formatRelativeDay(todayIso, "fr", now)).toBe("Aujourd’hui");
    expect(formatRelativeDay(yesterdayIso, "fr", now)).toBe("Hier");
    expect(formatRelativeDay(todayIso, "br", now)).toBe("Hiziv");
    expect(formatRelativeDay(yesterdayIso, "br", now)).toBe("Decʼh");
    expect(formatRelativeDay(todayIso, "en", now)).toBe("Today");
    expect(formatRelativeDay(yesterdayIso, "en", now)).toBe("Yesterday");
  });
});
