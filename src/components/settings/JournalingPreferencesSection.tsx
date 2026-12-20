import React from "react";
import { AppSettings, JournalCategory, ReadingSpeed, VoiceDictationLang } from "../../types";
import {
  DEFAULT_DAILY_READING_GOAL_MINUTES,
  MAX_DAILY_READING_GOAL_MINUTES,
  MIN_DAILY_READING_GOAL_MINUTES,
  READING_SPEED_WPM,
  normalizeDailyReadingGoalMinutes,
  normalizeReadingSpeed,
} from "../../utils";
import { BookOpen, Mic, Clock, Gauge, Moon, Heart, Compass, Sliders, TrendingUp, Smile, Check, Target } from "lucide-react";

interface JournalingPreferencesSectionProps {
  settings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

const READING_SPEED_OPTIONS: {
  id: ReadingSpeed;
  label: string;
  wpm: number;
  desc: string;
}[] = [
  {
    id: "slow",
    label: "Slow",
    wpm: READING_SPEED_WPM.slow,
    desc: "Reflective, deliberate pacing (~130 WPM)",
  },
  {
    id: "average",
    label: "Average",
    wpm: READING_SPEED_WPM.average,
    desc: "Balanced everyday reading pace (~200 WPM)",
  },
  {
    id: "fast",
    label: "Fast",
    wpm: READING_SPEED_WPM.fast,
    desc: "Quick scanning and review pace (~280 WPM)",
  },
];

const MODULE_OPTIONS: { id: JournalCategory; label: string; icon: any; desc: string }[] = [
  { id: "Dream", label: "Dream Log", icon: Moon, desc: "Sleep lucidity, narrative symbolism, and emotional waking context" },
  { id: "Gratitude", label: "Gratitude Points", icon: Heart, desc: "Daily wins, micro-appreciations, and constructive growth" },
  { id: "SWOT", label: "Strategic SWOT", icon: Compass, desc: "Situation appraisal, threat matrices, and action pipelines" },
  { id: "Calling", label: "Calling & Purpose", icon: Sliders, desc: "Past vs present identity shifts, clarity, and life alignment" },
  { id: "Decision", label: "Decision Mapping", icon: TrendingUp, desc: "Weighted comparison matrices, heatmap scoring, and trade-offs" },
  { id: "Habit", label: "Habit Loops", icon: Smile, desc: "Trigger breakdowns, routine consistency, and weekly streaks" },
];

const AUTOSAVE_OPTIONS = [
  { value: 0, label: "Manual Only (Off)" },
  { value: 30, label: "Every 30 seconds" },
  { value: 60, label: "Every 1 minute (Recommended)" },
  { value: 120, label: "Every 2 minutes" },
];

const VOICE_LANGUAGES: { id: VoiceDictationLang; label: string; flag: string }[] = [
  { id: "en-US", label: "English (United States)", flag: "🇺🇸" },
  { id: "en-GB", label: "English (United Kingdom)", flag: "🇬🇧" },
  { id: "es-ES", label: "Spanish (Español)", flag: "🇪🇸" },
  { id: "fr-FR", label: "French (Français)", flag: "🇫🇷" },
  { id: "de-DE", label: "German (Deutsch)", flag: "🇩🇪" },
  { id: "ja-JP", label: "Japanese (日本語)", flag: "🇯🇵" },
];

export default function JournalingPreferencesSection({
  settings,
  onUpdateSetting,
}: JournalingPreferencesSectionProps) {
  const activeReadingSpeed = normalizeReadingSpeed(settings.readingSpeed);
  const activeDailyReadingGoalMinutes = normalizeDailyReadingGoalMinutes(
    settings.dailyReadingGoalMinutes,
    DEFAULT_DAILY_READING_GOAL_MINUTES
  );
  const sampleEstimateMinutes = Math.max(
    1,
    Math.round(400 / READING_SPEED_WPM[activeReadingSpeed])
  );

  return (
    <div className="space-y-8 text-left">
      {/* 1. Default Active Journal Module */}
      <div className="space-y-3">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-500" />
            <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
              Default Journal Module on Open
            </h3>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Choose which structured journaling module automatically activates upon entering the workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {MODULE_OPTIONS.map((mod) => {
            const isSelected = settings.defaultCategory === mod.id;
            const Icon = mod.icon;

            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onUpdateSetting("defaultCategory", mod.id)}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between h-28 ${
                  isSelected
                    ? "bg-white dark:bg-[#121620] border-emerald-500 ring-2 ring-emerald-500/30 shadow-xs"
                    : "bg-white dark:bg-[#0E1017] border-gray-150 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <span
                      className={`p-1.5 rounded-lg ${
                        isSelected
                          ? "bg-emerald-500 text-white"
                          : "bg-gray-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                      {mod.label}
                    </span>
                  </div>
                  {isSelected && (
                    <Check className="w-4 h-4 text-emerald-500" />
                  )}
                </div>

                <p className="text-[10px] text-neutral-400 dark:text-neutral-500 leading-tight line-clamp-2">
                  {mod.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Reading Speed Preference for Card Reading Time Estimates */}
      <div
        data-testid="settings-reading-speed-section"
        className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-50 dark:border-neutral-850">
          <div className="flex items-center gap-2">
            <Gauge className="w-4 h-4 text-emerald-500" aria-hidden="true" />
            <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
              Reading Speed & Time Estimation
            </h4>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
            400 words ≈ {sampleEstimateMinutes} min read
          </span>
        </div>

        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
          Adjust your reading pace to dynamically recalculate the estimated reading time shown on every journal entry card and in the full-screen reader.
        </p>

        <div
          role="radiogroup"
          aria-label="Reading speed preference"
          data-testid="settings-reading-speed-selector"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
        >
          {READING_SPEED_OPTIONS.map((option) => {
            const isSelected = activeReadingSpeed === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-testid={`reading-speed-option-${option.id}`}
                onClick={() => onUpdateSetting("readingSpeed", option.id)}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                  isSelected
                    ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500 dark:border-emerald-600 ring-1 ring-emerald-500/30"
                    : "bg-gray-50/70 dark:bg-neutral-900/70 border-gray-200/80 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold ${
                      isSelected
                        ? "text-emerald-800 dark:text-emerald-200"
                        : "text-neutral-800 dark:text-neutral-100"
                    }`}
                  >
                    {option.label}
                  </span>
                  <span
                    className={`text-[10px] font-mono tabular-nums font-semibold ${
                      isSelected
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-neutral-500 dark:text-neutral-400"
                    }`}
                  >
                    {option.wpm} WPM
                  </span>
                </div>
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400 leading-snug">
                  {option.desc}
                </p>
              </button>
            );
          })}
        </div>

        <div className="pt-3 border-t border-gray-100 dark:border-neutral-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <Target className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <label
                htmlFor="settings-daily-reading-goal-input"
                className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block"
              >
                Daily Reading Goal (Per Category)
              </label>
              <span className="text-[10px] text-neutral-400 mt-0.5 block">
                Target minutes of reading per day for each category, displayed in each card's reading time ring.
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {[3, 5, 10, 15].map((presetMinutes) => {
              const isPreset = activeDailyReadingGoalMinutes === presetMinutes;
              return (
                <button
                  key={presetMinutes}
                  type="button"
                  data-testid={`daily-reading-goal-preset-${presetMinutes}`}
                  onClick={() => onUpdateSetting("dailyReadingGoalMinutes", presetMinutes)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isPreset
                      ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-400 dark:border-indigo-600 text-indigo-700 dark:text-indigo-300 font-semibold"
                      : "bg-gray-50 dark:bg-neutral-900 border-gray-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:border-indigo-300 dark:hover:border-indigo-700"
                  }`}
                >
                  {presetMinutes}m
                </button>
              );
            })}
            <div className="inline-flex items-center gap-1 pl-1">
              <input
                id="settings-daily-reading-goal-input"
                data-testid="settings-daily-reading-goal-input"
                type="number"
                min={MIN_DAILY_READING_GOAL_MINUTES}
                max={MAX_DAILY_READING_GOAL_MINUTES}
                value={activeDailyReadingGoalMinutes}
                aria-label="Daily reading goal minutes per category"
                onChange={(e) => {
                  const parsed = Number(e.target.value);
                  if (Number.isFinite(parsed)) {
                    onUpdateSetting(
                      "dailyReadingGoalMinutes",
                      normalizeDailyReadingGoalMinutes(parsed)
                    );
                  }
                }}
                className="w-14 px-2 py-1 rounded-lg bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs font-mono tabular-nums text-center text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              <span className="text-[11px] font-mono text-neutral-400 dark:text-neutral-500 whitespace-nowrap">
                min/day
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Auto-Save Cadence & Draft Preservation */}
      <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-gray-50 dark:border-neutral-850">
          <Clock className="w-4 h-4 text-emerald-500" />
          <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
            Workspace Draft Preservation & Auto-Save
          </h4>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
              Auto-Save Frequency
            </span>
            <span className="text-[10px] text-neutral-400 mt-0.5 block">
              Drafts are safeguarded locally to protect your train of thought against accidental tab closures.
            </span>
          </div>

          <select
            value={settings.autoSaveInterval}
            onChange={(e) => onUpdateSetting("autoSaveInterval", Number(e.target.value))}
            className="px-3 py-1.5 bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 rounded-xl text-xs font-semibold text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
          >
            {AUTOSAVE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4. Voice Dictation & Web Speech API Preferences */}
      <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-gray-50 dark:border-neutral-850">
          <Mic className="w-4 h-4 text-emerald-500" />
          <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
            Voice Dictation & Speech Synthesizer Settings
          </h4>
        </div>

        <div className="space-y-4">
          {/* Language selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Dictation Speech Recognition Language
              </span>
              <span className="text-[10px] text-neutral-400 mt-0.5 block">
                Browser Web Speech API language model for acoustic voice interpretation.
              </span>
            </div>

            <select
              value={settings.voiceLanguage}
              onChange={(e) => onUpdateSetting("voiceLanguage", e.target.value as VoiceDictationLang)}
              className="px-3 py-1.5 bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 rounded-xl text-xs font-semibold text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
            >
              {VOICE_LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.flag} {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div className="h-[1px] bg-gray-50 dark:bg-neutral-850" />

          {/* Auto-scroll toggle */}
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Auto-Focus Textarea on Floating Mic Click
              </span>
              <span className="text-[10px] text-neutral-400 mt-0.5 block">
                Smoothly scrolls viewport down to Optional Synthesizer Notes when recording starts.
              </span>
            </div>

            <button
              type="button"
              onClick={() => onUpdateSetting("autoScrollOnDictate", !settings.autoScrollOnDictate)}
              className={`w-11 h-6 rounded-full transition-colors p-1 cursor-pointer relative shrink-0 ${
                settings.autoScrollOnDictate
                  ? "bg-emerald-600"
                  : "bg-neutral-300 dark:bg-neutral-700"
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform ${
                  settings.autoScrollOnDictate ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
