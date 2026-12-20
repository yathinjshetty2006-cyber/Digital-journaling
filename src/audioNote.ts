import { JournalAudioNote } from "./types";

export const MAX_AUDIO_DURATION_SECONDS = 60;
export const MAX_AUDIO_DATA_URL_LENGTH = 650000;
export const MAX_AUDIO_MIME_LENGTH = 64;
export const TARGET_AUDIO_BITS_PER_SECOND = 24000;

const CANDIDATE_AUDIO_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/mp4",
] as const;

/**
 * Picks the first audio MIME type supported by MediaRecorder in the current browser.
 */
export function pickSupportedAudioMimeType(): string | undefined {
  if (
    typeof MediaRecorder === "undefined" ||
    typeof MediaRecorder.isTypeSupported !== "function"
  ) {
    return undefined;
  }

  for (const mime of CANDIDATE_AUDIO_MIME_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore probe errors for unsupported codecs
    }
  }
  return undefined;
}

/**
 * Formats integer seconds into mm:ss (e.g. 0 -> "0:00", 65 -> "1:05").
 */
export function formatAudioDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return "0:00";
  }
  const rounded = Math.round(totalSeconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

/**
 * Converts a recorded audio Blob into a base64 Data URL for local & Firestore persistence.
 */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string" && reader.result.startsWith("data:")) {
        resolve(reader.result);
      } else {
        reject(new Error("Could not encode recorded audio note."));
      }
    };
    reader.onerror = () => {
      reject(new Error("Failed to read recorded audio data."));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Validates and normalizes an audio note payload against storage & Firestore limits.
 */
export function sanitizeAudioNote(
  note: JournalAudioNote | null | undefined
): JournalAudioNote | undefined {
  if (!note || typeof note !== "object") return undefined;
  const rawDataUrl = typeof note.dataUrl === "string" ? note.dataUrl.trim() : "";
  if (
    !rawDataUrl ||
    !rawDataUrl.startsWith("data:audio/") ||
    rawDataUrl.length > MAX_AUDIO_DATA_URL_LENGTH
  ) {
    return undefined;
  }

  const rawMime =
    typeof note.mimeType === "string" && note.mimeType.trim().length > 0
      ? note.mimeType.trim()
      : "audio/webm";
  const mimeType = rawMime.slice(0, MAX_AUDIO_MIME_LENGTH);

  const rawDuration = Number(note.durationSeconds);
  const durationSeconds = Number.isFinite(rawDuration)
    ? Math.min(120, Math.max(0, Math.round(rawDuration * 10) / 10))
    : 0;

  const recordedAt =
    typeof note.recordedAt === "string" && note.recordedAt.trim().length > 0
      ? note.recordedAt.trim().slice(0, 64)
      : new Date().toISOString();

  return {
    dataUrl: rawDataUrl,
    mimeType,
    durationSeconds,
    recordedAt,
  };
}

/**
 * Maps MediaDevices / MediaRecorder DOMExceptions into clear, actionable messages.
 */
export function describeAudioCaptureError(error: unknown): string {
  if (!error) {
    return "Unable to access your microphone.";
  }
  const errName =
    typeof error === "object" && "name" in error
      ? String((error as { name?: unknown }).name || "")
      : "";
  const errMessage =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";

  if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
    return "Microphone permission was denied. Allow microphone access in your browser and try again.";
  }
  if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
    return "No microphone was detected on this device.";
  }
  if (errName === "NotReadableError" || errName === "TrackStartError") {
    return "Your microphone is currently in use by another application.";
  }
  if (errName === "SecurityError") {
    return "Microphone recording requires a secure (HTTPS) context.";
  }

  return errMessage || "Unable to record audio note. Please check microphone permissions.";
}
