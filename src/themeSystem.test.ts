import { describe, expect, it } from "vitest";
import {
  THEME_PRESETS,
  TYPOGRAPHY_PRESETS,
  buildThemeCssVariables,
  detectTypographyPreset,
  getAccessibleOnColor,
  getContrastRatio,
  getFontCssStack,
  isValidHexColor,
  normalizeHexColor,
  resolveEffectivePalette,
  sanitizeTypographyConfig,
} from "./themeSystem";
import { DEFAULT_THEME_CONFIG } from "./types";

describe("Theme Presets & Accessibility", () => {
  it("provides all 7 curated colour themes plus default-emerald", () => {
    const ids = THEME_PRESETS.map((p) => p.id);
    expect(ids).toEqual([
      "default-emerald",
      "nature-green",
      "ocean-blue",
      "lavender-dreams",
      "sunset-warmth",
      "minimalist",
      "forest-calm",
      "midnight",
    ]);
  });

  it("ensures every preset meets WCAG AA (>= 4.5:1) text contrast in both Light and Dark modes", () => {
    for (const preset of THEME_PRESETS) {
      for (const mode of ["light", "dark"] as const) {
        const palette = preset[mode];
        expect(getContrastRatio(palette.text, palette.surface)).toBeGreaterThanOrEqual(4.5);
        expect(getContrastRatio(palette.text, palette.background)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("picks high-contrast foreground colors on primary buttons", () => {
    expect(getAccessibleOnColor("#0F172A")).toBe("#FFFFFF");
    expect(getAccessibleOnColor("#E4E4E7")).toBe("#0F172A");
  });
});

describe("Typography Presets & Fallbacks", () => {
  it("matches the exact required heading and body pairings for all 5 presets", () => {
    const pairings = TYPOGRAPHY_PRESETS.map((p) => [p.name, p.headingFont, p.bodyFont]);
    expect(pairings).toEqual([
      ["Modern", "Poppins", "Inter"],
      ["Elegant", "Lora", "Inter"],
      ["Soft & Friendly", "Nunito", "Nunito"],
      ["Editorial", "Merriweather", "Lato"],
      ["Minimal", "Inter", "Inter"],
    ]);
  });

  it("always includes sensible fallback font stacks", () => {
    expect(getFontCssStack("Poppins")).toContain("system-ui");
    expect(getFontCssStack("Lora")).toContain("serif");
    expect(getFontCssStack("Merriweather")).toContain("Georgia");
  });

  it("detects typography presets and falls back to custom when mixed", () => {
    expect(detectTypographyPreset("Lora", "Inter")).toBe("elegant");
    expect(detectTypographyPreset("Merriweather", "Lato")).toBe("editorial");
    expect(detectTypographyPreset("Poppins", "Lato")).toBe("custom");
  });

  it("clamps and sanitizes partial legacy typography config", () => {
    const sanitized = sanitizeTypographyConfig({ fontSizePx: 40, lineHeight: 0.5 });
    expect(sanitized.fontSizePx).toBe(18);
    expect(sanitized.lineHeight).toBe(1.4);
    expect(sanitized.headingFont).toBe(DEFAULT_THEME_CONFIG.typography.headingFont);
  });
});

describe("HEX Normalization & CSS Token Generation", () => {
  it("validates and normalizes 3-char and 6-char HEX strings", () => {
    expect(isValidHexColor("#abc")).toBe(true);
    expect(isValidHexColor("1d4ed8")).toBe(true);
    expect(isValidHexColor("#zzzzzz")).toBe(false);
    expect(normalizeHexColor("#abc")).toBe("#AABBCC");
    expect(normalizeHexColor("1d4ed8")).toBe("#1D4ED8");
  });

  it("builds complete CSS custom properties for presets and custom palettes", () => {
    const presetVars = buildThemeCssVariables(
      {
        ...DEFAULT_THEME_CONFIG,
        presetId: "nature-green",
      },
      "light"
    );
    expect(presetVars["--theme-primary"]).toBe("#4D7C5D");
    expect(presetVars["--theme-bg"]).toBe("#F7F5EE");

    const customPalette = resolveEffectivePalette(
      {
        presetId: "custom",
        colors: {
          primary: "#123456",
          accent: "#654321",
          background: "#FAFAFA",
          surface: "#FFFFFF",
          text: "#111111",
          mutedText: "#555555",
        },
        typography: DEFAULT_THEME_CONFIG.typography,
      },
      "dark"
    );
    expect(customPalette.primary).toBe("#123456");
    expect(customPalette.surface).toBe("#FFFFFF");
  });
});
