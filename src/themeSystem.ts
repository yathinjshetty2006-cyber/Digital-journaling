import {
  CustomThemeConfig,
  CustomTypographyConfig,
  DEFAULT_THEME_CONFIG,
  FontFamilyChoice,
  TextSpacingChoice,
  ThemeColorPalette,
  ThemePresetId,
  TypographyPresetId,
} from "./types";

export interface ThemePresetDefinition {
  id: Exclude<ThemePresetId, "custom">;
  name: string;
  tagline: string;
  recommendedMode: "light" | "dark";
  light: ThemeColorPalette;
  dark: ThemeColorPalette;
  swatches: [string, string, string];
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: "default-emerald",
    name: "Synergistic Emerald",
    tagline: "Crisp slate & sanctuary emerald (Default)",
    recommendedMode: "dark",
    light: {
      primary: "#059669",
      accent: "#10B981",
      background: "#F8FAFC",
      surface: "#FFFFFF",
      text: "#1E293B",
      mutedText: "#64748B",
    },
    dark: {
      primary: "#10B981",
      accent: "#34D399",
      background: "#07090D",
      surface: "#0E1017",
      text: "#F1F5F9",
      mutedText: "#94A3B8",
    },
    swatches: ["#059669", "#F8FAFC", "#0E1017"],
  },
  {
    id: "nature-green",
    name: "Nature Green",
    tagline: "Sage green, soft cream, and earthy tones",
    recommendedMode: "light",
    light: {
      primary: "#4D7C5D",
      accent: "#7C9A6D",
      background: "#F7F5EE",
      surface: "#FFFDF8",
      text: "#233027",
      mutedText: "#5F6F62",
    },
    dark: {
      primary: "#6BA37C",
      accent: "#9BB88C",
      background: "#0E1410",
      surface: "#151F18",
      text: "#ECF2EC",
      mutedText: "#9CB09F",
    },
    swatches: ["#4D7C5D", "#F7F5EE", "#7C9A6D"],
  },
  {
    id: "ocean-blue",
    name: "Ocean Blue",
    tagline: "Deep blue, light cyan, and crisp white",
    recommendedMode: "light",
    light: {
      primary: "#1D4ED8",
      accent: "#06B6D4",
      background: "#F2F8FC",
      surface: "#FFFFFF",
      text: "#0F2438",
      mutedText: "#4B6982",
    },
    dark: {
      primary: "#3B82F6",
      accent: "#22D3EE",
      background: "#07121E",
      surface: "#0D1C2E",
      text: "#E6F3FA",
      mutedText: "#8FB1CC",
    },
    swatches: ["#1D4ED8", "#06B6D4", "#F2F8FC"],
  },
  {
    id: "lavender-dreams",
    name: "Lavender Dreams",
    tagline: "Lavender, soft purple, and pastel calm",
    recommendedMode: "light",
    light: {
      primary: "#7C3AED",
      accent: "#A855F7",
      background: "#F7F3FC",
      surface: "#FFFFFF",
      text: "#281D3A",
      mutedText: "#6B5B87",
    },
    dark: {
      primary: "#9D74F7",
      accent: "#C084FC",
      background: "#100B1B",
      surface: "#181128",
      text: "#F2ECFA",
      mutedText: "#A899C7",
    },
    swatches: ["#7C3AED", "#A855F7", "#F7F3FC"],
  },
  {
    id: "sunset-warmth",
    name: "Sunset Warmth",
    tagline: "Peach, warm orange, and muted pink",
    recommendedMode: "light",
    light: {
      primary: "#EA580C",
      accent: "#E11D48",
      background: "#FFF7F2",
      surface: "#FFFFFF",
      text: "#311B16",
      mutedText: "#7C564C",
    },
    dark: {
      primary: "#FB923C",
      accent: "#F472B6",
      background: "#170D0B",
      surface: "#221411",
      text: "#FBF0EA",
      mutedText: "#C7A195",
    },
    swatches: ["#EA580C", "#FB923C", "#FFF7F2"],
  },
  {
    id: "minimalist",
    name: "Minimalist",
    tagline: "Pure white, charcoal, and subtle grey",
    recommendedMode: "light",
    light: {
      primary: "#18181B",
      accent: "#52525B",
      background: "#FAFAFA",
      surface: "#FFFFFF",
      text: "#18181B",
      mutedText: "#71717A",
    },
    dark: {
      primary: "#E4E4E7",
      accent: "#A1A1AA",
      background: "#09090B",
      surface: "#121215",
      text: "#F4F4F5",
      mutedText: "#A1A1AA",
    },
    swatches: ["#18181B", "#71717A", "#FAFAFA"],
  },
  {
    id: "forest-calm",
    name: "Forest Calm",
    tagline: "Deep forest green, olive, and warm beige",
    recommendedMode: "light",
    light: {
      primary: "#2D5A3D",
      accent: "#6E7F46",
      background: "#F4EFE4",
      surface: "#FCFBF6",
      text: "#1D2A20",
      mutedText: "#5B6856",
    },
    dark: {
      primary: "#58916A",
      accent: "#8EA45B",
      background: "#0A110C",
      surface: "#121B14",
      text: "#EAF0E6",
      mutedText: "#9AA994",
    },
    swatches: ["#2D5A3D", "#6E7F46", "#F4EFE4"],
  },
  {
    id: "midnight",
    name: "Midnight",
    tagline: "Dark navy, muted blue, and subtle highlights",
    recommendedMode: "dark",
    light: {
      primary: "#1E3A8A",
      accent: "#3B82F6",
      background: "#EEF2F9",
      surface: "#FFFFFF",
      text: "#0F172A",
      mutedText: "#475569",
    },
    dark: {
      primary: "#3B82F6",
      accent: "#60A5FA",
      background: "#070C18",
      surface: "#0F172A",
      text: "#E2E8F0",
      mutedText: "#94A3B8",
    },
    swatches: ["#0F172A", "#3B82F6", "#60A5FA"],
  },
];

export interface TypographyPresetDefinition {
  id: Exclude<TypographyPresetId, "custom">;
  name: string;
  headingFont: FontFamilyChoice;
  bodyFont: FontFamilyChoice;
  description: string;
}

export const TYPOGRAPHY_PRESETS: TypographyPresetDefinition[] = [
  {
    id: "modern",
    name: "Modern",
    headingFont: "Poppins",
    bodyFont: "Inter",
    description: "Geometric Poppins headings paired with crisp Inter prose.",
  },
  {
    id: "elegant",
    name: "Elegant",
    headingFont: "Lora",
    bodyFont: "Inter",
    description: "Refined literary Lora serif titles with balanced Inter body.",
  },
  {
    id: "soft-friendly",
    name: "Soft & Friendly",
    headingFont: "Nunito",
    bodyFont: "Nunito",
    description: "Warm rounded Nunito letterforms for gentle reflection.",
  },
  {
    id: "editorial",
    name: "Editorial",
    headingFont: "Merriweather",
    bodyFont: "Lato",
    description: "Classic Merriweather serif headings paired with readable Lato.",
  },
  {
    id: "minimal",
    name: "Minimal",
    headingFont: "Inter",
    bodyFont: "Inter",
    description: "Clean single-family Inter system for pure focus.",
  },
];

export const FONT_FAMILY_OPTIONS: {
  id: FontFamilyChoice;
  label: string;
  category: "Sans" | "Serif";
  cssStack: string;
}[] = [
  {
    id: "Poppins",
    label: "Poppins",
    category: "Sans",
    cssStack: "'Poppins', ui-sans-serif, system-ui, -apple-system, sans-serif",
  },
  {
    id: "Inter",
    label: "Inter",
    category: "Sans",
    cssStack: "'Inter', ui-sans-serif, system-ui, -apple-system, sans-serif",
  },
  {
    id: "Nunito",
    label: "Nunito",
    category: "Sans",
    cssStack: "'Nunito', ui-sans-serif, system-ui, -apple-system, sans-serif",
  },
  {
    id: "Lato",
    label: "Lato",
    category: "Sans",
    cssStack: "'Lato', ui-sans-serif, system-ui, -apple-system, sans-serif",
  },
  {
    id: "Lora",
    label: "Lora",
    category: "Serif",
    cssStack: "'Lora', Georgia, Cambria, 'Times New Roman', serif",
  },
  {
    id: "Merriweather",
    label: "Merriweather",
    category: "Serif",
    cssStack: "'Merriweather', Georgia, Cambria, 'Times New Roman', serif",
  },
];

export const TEXT_SPACING_VALUES: Record<TextSpacingChoice, string> = {
  tight: "-0.015em",
  normal: "0em",
  relaxed: "0.015em",
  wide: "0.03em",
};

export function getFontCssStack(font: FontFamilyChoice): string {
  return (
    FONT_FAMILY_OPTIONS.find((f) => f.id === font)?.cssStack ||
    "'Inter', ui-sans-serif, system-ui, sans-serif"
  );
}

export function normalizeHexColor(input: string, fallback = "#059669"): string {
  const trimmed = input.trim();
  const withHash = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  if (/^#[0-9a-fA-F]{6}$/.test(withHash)) {
    return withHash.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(withHash)) {
    const [, r, g, b] = withHash.split("");
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

export function isValidHexColor(input: string): boolean {
  const trimmed = input.trim();
  const withHash = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  return /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(withHash);
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = normalizeHexColor(hex, "#000000").slice(1);
  const num = parseInt(normalized, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function getAccessibleOnColor(bgHex: string): string {
  const whiteContrast = getContrastRatio(bgHex, "#FFFFFF");
  const darkContrast = getContrastRatio(bgHex, "#0F172A");
  return whiteContrast >= darkContrast ? "#FFFFFF" : "#0F172A";
}

export function mixHexColors(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  const r = Math.round(a.r * (1 - w) + b.r * w);
  const g = Math.round(a.g * (1 - w) + b.g * w);
  const bl = Math.round(a.b * (1 - w) + b.b * w);
  return `#${[r, g, bl].map((x) => x.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

export function getPresetPaletteForMode(
  presetId: ThemePresetId,
  mode: "light" | "dark"
): ThemeColorPalette {
  const found = THEME_PRESETS.find((p) => p.id === presetId);
  if (!found) {
    const def = THEME_PRESETS[0];
    return mode === "dark" ? def.dark : def.light;
  }
  return mode === "dark" ? found.dark : found.light;
}

export function resolveEffectivePalette(
  config: CustomThemeConfig,
  resolvedMode: "light" | "dark"
): ThemeColorPalette {
  if (config.presetId !== "custom") {
    return getPresetPaletteForMode(config.presetId, resolvedMode);
  }
  return config.colors;
}

export function buildThemeCssVariables(
  config: CustomThemeConfig,
  resolvedMode: "light" | "dark"
): Record<string, string> {
  const palette = resolveEffectivePalette(config, resolvedMode);
  const isDarkSurface = relativeLuminance(palette.surface) < 0.35;
  const primary = normalizeHexColor(palette.primary, DEFAULT_THEME_CONFIG.colors.primary);
  const accent = normalizeHexColor(palette.accent, DEFAULT_THEME_CONFIG.colors.accent);
  const bg = normalizeHexColor(palette.background, resolvedMode === "dark" ? "#07090D" : "#F8FAFC");
  const surface = normalizeHexColor(palette.surface, resolvedMode === "dark" ? "#0E1017" : "#FFFFFF");
  const text = normalizeHexColor(palette.text, isDarkSurface ? "#F1F5F9" : "#1E293B");
  const mutedText = normalizeHexColor(palette.mutedText, isDarkSurface ? "#94A3B8" : "#64748B");

  const primaryHover = isDarkSurface
    ? mixHexColors(primary, "#FFFFFF", 0.14)
    : mixHexColors(primary, "#000000", 0.14);
  const surfaceMuted = isDarkSurface
    ? mixHexColors(surface, "#FFFFFF", 0.05)
    : mixHexColors(surface, "#000000", 0.035);
  const border = isDarkSurface
    ? mixHexColors(surface, "#FFFFFF", 0.13)
    : mixHexColors(surface, "#000000", 0.11);

  const headingStack = getFontCssStack(config.typography.headingFont);
  const bodyStack = getFontCssStack(config.typography.bodyFont);
  const letterSpacing = TEXT_SPACING_VALUES[config.typography.textSpacing] || "0em";
  const fontSize = Math.max(13, Math.min(18, config.typography.fontSizePx || 15));
  const lineHeight = Math.max(1.35, Math.min(2.0, config.typography.lineHeight || 1.65));

  return {
    "--theme-primary": primary,
    "--theme-primary-hover": primaryHover,
    "--theme-primary-contrast": getAccessibleOnColor(primary),
    "--theme-primary-soft": hexToRgba(primary, isDarkSurface ? 0.18 : 0.11),
    "--theme-primary-border": hexToRgba(primary, isDarkSurface ? 0.38 : 0.3),
    "--theme-accent": accent,
    "--theme-accent-soft": hexToRgba(accent, isDarkSurface ? 0.18 : 0.12),
    "--theme-bg": bg,
    "--theme-surface": surface,
    "--theme-surface-muted": surfaceMuted,
    "--theme-surface-glass": hexToRgba(surface, isDarkSurface ? 0.85 : 0.88),
    "--theme-border": border,
    "--theme-text": text,
    "--theme-text-muted": mutedText,
    "--theme-shadow": isDarkSurface
      ? "0 8px 28px -8px rgba(0, 0, 0, 0.55)"
      : "0 8px 24px -8px rgba(15, 23, 42, 0.08)",
    "--font-heading": headingStack,
    "--font-body": bodyStack,
    "--font-size-base": `${fontSize}px`,
    "--letter-spacing-base": letterSpacing,
    "--line-height-base": `${lineHeight}`,
  };
}

export function applyThemeToDocument(
  config: CustomThemeConfig,
  resolvedMode: "light" | "dark"
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const vars = buildThemeCssVariables(config, resolvedMode);
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}

export function detectTypographyPreset(
  headingFont: FontFamilyChoice,
  bodyFont: FontFamilyChoice
): TypographyPresetId {
  const match = TYPOGRAPHY_PRESETS.find(
    (p) => p.headingFont === headingFont && p.bodyFont === bodyFont
  );
  return match ? match.id : "custom";
}

export function sanitizeTypographyConfig(
  partial?: Partial<CustomTypographyConfig>
): CustomTypographyConfig {
  return {
    presetId: partial?.presetId || DEFAULT_THEME_CONFIG.typography.presetId,
    headingFont: partial?.headingFont || DEFAULT_THEME_CONFIG.typography.headingFont,
    bodyFont: partial?.bodyFont || DEFAULT_THEME_CONFIG.typography.bodyFont,
    fontSizePx:
      typeof partial?.fontSizePx === "number"
        ? Math.max(13, Math.min(18, partial.fontSizePx))
        : DEFAULT_THEME_CONFIG.typography.fontSizePx,
    textSpacing: partial?.textSpacing || DEFAULT_THEME_CONFIG.typography.textSpacing,
    lineHeight:
      typeof partial?.lineHeight === "number"
        ? Math.max(1.4, Math.min(1.9, partial.lineHeight))
        : DEFAULT_THEME_CONFIG.typography.lineHeight,
  };
}
