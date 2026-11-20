import React from "react";
import { AppSettings, AiDepthLevel } from "../../types";
import { Brain, Sparkles, Calendar, ShieldCheck, Check } from "lucide-react";

interface AiIntelligenceSectionProps {
  settings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

const DEPTH_MODES: {
  id: AiDepthLevel;
  title: string;
  badge: string;
  desc: string;
  focus: string;
}[] = [
  {
    id: "concise",
    title: "Executive Concise",
    badge: "Direct & Fast",
    desc: "Short, punchy reflections highlighting the immediate takeaway and 1 action step.",
    focus: "Speed, clarity, low cognitive load",
  },
  {
    id: "deep",
    title: "Deep Subconscious & Jungian",
    badge: "Recommended",
    desc: "Comprehensive psychological pattern analysis exploring emotional undercurrents, archetypes, and subconscious triggers.",
    focus: "Self-discovery, emotional depth, blindspot illumination",
  },
  {
    id: "strategic",
    title: "Strategic Life Alignment",
    badge: "Goal-Oriented",
    desc: "Structured appraisal analyzing momentum, long-term calling trajectories, and discipline consistency.",
    focus: "Execution, SWOT synergy, path direction",
  },
];

export default function AiIntelligenceSection({
  settings,
  onUpdateSetting,
}: AiIntelligenceSectionProps) {
  return (
    <div className="space-y-8 text-left">
      {/* 1. Synthesis Depth Mode */}
      <div className="space-y-3">
        <div>
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-emerald-500" />
            <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
              Subconscious Synthesis Depth
            </h3>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Calibrate the depth and tone of the AI analysis engine when interpreting your journal cards.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          {DEPTH_MODES.map((mode) => {
            const isSelected = settings.aiSynthesisDepth === mode.id;

            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onUpdateSetting("aiSynthesisDepth", mode.id)}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between h-44 ${
                  isSelected
                    ? "bg-white dark:bg-[#121620] border-emerald-500 ring-2 ring-emerald-500/30 shadow-xs"
                    : "bg-white dark:bg-[#0E1017] border-gray-150 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      {mode.badge}
                    </span>
                    {isSelected && (
                      <Check className="w-4 h-4 text-emerald-500" />
                    )}
                  </div>
                  <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                    {mode.title}
                  </h4>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-snug">
                    {mode.desc}
                  </p>
                </div>

                <div className="pt-2 border-t border-gray-100 dark:border-neutral-800 text-[10px] text-neutral-400 dark:text-neutral-500">
                  <span className="font-semibold text-neutral-600 dark:text-neutral-300">Focus:</span> {mode.focus}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Automated Polarity & Sentiment Tagging */}
      <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-500" />
              <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
                Automated Sentiment & Mood Tag Extraction
              </h4>
            </div>
            <p className="text-[10px] text-neutral-400 mt-1 max-w-lg">
              When enabled, each saved journal entry automatically derives mood tags (e.g. #clarity, #gratitude, #lucid) and emotional polarity (-1.0 to +1.0) to feed your 30-Day Mood Trends graph.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onUpdateSetting("autoSentimentAnalysis", !settings.autoSentimentAnalysis)}
            className={`w-11 h-6 rounded-full transition-colors p-1 cursor-pointer relative shrink-0 ${
              settings.autoSentimentAnalysis
                ? "bg-emerald-600"
                : "bg-neutral-300 dark:bg-neutral-700"
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white transition-transform ${
                settings.autoSentimentAnalysis ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {/* 3. Weekly Synthesis Schedule */}
      <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-gray-50 dark:border-neutral-850">
          <Calendar className="w-4 h-4 text-emerald-500" />
          <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
            Weekly Review Cadence & Reminder
          </h4>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
              Scheduled Review Notification Day
            </span>
            <span className="text-[10px] text-neutral-400 mt-0.5 block">
              Generates holistic cross-module patterns on your preferred reflective cadence.
            </span>
          </div>

          <div className="flex items-center p-0.5 rounded-lg bg-gray-100 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-[10px]">
            {(
              [
                { id: "sunday", label: "Sunday Evening" },
                { id: "monday", label: "Monday Morning" },
                { id: "friday", label: "Friday Wrap-up" },
              ] as const
            ).map((day) => (
              <button
                key={day.id}
                type="button"
                onClick={() => onUpdateSetting("weeklyReviewReminderDay", day.id)}
                className={`px-3 py-1.5 rounded-md font-semibold transition-all cursor-pointer ${
                  settings.weeklyReviewReminderDay === day.id
                    ? "bg-white dark:bg-[#121620] text-neutral-900 dark:text-white shadow-xs"
                    : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                }`}
              >
                {day.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
