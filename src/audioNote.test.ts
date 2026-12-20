import { describe, expect, it } from "vitest";
import {
  describeAudioCaptureError,
  formatAudioDuration,
  MAX_AUDIO_DATA_URL_LENGTH,
  sanitizeAudioNote,
} from "./audioNote";

describe("audioNote utilities", () => {
  it("formats recording durations into mm:ss", () => {
    expect(formatAudioDuration(0)).toBe("0:00");
    expect(formatAudioDuration(7)).toBe("0:07");
    expect(formatAudioDuration(60)).toBe("1:00");
    expect(formatAudioDuration(75.4)).toBe("1:15");
    expect(formatAudioDuration(-3)).toBe("0:00");
  });

  it("sanitizes valid audioNote payloads and rejects invalid or oversized ones", () => {
    const valid = sanitizeAudioNote({
      dataUrl: "data:audio/webm;codecs=opus;base64,GkXfo59ChoEB",
      mimeType: "audio/webm;codecs=opus",
      durationSeconds: 14.24,
      recordedAt: "2026-11-28T08:10:00.000Z",
    });

    expect(valid).toEqual({
      dataUrl: "data:audio/webm;codecs=opus;base64,GkXfo59ChoEB",
      mimeType: "audio/webm;codecs=opus",
      durationSeconds: 14.2,
      recordedAt: "2026-11-28T08:10:00.000Z",
    });

    expect(sanitizeAudioNote(undefined)).toBeUndefined();
    expect(
      sanitizeAudioNote({
        dataUrl: "data:text/html;base64,PHNjcmlwdD4=",
        mimeType: "text/html",
        durationSeconds: 3,
        recordedAt: "2026-11-28T08:10:00.000Z",
      })
    ).toBeUndefined();
    expect(
      sanitizeAudioNote({
        dataUrl: `data:audio/webm;base64,${"A".repeat(MAX_AUDIO_DATA_URL_LENGTH)}`,
        mimeType: "audio/webm",
        durationSeconds: 30,
        recordedAt: "2026-11-28T08:10:00.000Z",
      })
    ).toBeUndefined();
  });

  it("maps MediaDevices permission and hardware errors into clear user messages", () => {
    expect(
      describeAudioCaptureError(Object.assign(new Error("Denied"), { name: "NotAllowedError" }))
    ).toContain("permission was denied");
    expect(
      describeAudioCaptureError(Object.assign(new Error("Missing"), { name: "NotFoundError" }))
    ).toContain("No microphone");
  });
});
