import { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  CloudRain,
  Compass,
  Edit3,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Wind,
  X,
} from "lucide-react";
import { CoreMoodEmotion, DailyMoodCheckIn } from "../types";
import {
  CORE_MOOD_OPTIONS,
  MAX_MOOD_CHECKIN_INTENSITY,
  MAX_MOOD_CHECKIN_NOTE_LENGTH,
  MIN_MOOD_CHECKIN_INTENSITY,
  buildRecentMoodCheckInTrail,
  getCoreMoodOption,
  getTodayMoodCheckIn,
  normalizeMoodCheckInIntensity,
  normalizeMoodCheckInNote,
} from "../moodCheckIn";
import { cn } from "../utils";

interface DailyMoodCheckInWidgetProps {
  checkIns: DailyMoodCheckIn[];
  onRecordCheckIn: (
    emotion: CoreMoodEmotion,
    intensity: number,
    note: string
  ) => void;
  onApplyMoodTagToDraft?: (tag: string) => void;
  draftMoodTags?: string[];
  className?: string;
}

const EMOTION_ICONS: Record<CoreMoodEmotion, typeof Wind> = {
  calm: Wind,
  energized: Sun,
  hopeful: Sparkles,
  reflective: Compass,
  tired: Moon,
  stressed: CloudRain,
};

const EMOTION_STYLES: Record<
  CoreMoodEmotion,
  {
    activeBtn: string;
    activeIcon: string;
    trailFill: string;
    summaryText: string;
  }
> = {
  calm: {
    activeBtn:
      "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-100 ring-1 ring-emerald-500/25",
    activeIcon: "text-emerald-600 dark:text-emerald-400",
    trailFill: "bg-emerald-500 text-white",
    summaryText: "text-emerald-600 dark:text-emerald-400",
  },
  energized: {
    activeBtn:
      "bg-sky-50 dark:bg-sky-950/40 border-sky-500 text-sky-900 dark:text-sky-100 ring-1 ring-sky-500/25",
    activeIcon: "text-sky-600 dark:text-sky-400",
    trailFill: "bg-sky-500 text-white",
    summaryText: "text-sky-600 dark:text-sky-400",
  },
  hopeful: {
    activeBtn:
      "bg-violet-50 dark:bg-violet-950/40 border-violet-500 text-violet-900 dark:text-violet-100 ring-1 ring-violet-500/25",
    activeIcon: "text-violet-600 dark:text-violet-400",
    trailFill: "bg-violet-500 text-white",
    summaryText: "text-violet-600 dark:text-violet-400",
  },
  reflective: {
    activeBtn:
      "bg-slate-100 dark:bg-slate-900/70 border-slate-500 text-slate-900 dark:text-slate-100 ring-1 ring-slate-500/25",
    activeIcon: "text-slate-600 dark:text-slate-300",
    trailFill: "bg-slate-500 text-white",
    summaryText: "text-slate-600 dark:text-slate-300",
  },
  tired: {
    activeBtn:
      "bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-900 dark:text-amber-100 ring-1 ring-amber-500/25",
    activeIcon: "text-amber-600 dark:text-amber-400",
    trailFill: "bg-amber-500 text-white",
    summaryText: "text-amber-600 dark:text-amber-400",
  },
  stressed: {
    activeBtn:
      "bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-900 dark:text-rose-100 ring-1 ring-rose-500/25",
    activeIcon: "text-rose-600 dark:text-rose-400",
    trailFill: "bg-rose-500 text-white",
    summaryText: "text-rose-600 dark:text-rose-400",
  },
};

export default function DailyMoodCheckInWidget({
  checkIns,
  onRecordCheckIn,
  onApplyMoodTagToDraft,
  draftMoodTags = [],
  className = "",
}: DailyMoodCheckInWidgetProps) {
  const todayCheckIn = useMemo(() => getTodayMoodCheckIn(checkIns), [checkIns]);
  const recentTrail = useMemo(
    () => buildRecentMoodCheckInTrail(checkIns, 7),
    [checkIns]
  );

  // Automatically expand upon opening when today's check-in has not yet been recorded
  const [isEditing, setIsEditing] = useState<boolean>(() => !todayCheckIn);
  const [selectedEmotion, setSelectedEmotion] = useState<CoreMoodEmotion>(
    () => todayCheckIn?.emotion ?? "calm"
  );
  const [intensity, setIntensity] = useState<number>(
    () => todayCheckIn?.intensity ?? 3
  );
  const [noteInput, setNoteInput] = useState<string>(
    () => todayCheckIn?.note ?? ""
  );
  const [justSaved, setJustSaved] = useState(false);

  // Sync local state if cloud check-ins hydrate or the calendar day rolls over
  useEffect(() => {
    if (todayCheckIn) {
      setSelectedEmotion(todayCheckIn.emotion);
      setIntensity(todayCheckIn.intensity);
      setNoteInput(todayCheckIn.note ?? "");
    } else {
      setIsEditing(true);
    }
  }, [todayCheckIn]);

  useEffect(() => {
    if (!justSaved) return;
    const timer = window.setTimeout(() => setJustSaved(false), 2200);
    return () => window.clearTimeout(timer);
  }, [justSaved]);

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
    []
  );

  const handleSelectEmotionImmediately = (emotion: CoreMoodEmotion) => {
    const option = getCoreMoodOption(emotion);
    const nextIntensity = todayCheckIn
      ? normalizeMoodCheckInIntensity(intensity, option.defaultIntensity)
      : option.defaultIntensity;
    const cleanNote = normalizeMoodCheckInNote(noteInput);

    setSelectedEmotion(emotion);
    setIntensity(nextIntensity);
    onRecordCheckIn(emotion, nextIntensity, cleanNote);
    setJustSaved(true);
    setIsEditing(false);
  };

  const handleSaveDetails = () => {
    const safeEmotion = todayCheckIn?.emotion ?? selectedEmotion;
    const safeIntensity = normalizeMoodCheckInIntensity(intensity);
    const cleanNote = normalizeMoodCheckInNote(noteInput);
    onRecordCheckIn(safeEmotion, safeIntensity, cleanNote);
    setJustSaved(true);
    setIsEditing(false);
  };

  const activeOption = todayCheckIn
    ? getCoreMoodOption(todayCheckIn.emotion)
    : null;
  const activeStyle = todayCheckIn
    ? EMOTION_STYLES[todayCheckIn.emotion]
    : null;
  const ActiveIcon = todayCheckIn
    ? EMOTION_ICONS[todayCheckIn.emotion]
    : Sparkles;
  const recordedTimeLabel = useMemo(() => {
    if (!todayCheckIn?.recordedAt) return "";
    const parsed = new Date(todayCheckIn.recordedAt);
    if (Number.isNaN(parsed.getTime())) return "";
    return parsed.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }, [todayCheckIn]);

  const isDraftTagApplied = activeOption
    ? draftMoodTags.includes(activeOption.draftTag)
    : false;

  // Compact recorded state bar once checked in today
  if (todayCheckIn && activeOption && activeStyle && !isEditing) {
    return (
      <section
        aria-label="Daily mood check-in summary"
        data-testid="daily-mood-checkin-widget"
        className={cn(
          "bg-white dark:bg-[#0E1017] px-4 py-4 sm:px-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs text-left h-full flex flex-col justify-center",
          className
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div
              data-preserve-sentiment="true"
              className={cn(
                "w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 border border-gray-100 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900",
                activeStyle.activeIcon
              )}
              aria-hidden="true"
            >
              <ActiveIcon className="w-4 h-4" />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100">
                  Daily Mood Check-In
                </span>
                <span
                  className="text-neutral-300 dark:text-neutral-700"
                  aria-hidden="true"
                >
                  ·
                </span>
                <span
                  data-testid="daily-mood-checkin-recorded-label"
                  data-preserve-sentiment="true"
                  className={cn(
                    "inline-flex items-center gap-1 text-xs font-semibold",
                    activeStyle.summaryText
                  )}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{activeOption.label}</span>
                </span>
                <span
                  className="text-neutral-300 dark:text-neutral-700"
                  aria-hidden="true"
                >
                  ·
                </span>
                <span
                  data-testid="daily-mood-checkin-intensity-label"
                  className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400"
                >
                  Intensity {todayCheckIn.intensity}/5
                </span>
                {recordedTimeLabel && (
                  <>
                    <span
                      className="text-neutral-300 dark:text-neutral-700"
                      aria-hidden="true"
                    >
                      ·
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500">
                      {recordedTimeLabel}
                    </span>
                  </>
                )}
                {justSaved && (
                  <span
                    data-testid="daily-mood-checkin-saved"
                    data-preserve-sentiment="true"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
                  >
                    <Check className="w-3 h-3" aria-hidden="true" />
                    <span>Recorded</span>
                  </span>
                )}
              </div>

              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                {todayCheckIn.note
                  ? `“${todayCheckIn.note}”`
                  : `${todayFormatted} · ${activeOption.hint}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Compact 7-Day Emotional Rhythm Trail */}
            <div
              className="hidden sm:flex items-center gap-1 pr-2 border-r border-gray-100 dark:border-neutral-800"
              aria-label="Last 7 days mood check-in history"
            >
              {recentTrail.map((day) => {
                const dayOpt = day.checkIn
                  ? getCoreMoodOption(day.checkIn.emotion)
                  : null;
                const dayStyle = day.checkIn
                  ? EMOTION_STYLES[day.checkIn.emotion]
                  : null;
                return (
                  <span
                    key={day.dateKey}
                    title={
                      dayOpt
                        ? `${day.dateKey}: ${dayOpt.label} (${day.checkIn!.intensity}/5)`
                        : `${day.dateKey}: No check-in`
                    }
                    data-preserve-sentiment="true"
                    className={cn(
                      "w-6 h-6 rounded-lg text-[10px] font-mono font-semibold inline-flex items-center justify-center transition-colors",
                      dayStyle
                        ? dayStyle.trailFill
                        : "bg-gray-100 dark:bg-neutral-900 text-neutral-400 dark:text-neutral-600",
                      day.isToday && "ring-2 ring-emerald-500/40"
                    )}
                  >
                    {day.dayShort.slice(0, 1)}
                  </span>
                );
              })}
            </div>

            {onApplyMoodTagToDraft && (
              <button
                type="button"
                onClick={() => onApplyMoodTagToDraft(activeOption.draftTag)}
                disabled={isDraftTagApplied}
                data-testid="daily-mood-checkin-apply-tag"
                className={cn(
                  "h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0",
                  isDraftTagApplied
                    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 cursor-default"
                    : "bg-gray-50 dark:bg-neutral-900 border-gray-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:border-emerald-400 dark:hover:border-emerald-700"
                )}
              >
                {isDraftTagApplied ? (
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {isDraftTagApplied
                    ? `${activeOption.draftTag} in draft`
                    : `Tag draft ${activeOption.draftTag}`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsEditing(true)}
              data-testid="daily-mood-checkin-edit-button"
              className="h-9 px-3 rounded-xl border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 hover:bg-gray-100 dark:hover:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Update Mood</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Open check-in state upon opening the app (or when user clicks "Update Mood")
  return (
    <section
      aria-label="Daily mood check-in"
      data-testid="daily-mood-checkin-widget"
      className={cn(
        "bg-white dark:bg-[#0E1017] p-4 sm:p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4 text-left h-full flex flex-col justify-between",
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-gray-100 dark:border-neutral-800">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 tracking-tight">
              Daily Mood Check-In
            </h2>
            <span
              className="text-neutral-300 dark:text-neutral-700"
              aria-hidden="true"
            >
              ·
            </span>
            <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
              {todayFormatted}
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            {todayCheckIn
              ? "Adjust your current emotional state or add a brief check-in note for today."
              : "How are you arriving today? Tap a core emotional state to record your check-in."}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="flex items-center gap-1"
            aria-label="Last 7 days mood check-in history"
          >
            {recentTrail.map((day) => {
              const dayOpt = day.checkIn
                ? getCoreMoodOption(day.checkIn.emotion)
                : null;
              const dayStyle = day.checkIn
                ? EMOTION_STYLES[day.checkIn.emotion]
                : null;
              return (
                <span
                  key={day.dateKey}
                  title={
                    dayOpt
                      ? `${day.dateKey}: ${dayOpt.label} (${day.checkIn!.intensity}/5)`
                      : `${day.dateKey}: No check-in`
                  }
                  data-preserve-sentiment="true"
                  className={cn(
                    "w-6 h-6 rounded-lg text-[10px] font-mono font-semibold inline-flex items-center justify-center",
                    dayStyle
                      ? dayStyle.trailFill
                      : "bg-gray-100 dark:bg-neutral-900 text-neutral-400 dark:text-neutral-600",
                    day.isToday && "ring-2 ring-emerald-500/40"
                  )}
                >
                  {day.dayShort.slice(0, 1)}
                </span>
              );
            })}
          </div>

          {todayCheckIn && (
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              aria-label="Close mood check-in editor"
              className="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-gray-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Core Emotional State Selector Grid */}
      <div
        role="radiogroup"
        aria-label="Select core emotional state"
        className="grid grid-cols-2 sm:grid-cols-3 gap-2.5"
      >
        {CORE_MOOD_OPTIONS.map((option) => {
          const Icon = EMOTION_ICONS[option.id];
          const style = EMOTION_STYLES[option.id];
          const isSelected =
            (todayCheckIn ? selectedEmotion === option.id : false) ||
            (isEditing && todayCheckIn && selectedEmotion === option.id);

          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={Boolean(isSelected)}
              data-testid={`mood-checkin-option-${option.id}`}
              data-preserve-sentiment="true"
              onClick={() => handleSelectEmotionImmediately(option.id)}
              className={cn(
                "flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40",
                isSelected
                  ? style.activeBtn
                  : "bg-gray-50/70 dark:bg-neutral-900/70 border-gray-200/80 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700 text-neutral-700 dark:text-neutral-200"
              )}
            >
              <Icon
                className={cn(
                  "w-4 h-4 shrink-0",
                  isSelected
                    ? style.activeIcon
                    : "text-neutral-500 dark:text-neutral-400"
                )}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">
                  {option.label}
                </div>
                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                  {option.hint}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Optional Intensity & Quick Context Note Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
            Intensity
          </span>
          <div
            role="group"
            aria-label="Emotional intensity 1 to 5"
            className="inline-flex items-center gap-1 bg-gray-50 dark:bg-neutral-900 p-1 rounded-xl border border-gray-200/70 dark:border-neutral-800"
          >
            {Array.from(
              { length: MAX_MOOD_CHECKIN_INTENSITY - MIN_MOOD_CHECKIN_INTENSITY + 1 },
              (_, idx) => idx + MIN_MOOD_CHECKIN_INTENSITY
            ).map((level) => {
              const active = intensity === level;
              return (
                <button
                  key={level}
                  type="button"
                  data-testid={`mood-checkin-intensity-${level}`}
                  onClick={() => setIntensity(level)}
                  aria-pressed={active}
                  className={cn(
                    "w-7 h-7 rounded-lg text-xs font-mono tabular-nums font-semibold transition-colors cursor-pointer",
                    active
                      ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs border border-gray-200/80 dark:border-neutral-700"
                      : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                  )}
                >
                  {level}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-1 items-center gap-2 min-w-0">
          <label htmlFor="daily-mood-checkin-note" className="sr-only">
            Optional mood check-in note
          </label>
          <input
            id="daily-mood-checkin-note"
            data-testid="daily-mood-checkin-note"
            type="text"
            maxLength={MAX_MOOD_CHECKIN_NOTE_LENGTH}
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSaveDetails();
              }
            }}
            placeholder="Optional note before tapping an emotion (e.g. rested, focused)..."
            className="flex-1 h-9 px-3 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200/80 dark:border-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/15"
          />
          {todayCheckIn && (
            <button
              type="button"
              onClick={handleSaveDetails}
              data-testid="daily-mood-checkin-save-details"
              className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Save Update
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
