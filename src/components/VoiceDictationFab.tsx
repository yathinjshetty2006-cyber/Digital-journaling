import React, { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Square, Radio, AlertCircle, X, Check, Volume2 } from "lucide-react";

interface VoiceDictationFabProps {
  content: string;
  onChangeContent: (updatedText: string) => void;
  targetElementId?: string;
  language?: string;
  autoScroll?: boolean;
}

export default function VoiceDictationFab({
  content,
  onChangeContent,
  targetElementId = "synthesizer-notes-textarea",
  language = "en-US",
  autoScroll = true,
}: VoiceDictationFabProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(true);
  const [wordsRecordedCount, setWordsRecordedCount] = useState(0);

  const recognitionRef = useRef<any>(null);
  const isRecordingRef = useRef(false);
  const baseContentRef = useRef("");
  const separatorRef = useRef(" ");
  const sessionFinalTextRef = useRef("");
  const currentContentRef = useRef(content);

  // Keep current content ref synced
  useEffect(() => {
    currentContentRef.current = content;
  }, [content]);

  // Check Web Speech API support on mount
  useEffect(() => {
    const SpeechRecognition =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRecognition) {
      setIsSupported(false);
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isRecordingRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore cleanup abort error
        }
      }
    };
  }, []);

  const startRecording = () => {
    setSpeechError(null);
    setInterimText("");
    setWordsRecordedCount(0);

    const SpeechRecognition =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRecognition) {
      setSpeechError(
        "Web Speech API is not supported in this browser. Please use Chrome, Edge, or Safari."
      );
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language || (typeof navigator !== "undefined" && navigator.language ? navigator.language : "en-US");

      // Configure base text from the existing notes
      const existing = currentContentRef.current.trim();
      baseContentRef.current = existing;
      if (!existing) {
        separatorRef.current = "";
      } else if (
        existing.endsWith(".") ||
        existing.endsWith("!") ||
        existing.endsWith("?")
      ) {
        separatorRef.current = "\n\n";
      } else if (existing.endsWith("\n")) {
        separatorRef.current = "";
      } else {
        separatorRef.current = " ";
      }

      sessionFinalTextRef.current = "";

      recognition.onstart = () => {
        isRecordingRef.current = true;
        setIsRecording(true);
        // Scroll target textarea into view smoothly if autoScroll is enabled
        if (autoScroll && targetElementId) {
          const el = document.getElementById(targetElementId);
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }
      };

      recognition.onresult = (event: any) => {
        let finalChunk = "";
        let currentInterim = "";

        for (let i = 0; i < event.results.length; ++i) {
          const res = event.results[i];
          const transcript = res[0]?.transcript || "";
          if (res.isFinal) {
            finalChunk += transcript + " ";
          } else {
            currentInterim += transcript;
          }
        }

        sessionFinalTextRef.current = finalChunk.trim();
        setInterimText(currentInterim.trim());

        // Count approximate words spoken in this session
        const combinedSession = (
          sessionFinalTextRef.current +
          " " +
          currentInterim
        ).trim();
        const wordCount = combinedSession
          ? combinedSession.split(/\s+/).length
          : 0;
        setWordsRecordedCount(wordCount);

        // Update the textarea content live
        const base = baseContentRef.current;
        const sep = separatorRef.current;
        const fullText = base
          ? `${base}${sep}${combinedSession}`
          : combinedSession;
        onChangeContent(fullText);
      };

      recognition.onerror = (event: any) => {
        // 'no-speech' is common when pausing to think; do not abort
        if (event.error === "no-speech") {
          return;
        }

        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setSpeechError(
            "Microphone permission was denied. Please allow microphone access in your browser."
          );
          stopRecording();
          return;
        }

        if (event.error === "audio-capture") {
          setSpeechError("No microphone was detected on this device.");
          stopRecording();
          return;
        }

        if (event.error !== "aborted") {
          setSpeechError(`Speech recognition error: ${event.error || "unknown"}`);
        }
      };

      recognition.onend = () => {
        // If user didn't explicitly stop and browser paused on silence, seamlessly restart
        if (isRecordingRef.current) {
          // Commit current content as new base
          baseContentRef.current = currentContentRef.current.trim();
          separatorRef.current = baseContentRef.current ? " " : "";
          sessionFinalTextRef.current = "";
          try {
            recognition.start();
          } catch {
            // If restart fails, stop gracefully
            isRecordingRef.current = false;
            setIsRecording(false);
          }
        } else {
          setIsRecording(false);
          setInterimText("");
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      setSpeechError(
        err?.message || "Failed to initialize microphone voice dictation."
      );
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    isRecordingRef.current = false;
    setIsRecording(false);
    setInterimText("");

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      recognitionRef.current = null;
    }

    // Ensure final content is trimmed neatly
    const finalTrimmed = currentContentRef.current.trim();
    if (finalTrimmed !== currentContentRef.current) {
      onChangeContent(finalTrimmed);
    }
  };

  const handleToggle = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  return (
    <>
      {/* Floating Action Button (FAB) Anchor */}
      <div className="fixed bottom-24 md:bottom-6 right-4 md:right-6 z-40 flex flex-col items-end gap-2.5 pointer-events-auto">
        {/* Error notification popup if speech recognition encountered an issue */}
        {speechError && (
          <div className="bg-white dark:bg-[#121620] border border-rose-200 dark:border-rose-900/60 p-3 rounded-2xl shadow-xl max-w-xs text-left text-xs animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <div className="flex-1">
                <span className="font-bold text-neutral-800 dark:text-neutral-100 block text-[11px]">
                  Voice Dictation Notice
                </span>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                  {speechError}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSpeechError(null)}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-0.5 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Live Audio Transcription Bubble while recording */}
        {isRecording && (
          <div className="bg-white/95 dark:bg-[#0E1017]/95 backdrop-blur-md border border-rose-200 dark:border-rose-900/70 p-3.5 rounded-3xl shadow-2xl max-w-sm sm:max-w-md text-left text-xs space-y-2 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between gap-3 border-b border-gray-100 dark:border-neutral-850 pb-2">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                </span>
                <span className="font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider text-[10px]">
                  Transcribing Spoken Thoughts
                </span>
              </div>
              <span className="text-[10px] font-mono text-neutral-400">
                {wordsRecordedCount} {wordsRecordedCount === 1 ? "word" : "words"}
              </span>
            </div>

            <p className="text-[11px] text-neutral-600 dark:text-neutral-300 italic min-h-[1.5rem] leading-relaxed line-clamp-3">
              {interimText ? (
                <>
                  <span className="text-neutral-400">“</span>
                  <span className="text-neutral-900 dark:text-neutral-100 font-medium">
                    {interimText}
                  </span>
                  <span className="text-neutral-400">”</span>
                </>
              ) : (
                <span className="text-neutral-400 not-italic flex items-center gap-1.5">
                  <Volume2 className="w-3 h-3 animate-pulse text-rose-500" />
                  Listening... speak clearly into your microphone
                </span>
              )}
            </p>

            <div className="flex items-center justify-between pt-1 text-[10px] text-neutral-400">
              <span className="truncate">Auto-appending to Synthesizer Notes</span>
              <button
                type="button"
                onClick={stopRecording}
                className="font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer flex items-center gap-1"
              >
                <Check className="w-3 h-3" />
                <span>Done</span>
              </button>
            </div>
          </div>
        )}

        {/* Floating Action Button */}
        <button
          type="button"
          onClick={handleToggle}
          title={
            !isSupported
              ? "Speech recognition not supported in this browser"
              : isRecording
                ? "Click to stop microphone recording"
                : "Record spoken thoughts into Optional Synthesizer Notes (Web Speech API)"
          }
          className={`group flex items-center gap-2.5 py-3 px-4 rounded-full shadow-2xl transition-all duration-300 cursor-pointer select-none border ${
            isRecording
              ? "bg-rose-600 hover:bg-rose-700 text-white border-rose-400/80 shadow-rose-600/40 ring-4 ring-rose-500/30 scale-105"
              : "bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400/30 shadow-emerald-900/30 hover:scale-105"
          }`}
          aria-label={
            isRecording
              ? "Stop Voice Recording"
              : "Start Voice Recording Spoken Thoughts"
          }
        >
          {isRecording ? (
            <>
              {/* Sound wave animated bars */}
              <div className="flex items-center gap-0.5 h-4">
                <span className="w-1 bg-white rounded-full animate-bounce h-3"></span>
                <span
                  className="w-1 bg-white rounded-full animate-bounce h-4"
                  style={{ animationDelay: "150ms" }}
                ></span>
                <span
                  className="w-1 bg-white rounded-full animate-bounce h-2"
                  style={{ animationDelay: "300ms" }}
                ></span>
              </div>
              <Square className="w-3.5 h-3.5 fill-white" />
              <span className="font-bold text-xs tracking-wide">Stop Voice Note</span>
            </>
          ) : (
            <>
              <div className="relative">
                <Mic className="w-4 h-4 transition-transform group-hover:scale-110" />
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-300 animate-ping opacity-75"></span>
              </div>
              <span className="font-bold text-xs tracking-wide">
                Dictate Spoken Thoughts
              </span>
            </>
          )}
        </button>
      </div>
    </>
  );
}
