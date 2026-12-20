import { useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, Minus, Plus, Target } from "lucide-react";
import { JournalEntry } from "../types";
import {
  MAX_DAILY_WELLNESS_GOAL,
  MAX_DAILY_WELLNESS_GOAL_FOCUS_LENGTH,
  MIN_DAILY_WELLNESS_GOAL,
  computeDailyWellnessGoalProgress,
  normalizeDailyWellnessGoal,
  normalizeDailyWellnessGoalFocus,
} from "../utils";

interface DailyWellnessGoalTrackerProps {
  entries: JournalEntry[];
  goalTarget: number;
  goalFocus: string;
  onUpdateGoal: (target: number, focus: string) => void;
}

export default function DailyWellnessGoalTracker({
  entries,
  goalTarget,
  goalFocus,
  onUpdateGoal,
}: DailyWellnessGoalTrackerProps) {
  const normalizedTarget = normalizeDailyWellnessGoal(goalTarget);
  const [targetInput, setTargetInput] = useState<string>(String(normalizedTarget));
  const [focusInput, setFocusInput] = useState<string>(goalFocus);
  const [justSaved, setJustSaved] = useState(false);

  // Keep local inputs synchronized when persisted settings hydrate or update from cloud
  useEffect(() => {
    setTargetInput(String(normalizeDailyWellnessGoal(goalTarget)));
  }, [goalTarget]);

  useEffect(() => {
    setFocusInput(goalFocus);
  }, [goalFocus]);

  // Clear saved indicator cleanly
  useEffect(() => {
    if (!justSaved) return;
    const timer = window.setTimeout(() => setJustSaved(false), 1800);
    return () => window.clearTimeout(timer);
  }, [justSaved]);

  // Use live typed value for immediate progress feedback when valid, otherwise persisted target
  const previewTarget = useMemo(() => {
    const parsed = Number(targetInput);
    if (targetInput.trim() !== "" && Number.isFinite(parsed) && parsed >= MIN_DAILY_WELLNESS_GOAL) {
      return normalizeDailyWellnessGoal(parsed, normalizedTarget);
    }
    return normalizedTarget;
  }, [targetInput, normalizedTarget]);

  const progress = useMemo(
    () => computeDailyWellnessGoalProgress(entries, previewTarget),
    [entries, previewTarget]
  );

  const commitGoalChange = (nextTargetRaw: number | string, nextFocusRaw: string) => {
    const nextTarget = normalizeDailyWellnessGoal(nextTargetRaw, normalizedTarget);
    const nextFocus = normalizeDailyWellnessGoalFocus(nextFocusRaw);
    setTargetInput(String(nextTarget));
    setFocusInput(nextFocus);

    if (nextTarget !== normalizedTarget || nextFocus !== normalizeDailyWellnessGoalFocus(goalFocus)) {
      onUpdateGoal(nextTarget, nextFocus);
      setJustSaved(true);
    }
  };

  const handleStepGoal = (delta: number) => {
    const nextTarget = normalizeDailyWellnessGoal(previewTarget + delta, normalizedTarget);
    setTargetInput(String(nextTarget));
    if (nextTarget !== normalizedTarget) {
      onUpdateGoal(nextTarget, normalizeDailyWellnessGoalFocus(focusInput));
      setJustSaved(true);
    }
  };

  return (
    <section
      aria-label="Daily Wellness Goal progress tracker"
      data-testid="daily-wellness-goal-tracker"
      className="bg-white dark:bg-[#0E1017] rounded-2xl p-3.5 border border-gray-100 dark:border-neutral-800/80 space-y-2.5"
    >
      {/* Top Progress Header */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            data-preserve-sentiment="true"
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
              progress.isGoalMet
                ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200/80 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400"
                : "bg-gray-50 dark:bg-neutral-900 border-gray-200/80 dark:border-neutral-800 text-emerald-600 dark:text-emerald-400"
            }`}
            aria-hidden="true"
          >
            {progress.isGoalMet ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Target className="w-4 h-4" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 truncate">
                Daily Wellness Goal
              </h3>
              {justSaved && (
                <span
                  data-testid="daily-wellness-goal-saved"
                  className="inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400"
                >
                  <Check className="w-2.5 h-2.5" aria-hidden="true" />
                  <span>Saved</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500 truncate mt-0.5">
              {focusInput.trim()
                ? focusInput.trim()
                : progress.isGoalMet
                  ? "Daily reflection target reached"
                  : `${progress.remainingEntries} ${
                      progress.remainingEntries === 1 ? "entry" : "entries"
                    } remaining today`}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div
            data-testid="daily-wellness-goal-progress-count"
            className="text-sm font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100 leading-none"
          >
            {progress.entriesToday} / {progress.targetEntries}
          </div>
          <span
            data-testid="daily-wellness-goal-progress-percent"
            data-preserve-sentiment="true"
            className={`text-[10px] font-mono tabular-nums block mt-0.5 ${
              progress.isGoalMet
                ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                : "text-neutral-400 dark:text-neutral-500"
            }`}
          >
            {progress.isGoalMet ? "Goal met · 100%" : `${progress.percentComplete}% today`}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div
        role="progressbar"
        aria-label="Daily wellness goal completion"
        aria-valuenow={progress.entriesToday}
        aria-valuemin={0}
        aria-valuemax={progress.targetEntries}
        data-testid="daily-wellness-goal-progressbar"
        className="h-1.5 w-full rounded-full bg-gray-100 dark:bg-neutral-900 overflow-hidden"
      >
        <div
          data-preserve-sentiment="true"
          style={{
            width: `${
              progress.entriesToday === 0
                ? 0
                : Math.max(6, progress.percentComplete)
            }%`,
          }}
          className={`h-full rounded-full transition-all duration-300 ${
            progress.isGoalMet
              ? "bg-emerald-500 dark:bg-emerald-400"
              : "bg-emerald-500/80 dark:bg-emerald-500/75"
          }`}
        />
      </div>

      {/* Editable Daily Wellness Goal Input Row (Persisted Across Sessions) */}
      <div className="pt-2 border-t border-gray-100 dark:border-neutral-800/70 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="daily-wellness-goal-input"
            className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 whitespace-nowrap"
          >
            Daily target
          </label>

          <div className="flex items-center gap-1.5">
            <div className="inline-flex items-center rounded-xl border border-gray-200/80 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 p-0.5">
              <button
                type="button"
                onClick={() => handleStepGoal(-1)}
                disabled={previewTarget <= MIN_DAILY_WELLNESS_GOAL}
                aria-label="Decrease daily wellness goal"
                data-testid="daily-wellness-goal-decrement"
                className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-white dark:hover:bg-neutral-800 disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Minus className="w-3 h-3" />
              </button>

              <input
                id="daily-wellness-goal-input"
                data-testid="daily-wellness-goal-input"
                type="number"
                inputMode="numeric"
                min={MIN_DAILY_WELLNESS_GOAL}
                max={MAX_DAILY_WELLNESS_GOAL}
                step={1}
                value={targetInput}
                aria-label="Daily Wellness Goal target entries per day"
                onChange={(e) => {
                  const raw = e.target.value;
                  setTargetInput(raw);
                  const parsed = Number(raw);
                  if (
                    raw.trim() !== "" &&
                    Number.isInteger(parsed) &&
                    parsed >= MIN_DAILY_WELLNESS_GOAL &&
                    parsed <= MAX_DAILY_WELLNESS_GOAL
                  ) {
                    onUpdateGoal(parsed, normalizeDailyWellnessGoalFocus(focusInput));
                    setJustSaved(true);
                  }
                }}
                onBlur={() => commitGoalChange(targetInput, focusInput)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitGoalChange(targetInput, focusInput);
                    (e.currentTarget as HTMLInputElement).blur();
                  }
                }}
                className="w-10 h-6 bg-transparent text-center text-xs font-mono font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />

              <button
                type="button"
                onClick={() => handleStepGoal(1)}
                disabled={previewTarget >= MAX_DAILY_WELLNESS_GOAL}
                aria-label="Increase daily wellness goal"
                data-testid="daily-wellness-goal-increment"
                className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-white dark:hover:bg-neutral-800 disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            <span className="text-[11px] text-neutral-400 dark:text-neutral-500 whitespace-nowrap">
              {previewTarget === 1 ? "entry / day" : "entries / day"}
            </span>
          </div>
        </div>

        <div>
          <label htmlFor="daily-wellness-goal-focus-input" className="sr-only">
            Daily Wellness Goal intention
          </label>
          <input
            id="daily-wellness-goal-focus-input"
            data-testid="daily-wellness-goal-focus-input"
            type="text"
            maxLength={MAX_DAILY_WELLNESS_GOAL_FOCUS_LENGTH}
            value={focusInput}
            aria-label="Daily Wellness Goal intention"
            placeholder="Set daily wellness focus (e.g. Gratitude & calm)..."
            onChange={(e) => {
              const nextFocus = e.target.value;
              setFocusInput(nextFocus);
            }}
            onBlur={() => commitGoalChange(targetInput, focusInput)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitGoalChange(targetInput, focusInput);
                (e.currentTarget as HTMLInputElement).blur();
              }
            }}
            className="w-full h-8 px-2.5 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200/70 dark:border-neutral-800 text-[11px] text-neutral-700 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/15 transition-colors"
          />
        </div>
      </div>
    </section>
  );
}
