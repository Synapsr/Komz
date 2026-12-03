import { describe, expect, it } from "vitest";
import { formatBytes, formatDuration } from "./format";

describe("format helpers", () => {
  it("formats decimal byte sizes cleanly in English and French", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(0, "fr")).toBe("0 o");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1_000, "en")).toBe("1 KB");
    expect(formatBytes(1_000, "fr")).toBe("1 ko");
    expect(formatBytes(106_902_947, "en")).toBe("107 MB");
    expect(formatBytes(106_902_947, "fr")).toBe("107 Mo");
    expect(formatBytes(670_576_784, "en")).toBe("671 MB");
    expect(formatBytes(670_576_784, "fr")).toBe("671 Mo");
    expect(formatBytes(2_000_000_000, "en")).toBe("2.0 GB");
    expect(formatBytes(2_000_000_000, "fr")).toBe("2.0 Go");
  });

  it("formats durations in mm:ss and hh:mm:ss", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(5_400)).toBe("00:05");
    expect(formatDuration(125_000)).toBe("02:05");
    expect(formatDuration(3_661_000)).toBe("1:01:01");
  });
});
