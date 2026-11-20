import React from "react";
import { CustomThemeConfig } from "../../types";
import { buildThemeCssVariables, getContrastRatio, resolveEffectivePalette } from "../../themeSystem";
import { BookOpen, Calendar, Check, Layout, Sparkles, TrendingUp, AlertTriangle } from "lucide-react";

interface ThemeLivePreviewProps {
  draftConfig: CustomThemeConfig;
  resolvedDraftMode: "light" | "dark";
}

export default function ThemeLivePreview({
  draftConfig,
  resolvedDraftMode,
}: ThemeLivePreviewProps) {
  const cssVars = buildThemeCssVariables(draftConfig, resolvedDraftMode);
  const palette = resolveEffectivePalette(draftConfig, resolvedDraftMode);
  const contrastSurface = getContrastRatio(palette.text, palette.surface);
  const contrastBg = getContrastRatio(palette.text, palette.background);
  const minContrast = Math.min(contrastSurface, contrastBg);
  const hasGoodContrast = minContrast >= 4.5;

  const miniDays = [
    { day: "M", num: 9, mood: "high" },
    { day: "T", num: 10, mood: "mid" },
    { day: "W", num: 11, mood: "high" },
    { day: "T", num: 12, mood: "high" },
    { day: "F", num: 13, mood: "low" },
    { day: "S", num: 14, mood: "high", active: true },
    { day: "S", num: 15, mood: "none" },
  ];

  return (
    <div className="space-y-3">
      {/* Contrast Readability Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
            Live Theme & Typography Preview
          </span>
          <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
            {draftConfig.typography.headingFont} / {draftConfig.typography.bodyFont} · {draftConfig.typography.fontSizePx}px
          </span>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono border ${
            hasGoodContrast
              ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300"
              : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300"
          }`}
          title="WCAG text readability contrast ratio against background and card surfaces"
        >
          {hasGoodContrast ? (
            <Check className="w-3 h-3 shrink-0" />
          ) : (
            <AlertTriangle className="w-3 h-3 shrink-0" />
          )}
          <span className="tabular-nums">
            Contrast {minContrast.toFixed(1)}:1 {hasGoodContrast ? "(Accessible)" : "(Low Contrast)"}
          </span>
        </div>
      </div>

      {/* Interactive Scoped Preview Canvas */}
      <div
        data-theme-preview="true"
        data-testid="theme-live-preview"
        style={{
          ...(cssVars as React.CSSProperties),
          backgroundColor: "var(--theme-bg)",
          color: "var(--theme-text)",
          borderColor: "var(--theme-border)",
          fontFamily: "var(--font-body)",
          letterSpacing: "var(--letter-spacing-base)",
          lineHeight: "var(--line-height-base)",
        }}
        className="rounded-3xl border overflow-hidden shadow-md transition-all duration-300"
      >
        {/* 1. Preview Navigation Bar */}
        <div
          style={{
            backgroundColor: "var(--theme-surface-glass)",
            borderColor: "var(--theme-border)",
          }}
          className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <span
              style={{
                backgroundColor: "var(--theme-primary)",
                color: "var(--theme-primary-contrast)",
              }}
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </span>
            <span
              style={{ fontFamily: "var(--font-heading)" }}
              className="text-xs font-bold tracking-tight"
            >
              Synergistic Journal
            </span>
          </div>

          <div
            style={{
              backgroundColor: "var(--theme-surface-muted)",
              borderColor: "var(--theme-border)",
            }}
            className="flex items-center gap-1 p-1 rounded-xl border text-[11px]"
          >
            <span
              style={{
                backgroundColor: "var(--theme-surface)",
                color: "var(--theme-text)",
                borderColor: "var(--theme-border)",
              }}
              className="px-2.5 py-1 rounded-lg font-semibold border shadow-2xs inline-flex items-center gap-1"
            >
              <BookOpen className="w-3 h-3" style={{ color: "var(--theme-primary)" }} />
              <span>Workspace</span>
            </span>
            <span
              style={{ color: "var(--theme-text-muted)" }}
              className="px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1"
            >
              <Layout className="w-3 h-3" />
              <span>Dashboard</span>
            </span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            style={{
              backgroundColor: "var(--theme-primary)",
              color: "var(--theme-primary-contrast)",
            }}
            className="px-3 py-1 rounded-xl text-[11px] font-semibold cursor-default whitespace-nowrap"
          >
            New Entry
          </button>
        </div>

        {/* Preview Content Grid */}
        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 text-left">
          {/* Left Column: Journal Entry Card + Typography Showcase */}
          <div className="md:col-span-7 space-y-4">
            {/* 2. Preview Journal Entry Card */}
            <div
              style={{
                backgroundColor: "var(--theme-surface)",
                borderColor: "var(--theme-border)",
                boxShadow: "var(--theme-shadow)",
              }}
              className="rounded-2xl border p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px]">
                  <span
                    style={{
                      backgroundColor: "var(--theme-primary-soft)",
                      color: "var(--theme-primary)",
                    }}
                    className="px-2 py-0.5 rounded-full font-semibold"
                  >
                    Dream Log
                  </span>
                  <span style={{ color: "var(--theme-text-muted)" }}>
                    12m ago · Morning Recall
                  </span>
                </div>
                <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--theme-accent)" }} />
              </div>

              <h4
                style={{ fontFamily: "var(--font-heading)" }}
                className="text-base font-bold leading-snug"
              >
                Quiet Clarity Beneath Open Skies
              </h4>

              <p
                className="theme-preview-body"
                style={{
                  color: "var(--theme-text)",
                  fontSize: `${Math.max(12, draftConfig.typography.fontSizePx - 1)}px`,
                  lineHeight: draftConfig.typography.lineHeight,
                  letterSpacing: "var(--letter-spacing-base)",
                }}
              >
                Woke feeling grounded and unhurried. Noticing how consistent morning stillness shapes decision clarity throughout the afternoon.
              </p>

              {/* Clickable Mood Tag Chips */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span
                  style={{
                    backgroundColor: "var(--theme-primary)",
                    color: "var(--theme-primary-contrast)",
                  }}
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold inline-flex items-center gap-1"
                >
                  <Check className="w-2.5 h-2.5" />
                  <span>#clarity</span>
                </span>
                {["#calm", "#grounded"].map((tag) => (
                  <span
                    key={tag}
                    style={{
                      backgroundColor: "var(--theme-surface-muted)",
                      borderColor: "var(--theme-border)",
                      color: "var(--theme-text-muted)",
                    }}
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-mono border"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* 3. Preview Interactive Controls Bar */}
            <div
              style={{
                backgroundColor: "var(--theme-surface)",
                borderColor: "var(--theme-border)",
              }}
              className="rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2">
                <span
                  style={{
                    backgroundColor: "var(--theme-primary)",
                    color: "var(--theme-primary-contrast)",
                  }}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-semibold"
                >
                  Save Reflection
                </span>
                <span
                  style={{
                    backgroundColor: "var(--theme-accent-soft)",
                    color: "var(--theme-accent)",
                    borderColor: "var(--theme-primary-border)",
                  }}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-semibold border"
                >
                  Suggest Tags
                </span>
              </div>
              <span
                style={{ color: "var(--theme-text-muted)" }}
                className="text-[11px] font-mono tabular-nums"
              >
                LH {draftConfig.typography.lineHeight.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Right Column: Dashboard Mood Trend + Calendar Widget */}
          <div className="md:col-span-5 space-y-4">
            {/* 4. Mini Dashboard Mood Trend */}
            <div
              style={{
                backgroundColor: "var(--theme-surface)",
                borderColor: "var(--theme-border)",
                boxShadow: "var(--theme-shadow)",
              }}
              className="rounded-2xl border p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" style={{ color: "var(--theme-primary)" }} />
                  <h4
                    style={{ fontFamily: "var(--font-heading)" }}
                    className="text-xs font-bold"
                  >
                    Mood Trends
                  </h4>
                </div>
                <span
                  style={{ color: "var(--theme-accent)" }}
                  className="text-xs font-mono font-bold tabular-nums"
                >
                  8.4 / 10
                </span>
              </div>

              <svg viewBox="0 0 200 54" className="w-full h-12 overflow-visible">
                <defs>
                  <linearGradient id="previewMoodGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={palette.primary} stopOpacity="0.28" />
                    <stop offset="100%" stopColor={palette.primary} stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <path
                  d="M 4 38 C 32 34, 48 18, 74 22 C 102 26, 120 12, 148 16 C 168 19, 184 8, 196 10 L 196 50 L 4 50 Z"
                  fill="url(#previewMoodGrad)"
                />
                <path
                  d="M 4 38 C 32 34, 48 18, 74 22 C 102 26, 120 12, 148 16 C 168 19, 184 8, 196 10"
                  fill="none"
                  stroke={palette.primary}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <circle cx="74" cy="22" r="3" fill={palette.accent} />
                <circle cx="148" cy="16" r="3" fill={palette.accent} />
                <circle cx="196" cy="10" r="3.5" fill={palette.primary} />
              </svg>
            </div>

            {/* 5. Mini Calendar & Mood Tracking Strip */}
            <div
              style={{
                backgroundColor: "var(--theme-surface)",
                borderColor: "var(--theme-border)",
              }}
              className="rounded-2xl border p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span
                  style={{ fontFamily: "var(--font-heading)" }}
                  className="font-bold inline-flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5" style={{ color: "var(--theme-accent)" }} />
                  <span>November 2026</span>
                </span>
                <span style={{ color: "var(--theme-text-muted)" }} className="text-[10px] font-mono">
                  Streak 6d
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {miniDays.map((item, i) => (
                  <div
                    key={i}
                    style={
                      item.active
                        ? {
                            backgroundColor: "var(--theme-primary)",
                            color: "var(--theme-primary-contrast)",
                          }
                        : {
                            backgroundColor: "var(--theme-surface-muted)",
                            color: "var(--theme-text)",
                          }
                    }
                    className="rounded-lg py-1.5 px-1 flex flex-col items-center gap-1"
                  >
                    <span className="text-[9px] opacity-75">{item.day}</span>
                    <span className="text-[11px] font-mono font-bold tabular-nums">
                      {item.num}
                    </span>
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{
                        backgroundColor:
                          item.mood === "none"
                            ? "transparent"
                            : item.active
                              ? "var(--theme-primary-contrast)"
                              : item.mood === "high"
                                ? palette.primary
                                : palette.accent,
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
