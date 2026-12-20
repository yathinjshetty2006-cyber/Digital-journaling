import { useEffect, useRef, useState } from "react";
import { AlertCircle, Mic, RotateCcw, Square, Trash2, Volume2, X } from "lucide-react";
import { JournalAudioNote } from "../types";
import {
  MAX_AUDIO_DATA_URL_LENGTH,
  MAX_AUDIO_DURATION_SECONDS,
  TARGET_AUDIO_BITS_PER_SECOND,
  blobToDataUrl,
  describeAudioCaptureError,
  formatAudioDuration,
  pickSupportedAudioMimeType,
  sanitizeAudioNote,
} from "../audioNote";

interface EntryAudioNoteProps {
  entryId: string;
  audioNote?: JournalAudioNote;
  onSaveAudioNote: (
    entryId: string,
    audioNote: JournalAudioNote | undefined
  ) => Promise<void> | void;
  recordTrigger?: number;
}

export default function EntryAudioNote({
  entryId,
  audioNote,
  onSaveAudioNote,
  recordTrigger = 0,
}: EntryAudioNoteProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const cancelledRef = useRef(false);
  const lastHandledTriggerRef = useRef(recordTrigger);

  const cleanupCapture = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore unmount stop errors
        }
      }
      cleanupCapture();
    };
  }, []);

  const stopRecording = (cancel = false) => {
    cancelledRef.current = cancel;
    setIsRecording(false);
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        cleanupCapture();
      }
    } else {
      cleanupCapture();
    }
  };

  const startRecording = async () => {
    if (isRecording || isSaving) return;
    setErrorMessage(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function" ||
      typeof MediaRecorder === "undefined"
    ) {
      setErrorMessage(
        "Audio recording via MediaDevices is not supported in this browser or context."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedAudioMimeType();
      const options: MediaRecorderOptions = {};
      if (mimeType) {
        options.mimeType = mimeType;
      }
      options.audioBitsPerSecond = TARGET_AUDIO_BITS_PER_SECOND;

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, options);
      } catch {
        // Fallback if browser rejects audioBitsPerSecond or mimeType option
        recorder = new MediaRecorder(stream);
      }

      chunksRef.current = [];
      cancelledRef.current = false;
      startedAtRef.current = Date.now();
      setElapsedSeconds(0);

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        setErrorMessage("Audio recording encountered an error. Please try again.");
        setIsRecording(false);
        cleanupCapture();
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelledRef.current;
        const durationSeconds = Math.max(
          1,
          Math.round(((Date.now() - startedAtRef.current) / 1000) * 10) / 10
        );
        const recordedType =
          recorder.mimeType || mimeType || "audio/webm";
        const recordedChunks = chunksRef.current;
        chunksRef.current = [];
        cleanupCapture();

        if (wasCancelled || recordedChunks.length === 0) {
          return;
        }

        setIsSaving(true);
        try {
          const blob = new Blob(recordedChunks, { type: recordedType });
          const dataUrl = await blobToDataUrl(blob);

          if (dataUrl.length > MAX_AUDIO_DATA_URL_LENGTH) {
            setErrorMessage(
              "Voice reflection exceeded the storage size limit. Please record a shorter clip."
            );
            return;
          }

          const normalized = sanitizeAudioNote({
            dataUrl,
            mimeType: recordedType,
            durationSeconds,
            recordedAt: new Date().toISOString(),
          });

          if (!normalized) {
            setErrorMessage("Recorded audio could not be validated. Please try again.");
            return;
          }

          await onSaveAudioNote(entryId, normalized);
        } catch (err) {
          setErrorMessage(describeAudioCaptureError(err));
        } finally {
          setIsSaving(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setElapsedSeconds(secs);
        if (secs >= MAX_AUDIO_DURATION_SECONDS) {
          stopRecording(false);
        }
      }, 250);
    } catch (err) {
      cleanupCapture();
      setErrorMessage(describeAudioCaptureError(err));
    }
  };

  // Trigger startRecording when the card footer 'Add Audio Note' button increments recordTrigger
  useEffect(() => {
    if (recordTrigger !== lastHandledTriggerRef.current) {
      lastHandledTriggerRef.current = recordTrigger;
      void startRecording();
    }
  }, [recordTrigger]);

  const handleRemoveAudioNote = async () => {
    setErrorMessage(null);
    await onSaveAudioNote(entryId, undefined);
  };

  if (!isRecording && !isSaving && !audioNote && !errorMessage) {
    return null;
  }

  return (
    <div
      data-testid="entry-audio-note-panel"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      className="rounded-2xl border border-gray-100 dark:border-neutral-800/80 bg-gray-50/70 dark:bg-neutral-900/60 p-3 space-y-2.5 text-left"
    >
      {/* Inline Recording State */}
      {isRecording && (
        <div
          data-testid="entry-audio-recording-controls"
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-rose-600 dark:text-rose-400 inline-flex items-center justify-center shrink-0">
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 truncate">
                Recording voice reflection
              </p>
              <p
                data-testid="entry-audio-timer"
                className="text-[11px] font-mono tabular-nums text-rose-600 dark:text-rose-400"
              >
                {formatAudioDuration(elapsedSeconds)} /{" "}
                {formatAudioDuration(MAX_AUDIO_DURATION_SECONDS)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="entry-audio-stop-button"
              onClick={() => stopRecording(false)}
              className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
              <span>Stop & Save</span>
            </button>
            <button
              type="button"
              data-testid="entry-audio-cancel-button"
              onClick={() => stopRecording(true)}
              aria-label="Cancel audio recording"
              className="h-7 px-2 rounded-lg border border-gray-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-3 h-3" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}

      {/* Saving Encoding Indicator */}
      {isSaving && (
        <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
          Saving voice reflection to entry...
        </p>
      )}

      {/* Attached Audio Playback */}
      {!isRecording && !isSaving && audioNote && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] text-neutral-600 dark:text-neutral-300 min-w-0">
              <Volume2
                className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                aria-hidden="true"
              />
              <span className="font-semibold text-neutral-800 dark:text-neutral-100">
                Voice Reflection
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                {formatAudioDuration(audioNote.durationSeconds)}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="entry-audio-rerecord-button"
                onClick={() => void startRecording()}
                title="Record a new voice reflection to replace this audio note"
                className="h-6 px-2 rounded-lg border border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-[10px] font-medium text-neutral-600 dark:text-neutral-300 hover:border-emerald-300 dark:hover:border-emerald-700 hover:text-emerald-700 dark:hover:text-emerald-300 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                <span>Re-record</span>
              </button>
              <button
                type="button"
                data-testid="entry-audio-remove-button"
                onClick={() => void handleRemoveAudioNote()}
                title="Delete attached audio note"
                aria-label="Remove audio note"
                className="h-6 px-2 rounded-lg border border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-[10px] font-medium text-neutral-500 dark:text-neutral-400 hover:border-rose-300 dark:hover:border-rose-800 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-2.5 h-2.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>

          <audio
            controls
            preload="metadata"
            src={audioNote.dataUrl}
            data-testid="entry-audio-player"
            aria-label="Attached journal voice reflection"
            className="w-full h-8"
          />
        </div>
      )}

      {/* Microphone / Capture Notice */}
      {errorMessage && (
        <div
          role="alert"
          data-testid="entry-audio-error"
          className="flex items-start justify-between gap-2 text-[11px] text-rose-600 dark:text-rose-400"
        >
          <div className="flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss audio note error"
            className="p-0.5 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}
