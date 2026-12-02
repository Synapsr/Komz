import { describe, expect, it } from "vitest";
import { formatBytes, formatDuration } from "./format";

describe("format helpers", () => {
  it("formats byte sizes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(106_902_947)).toBe("102 MB");
    expect(formatBytes(670_576_784)).toBe("640 MB");
    expect(formatBytes(2 * 1024 * 1024 * 1024)).toBe("2.0 GB");
  });

  it("formats durations in mm:ss and hh:mm:ss", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(5_400)).toBe("00:05");
    expect(formatDuration(125_000)).toBe("02:05");
    expect(formatDuration(3_661_000)).toBe("1:01:01");
  });
});
