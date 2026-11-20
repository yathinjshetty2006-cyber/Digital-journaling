import React, { useState, useEffect, useMemo } from "react";
import {
  AppSettings,
  BackgroundAmbiance,
  CustomThemeConfig,
  DEFAULT_THEME_CONFIG,
  FontFamilyChoice,
  SavedCustomTheme,
  TextSpacingChoice,
  ThemeColorPalette,
  ThemePresetId,
} from "../../types";
import {
  FONT_FAMILY_OPTIONS,
  THEME_PRESETS,
  TYPOGRAPHY_PRESETS,
  detectTypographyPreset,
  getFontCssStack,
  getPresetPaletteForMode,
  isValidHexColor,
  normalizeHexColor,
} from "../../themeSystem";
import ThemeLivePreview from "./ThemeLivePreview";
import {
  BookmarkPlus,
  Check,
  CircleDot,
  FileText,
  Grid,
  Layers,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Type as TypeIcon,
} from "lucide-react";

interface AppearanceBackgroundSectionProps {
  settings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  currentTheme: "light" | "dark";
  onToggleTheme: () => void;
}

const AMBIANCE_PRESETS: {
  id: BackgroundAmbiance;
  title: string;
  desc: string;
  icon: any;
  previewClass: string;
}[] = [
  {
    id: "aurora",
    title: "Ambient Aurora",
    desc: "Fluid radial mesh with soft atmospheric diffusion",
    icon: Sparkles,
    previewClass: "from-emerald-500/30 via-purple-500/20 to-teal-500/20",
  },
  {
    id: "technical-grid",
    title: "Technical Grid",
    desc: "Engineering coordinate grid with subtle precision crosshairs",
    icon: Grid,
    previewClass:
      "bg-[linear-gradient(to_right,#10b98120_1px,transparent_1px),linear-gradient(to_bottom,#10b98120_1px,transparent_1px)] bg-[size:14px_14px]",
  },
  {
    id: "dot-matrix",
    title: "Dot Matrix",
    desc: "Swiss typography dot matrix for an orderly architectural look",
    icon: CircleDot,
    previewClass: "bg-[radial-gradient(#10b98140_1px,transparent_1px)] bg-[size:12px_12px]",
  },
  {
    id: "parchment",
    title: "Warm Parchment",
    desc: "Subtle tactile paper warmth designed for prolonged reflective writing",
    icon: FileText,
    previewClass:
      "from-amber-200/40 via-amber-100/30 to-amber-300/30 dark:from-amber-950/30 dark:to-stone-900",
  },
  {
    id: "cosmic",
    title: "Cosmic Starfield",
    desc: "Deep nocturnal celestial canvas tailored for dream and subconscious recall",
    icon: Moon,
    previewClass: "from-indigo-950/60 via-purple-900/30 to-black/80",
  },
  {
    id: "minimal",
    title: "Minimalist Slate",
    desc: "Zero-distraction flat surface with pure typographic focus",
    icon: Layers,
    previewClass: "bg-neutral-100 dark:bg-neutral-900",
  },
];

const COLOR_FIELD_CONFIG: {
  key: keyof ThemeColorPalette;
  label: string;
  hint: string;
}[] = [
  { key: "primary", label: "Primary Colour", hint: "Main buttons, active tabs, focus accents" },
  { key: "accent", label: "Accent Colour", hint: "Icons, links, chart highlights" },
  { key: "background", label: "Background Colour", hint: "Main workspace canvas" },
  { key: "surface", label: "Card & Surface Colour", hint: "Cards, modals, navigation bar" },
  { key: "text", label: "Primary Text Colour", hint: "Headings and journal entry prose" },
  { key: "mutedText", label: "Secondary Text Colour", hint: "Timestamps and metadata labels" },
];

export default function AppearanceBackgroundSection({
  settings,
  onUpdateSetting,
}: AppearanceBackgroundSectionProps) {
  const [draftConfig, setDraftConfig] = useState<CustomThemeConfig>(
    () => settings.themeConfig || DEFAULT_THEME_CONFIG
  );
  const [draftMode, setDraftMode] = useState<"light" | "dark" | "system">(
    () => settings.theme || "dark"
  );
  const [hexInputs, setHexInputs] = useState<Record<keyof ThemeColorPalette, string>>(
    () => (settings.themeConfig || DEFAULT_THEME_CONFIG).colors
  );
  const [customThemeName, setCustomThemeName] = useState("");
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Sync draft when persisted settings reset externally
  useEffect(() => {
    setDraftConfig(settings.themeConfig || DEFAULT_THEME_CONFIG);
    setDraftMode(settings.theme || "dark");
    setHexInputs((settings.themeConfig || DEFAULT_THEME_CONFIG).colors);
  }, [settings.themeConfig, settings.theme]);

  const resolvedDraftMode: "light" | "dark" = useMemo(() => {
    if (draftMode === "system") {
      if (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        return "dark";
      }
      return "light";
    }
    return draftMode;
  }, [draftMode]);

  const hasUnappliedChanges = useMemo(() => {
    return (
      JSON.stringify(draftConfig) !== JSON.stringify(settings.themeConfig) ||
      draftMode !== settings.theme
    );
  }, [draftConfig, draftMode, settings.themeConfig, settings.theme]);

  const showToast = (msg: string) => {
    setActionFeedback(msg);
    window.setTimeout(() => setActionFeedback(null), 2600);
  };

  const handleSelectColorMode = (mode: "light" | "dark" | "system") => {
    setDraftMode(mode);
    const resolved: "light" | "dark" =
      mode === "system"
        ? typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : mode;

    if (draftConfig.presetId !== "custom") {
      const nextPalette = getPresetPaletteForMode(draftConfig.presetId, resolved);
      setDraftConfig((prev) => ({ ...prev, colors: nextPalette }));
      setHexInputs(nextPalette);
    }
  };

  const handleSelectPreset = (presetId: Exclude<ThemePresetId, "custom">) => {
    const preset = THEME_PRESETS.find((p) => p.id === presetId);
    const nextMode = preset?.recommendedMode || draftMode;
    const resolvedNext: "light" | "dark" =
      nextMode === "system" ? resolvedDraftMode : nextMode;
    const palette = getPresetPaletteForMode(presetId, resolvedNext);
    setDraftMode(nextMode);
    setDraftConfig((prev) => ({
      ...prev,
      presetId,
      colors: palette,
    }));
    setHexInputs(palette);
  };

  const handleSelectCustomMode = () => {
    setDraftConfig((prev) => ({
      ...prev,
      presetId: "custom",
    }));
  };

  const handleColorChange = (key: keyof ThemeColorPalette, rawValue: string) => {
    setHexInputs((prev) => ({ ...prev, [key]: rawValue }));
    if (isValidHexColor(rawValue)) {
      const normalized = normalizeHexColor(rawValue);
      setDraftConfig((prev) => ({
        ...prev,
        presetId: "custom",
        colors: {
          ...prev.colors,
          [key]: normalized,
        },
      }));
    }
  };

  const handleSelectTypographyPreset = (presetId: (typeof TYPOGRAPHY_PRESETS)[number]["id"]) => {
    const found = TYPOGRAPHY_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setDraftConfig((prev) => ({
      ...prev,
      typography: {
        ...prev.typography,
        presetId: found.id,
        headingFont: found.headingFont,
        bodyFont: found.bodyFont,
      },
    }));
  };

  const handleUpdateFont = (role: "headingFont" | "bodyFont", font: FontFamilyChoice) => {
    setDraftConfig((prev) => {
      const nextHeading = role === "headingFont" ? font : prev.typography.headingFont;
      const nextBody = role === "bodyFont" ? font : prev.typography.bodyFont;
      return {
        ...prev,
        typography: {
          ...prev.typography,
          headingFont: nextHeading,
          bodyFont: nextBody,
          presetId: detectTypographyPreset(nextHeading, nextBody),
        },
      };
    });
  };

  const handleApplyTheme = () => {
    onUpdateSetting("theme", draftMode);
    onUpdateSetting("themeConfig", draftConfig);
    showToast("Theme & typography applied across the entire app");
  };

  const handleResetToDefault = () => {
    setDraftMode("dark");
    setDraftConfig(DEFAULT_THEME_CONFIG);
    setHexInputs(DEFAULT_THEME_CONFIG.colors);
    onUpdateSetting("theme", "dark");
    onUpdateSetting("themeConfig", DEFAULT_THEME_CONFIG);
    showToast("Restored default theme and typography");
  };

  const handleSaveCustomTheme = () => {
    const trimmedName =
      customThemeName.trim() ||
      `Custom ${draftConfig.presetId === "custom" ? "Palette" : draftConfig.presetId} (${draftConfig.typography.headingFont})`;

    const savedItem: SavedCustomTheme = {
      id: crypto.randomUUID(),
      name: trimmedName,
      mode: draftMode,
      config: {
        ...draftConfig,
        colors: { ...draftConfig.colors },
        typography: { ...draftConfig.typography },
      },
      createdAt: new Date().toISOString(),
    };

    const nextSaved = [savedItem, ...(settings.savedCustomThemes || [])].slice(0, 12);
    onUpdateSetting("savedCustomThemes", nextSaved);
    onUpdateSetting("theme", draftMode);
    onUpdateSetting("themeConfig", draftConfig);
    setCustomThemeName("");
    showToast(`Saved "${trimmedName}" and applied theme`);
  };

  const handleLoadSavedTheme = (saved: SavedCustomTheme) => {
    setDraftMode(saved.mode);
    setDraftConfig(saved.config);
    setHexInputs(saved.config.colors);
    onUpdateSetting("theme", saved.mode);
    onUpdateSetting("themeConfig", saved.config);
    showToast(`Applied saved theme "${saved.name}"`);
  };

  const handleDeleteSavedTheme = (id: string) => {
    const nextSaved = (settings.savedCustomThemes || []).filter((t) => t.id !== id);
    onUpdateSetting("savedCustomThemes", nextSaved);
  };

  return (
    <div className="space-y-8 text-left">
      {/* 1. Light / Dark / System Mode + Ready-Made Colour Themes */}
      <section className="bg-white dark:bg-[#0E1017] p-5 sm:p-6 rounded-3xl border border-gray-150 dark:border-neutral-800/70 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 dark:border-neutral-800/80 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-emerald-500" />
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                Colour Themes & Display Mode
              </h3>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Choose a curated colour palette or craft your own custom colours below.
            </p>
          </div>

          {/* 3-Way Light / Dark / System Mode Selector */}
          <div
            role="group"
            aria-label="Color display mode"
            className="inline-flex items-center p-1 rounded-xl bg-gray-100 dark:bg-neutral-900 border border-gray-200/80 dark:border-neutral-800 text-xs shrink-0"
          >
            {[
              { id: "light" as const, label: "Light", Icon: Sun },
              { id: "dark" as const, label: "Dark", Icon: Moon },
              { id: "system" as const, label: "System", Icon: Monitor },
            ].map(({ id, label, Icon }) => {
              const active = draftMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`mode-option-${id}`}
                  onClick={() => handleSelectColorMode(id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-white dark:bg-[#121620] text-neutral-900 dark:text-white shadow-xs"
                      : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Ready-Made Theme Presets Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {THEME_PRESETS.map((preset) => {
            const isSelected = draftConfig.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`theme-preset-${preset.id}`}
                onClick={() => handleSelectPreset(preset.id)}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                  isSelected
                    ? "bg-white dark:bg-[#121620] border-emerald-500 ring-2 ring-emerald-500/30 shadow-sm"
                    : "bg-gray-50/50 dark:bg-neutral-900/50 border-gray-200/70 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                    {preset.name}
                  </span>
                  <div className="flex items-center gap-1">
                    {preset.swatches.map((swatch, idx) => (
                      <span
                        key={idx}
                        className="w-3.5 h-3.5 rounded-full border border-black/15 dark:border-white/20"
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug">
                  {preset.tagline}
                </p>
              </button>
            );
          })}

          {/* Custom Theme Card */}
          <button
            type="button"
            data-testid="theme-preset-custom"
            onClick={handleSelectCustomMode}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
              draftConfig.presetId === "custom"
                ? "bg-white dark:bg-[#121620] border-emerald-500 ring-2 ring-emerald-500/30 shadow-sm"
                : "bg-gray-50/50 dark:bg-neutral-900/50 border-dashed border-gray-300 dark:border-neutral-700 hover:border-emerald-400"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                Custom Theme
              </span>
              <Sliders className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug">
              Define exact HEX values with live contrast verification.
            </p>
          </button>
        </div>

        {/* Custom Color Pickers & HEX Inputs */}
        <div className="pt-4 border-t border-gray-100 dark:border-neutral-800/80 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
              Custom Colour Fine-Tuning (Pickers & HEX)
            </h4>
            <span className="text-[11px] font-mono text-neutral-400">
              Active Palette: {draftConfig.presetId}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {COLOR_FIELD_CONFIG.map(({ key, label, hint }) => {
              const currentColor = draftConfig.colors[key];
              const inputValue = hexInputs[key] ?? currentColor;
              const valid = isValidHexColor(inputValue);

              return (
                <div
                  key={key}
                  className="p-3 rounded-2xl bg-gray-50/80 dark:bg-neutral-900/70 border border-gray-200/70 dark:border-neutral-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`color-hex-${key}`}
                      className="text-xs font-semibold text-neutral-800 dark:text-neutral-200"
                    >
                      {label}
                    </label>
                    <input
                      type="color"
                      aria-label={`${label} picker`}
                      value={normalizeHexColor(currentColor)}
                      onChange={(e) => handleColorChange(key, e.target.value)}
                      className="w-7 h-7 rounded-lg border border-gray-300 dark:border-neutral-700 cursor-pointer bg-transparent p-0.5"
                    />
                  </div>
                  <input
                    id={`color-hex-${key}`}
                    data-testid={`color-hex-input-${key}`}
                    type="text"
                    value={inputValue}
                    onChange={(e) => handleColorChange(key, e.target.value)}
                    placeholder="#059669"
                    className={`w-full h-8 px-2.5 rounded-xl text-xs font-mono uppercase bg-white dark:bg-[#0B0D13] border focus:outline-none ${
                      valid
                        ? "border-gray-200 dark:border-neutral-800 focus:border-emerald-500"
                        : "border-rose-400 focus:border-rose-500 text-rose-600"
                    }`}
                  />
                  <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block leading-tight">
                    {hint}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Saved Custom Themes Drawer (if user saved custom themes) */}
        {(settings.savedCustomThemes || []).length > 0 && (
          <div className="pt-4 border-t border-gray-100 dark:border-neutral-800/80 space-y-2.5">
            <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
              Saved Custom Themes
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {settings.savedCustomThemes.map((saved) => (
                <div
                  key={saved.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-gray-50/80 dark:bg-neutral-900 border border-gray-200/70 dark:border-neutral-800"
                >
                  <button
                    type="button"
                    onClick={() => handleLoadSavedTheme(saved)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="flex items-center -space-x-1 shrink-0">
                      <span
                        className="w-4 h-4 rounded-full border border-white dark:border-neutral-900"
                        style={{ backgroundColor: saved.config.colors.primary }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-white dark:border-neutral-900"
                        style={{ backgroundColor: saved.config.colors.accent }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-black/10"
                        style={{ backgroundColor: saved.config.colors.background }}
                      />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block truncate">
                        {saved.name}
                      </span>
                      <span className="text-[10px] font-mono text-neutral-400 block truncate">
                        {saved.config.typography.headingFont} / {saved.config.typography.bodyFont} · {saved.mode}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSavedTheme(saved.id)}
                    aria-label={`Delete saved theme ${saved.name}`}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-500 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. Custom Typography System */}
      <section className="bg-white dark:bg-[#0E1017] p-5 sm:p-6 rounded-3xl border border-gray-150 dark:border-neutral-800/70 shadow-xs space-y-6">
        <div className="border-b border-gray-100 dark:border-neutral-800/80 pb-4">
          <div className="flex items-center gap-2">
            <TypeIcon className="w-4 h-4 text-emerald-500" />
            <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
              Custom Typography System
            </h3>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Pair expressive heading fonts with comfortable long-form body typography, sizing, and line rhythm.
          </p>
        </div>

        {/* 5 Typography Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {TYPOGRAPHY_PRESETS.map((preset) => {
            const isSelected = draftConfig.typography.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`typography-preset-${preset.id}`}
                onClick={() => handleSelectTypographyPreset(preset.id)}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1.5 ${
                  isSelected
                    ? "bg-white dark:bg-[#121620] border-emerald-500 ring-2 ring-emerald-500/30 shadow-sm"
                    : "bg-gray-50/50 dark:bg-neutral-900/50 border-gray-200/70 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                    {preset.name}
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                </div>
                <div className="py-1 text-sm text-neutral-800 dark:text-neutral-200">
                  <span
                    className="font-bold block leading-tight"
                    style={{ fontFamily: getFontCssStack(preset.headingFont) }}
                  >
                    {preset.headingFont} Heading
                  </span>
                  <span
                    className="text-xs text-neutral-500 dark:text-neutral-400 block mt-0.5"
                    style={{ fontFamily: getFontCssStack(preset.bodyFont) }}
                  >
                    {preset.bodyFont} body prose
                  </span>
                </div>
                <p className="text-[10px] text-neutral-400 leading-snug">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Fine-Grained Heading/Body Font, Size, Spacing, and Line Height Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100 dark:border-neutral-800/80">
          {/* Heading Font */}
          <div className="space-y-1.5">
            <label
              htmlFor="heading-font-select"
              className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block"
            >
              Heading Font
            </label>
            <select
              id="heading-font-select"
              value={draftConfig.typography.headingFont}
              onChange={(e) => handleUpdateFont("headingFont", e.target.value as FontFamilyChoice)}
              className="w-full h-10 px-3 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs font-medium text-neutral-800 dark:text-neutral-100 focus:outline-none focus:border-emerald-500"
            >
              {FONT_FAMILY_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} ({f.category})
                </option>
              ))}
            </select>
          </div>

          {/* Body Font */}
          <div className="space-y-1.5">
            <label
              htmlFor="body-font-select"
              className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block"
            >
              Body Font
            </label>
            <select
              id="body-font-select"
              value={draftConfig.typography.bodyFont}
              onChange={(e) => handleUpdateFont("bodyFont", e.target.value as FontFamilyChoice)}
              className="w-full h-10 px-3 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs font-medium text-neutral-800 dark:text-neutral-100 focus:outline-none focus:border-emerald-500"
            >
              {FONT_FAMILY_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} ({f.category})
                </option>
              ))}
            </select>
          </div>

          {/* Font Size Slider */}
          <div className="space-y-1.5 p-3.5 rounded-2xl bg-gray-50/70 dark:bg-neutral-900/60 border border-gray-200/60 dark:border-neutral-800">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                Base Font Size
              </span>
              <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                {draftConfig.typography.fontSizePx}px
              </span>
            </div>
            <input
              type="range"
              min="13"
              max="18"
              step="1"
              aria-label="Base font size in pixels"
              value={draftConfig.typography.fontSizePx}
              onChange={(e) =>
                setDraftConfig((prev) => ({
                  ...prev,
                  typography: { ...prev.typography, fontSizePx: Number(e.target.value) },
                }))
              }
              className="w-full accent-emerald-500 cursor-pointer h-1.5 bg-gray-200 dark:bg-neutral-800 rounded-lg"
            />
            <div className="flex justify-between text-[10px] text-neutral-400 font-mono">
              <span>13px Compact</span>
              <span>15px Default</span>
              <span>18px Large</span>
            </div>
          </div>

          {/* Line Height Slider */}
          <div className="space-y-1.5 p-3.5 rounded-2xl bg-gray-50/70 dark:bg-neutral-900/60 border border-gray-200/60 dark:border-neutral-800">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                Reading Line Height
              </span>
              <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                {draftConfig.typography.lineHeight.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="1.4"
              max="1.9"
              step="0.05"
              aria-label="Reading line height"
              value={draftConfig.typography.lineHeight}
              onChange={(e) =>
                setDraftConfig((prev) => ({
                  ...prev,
                  typography: { ...prev.typography, lineHeight: Number(e.target.value) },
                }))
              }
              className="w-full accent-emerald-500 cursor-pointer h-1.5 bg-gray-200 dark:bg-neutral-800 rounded-lg"
            />
            <div className="flex justify-between text-[10px] text-neutral-400 font-mono">
              <span>1.40 Snug</span>
              <span>1.65 Balanced</span>
              <span>1.90 Airy</span>
            </div>
          </div>
        </div>

        {/* Text Spacing Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div>
            <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
              Letter & Text Spacing
            </span>
            <span className="text-[11px] text-neutral-400 block">
              Fine-tune character breathing room for long journal entries.
            </span>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-gray-100 dark:bg-neutral-900 border border-gray-200/70 dark:border-neutral-800 text-xs shrink-0">
            {(["tight", "normal", "relaxed", "wide"] as TextSpacingChoice[]).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() =>
                  setDraftConfig((prev) => ({
                    ...prev,
                    typography: { ...prev.typography, textSpacing: sp },
                  }))
                }
                className={`px-3 py-1 rounded-lg capitalize font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  draftConfig.typography.textSpacing === sp
                    ? "bg-white dark:bg-[#121620] text-neutral-900 dark:text-white shadow-xs font-semibold"
                    : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                }`}
              >
                {sp}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Live Customisation Preview & Apply / Reset / Save Actions */}
      <section className="bg-white dark:bg-[#0E1017] p-5 sm:p-6 rounded-3xl border border-gray-150 dark:border-neutral-800/70 shadow-xs space-y-5">
        <ThemeLivePreview draftConfig={draftConfig} resolvedDraftMode={resolvedDraftMode} />

        {/* Save Custom Theme Name + Primary Action Controls */}
        <div className="pt-4 border-t border-gray-100 dark:border-neutral-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1">
            <input
              type="text"
              value={customThemeName}
              onChange={(e) => setCustomThemeName(e.target.value)}
              placeholder="Name your custom theme (optional)..."
              aria-label="Custom theme name"
              className="flex-1 h-10 px-3.5 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              data-testid="save-custom-theme-btn"
              onClick={handleSaveCustomTheme}
              className="h-10 px-4 rounded-xl text-xs font-semibold border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>Save Custom Theme</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="reset-theme-btn"
              onClick={handleResetToDefault}
              className="h-10 px-4 rounded-xl text-xs font-semibold border border-gray-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Default</span>
            </button>

            <button
              type="button"
              data-testid="apply-theme-btn"
              onClick={handleApplyTheme}
              className="h-10 px-5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{hasUnappliedChanges ? "Apply Theme" : "Theme Active"}</span>
            </button>
          </div>
        </div>

        {actionFeedback && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{actionFeedback}</span>
          </div>
        )}
      </section>

      {/* 4. Background Ambiance Engine & Workspace Density (Existing Settings Preserved) */}
      <section className="space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-500" />
            <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
              Background Ambiance Engine
            </h3>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Select the ambient canvas texture that renders continuously behind all views.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {AMBIANCE_PRESETS.map((preset) => {
            const isSelected = settings.backgroundAmbiance === preset.id;
            const Icon = preset.icon;

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onUpdateSetting("backgroundAmbiance", preset.id)}
                className={`relative p-3.5 rounded-2xl border text-left transition-all cursor-pointer group flex flex-col justify-between h-32 overflow-hidden ${
                  isSelected
                    ? "bg-white dark:bg-[#121620] border-emerald-500 ring-2 ring-emerald-500/30 shadow-md"
                    : "bg-white dark:bg-[#0E1017] border-gray-150 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center transition-colors ${
                      isSelected
                        ? "bg-emerald-500 text-white shadow-xs"
                        : "bg-gray-100 dark:bg-neutral-850 text-neutral-600 dark:text-neutral-300"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  {isSelected && (
                    <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      Active
                    </span>
                  )}
                </div>

                <div
                  className={`w-full h-6 rounded-lg border border-gray-100 dark:border-neutral-800/80 bg-gradient-to-r ${preset.previewClass} my-1 overflow-hidden opacity-80`}
                />

                <div>
                  <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                    {preset.title}
                  </h4>
                  <p className="text-[10px] text-neutral-400 dark:text-neutral-500 leading-tight mt-0.5 line-clamp-1">
                    {preset.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-5 items-center">
          {/* Opacity Slider */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                Background Opacity
              </span>
              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-bold">
                {settings.backgroundIntensity}%
              </span>
            </div>
            <input
              type="range"
              min="20"
              max="100"
              step="5"
              value={settings.backgroundIntensity}
              onChange={(e) => onUpdateSetting("backgroundIntensity", Number(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer h-1.5 bg-gray-200 dark:bg-neutral-800 rounded-lg"
            />
          </div>

          {/* Animation Toggle */}
          <div className="flex items-center justify-between p-3 rounded-2xl bg-gray-50/70 dark:bg-neutral-900 border border-gray-100 dark:border-neutral-800">
            <div>
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Fluid Drift
              </span>
              <span className="text-[10px] text-neutral-400 block">
                Gentle backdrop pulse
              </span>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSetting("backgroundAnimation", !settings.backgroundAnimation)}
              className={`w-11 h-6 rounded-full transition-colors p-1 cursor-pointer relative shrink-0 ${
                settings.backgroundAnimation
                  ? "bg-emerald-600"
                  : "bg-neutral-300 dark:bg-neutral-700"
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform ${
                  settings.backgroundAnimation ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Content Density */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
              Density
            </span>
            <div className="flex items-center p-0.5 rounded-lg bg-gray-100 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-[10px]">
              {(["comfortable", "compact"] as const).map((density) => (
                <button
                  key={density}
                  type="button"
                  onClick={() => onUpdateSetting("contentDensity", density)}
                  className={`px-2.5 py-1 rounded-md capitalize font-semibold transition-all cursor-pointer ${
                    settings.contentDensity === density
                      ? "bg-white dark:bg-[#121620] text-neutral-900 dark:text-white shadow-xs"
                      : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                  }`}
                >
                  {density}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
