import { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Minus,
  Plus,
  Target,
} from "lucide-react";
import WellnessGoalCompletionModal from "./WellnessGoalCompletionModal";
import { JournalCategory, JournalEntry, ReadingSpeed } from "../types";
import {
  DEFAULT_DAILY_READING_GOAL_MINUTES,
  JOURNAL_CATEGORIES,
  MAX_DAILY_WELLNESS_GOAL,
  MIN_DAILY_WELLNESS_GOAL,
  computeDashboardWellnessGoalsSummary,
  getCircularProgressGeometry,
  normalizeDailyReadingGoalMinutes,
  normalizeDailyWellnessGoal,
  normalizeReadingSpeed,
  readPersistedReadingTrackingState,
} from "../utils";

interface BentoWellnessGoalsCardProps {
  entries: JournalEntry[];
  dailyWellnessGoal?: number;
  dailyWellnessGoalFocus?: string;
  dailyReadingGoalMinutes?: number;
  readingSpeed?: ReadingSpeed;
  onUpdateDailyWellnessGoal?: (target: number, focus: string) => void;
}

const CATEGORY_LABELS: Record<JournalCategory, string> = {
  Dream: "Dream Log",
  Gratitude: "Gratitude",
  SWOT: "SWOT Matrix",
  Calling: "Calling",
  Decision: "Decision",
  Habit: "Habit Loops",
};

interface PrimaryRingVisualConfig {
  id: string;
  title: string;
  percent: number;
  centerSublabel: string;
  metricValue: string;
  metricUnit: string;
  statusText: string;
  detailText: string;
  isGoalMet: boolean;
  progressColorClass: string;
  statusColorClass: string;
  Icon: typeof Target;
}

export default function BentoWellnessGoalsCard({
  entries,
  dailyWellnessGoal = 1,
  dailyWellnessGoalFocus = "",
  dailyReadingGoalMinutes = DEFAULT_DAILY_READING_GOAL_MINUTES,
  readingSpeed = "average",
  onUpdateDailyWellnessGoal,
}: BentoWellnessGoalsCardProps) {
  const safeDailyGoal = normalizeDailyWellnessGoal(dailyWellnessGoal);
  const safeReadingMinutes = normalizeDailyReadingGoalMinutes(dailyReadingGoalMinutes);
  const safeReadingSpeed = normalizeReadingSpeed(readingSpeed);

  const [trackingState, setTrackingState] = useState(() =>
    readPersistedReadingTrackingState()
  );
  const [isCompletionModalOpen, setIsCompletionModalOpen] = useState(false);

  const GOAL_MODAL_STORAGE_KEY = "wellness_goal_completion_dismissed";
  const prevGoalSnapshotRef = useRef<{ met: boolean; target: number } | null>(
    null
  );

  // Refresh persisted reading progress & read dates when entries change or storage updates
  useEffect(() => {
    setTrackingState(readPersistedReadingTrackingState());
  }, [entries]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === "entry_reading_progress" ||
        event.key === "entry_last_read_dates" ||
        event.key === null
      ) {
        setTrackingState(readPersistedReadingTrackingState());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const summary = useMemo(
    () =>
      computeDashboardWellnessGoalsSummary(entries, {
        dailyWellnessGoal: safeDailyGoal,
        dailyReadingGoalMinutes: safeReadingMinutes,
        readingSpeed: safeReadingSpeed,
        readingProgressById: trackingState.readingProgressById,
        lastReadDateById: trackingState.lastReadDateById,
      }),
    [entries, safeDailyGoal, safeReadingMinutes, safeReadingSpeed, trackingState]
  );

  const todayDisplay = useMemo(() => {
    return new Date().toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }, []);

  const overallRing = useMemo(
    () => getCircularProgressGeometry(summary.overallCompletionPercent, 64, 6),
    [summary.overallCompletionPercent]
  );

  const isDailyGoalMet = summary.reflectionGoal.isGoalMet;

  // Open completion modal automatically only when transitioning from incomplete -> complete
  // during the current session (never on initial page load).
  useEffect(() => {
    const prev = prevGoalSnapshotRef.current;
    prevGoalSnapshotRef.current = {
      met: isDailyGoalMet,
      target: safeDailyGoal,
    };

    if (!prev) return;
    const crossedToComplete =
      !prev.met && isDailyGoalMet && prev.target === safeDailyGoal;
    if (!crossedToComplete) return;

    let alreadyDismissed = false;
    if (typeof window !== "undefined" && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(GOAL_MODAL_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            dateKey?: string;
            target?: number;
          };
          alreadyDismissed =
            parsed.dateKey === summary.todayKey &&
            parsed.target === safeDailyGoal;
        }
      } catch {
        // Ignore storage read errors
      }
    }

    if (!alreadyDismissed) {
      setIsCompletionModalOpen(true);
    }
  }, [isDailyGoalMet, safeDailyGoal, summary.todayKey]);

  const handleCloseCompletionModal = () => {
    setIsCompletionModalOpen(false);
    if (isDailyGoalMet && typeof window !== "undefined" && window.localStorage) {
      try {
        window.localStorage.setItem(
          GOAL_MODAL_STORAGE_KEY,
          JSON.stringify({
            dateKey: summary.todayKey,
            target: safeDailyGoal,
          })
        );
      } catch {
        // Ignore storage write errors
      }
    }
  };

  const primaryRings: PrimaryRingVisualConfig[] = useMemo(() => {
    const { reflectionGoal, readingGoal, weeklyConsistencyGoal } = summary;

    const reflectionDetail = dailyWellnessGoalFocus.trim()
      ? `Focus: ${dailyWellnessGoalFocus.trim()}`
      : reflectionGoal.isGoalMet
        ? "Daily reflection target completed"
        : `${reflectionGoal.remainingEntries} ${
            reflectionGoal.remainingEntries === 1 ? "entry" : "entries"
          } left today`;

    const readingDetail = readingGoal.isGoalMet
      ? `${readingGoal.entriesReadToday} ${
          readingGoal.entriesReadToday === 1 ? "entry" : "entries"
        } reviewed today`
      : readingGoal.entriesReadToday > 0
        ? `${readingGoal.entriesReadToday} ${
            readingGoal.entriesReadToday === 1 ? "entry" : "entries"
          } read · ${safeReadingSpeed} pace`
        : `Scroll or mark entries read (${safeReadingSpeed} pace)`;

    const consistencyDetail = weeklyConsistencyGoal.loggedToday
      ? `Logged today · Best ${weeklyConsistencyGoal.longestStreak}d streak`
      : weeklyConsistencyGoal.currentStreak > 0
        ? `Log today to extend ${weeklyConsistencyGoal.currentStreak}d streak`
        : entries.length === 0
          ? "Log your first entry to start a streak"
          : `Best streak: ${weeklyConsistencyGoal.longestStreak}d`;

    return [
      {
        id: "daily-reflections",
        title: "Daily Reflections",
        percent: reflectionGoal.percentComplete,
        centerSublabel: reflectionGoal.isGoalMet ? "met" : "today",
        metricValue: `${reflectionGoal.entriesToday} / ${reflectionGoal.targetEntries}`,
        metricUnit: reflectionGoal.targetEntries === 1 ? "entry" : "entries",
        statusText: reflectionGoal.isGoalMet
          ? "Goal met"
          : reflectionGoal.entriesToday > 0
            ? "In progress"
            : "Not started",
        detailText: reflectionDetail,
        isGoalMet: reflectionGoal.isGoalMet,
        progressColorClass: reflectionGoal.isGoalMet
          ? "text-emerald-500 dark:text-emerald-400"
          : reflectionGoal.percentComplete > 0
            ? "text-teal-500 dark:text-teal-400"
            : "text-neutral-300 dark:text-neutral-700",
        statusColorClass: reflectionGoal.isGoalMet
          ? "text-emerald-600 dark:text-emerald-400"
          : reflectionGoal.entriesToday > 0
            ? "text-teal-600 dark:text-teal-400"
            : "text-neutral-500 dark:text-neutral-400",
        Icon: Target,
      },
      {
        id: "mindful-reading",
        title: "Mindful Reading",
        percent: readingGoal.percentComplete,
        centerSublabel: readingGoal.isGoalMet ? "met" : "today",
        metricValue: `${readingGoal.completedMinutesDisplay} / ${readingGoal.targetMinutes}`,
        metricUnit: "min",
        statusText: readingGoal.isGoalMet
          ? "Goal met"
          : readingGoal.percentComplete > 0
            ? "In progress"
            : "Not started",
        detailText: readingDetail,
        isGoalMet: readingGoal.isGoalMet,
        progressColorClass: readingGoal.isGoalMet
          ? "text-emerald-500 dark:text-emerald-400"
          : readingGoal.percentComplete > 0
            ? "text-indigo-500 dark:text-indigo-400"
            : "text-neutral-300 dark:text-neutral-700",
        statusColorClass: readingGoal.isGoalMet
          ? "text-emerald-600 dark:text-emerald-400"
          : readingGoal.percentComplete > 0
            ? "text-indigo-600 dark:text-indigo-400"
            : "text-neutral-500 dark:text-neutral-400",
        Icon: BookOpen,
      },
      {
        id: "weekly-consistency",
        title: "7-Day Consistency",
        percent: weeklyConsistencyGoal.percentComplete,
        centerSublabel: "7d window",
        metricValue: `${weeklyConsistencyGoal.activeDaysLast7} / ${weeklyConsistencyGoal.targetDays}`,
        metricUnit: "days",
        statusText: weeklyConsistencyGoal.isGoalMet
          ? "Goal met"
          : weeklyConsistencyGoal.currentStreak > 0
            ? `${weeklyConsistencyGoal.currentStreak}d streak`
            : "Build rhythm",
        detailText: consistencyDetail,
        isGoalMet: weeklyConsistencyGoal.isGoalMet,
        progressColorClass: weeklyConsistencyGoal.isGoalMet
          ? "text-emerald-500 dark:text-emerald-400"
          : weeklyConsistencyGoal.percentComplete > 0
            ? "text-amber-500 dark:text-amber-400"
            : "text-neutral-300 dark:text-neutral-700",
        statusColorClass: weeklyConsistencyGoal.isGoalMet
          ? "text-emerald-600 dark:text-emerald-400"
          : weeklyConsistencyGoal.percentComplete > 0
            ? "text-amber-600 dark:text-amber-400"
            : "text-neutral-500 dark:text-neutral-400",
        Icon: CalendarCheck2,
      },
    ];
  }, [summary, dailyWellnessGoalFocus, safeReadingSpeed, entries.length]);

  return (
    <section
      aria-label="Daily wellness goals circular progress indicators"
      data-testid="bento-wellness-goals-card"
      className="bg-white dark:bg-[#0E1017] p-5 sm:p-6 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-5 text-left"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-neutral-800">
        <div className="flex items-center gap-4 min-w-0">
          {/* Featured Clickable Visual Progress Ring */}
          <button
            type="button"
            onClick={() => setIsCompletionModalOpen(true)}
            data-testid="bento-wellness-overall-ring-btn"
            aria-label={`Overall daily wellness progress ${overallRing.clampedPercent} percent. Open goal summary`}
            title="View Daily Wellness Goal summary"
            className="relative w-16 h-16 shrink-0 flex items-center justify-center rounded-full cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            <svg
              width={overallRing.size}
              height={overallRing.size}
              viewBox={`0 0 ${overallRing.size} ${overallRing.size}`}
              aria-hidden="true"
              className="-rotate-90 block transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none"
            >
              <circle
                cx={overallRing.center}
                cy={overallRing.center}
                r={overallRing.radius}
                strokeWidth={overallRing.strokeWidth}
                fill="transparent"
                stroke="currentColor"
                className="text-gray-200 dark:text-neutral-800"
              />
              <circle
                data-testid="bento-wellness-overall-arc"
                data-preserve-sentiment="true"
                cx={overallRing.center}
                cy={overallRing.center}
                r={overallRing.radius}
                strokeWidth={overallRing.strokeWidth}
                fill="transparent"
                stroke="currentColor"
                strokeLinecap="round"
                strokeDasharray={overallRing.circumference}
                strokeDashoffset={overallRing.strokeDashoffset}
                className={`transition-[stroke-dashoffset] duration-300 ease-out motion-reduce:transition-none ${
                  overallRing.clampedPercent >= 100 || isDailyGoalMet
                    ? "text-emerald-500 dark:text-emerald-400"
                    : overallRing.clampedPercent > 0
                      ? "text-teal-500 dark:text-teal-400"
                      : "text-neutral-300 dark:text-neutral-700"
                }`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
              <span
                data-testid="bento-wellness-overall-ring-value"
                className="text-sm font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100 leading-none"
              >
                {overallRing.clampedPercent}%
              </span>
              <span className="text-[9px] font-mono text-neutral-400 dark:text-neutral-500 mt-0.5 leading-none">
                {isDailyGoalMet ? "met" : "goal"}
              </span>
            </div>
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 tracking-tight">
                Daily Wellness Goals
              </h3>
              <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
                ·
              </span>
              <span
                data-testid="bento-wellness-overall-percent"
                data-preserve-sentiment="true"
                className="text-xs font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap"
              >
                {summary.overallCompletionPercent}% overall rhythm
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              <span>{todayDisplay}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {safeDailyGoal} {safeDailyGoal === 1 ? "entry" : "entries"}/day target
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {safeReadingMinutes} min/category reading target
              </span>
            </div>
          </div>
        </div>

        {/* Inline Target Adjuster & Completion Summary Trigger */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start lg:self-auto">
          {onUpdateDailyWellnessGoal && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                Daily entries target
              </span>
              <div className="inline-flex items-center rounded-xl border border-gray-200/80 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 p-0.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDailyWellnessGoal(
                      Math.max(MIN_DAILY_WELLNESS_GOAL, safeDailyGoal - 1),
                      dailyWellnessGoalFocus
                    )
                  }
                  disabled={safeDailyGoal <= MIN_DAILY_WELLNESS_GOAL}
                  aria-label="Decrease daily reflection goal target"
                  data-testid="bento-wellness-target-decrement"
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-800 disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span
                  data-testid="bento-wellness-target-value"
                  className="w-8 text-center text-xs font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100"
                >
                  {safeDailyGoal}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDailyWellnessGoal(
                      Math.min(MAX_DAILY_WELLNESS_GOAL, safeDailyGoal + 1),
                      dailyWellnessGoalFocus
                    )
                  }
                  disabled={safeDailyGoal >= MAX_DAILY_WELLNESS_GOAL}
                  aria-label="Increase daily reflection goal target"
                  data-testid="bento-wellness-target-increment"
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-800 disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsCompletionModalOpen(true)}
            data-testid="bento-wellness-open-modal-btn"
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
              isDailyGoalMet
                ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                : "border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 hover:border-emerald-400"
            }`}
          >
            {isDailyGoalMet ? (
              <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isDailyGoalMet ? "Goal Achieved" : "View Summary"}</span>
          </button>
        </div>
      </div>

      {/* Primary 3 Circular Progress Indicators */}
      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-100 dark:divide-neutral-800/80">
        {primaryRings.map((goal) => {
          const ring = getCircularProgressGeometry(goal.percent, 84, 7);
          const GoalIcon = goal.Icon;

          return (
            <div
              key={goal.id}
              data-testid={`bento-goal-ring-${goal.id}`}
              className="py-4 first:pt-1 last:pb-1 md:py-1 md:px-6 first:md:pl-0 last:md:pr-0 flex items-center gap-4"
            >
              {/* Circular SVG Progress Ring */}
              <div
                role="progressbar"
                aria-label={`${goal.title} progress`}
                aria-valuenow={ring.clampedPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="relative w-[84px] h-[84px] shrink-0 flex items-center justify-center"
              >
                <svg
                  width={ring.size}
                  height={ring.size}
                  viewBox={`0 0 ${ring.size} ${ring.size}`}
                  aria-hidden="true"
                  className="-rotate-90 block"
                >
                  <circle
                    cx={ring.center}
                    cy={ring.center}
                    r={ring.radius}
                    strokeWidth={ring.strokeWidth}
                    fill="transparent"
                    stroke="currentColor"
                    className="text-gray-200 dark:text-neutral-800"
                  />
                  <circle
                    data-testid={`bento-goal-arc-${goal.id}`}
                    data-preserve-sentiment="true"
                    cx={ring.center}
                    cy={ring.center}
                    r={ring.radius}
                    strokeWidth={ring.strokeWidth}
                    fill="transparent"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeDasharray={ring.circumference}
                    strokeDashoffset={ring.strokeDashoffset}
                    className={`transition-[stroke-dashoffset] duration-300 ease-out motion-reduce:transition-none ${goal.progressColorClass}`}
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none">
                  <span
                    data-testid={`bento-goal-percent-${goal.id}`}
                    className="text-base font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100 leading-none"
                  >
                    {ring.clampedPercent}%
                  </span>
                  <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-500 mt-0.5 leading-none">
                    {goal.centerSublabel}
                  </span>
                </div>
              </div>

              {/* Goal Details & Status */}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GoalIcon
                      className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 truncate">
                      {goal.title}
                    </span>
                  </div>
                  <span
                    data-preserve-sentiment="true"
                    className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${goal.statusColorClass}`}
                  >
                    {goal.isGoalMet && (
                      <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{goal.statusText}</span>
                  </span>
                </div>

                <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                  <span
                    data-testid={`bento-goal-metric-${goal.id}`}
                    className="text-lg font-bold text-neutral-900 dark:text-neutral-100 leading-tight"
                  >
                    {goal.metricValue}
                  </span>
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">
                    {goal.metricUnit}
                  </span>
                </div>

                <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                  {goal.detailText}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Category Daily Reading Goal Circular Progress Rings */}
      <div className="pt-4 border-t border-gray-100 dark:border-neutral-800/80 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
            Category Reading Goals
          </span>
          <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
            {summary.readingGoal.categoriesMetCount} of{" "}
            {summary.readingGoal.totalCategoriesCount} categories met today
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {JOURNAL_CATEGORIES.map((category) => {
            const catGoal = summary.categoryReadingGoals[category];
            const catRing = getCircularProgressGeometry(catGoal.percentComplete, 48, 4.5);

            return (
              <div
                key={category}
                data-testid={`bento-category-goal-ring-${category}`}
                className="flex items-center gap-2.5 min-w-0"
              >
                <div
                  role="progressbar"
                  aria-label={`${CATEGORY_LABELS[category]} daily reading goal progress`}
                  aria-valuenow={catRing.clampedPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="relative w-12 h-12 shrink-0 flex items-center justify-center"
                >
                  <svg
                    width={catRing.size}
                    height={catRing.size}
                    viewBox={`0 0 ${catRing.size} ${catRing.size}`}
                    aria-hidden="true"
                    className="-rotate-90 block"
                  >
                    <circle
                      cx={catRing.center}
                      cy={catRing.center}
                      r={catRing.radius}
                      strokeWidth={catRing.strokeWidth}
                      fill="transparent"
                      stroke="currentColor"
                      className="text-gray-200 dark:text-neutral-800"
                    />
                    <circle
                      data-testid={`bento-category-goal-arc-${category}`}
                      data-preserve-sentiment="true"
                      cx={catRing.center}
                      cy={catRing.center}
                      r={catRing.radius}
                      strokeWidth={catRing.strokeWidth}
                      fill="transparent"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeDasharray={catRing.circumference}
                      strokeDashoffset={catRing.strokeDashoffset}
                      className={`transition-[stroke-dashoffset] duration-300 ease-out motion-reduce:transition-none ${
                        catGoal.isGoalMet || catGoal.percentComplete >= 100
                          ? "text-emerald-500 dark:text-emerald-400"
                          : catGoal.percentComplete > 0
                            ? "text-indigo-500 dark:text-indigo-400"
                            : "text-neutral-300 dark:text-neutral-700"
                      }`}
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-[10px] font-mono font-bold tabular-nums text-neutral-800 dark:text-neutral-100 pointer-events-none select-none">
                    {catRing.clampedPercent}%
                  </span>
                </div>

                <div className="min-w-0">
                  <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 truncate">
                    {CATEGORY_LABELS[category]}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                    {catGoal.completedMinutesDisplay}/{catGoal.targetMinutes}m
                  </div>
                  <div
                    data-preserve-sentiment="true"
                    className={`text-[10px] font-medium truncate ${
                      catGoal.isGoalMet
                        ? "text-emerald-600 dark:text-emerald-400"
                        : catGoal.entriesReadToday > 0
                          ? "text-indigo-600 dark:text-indigo-400"
                          : "text-neutral-400 dark:text-neutral-500"
                    }`}
                  >
                    {catGoal.isGoalMet
                      ? "Goal met"
                      : catGoal.entriesReadToday > 0
                        ? `${catGoal.entriesReadToday} read`
                        : "0 read"}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <WellnessGoalCompletionModal
        isOpen={isCompletionModalOpen}
        onClose={handleCloseCompletionModal}
        summary={summary}
        dailyWellnessGoal={safeDailyGoal}
        dailyWellnessGoalFocus={dailyWellnessGoalFocus}
        todayDisplay={todayDisplay}
        onUpdateDailyWellnessGoal={onUpdateDailyWellnessGoal}
      />
    </section>
  );
}
