import type { JournalEntry } from "./types";

export type SupportedFontFormat = "ttf" | "otf" | "woff" | "woff2";
export type FontSourceKind = "upload" | "digihand";
export type TypographyRoleKey =
  | "title"
  | "heading"
  | "paragraph"
  | "date"
  | "quote"
  | "caption";

export type PageLayoutKind = "editorial" | "minimal" | "two-column" | "letterhead";
export type PaperTextureKind = "plain" | "linen" | "grid" | "dots" | "ruled";
export type DividerStyleKind = "none" | "hairline" | "double" | "ornament" | "dots";
export type ImagePositionKind = "top" | "side" | "bottom" | "background";
export type DesignPageFormat = "letter" | "a4";
export type DesignMarginKind = "narrow" | "standard" | "wide";
export type DesignSpacingKind = "compact" | "comfortable" | "airy";

export const MAX_FONT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_FONTS_PER_USER = 20;
export const MAX_DESIGN_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const FONT_STUDIO_STORAGE_PREFIX = "font_studio_state_v1::";
export const FONT_BINARY_DB_NAME = "digital_journal_font_binaries_v1";
export const FONT_BINARY_STORE_NAME = "font_files";

export const TYPOGRAPHY_ROLES: Array<{
  key: TypographyRoleKey;
  label: string;
  description: string;
}> = [
  { key: "title", label: "Title", description: "Entry & document cover title" },
  { key: "heading", label: "Heading", description: "Section titles & callouts" },
  { key: "paragraph", label: "Paragraph", description: "Main journal narrative prose" },
  { key: "date", label: "Date", description: "Timestamps, categories & meta" },
  { key: "quote", label: "Quotation", description: "AI summary & pull quotes" },
  { key: "caption", label: "Caption", description: "Headers, footers & image captions" },
];

export const SYSTEM_FONT_OPTIONS: Array<{
  id: string;
  label: string;
  cssFamily: string;
  category: "serif" | "sans" | "mono" | "display";
  pdfFallback: "times" | "helvetica" | "courier";
}> = [
  {
    id: "builtin-lora",
    label: "Lora (Editorial Serif)",
    cssFamily: "'Lora', Georgia, serif",
    category: "serif",
    pdfFallback: "times",
  },
  {
    id: "builtin-merriweather",
    label: "Merriweather (Book Serif)",
    cssFamily: "'Merriweather', Georgia, serif",
    category: "serif",
    pdfFallback: "times",
  },
  {
    id: "builtin-poppins",
    label: "Poppins (Display Sans)",
    cssFamily: "'Poppins', 'Nunito', sans-serif",
    category: "display",
    pdfFallback: "helvetica",
  },
  {
    id: "builtin-nunito",
    label: "Nunito (Warm Sans)",
    cssFamily: "'Nunito', 'Lato', sans-serif",
    category: "sans",
    pdfFallback: "helvetica",
  },
  {
    id: "builtin-lato",
    label: "Lato (Clean Sans)",
    cssFamily: "'Lato', system-ui, sans-serif",
    category: "sans",
    pdfFallback: "helvetica",
  },
  {
    id: "builtin-jetbrains",
    label: "JetBrains Mono (Technical)",
    cssFamily: "'JetBrains Mono', ui-monospace, monospace",
    category: "mono",
    pdfFallback: "courier",
  },
];

export type Os2FsTypeKind =
  | "installable"
  | "editable"
  | "preview-print"
  | "restricted"
  | "unknown";

export interface Os2FsTypeInfo {
  code: number | null;
  kind: Os2FsTypeKind;
  label: string;
}

export interface CustomFontRecord {
  id: string;
  ownerUid: string;
  displayName: string;
  cssFamily: string;
  format: SupportedFontFormat;
  mimeType: string;
  sizeBytes: number;
  source: FontSourceKind;
  licenseNote: string;
  allowPdfEmbed: boolean;
  uploadedAt: string;
  fsTypeCode?: number;
  fsTypeKind?: Os2FsTypeKind;
}

export interface RoleTypographyStyle {
  fontFamily: string;
  fontSizePx: number;
  fontWeight: 400 | 500 | 600 | 700;
  lineHeight: number;
  letterSpacingEm: number;
}

export type RoleTypographyMap = Record<TypographyRoleKey, RoleTypographyStyle>;

export interface InsertedDesignImage {
  dataUrl: string;
  alt: string;
  caption: string;
  position: ImagePositionKind;
  widthPercent: number;
}

export interface JournalDesignConfig {
  presetId: string;
  layout: PageLayoutKind;
  pageFormat: DesignPageFormat;
  margin: DesignMarginKind;
  spacing: DesignSpacingKind;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  mutedColor: string;
  texture: PaperTextureKind;
  dividerStyle: DividerStyleKind;
  headerText: string;
  footerText: string;
  showDate: boolean;
  showCategory: boolean;
  showPageNumber: boolean;
  showSummary: boolean;
  showTags: boolean;
  showStructuredDetails: boolean;
  showDecorativeElements: boolean;
  insertedImage: InsertedDesignImage | null;
}

export interface TypographyPreset {
  id: string;
  name: string;
  description: string;
  isBuiltIn: boolean;
  roles: RoleTypographyMap;
  design: Omit<JournalDesignConfig, "presetId" | "insertedImage">;
}

export interface FontStudioState {
  fonts: CustomFontRecord[];
  defaultFontFamily: string;
  roles: RoleTypographyMap;
  activePresetId: string;
  design: JournalDesignConfig;
  savedPresets: TypographyPreset[];
  updatedAt: string;
}

export interface FontValidationResult {
  valid: boolean;
  format?: SupportedFontFormat;
  mimeType?: string;
  error?: string;
}

const FONT_MIME_BY_FORMAT: Record<SupportedFontFormat, string> = {
  ttf: "font/ttf",
  otf: "font/otf",
  woff: "font/woff",
  woff2: "font/woff2",
};

const FONT_FORMAT_BY_EXT: Record<string, SupportedFontFormat> = {
  ttf: "ttf",
  otf: "otf",
  woff: "woff",
  woff2: "woff2",
};

const SAFE_IMAGE_MIME_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i;

function makeRole(
  fontFamily: string,
  fontSizePx: number,
  fontWeight: 400 | 500 | 600 | 700,
  lineHeight: number,
  letterSpacingEm = 0
): RoleTypographyStyle {
  return { fontFamily, fontSizePx, fontWeight, lineHeight, letterSpacingEm };
}

export const BUILT_IN_DESIGN_PRESETS: TypographyPreset[] = [
  {
    id: "minimalist-journal",
    name: "Minimalist Journal",
    description: "Airy white sheet, crisp sans type, and quiet hairline rules.",
    isBuiltIn: true,
    roles: {
      title: makeRole("'Poppins', 'Nunito', sans-serif", 28, 700, 1.2, -0.02),
      heading: makeRole("'Poppins', 'Nunito', sans-serif", 16, 600, 1.35, -0.01),
      paragraph: makeRole("'Lato', system-ui, sans-serif", 14, 400, 1.75, 0),
      date: makeRole("'JetBrains Mono', ui-monospace, monospace", 11, 500, 1.4, 0.04),
      quote: makeRole("'Lora', Georgia, serif", 14, 400, 1.65, 0.01),
      caption: makeRole("'Lato', system-ui, sans-serif", 11, 500, 1.4, 0.02),
    },
    design: {
      layout: "minimal",
      pageFormat: "a4",
      margin: "wide",
      spacing: "airy",
      backgroundColor: "#FFFFFF",
      textColor: "#18181B",
      accentColor: "#27272A",
      mutedColor: "#71717A",
      texture: "plain",
      dividerStyle: "hairline",
      headerText: "Minimalist Journal",
      footerText: "Personal Archive",
      showDate: true,
      showCategory: true,
      showPageNumber: true,
      showSummary: true,
      showTags: true,
      showStructuredDetails: true,
      showDecorativeElements: false,
    },
  },
  {
    id: "academic-research-notes",
    name: "Academic Research Notes",
    description: "Structured serif prose with monospace metadata and grid canvas.",
    isBuiltIn: true,
    roles: {
      title: makeRole("'Merriweather', Georgia, serif", 24, 700, 1.25, -0.01),
      heading: makeRole("'Lato', system-ui, sans-serif", 14, 700, 1.35, 0.02),
      paragraph: makeRole("'Lora', Georgia, serif", 13, 400, 1.7, 0),
      date: makeRole("'JetBrains Mono', ui-monospace, monospace", 10, 500, 1.4, 0.05),
      quote: makeRole("'Merriweather', Georgia, serif", 12, 400, 1.65, 0),
      caption: makeRole("'JetBrains Mono', ui-monospace, monospace", 10, 400, 1.4, 0.03),
    },
    design: {
      layout: "two-column",
      pageFormat: "letter",
      margin: "standard",
      spacing: "compact",
      backgroundColor: "#FCFCFA",
      textColor: "#0F172A",
      accentColor: "#1E3A8A",
      mutedColor: "#475569",
      texture: "grid",
      dividerStyle: "double",
      headerText: "Research Memorandum",
      footerText: "Structured Notes",
      showDate: true,
      showCategory: true,
      showPageNumber: true,
      showSummary: true,
      showTags: true,
      showStructuredDetails: true,
      showDecorativeElements: true,
    },
  },
  {
    id: "personal-diary",
    name: "Personal Diary",
    description: "Warm cream stationery with ruled lines and intimate serif copy.",
    isBuiltIn: true,
    roles: {
      title: makeRole("'Lora', Georgia, serif", 26, 600, 1.25, 0),
      heading: makeRole("'Lora', Georgia, serif", 15, 600, 1.4, 0.01),
      paragraph: makeRole("'Lora', Georgia, serif", 14, 400, 1.85, 0.01),
      date: makeRole("'Lato', system-ui, sans-serif", 11, 500, 1.4, 0.04),
      quote: makeRole("'Lora', Georgia, serif", 14, 400, 1.75, 0.01),
      caption: makeRole("'Lato', system-ui, sans-serif", 10, 400, 1.4, 0.03),
    },
    design: {
      layout: "editorial",
      pageFormat: "a4",
      margin: "wide",
      spacing: "comfortable",
      backgroundColor: "#FAF6EF",
      textColor: "#2C241E",
      accentColor: "#7C5A3D",
      mutedColor: "#78685A",
      texture: "ruled",
      dividerStyle: "ornament",
      headerText: "Personal Diary",
      footerText: "Private Reflections",
      showDate: true,
      showCategory: true,
      showPageNumber: true,
      showSummary: true,
      showTags: true,
      showStructuredDetails: true,
      showDecorativeElements: true,
    },
  },
  {
    id: "dream-journal",
    name: "Dream Journal",
    description: "Soft dusk indigo palette, dot-grid paper, and luminous typography.",
    isBuiltIn: true,
    roles: {
      title: makeRole("'Poppins', 'Nunito', sans-serif", 28, 600, 1.22, -0.01),
      heading: makeRole("'Poppins', 'Nunito', sans-serif", 15, 600, 1.35, 0.01),
      paragraph: makeRole("'Nunito', 'Lato', sans-serif", 14, 400, 1.8, 0.01),
      date: makeRole("'JetBrains Mono', ui-monospace, monospace", 10, 500, 1.4, 0.05),
      quote: makeRole("'Lora', Georgia, serif", 14, 400, 1.7, 0.01),
      caption: makeRole("'JetBrains Mono', ui-monospace, monospace", 10, 400, 1.4, 0.03),
    },
    design: {
      layout: "editorial",
      pageFormat: "letter",
      margin: "wide",
      spacing: "airy",
      backgroundColor: "#F5F3FF",
      textColor: "#1E1B4B",
      accentColor: "#4F46E5",
      mutedColor: "#6366F1",
      texture: "dots",
      dividerStyle: "dots",
      headerText: "Dream Log & Symbols",
      footerText: "Nocturnal Archive",
      showDate: true,
      showCategory: true,
      showPageNumber: true,
      showSummary: true,
      showTags: true,
      showStructuredDetails: true,
      showDecorativeElements: true,
    },
  },
  {
    id: "gratitude-journal",
    name: "Gratitude Journal",
    description: "Botanical sage linen surface with calm, uplifting editorial hierarchy.",
    isBuiltIn: true,
    roles: {
      title: makeRole("'Merriweather', Georgia, serif", 26, 700, 1.25, -0.01),
      heading: makeRole("'Lato', system-ui, sans-serif", 14, 700, 1.4, 0.02),
      paragraph: makeRole("'Lora', Georgia, serif", 14, 400, 1.8, 0),
      date: makeRole("'Lato', system-ui, sans-serif", 11, 600, 1.4, 0.05),
      quote: makeRole("'Lora', Georgia, serif", 15, 400, 1.7, 0.01),
      caption: makeRole("'Lato', system-ui, sans-serif", 10, 500, 1.4, 0.03),
    },
    design: {
      layout: "letterhead",
      pageFormat: "a4",
      margin: "wide",
      spacing: "airy",
      backgroundColor: "#F6FAF7",
      textColor: "#14281F",
      accentColor: "#059669",
      mutedColor: "#4E6E5D",
      texture: "linen",
      dividerStyle: "ornament",
      headerText: "Daily Gratitude Practice",
      footerText: "Mindful Moments",
      showDate: true,
      showCategory: true,
      showPageNumber: true,
      showSummary: true,
      showTags: true,
      showStructuredDetails: true,
      showDecorativeElements: true,
    },
  },
  {
    id: "scientific-field-notes",
    name: "Scientific Field Notes",
    description: "Precision monospace captions, fine graph lines, and archival layout.",
    isBuiltIn: true,
    roles: {
      title: makeRole("'JetBrains Mono', ui-monospace, monospace", 21, 700, 1.3, -0.02),
      heading: makeRole("'JetBrains Mono', ui-monospace, monospace", 13, 600, 1.4, 0.03),
      paragraph: makeRole("'Lato', system-ui, sans-serif", 13, 400, 1.65, 0),
      date: makeRole("'JetBrains Mono', ui-monospace, monospace", 10, 500, 1.4, 0.06),
      quote: makeRole("'JetBrains Mono', ui-monospace, monospace", 12, 400, 1.6, 0),
      caption: makeRole("'JetBrains Mono', ui-monospace, monospace", 10, 400, 1.35, 0.04),
    },
    design: {
      layout: "two-column",
      pageFormat: "a4",
      margin: "narrow",
      spacing: "compact",
      backgroundColor: "#F8FAFC",
      textColor: "#0F172A",
      accentColor: "#0F766E",
      mutedColor: "#475569",
      texture: "grid",
      dividerStyle: "hairline",
      headerText: "Field Observation Record",
      footerText: "Empirical Log",
      showDate: true,
      showCategory: true,
      showPageNumber: true,
      showSummary: true,
      showTags: true,
      showStructuredDetails: true,
      showDecorativeElements: false,
    },
  },
  {
    id: "creative-story-journal",
    name: "Creative Story Journal",
    description: "Expressive literary serif framing with wide margins and pull quotes.",
    isBuiltIn: true,
    roles: {
      title: makeRole("'Merriweather', Georgia, serif", 30, 700, 1.18, -0.02),
      heading: makeRole("'Poppins', 'Nunito', sans-serif", 15, 600, 1.35, 0.02),
      paragraph: makeRole("'Lora', Georgia, serif", 15, 400, 1.85, 0.01),
      date: makeRole("'Lato', system-ui, sans-serif", 11, 500, 1.4, 0.06),
      quote: makeRole("'Merriweather', Georgia, serif", 15, 400, 1.7, 0.01),
      caption: makeRole("'Lora', Georgia, serif", 11, 400, 1.45, 0.02),
    },
    design: {
      layout: "editorial",
      pageFormat: "letter",
      margin: "wide",
      spacing: "airy",
      backgroundColor: "#FFFBF5",
      textColor: "#1F1D1A",
      accentColor: "#B45309",
      mutedColor: "#78716C",
      texture: "linen",
      dividerStyle: "ornament",
      headerText: "Story & Scene Draft",
      footerText: "Creative Folio",
      showDate: true,
      showCategory: true,
      showPageNumber: true,
      showSummary: true,
      showTags: true,
      showStructuredDetails: false,
      showDecorativeElements: true,
    },
  },
  {
    id: "professional-life-reflection",
    name: "Professional Life Reflection",
    description: "Executive slate palette with crisp letterhead structure for reviews.",
    isBuiltIn: true,
    roles: {
      title: makeRole("'Poppins', 'Nunito', sans-serif", 26, 700, 1.22, -0.02),
      heading: makeRole("'Poppins', 'Nunito', sans-serif", 14, 600, 1.35, 0.01),
      paragraph: makeRole("'Lato', system-ui, sans-serif", 13, 400, 1.7, 0),
      date: makeRole("'JetBrains Mono', ui-monospace, monospace", 10, 500, 1.4, 0.05),
      quote: makeRole("'Lora', Georgia, serif", 14, 400, 1.65, 0),
      caption: makeRole("'Lato', system-ui, sans-serif", 10, 500, 1.4, 0.03),
    },
    design: {
      layout: "letterhead",
      pageFormat: "letter",
      margin: "standard",
      spacing: "comfortable",
      backgroundColor: "#FFFFFF",
      textColor: "#0F172A",
      accentColor: "#334155",
      mutedColor: "#64748B",
      texture: "plain",
      dividerStyle: "double",
      headerText: "Quarterly Reflection Brief",
      footerText: "Strategy & Alignment",
      showDate: true,
      showCategory: true,
      showPageNumber: true,
      showSummary: true,
      showTags: true,
      showStructuredDetails: true,
      showDecorativeElements: true,
    },
  },
];

export function createDefaultFontStudioState(): FontStudioState {
  const initialPreset = BUILT_IN_DESIGN_PRESETS[0];
  return {
    fonts: [],
    defaultFontFamily: initialPreset.roles.paragraph.fontFamily,
    roles: cloneRoles(initialPreset.roles),
    activePresetId: initialPreset.id,
    design: {
      presetId: initialPreset.id,
      ...initialPreset.design,
      insertedImage: null,
    },
    savedPresets: [],
    updatedAt: "",
  };
}

export function cloneRoles(roles: RoleTypographyMap): RoleTypographyMap {
  return {
    title: { ...roles.title },
    heading: { ...roles.heading },
    paragraph: { ...roles.paragraph },
    date: { ...roles.date },
    quote: { ...roles.quote },
    caption: { ...roles.caption },
  };
}

export function sanitizeCssFontFamily(raw: string): string {
  const cleaned = raw
    .replace(/[<>;{}()\\]/g, "")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, 120);
  return cleaned || "'Lato', system-ui, sans-serif";
}

export function buildCustomFontCssFamilyName(displayName: string, id: string): string {
  const slug = displayName
    .replace(/[^a-zA-Z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 32);
  const suffix = id.replace(/[^a-zA-Z0-9]/g, "").slice(-6);
  return `DJFont-${slug || "Custom"}-${suffix || "01"}`;
}

export function validateFontFileHeader(
  filename: string,
  bytes: Uint8Array,
  sizeBytes = bytes.byteLength
): FontValidationResult {
  const extMatch = filename.trim().toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch?.[1] ?? "";
  const format = FONT_FORMAT_BY_EXT[ext];

  if (!format) {
    return {
      valid: false,
      error: "Unsupported font format. Please upload a .ttf, .otf, .woff, or .woff2 file.",
    };
  }
  if (sizeBytes <= 0 || bytes.byteLength < 4) {
    return { valid: false, error: "Font file appears empty or corrupted." };
  }
  if (sizeBytes > MAX_FONT_FILE_BYTES) {
    return {
      valid: false,
      error: "Font file exceeds the 5 MB limit. Please use a subsetted or WOFF2 font.",
    };
  }

  const b0 = bytes[0];
  const b1 = bytes[1];
  const b2 = bytes[2];
  const b3 = bytes[3];
  const tag = String.fromCharCode(b0, b1, b2, b3);

  let magicValid = false;
  if (format === "ttf") {
    magicValid =
      (b0 === 0x00 && b1 === 0x01 && b2 === 0x00 && b3 === 0x00) ||
      tag === "true" ||
      tag === "typ1";
  } else if (format === "otf") {
    magicValid =
      tag === "OTTO" ||
      (b0 === 0x00 && b1 === 0x01 && b2 === 0x00 && b3 === 0x00);
  } else if (format === "woff") {
    magicValid = tag === "wOFF";
  } else if (format === "woff2") {
    magicValid = tag === "wOF2";
  }

  if (!magicValid) {
    return {
      valid: false,
      error: `The file signature does not match a valid ${format.toUpperCase()} font.`,
    };
  }

  return {
    valid: true,
    format,
    mimeType: FONT_MIME_BY_FORMAT[format],
  };
}

export function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function sanitizeSafeImageDataUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!SAFE_IMAGE_MIME_REGEX.test(trimmed)) return "";
  // Rough decoded size limit check (~2MB binary => ~2.7MB base64)
  if (trimmed.length > MAX_DESIGN_IMAGE_BYTES * 1.45) return "";
  return trimmed;
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeRoleStyle(
  raw: Partial<RoleTypographyStyle> | undefined,
  fallback: RoleTypographyStyle
): RoleTypographyStyle {
  const rawWeight = Number(raw?.fontWeight);
  const fontWeight: 400 | 500 | 600 | 700 =
    rawWeight === 400 || rawWeight === 500 || rawWeight === 600 || rawWeight === 700
      ? rawWeight
      : fallback.fontWeight;

  return {
    fontFamily:
      typeof raw?.fontFamily === "string" && raw.fontFamily.trim()
        ? sanitizeCssFontFamily(raw.fontFamily)
        : fallback.fontFamily,
    fontSizePx: Math.round(clampNumber(raw?.fontSizePx, 9, 48, fallback.fontSizePx)),
    fontWeight,
    lineHeight: Number(clampNumber(raw?.lineHeight, 1.0, 2.5, fallback.lineHeight).toFixed(2)),
    letterSpacingEm: Number(
      clampNumber(raw?.letterSpacingEm, -0.08, 0.25, fallback.letterSpacingEm).toFixed(3)
    ),
  };
}

export function normalizeDesignConfig(
  raw: Partial<JournalDesignConfig> | undefined,
  fallback: JournalDesignConfig = createDefaultFontStudioState().design
): JournalDesignConfig {
  const layouts: PageLayoutKind[] = ["editorial", "minimal", "two-column", "letterhead"];
  const textures: PaperTextureKind[] = ["plain", "linen", "grid", "dots", "ruled"];
  const dividers: DividerStyleKind[] = ["none", "hairline", "double", "ornament", "dots"];
  const formats: DesignPageFormat[] = ["letter", "a4"];
  const margins: DesignMarginKind[] = ["narrow", "standard", "wide"];
  const spacings: DesignSpacingKind[] = ["compact", "comfortable", "airy"];
  const imgPositions: ImagePositionKind[] = ["top", "side", "bottom", "background"];

  let insertedImage: InsertedDesignImage | null = null;
  if (raw?.insertedImage && typeof raw.insertedImage === "object") {
    const safeUrl = sanitizeSafeImageDataUrl(raw.insertedImage.dataUrl);
    if (safeUrl) {
      insertedImage = {
        dataUrl: safeUrl,
        alt: String(raw.insertedImage.alt || "Journal illustration").slice(0, 120),
        caption: String(raw.insertedImage.caption || "").slice(0, 160),
        position: imgPositions.includes(raw.insertedImage.position)
          ? raw.insertedImage.position
          : "top",
        widthPercent: Math.round(clampNumber(raw.insertedImage.widthPercent, 25, 100, 100)),
      };
    }
  }

  return {
    presetId:
      typeof raw?.presetId === "string" && raw.presetId.trim()
        ? raw.presetId.slice(0, 80)
        : fallback.presetId,
    layout: raw?.layout && layouts.includes(raw.layout) ? raw.layout : fallback.layout,
    pageFormat:
      raw?.pageFormat && formats.includes(raw.pageFormat) ? raw.pageFormat : fallback.pageFormat,
    margin: raw?.margin && margins.includes(raw.margin) ? raw.margin : fallback.margin,
    spacing: raw?.spacing && spacings.includes(raw.spacing) ? raw.spacing : fallback.spacing,
    backgroundColor: sanitizeHexColor(raw?.backgroundColor, fallback.backgroundColor),
    textColor: sanitizeHexColor(raw?.textColor, fallback.textColor),
    accentColor: sanitizeHexColor(raw?.accentColor, fallback.accentColor),
    mutedColor: sanitizeHexColor(raw?.mutedColor, fallback.mutedColor),
    texture: raw?.texture && textures.includes(raw.texture) ? raw.texture : fallback.texture,
    dividerStyle:
      raw?.dividerStyle && dividers.includes(raw.dividerStyle)
        ? raw.dividerStyle
        : fallback.dividerStyle,
    headerText:
      typeof raw?.headerText === "string" ? raw.headerText.slice(0, 80) : fallback.headerText,
    footerText:
      typeof raw?.footerText === "string" ? raw.footerText.slice(0, 80) : fallback.footerText,
    showDate: typeof raw?.showDate === "boolean" ? raw.showDate : fallback.showDate,
    showCategory:
      typeof raw?.showCategory === "boolean" ? raw.showCategory : fallback.showCategory,
    showPageNumber:
      typeof raw?.showPageNumber === "boolean" ? raw.showPageNumber : fallback.showPageNumber,
    showSummary: typeof raw?.showSummary === "boolean" ? raw.showSummary : fallback.showSummary,
    showTags: typeof raw?.showTags === "boolean" ? raw.showTags : fallback.showTags,
    showStructuredDetails:
      typeof raw?.showStructuredDetails === "boolean"
        ? raw.showStructuredDetails
        : fallback.showStructuredDetails,
    showDecorativeElements:
      typeof raw?.showDecorativeElements === "boolean"
        ? raw.showDecorativeElements
        : fallback.showDecorativeElements,
    insertedImage,
  };
}

export function normalizeFontStudioState(
  raw: Partial<FontStudioState> | null | undefined,
  ownerUid: string
): FontStudioState {
  const base = createDefaultFontStudioState();
  if (!raw || typeof raw !== "object") return base;

  const fonts = Array.isArray(raw.fonts)
    ? raw.fonts
        .filter((f): f is CustomFontRecord => {
          if (!f || typeof f !== "object") return false;
          if (typeof f.id !== "string" || typeof f.displayName !== "string") return false;
          // Enforce user account isolation
          if (f.ownerUid && f.ownerUid !== ownerUid) return false;
          return ["ttf", "otf", "woff", "woff2"].includes(f.format);
        })
        .slice(0, MAX_FONTS_PER_USER)
        .map((f) => ({
          ...f,
          ownerUid,
          displayName: f.displayName.trim().slice(0, 64),
          cssFamily: sanitizeCssFontFamily(f.cssFamily),
          licenseNote: String(f.licenseNote || "").slice(0, 200),
          allowPdfEmbed: Boolean(f.allowPdfEmbed),
          source: (f.source === "digihand" ? "digihand" : "upload") as FontSourceKind,
        }))
    : [];

  const roles: RoleTypographyMap = {
    title: normalizeRoleStyle(raw.roles?.title, base.roles.title),
    heading: normalizeRoleStyle(raw.roles?.heading, base.roles.heading),
    paragraph: normalizeRoleStyle(raw.roles?.paragraph, base.roles.paragraph),
    date: normalizeRoleStyle(raw.roles?.date, base.roles.date),
    quote: normalizeRoleStyle(raw.roles?.quote, base.roles.quote),
    caption: normalizeRoleStyle(raw.roles?.caption, base.roles.caption),
  };

  const savedPresets = Array.isArray(raw.savedPresets)
    ? raw.savedPresets
        .filter((p): p is TypographyPreset => Boolean(p && typeof p.id === "string" && typeof p.name === "string"))
        .slice(0, 24)
        .map((p) => {
          const normalizedDesign = normalizeDesignConfig(
            { ...p.design, presetId: p.id, insertedImage: null },
            base.design
          );
          const { presetId: _p, insertedImage: _i, ...designWithoutMeta } = normalizedDesign;
          return {
            id: p.id.slice(0, 80),
            name: p.name.trim().slice(0, 60) || "Custom Preset",
            description: String(p.description || "").slice(0, 140),
            isBuiltIn: false,
            roles: {
              title: normalizeRoleStyle(p.roles?.title, base.roles.title),
              heading: normalizeRoleStyle(p.roles?.heading, base.roles.heading),
              paragraph: normalizeRoleStyle(p.roles?.paragraph, base.roles.paragraph),
              date: normalizeRoleStyle(p.roles?.date, base.roles.date),
              quote: normalizeRoleStyle(p.roles?.quote, base.roles.quote),
              caption: normalizeRoleStyle(p.roles?.caption, base.roles.caption),
            },
            design: designWithoutMeta,
          };
        })
    : [];

  return {
    fonts,
    defaultFontFamily:
      typeof raw.defaultFontFamily === "string" && raw.defaultFontFamily.trim()
        ? sanitizeCssFontFamily(raw.defaultFontFamily)
        : base.defaultFontFamily,
    roles,
    activePresetId:
      typeof raw.activePresetId === "string" && raw.activePresetId.trim()
        ? raw.activePresetId.slice(0, 80)
        : base.activePresetId,
    design: normalizeDesignConfig(raw.design, base.design),
    savedPresets,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt.slice(0, 64) : "",
  };
}

export function getFontStudioStorageKey(ownerUid?: string | null): string {
  const safeUid = (ownerUid || "local").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "local";
  return `${FONT_STUDIO_STORAGE_PREFIX}${safeUid}`;
}

export function readFontStudioState(ownerUid?: string | null): FontStudioState {
  const key = ownerUid || "local";
  if (typeof window === "undefined" || !window.localStorage) {
    return createDefaultFontStudioState();
  }
  try {
    const raw = window.localStorage.getItem(getFontStudioStorageKey(key));
    if (!raw) return createDefaultFontStudioState();
    return normalizeFontStudioState(JSON.parse(raw), key);
  } catch {
    return createDefaultFontStudioState();
  }
}

export function writeFontStudioState(
  state: FontStudioState,
  ownerUid?: string | null
): FontStudioState {
  const key = ownerUid || "local";
  const normalized = normalizeFontStudioState(
    { ...state, updatedAt: new Date().toISOString() },
    key
  );
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(
        getFontStudioStorageKey(key),
        JSON.stringify(normalized)
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return normalized;
}

export function applyPresetToFontStudioState(
  current: FontStudioState,
  preset: TypographyPreset
): FontStudioState {
  return {
    ...current,
    activePresetId: preset.id,
    defaultFontFamily: preset.roles.paragraph.fontFamily,
    roles: cloneRoles(preset.roles),
    design: {
      ...current.design,
      ...preset.design,
      presetId: preset.id,
      insertedImage: current.design.insertedImage,
    },
  };
}

// ============================================================================
// Private User-Scoped IndexedDB Binary Store (in-memory fallback for Node/tests)
// ============================================================================

const memoryBinaryStore = new Map<string, string>();

function makeBinaryStoreKey(ownerUid: string, fontId: string): string {
  return `${ownerUid}::${fontId}`;
}

function openFontBinaryDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(FONT_BINARY_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(FONT_BINARY_STORE_NAME)) {
          db.createObjectStore(FONT_BINARY_STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function storeUserFontBinary(
  ownerUid: string,
  fontId: string,
  dataUrl: string
): Promise<void> {
  const key = makeBinaryStoreKey(ownerUid || "local", fontId);
  memoryBinaryStore.set(key, dataUrl);
  const db = await openFontBinaryDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(FONT_BINARY_STORE_NAME, "readwrite");
      tx.objectStore(FONT_BINARY_STORE_NAME).put(dataUrl, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadUserFontBinary(
  ownerUid: string,
  fontId: string
): Promise<string | null> {
  const key = makeBinaryStoreKey(ownerUid || "local", fontId);
  if (memoryBinaryStore.has(key)) {
    return memoryBinaryStore.get(key) ?? null;
  }
  const db = await openFontBinaryDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(FONT_BINARY_STORE_NAME, "readonly");
      const req = tx.objectStore(FONT_BINARY_STORE_NAME).get(key);
      req.onsuccess = () => {
        db.close();
        const result = typeof req.result === "string" ? req.result : null;
        if (result) memoryBinaryStore.set(key, result);
        resolve(result);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteUserFontBinary(
  ownerUid: string,
  fontId: string
): Promise<void> {
  const key = makeBinaryStoreKey(ownerUid || "local", fontId);
  memoryBinaryStore.delete(key);
  const db = await openFontBinaryDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(FONT_BINARY_STORE_NAME, "readwrite");
      tx.objectStore(FONT_BINARY_STORE_NAME).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  if (typeof btoa === "function") {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString("base64");
}

export function extractBase64FromDataUrl(dataUrl: string): string {
  const idx = dataUrl.indexOf(",");
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

const loadedFontFamilies = new Set<string>();

export async function registerFontFaceInBrowser(
  record: CustomFontRecord,
  dataUrl: string
): Promise<boolean> {
  if (typeof document === "undefined" || typeof FontFace === "undefined") {
    return false;
  }
  const familyKey = record.cssFamily.replace(/['"]/g, "").trim();
  if (loadedFontFamilies.has(familyKey)) return true;

  try {
    const face = new FontFace(familyKey, `url("${dataUrl}")`);
    const loaded = await face.load();
    document.fonts.add(loaded);
    loadedFontFamilies.add(familyKey);
    return true;
  } catch {
    return false;
  }
}

export function getSamplePreviewEntry(entries: JournalEntry[]): JournalEntry {
  if (entries.length > 0) return entries[0];
  return {
    id: "preview-sample",
    timestamp: new Date().toISOString(),
    category: "Gratitude",
    content:
      "Morning light moved steadily across the desk while I wrote three quiet pages. Pausing before checking messages made space for clearer thinking and deeper focus throughout the afternoon.",
    sentiment: "positive",
    moodTags: ["#clarity", "#gratitude", "#focus"],
    summary:
      "A calm morning reflection highlighting how stillness sharpens afternoon focus.",
  };
}

export function buildPaperTextureCss(
  texture: PaperTextureKind,
  mutedHex: string
): string {
  const alphaHex = "22";
  const line = `${mutedHex}${alphaHex}`;
  switch (texture) {
    case "grid":
      return `linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`;
    case "dots":
      return `radial-gradient(${mutedHex}44 1px, transparent 1px)`;
    case "ruled":
      return `repeating-linear-gradient(to bottom, transparent 0px, transparent 27px, ${mutedHex}30 28px)`;
    case "linen":
      return `repeating-linear-gradient(45deg, ${mutedHex}0C 0px, ${mutedHex}0C 2px, transparent 2px, transparent 8px)`;
    default:
      return "none";
  }
}

export function resolveFontFamilyMatch(
  cssFamily: string,
  customFonts: CustomFontRecord[]
): { custom?: CustomFontRecord; builtin?: (typeof SYSTEM_FONT_OPTIONS)[number] } {
  const clean = cssFamily.replace(/['"]/g, "").trim().toLowerCase();
  const custom = customFonts.find(
    (f) => f.cssFamily.replace(/['"]/g, "").trim().toLowerCase() === clean
  );
  if (custom) return { custom };

  const builtin = SYSTEM_FONT_OPTIONS.find(
    (b) =>
      b.cssFamily.replace(/['"]/g, "").trim().toLowerCase() === clean ||
      clean.includes(b.label.split(" ")[0].toLowerCase())
  );
  return { builtin };
}

export function parseFontOs2FsType(
  bytes: Uint8Array,
  format: SupportedFontFormat
): Os2FsTypeInfo {
  // WOFF/WOFF2 streams are compressed; avoid misreading compressed headers.
  if (format === "woff" || format === "woff2" || bytes.byteLength < 12) {
    return { code: null, kind: "unknown", label: "Not parsed (compressed webfont)" };
  }

  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const numTables = view.getUint16(4, false);
    if (numTables === 0 || numTables > 128) {
      return { code: null, kind: "unknown", label: "No SFNT table directory" };
    }

    for (let i = 0; i < numTables; i += 1) {
      const recordOffset = 12 + i * 16;
      if (recordOffset + 16 > bytes.byteLength) break;
      const tag = String.fromCharCode(
        bytes[recordOffset],
        bytes[recordOffset + 1],
        bytes[recordOffset + 2],
        bytes[recordOffset + 3]
      );
      if (tag !== "OS/2") continue;

      const tableOffset = view.getUint32(recordOffset + 8, false);
      const tableLength = view.getUint32(recordOffset + 12, false);
      // fsType is at byte offset 8 inside the OS/2 table (uint16 big-endian)
      if (tableLength < 10 || tableOffset + 10 > bytes.byteLength) {
        return { code: null, kind: "unknown", label: "Incomplete OS/2 table" };
      }

      const fsType = view.getUint16(tableOffset + 8, false);
      const baseFlags = fsType & 0x000f;
      if (baseFlags === 0) {
        return { code: fsType, kind: "installable", label: "Installable (OS/2 fsType 0)" };
      }
      if ((baseFlags & 0x0002) !== 0) {
        return {
          code: fsType,
          kind: "restricted",
          label: "Restricted License (OS/2 fsType 0x0002)",
        };
      }
      if ((baseFlags & 0x0008) !== 0) {
        return {
          code: fsType,
          kind: "editable",
          label: "Editable Embedding (OS/2 fsType 0x0008)",
        };
      }
      if ((baseFlags & 0x0004) !== 0) {
        return {
          code: fsType,
          kind: "preview-print",
          label: "Preview & Print Only (OS/2 fsType 0x0004)",
        };
      }
      return { code: fsType, kind: "unknown", label: `OS/2 fsType ${fsType}` };
    }

    return { code: null, kind: "unknown", label: "No OS/2 table found" };
  } catch {
    return { code: null, kind: "unknown", label: "Unable to read OS/2 table" };
  }
}

export interface FontLicensingStatus {
  status: "full-embed" | "web-only" | "restricted";
  badgeLabel: string;
  warningText: string | null;
}

export function getFontLicensingStatus(
  font: Pick<CustomFontRecord, "format" | "allowPdfEmbed" | "licenseNote" | "fsTypeKind">
): FontLicensingStatus {
  if (font.fsTypeKind === "restricted" || !font.allowPdfEmbed) {
    const headerNote =
      font.fsTypeKind === "restricted"
        ? "Font header OS/2 fsType marks this font as Restricted License — "
        : "Embedding restricted by license setting — ";
    return {
      status: "restricted",
      badgeLabel: "License Restricted",
      warningText: `${headerNote}PDF, HTML, and SVG exports will fall back to a standard system font.`,
    };
  }

  if (font.format !== "ttf") {
    return {
      status: "web-only",
      badgeLabel: "PDF Fallback Only",
      warningText: `${font.format.toUpperCase()} fonts keep full fidelity in HTML, SVG, and PNG exports, while direct PDF embedding requires TTF.`,
    };
  }

  if (font.fsTypeKind === "preview-print") {
    return {
      status: "full-embed",
      badgeLabel: "Preview & Print",
      warningText:
        "OS/2 header indicates Preview & Print embedding only (read-only document rendering).",
    };
  }

  return {
    status: "full-embed",
    badgeLabel:
      font.fsTypeKind === "editable" ? "Editable Embed" : "Embed Permitted",
    warningText: null,
  };
}

export type FontEmbeddingFilter = "all" | FontLicensingStatus["status"];

export function filterFontsByEmbeddingStatus(
  fonts: CustomFontRecord[],
  filter: FontEmbeddingFilter
): CustomFontRecord[] {
  if (filter === "all") return fonts;
  return fonts.filter((font) => getFontLicensingStatus(font).status === filter);
}

/**
 * Compact, PII-free, binary-free Font Studio snapshot suitable for Firestore sync.
 * Strips large inserted image dataUrls and font binary blobs (those remain private in IndexedDB).
 */
export interface CloudFontStudioPayload {
  defaultFontFamily: string;
  activePresetId: string;
  roles: RoleTypographyMap;
  design: Omit<JournalDesignConfig, "insertedImage">;
  savedPresets: TypographyPreset[];
  updatedAt: string;
}

export function extractCloudFontStudioPayload(
  state: FontStudioState
): CloudFontStudioPayload {
  const { insertedImage: _ignored, ...designWithoutImage } = state.design;
  return {
    defaultFontFamily: sanitizeCssFontFamily(state.defaultFontFamily),
    activePresetId: state.activePresetId.slice(0, 80),
    roles: cloneRoles(state.roles),
    design: { ...designWithoutImage },
    savedPresets: state.savedPresets.slice(0, 24).map((p) => ({
      ...p,
      roles: cloneRoles(p.roles),
      design: { ...p.design },
    })),
    updatedAt: state.updatedAt || new Date().toISOString(),
  };
}

export function mergeCloudFontStudioState(
  local: FontStudioState,
  cloud: Partial<CloudFontStudioPayload>,
  ownerUid: string
): FontStudioState {
  const merged = normalizeFontStudioState(
    {
      ...local,
      defaultFontFamily: cloud.defaultFontFamily ?? local.defaultFontFamily,
      activePresetId: cloud.activePresetId ?? local.activePresetId,
      roles: cloud.roles ?? local.roles,
      design: cloud.design
        ? {
            ...local.design,
            ...cloud.design,
            presetId: cloud.activePresetId || local.design.presetId,
            insertedImage: local.design.insertedImage,
          }
        : local.design,
      savedPresets: Array.isArray(cloud.savedPresets)
        ? cloud.savedPresets
        : local.savedPresets,
      updatedAt: cloud.updatedAt || local.updatedAt,
    },
    ownerUid
  );
  // Always keep local uploaded font records (binaries live in IndexedDB)
  return {
    ...merged,
    fonts: local.fonts,
  };
}



