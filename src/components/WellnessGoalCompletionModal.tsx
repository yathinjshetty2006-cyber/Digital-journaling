import React, { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Flame,
  Minus,
  Plus,
  Target,
  X,
} from "lucide-react";
import {
  DashboardWellnessGoalsSummary,
  MAX_DAILY_WELLNESS_GOAL,
  MIN_DAILY_WELLNESS_GOAL,
  getCircularProgressGeometry,
  normalizeDailyWellnessGoal,
  normalizeDailyWellnessGoalFocus,
} from "../utils";

export interface WellnessGoalCompletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  summary: DashboardWellnessGoalsSummary;
  dailyWellnessGoal: number;
  dailyWellnessGoalFocus: string;
  todayDisplay: string;
  onUpdateDailyWellnessGoal?: (target: number, focus: string) => void;
}

export default function WellnessGoalCompletionModal({
  isOpen,
  onClose,
  summary,
  dailyWellnessGoal,
  dailyWellnessGoalFocus,
  todayDisplay,
  onUpdateDailyWellnessGoal,
}: WellnessGoalCompletionModalProps) {
  const [draftTarget, setDraftTarget] = useState<number>(() =>
    normalizeDailyWellnessGoal(dailyWellnessGoal)
  );
  const [draftFocus, setDraftFocus] = useState<string>(dailyWellnessGoalFocus);
  const [savedToast, setSavedToast] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setDraftTarget(normalizeDailyWellnessGoal(dailyWellnessGoal));
    setDraftFocus(dailyWellnessGoalFocus);
    setSavedToast(false);
  }, [isOpen, dailyWellnessGoal, dailyWellnessGoalFocus]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const { reflectionGoal, readingGoal, weeklyConsistencyGoal } = summary;
  const isDailyComplete = reflectionGoal.isGoalMet;
  const allThreeComplete =
    reflectionGoal.isGoalMet &&
    readingGoal.isGoalMet &&
    weeklyConsistencyGoal.isGoalMet;

  const completedGoalsCount = [
    reflectionGoal.isGoalMet,
    readingGoal.isGoalMet,
    weeklyConsistencyGoal.isGoalMet,
  ].filter(Boolean).length;

  const heroPercent = isDailyComplete
    ? Math.max(reflectionGoal.percentComplete, summary.overallCompletionPercent)
    : summary.overallCompletionPercent;
  const heroRing = getCircularProgressGeometry(
    isDailyComplete ? 100 : heroPercent,
    116,
    8
  );
  const innerRing = getCircularProgressGeometry(
    summary.overallCompletionPercent,
    92,
    5
  );

  const hasDraftChanges =
    draftTarget !== normalizeDailyWellnessGoal(dailyWellnessGoal) ||
    normalizeDailyWellnessGoalFocus(draftFocus) !==
      normalizeDailyWellnessGoalFocus(dailyWellnessGoalFocus);

  const handleSaveGoal = () => {
    if (!onUpdateDailyWellnessGoal) return;
    const safeTarget = normalizeDailyWellnessGoal(draftTarget);
    const safeFocus = normalizeDailyWellnessGoalFocus(draftFocus);
    onUpdateDailyWellnessGoal(safeTarget, safeFocus);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2200);
  };

  const breakdownRows = [
    {
      id: "daily-reflections",
      label: "Daily Reflections",
      value: `${reflectionGoal.entriesToday} / ${reflectionGoal.targetEntries} ${
        reflectionGoal.targetEntries === 1 ? "entry" : "entries"
      }`,
      percent: reflectionGoal.percentComplete,
      met: reflectionGoal.isGoalMet,
      Icon: Target,
    },
    {
      id: "mindful-reading",
      label: "Mindful Reading",
      value: `${readingGoal.completedMinutesDisplay} / ${readingGoal.targetMinutes} min`,
      percent: readingGoal.percentComplete,
      met: readingGoal.isGoalMet,
      Icon: BookOpen,
    },
    {
      id: "weekly-consistency",
      label: "7-Day Consistency",
      value: `${weeklyConsistencyGoal.activeDaysLast7} / ${weeklyConsistencyGoal.targetDays} days`,
      percent: weeklyConsistencyGoal.percentComplete,
      met: weeklyConsistencyGoal.isGoalMet,
      Icon: CalendarCheck2,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wellness-goal-modal-title"
      data-testid="wellness-goal-completion-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-lg rounded-3xl bg-white dark:bg-[#0E1017] border border-gray-200/80 dark:border-neutral-800 shadow-2xl overflow-hidden text-left">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close goal completion modal"
          data-testid="wellness-goal-modal-close"
          className="absolute top-4 right-4 w-9 h-9 rounded-full inline-flex items-center justify-center text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="p-6 sm:p-7 space-y-6 max-h-[90vh] overflow-y-auto">
          {/* Concentric Visual Progress Ring Hero */}
          <div className="flex flex-col items-center text-center pt-1">
            <div
              role="progressbar"
              aria-label="Daily Wellness Goal completion"
              aria-valuenow={isDailyComplete ? 100 : summary.overallCompletionPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="relative w-[116px] h-[116px] flex items-center justify-center"
            >
              <svg
                width={heroRing.size}
                height={heroRing.size}
                viewBox={`0 0 ${heroRing.size} ${heroRing.size}`}
                aria-hidden="true"
                className="-rotate-90 block"
              >
                {/* Outer daily goal track */}
                <circle
                  cx={heroRing.center}
                  cy={heroRing.center}
                  r={heroRing.radius}
                  strokeWidth={heroRing.strokeWidth}
                  fill="transparent"
                  stroke="currentColor"
                  className="text-gray-200/90 dark:text-neutral-800"
                />
                {/* Outer daily goal progress arc */}
                <circle
                  data-preserve-sentiment="true"
                  cx={heroRing.center}
                  cy={heroRing.center}
                  r={heroRing.radius}
                  strokeWidth={heroRing.strokeWidth}
                  fill="transparent"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeDasharray={heroRing.circumference}
                  strokeDashoffset={heroRing.strokeDashoffset}
                  className={`transition-[stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none ${
                    isDailyComplete
                      ? "text-emerald-500 dark:text-emerald-400"
                      : summary.overallCompletionPercent > 0
                        ? "text-teal-500 dark:text-teal-400"
                        : "text-neutral-300 dark:text-neutral-700"
                  }`}
                />
                {/* Inner overall rhythm ring */}
                <circle
                  cx={heroRing.center}
                  cy={heroRing.center}
                  r={innerRing.radius}
                  strokeWidth={innerRing.strokeWidth}
                  fill="transparent"
                  stroke="currentColor"
                  className="text-gray-100 dark:text-neutral-900"
                />
                <circle
                  data-preserve-sentiment="true"
                  cx={heroRing.center}
                  cy={heroRing.center}
                  r={innerRing.radius}
                  strokeWidth={innerRing.strokeWidth}
                  fill="transparent"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeDasharray={innerRing.circumference}
                  strokeDashoffset={innerRing.strokeDashoffset}
                  className={`transition-[stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none ${
                    allThreeComplete
                      ? "text-emerald-400 dark:text-emerald-300"
                      : "text-indigo-500/80 dark:text-indigo-400/80"
                  }`}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
                {isDailyComplete ? (
                  <Award
                    data-preserve-sentiment="true"
                    className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mb-0.5"
                    aria-hidden="true"
                  />
                ) : null}
                <span
                  data-testid="wellness-goal-modal-percent"
                  className="text-xl font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100 leading-none"
                >
                  {isDailyComplete
                    ? "100%"
                    : `${summary.overallCompletionPercent}%`}
                </span>
                <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400 mt-0.5 leading-none">
                  {isDailyComplete ? "daily met" : "overall"}
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-1.5 max-w-sm">
              <h2
                id="wellness-goal-modal-title"
                className="text-lg font-bold tracking-tight text-neutral-900 dark:text-neutral-100 text-balance"
              >
                {allThreeComplete
                  ? "All Daily Wellness Goals Completed"
                  : isDailyComplete
                    ? "Daily Wellness Goal Achieved"
                    : "Daily Wellness Goal Progress"}
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                {allThreeComplete
                  ? "You met your reflection, mindful reading, and 7-day consistency targets today."
                  : isDailyComplete
                    ? `You logged ${reflectionGoal.entriesToday} of ${reflectionGoal.targetEntries} planned ${
                        reflectionGoal.targetEntries === 1 ? "reflection" : "reflections"
                      } today. Keep the momentum steady.`
                    : `Complete ${reflectionGoal.remainingEntries} more ${
                        reflectionGoal.remainingEntries === 1 ? "reflection" : "reflections"
                      } today to close your daily wellness ring.`}
              </p>

              {/* Quiet unboxed metadata line */}
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 pt-1 text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                <span>{todayDisplay}</span>
                <span aria-hidden="true">·</span>
                <span>{completedGoalsCount} of 3 goals met</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Flame className="w-3 h-3 text-amber-500" aria-hidden="true" />
                  <span>{weeklyConsistencyGoal.currentStreak}d streak</span>
                </span>
              </div>

              {dailyWellnessGoalFocus.trim() && (
                <p className="text-[11px] text-neutral-600 dark:text-neutral-300 pt-0.5">
                  Intention: {dailyWellnessGoalFocus.trim()}
                </p>
              )}
            </div>
          </div>

          {/* Goal Breakdown (hairline dividers, zero nested cards) */}
          <div className="divide-y divide-gray-100 dark:divide-neutral-800/80 border-t border-b border-gray-100 dark:border-neutral-800/80">
            {breakdownRows.map((row) => {
              const RowIcon = row.Icon;
              return (
                <div
                  key={row.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <RowIcon
                      className="w-4 h-4 text-neutral-400 dark:text-neutral-500 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 truncate">
                        {row.label}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                        {row.value}
                      </div>
                    </div>
                  </div>

                  <div
                    data-preserve-sentiment="true"
                    className={`inline-flex items-center gap-1.5 text-xs font-mono tabular-nums font-semibold whitespace-nowrap shrink-0 ${
                      row.met
                        ? "text-emerald-600 dark:text-emerald-400"
                        : row.percent > 0
                          ? "text-neutral-700 dark:text-neutral-200"
                          : "text-neutral-400 dark:text-neutral-500"
                    }`}
                  >
                    {row.met && (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{row.percent}%</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Adjust Daily Goal Target Inline */}
          {onUpdateDailyWellnessGoal && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  Adjust daily reflection target
                </span>
                <div className="inline-flex items-center rounded-xl border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 p-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setDraftTarget((prev) =>
                        Math.max(MIN_DAILY_WELLNESS_GOAL, prev - 1)
                      )
                    }
                    disabled={draftTarget <= MIN_DAILY_WELLNESS_GOAL}
                    aria-label="Decrease daily target"
                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-800 disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center text-xs font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                    {draftTarget}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftTarget((prev) =>
                        Math.min(MAX_DAILY_WELLNESS_GOAL, prev + 1)
                      )
                    }
                    disabled={draftTarget >= MAX_DAILY_WELLNESS_GOAL}
                    aria-label="Increase daily target"
                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-800 disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={draftFocus}
                  onChange={(e) => setDraftFocus(e.target.value)}
                  placeholder="Optional focus intention (e.g. Evening gratitude)"
                  aria-label="Daily wellness focus intention"
                  className="flex-1 px-3 py-2 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
                <button
                  type="button"
                  onClick={handleSaveGoal}
                  disabled={!hasDraftChanges}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:border-emerald-400 disabled:opacity-40 text-xs font-semibold text-neutral-800 dark:text-neutral-100 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  {savedToast ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <span>Update Goal</span>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Legend & Primary CTA */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500">
              <span>Outer: daily reflections</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>Inner: {readingGoal.categoriesMetCount}/6 categories</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              data-testid="wellness-goal-modal-done"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            >
              {isDailyComplete ? "Continue Journaling" : "Done"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
