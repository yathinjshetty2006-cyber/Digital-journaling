import { describe, expect, it, beforeEach } from "vitest";
import type { JournalEntry } from "./types";
import {
  BUILT_IN_DESIGN_PRESETS,
  MAX_FONT_FILE_BYTES,
  applyPresetToFontStudioState,
  createDefaultFontStudioState,
  extractCloudFontStudioPayload,
  mergeCloudFontStudioState,
  normalizeFontStudioState,
  parseFontOs2FsType,
  readFontStudioState,
  storeUserFontBinary,
  loadUserFontBinary,
  deleteUserFontBinary,
  validateFontFileHeader,
  writeFontStudioState,
  sanitizeSafeImageDataUrl,
  filterFontsByEmbeddingStatus,
  getFontLicensingStatus,
  CustomFontRecord,
} from "./fontStudio";
import {
  buildDesignExportFilename,
  buildJournalDesignHtmlString,
  buildJournalDesignSvgString,
  createDesignPdfDocument,
} from "./designExport";

const SAMPLE_ENTRY: JournalEntry = {
  id: "entry-1",
  timestamp: "2026-12-15T08:30:00.000Z",
  category: "Gratitude",
  content: "Quiet sunrise walk <script>alert('xss')</script> with coffee & clear thoughts.",
  sentiment: "positive",
  moodTags: ["#clarity", "#morning"],
  summary: "A calm morning walk centered the day.",
};

function makeFontBytes(tag: string | number[]): Uint8Array {
  const header =
    typeof tag === "string"
      ? Array.from(tag).map((ch) => ch.charCodeAt(0))
      : tag;
  return new Uint8Array([...header, 0, 0, 0, 0, 1, 2, 3, 4]);
}

describe("fontStudio validation & security", () => {
  it("accepts valid TTF, OTF, WOFF, and WOFF2 magic-byte headers", () => {
    expect(validateFontFileHeader("MyHand.ttf", makeFontBytes([0x00, 0x01, 0x00, 0x00])).valid).toBe(true);
    expect(validateFontFileHeader("Apple.ttf", makeFontBytes("true")).valid).toBe(true);
    expect(validateFontFileHeader("Studio.otf", makeFontBytes("OTTO")).valid).toBe(true);
    expect(validateFontFileHeader("Web.woff", makeFontBytes("wOFF")).valid).toBe(true);
    expect(validateFontFileHeader("Compact.woff2", makeFontBytes("wOF2")).valid).toBe(true);
  });

  it("rejects unsupported extensions, spoofed magic bytes, and oversized files", () => {
    expect(validateFontFileHeader("malware.exe", makeFontBytes("MZ\x90\x00")).valid).toBe(false);
    expect(validateFontFileHeader("fake.ttf", makeFontBytes("wOF2")).valid).toBe(false);
    expect(validateFontFileHeader("fake.woff2", makeFontBytes("OTTO")).valid).toBe(false);
    expect(validateFontFileHeader("empty.ttf", new Uint8Array([])).valid).toBe(false);
    expect(
      validateFontFileHeader(
        "huge.ttf",
        makeFontBytes([0x00, 0x01, 0x00, 0x00]),
        MAX_FONT_FILE_BYTES + 1
      ).valid
    ).toBe(false);
  });

  it("sanitizes unsafe image data URLs", () => {
    expect(sanitizeSafeImageDataUrl("data:image/svg+xml;base64,PHN2Zz4=")).toBe("");
    expect(sanitizeSafeImageDataUrl("javascript:alert(1)")).toBe("");
    expect(sanitizeSafeImageDataUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(
      "data:image/png;base64,iVBORw0KGgo="
    );
  });

  it("classifies font licensing status and embedding restriction warnings", () => {
    const fullEmbed = getFontLicensingStatus({
      format: "ttf",
      allowPdfEmbed: true,
      licenseNote: "SIL OFL",
    });
    expect(fullEmbed.status).toBe("full-embed");
    expect(fullEmbed.badgeLabel).toBe("Embed Permitted");
    expect(fullEmbed.warningText).toBeNull();

    const webOnly = getFontLicensingStatus({
      format: "woff2",
      allowPdfEmbed: true,
      licenseNote: "Personal webfont",
    });
    expect(webOnly.status).toBe("web-only");
    expect(webOnly.badgeLabel).toBe("PDF Fallback Only");
    expect(webOnly.warningText).toContain("WOFF2");
    expect(webOnly.warningText).toContain("TTF");

    const restricted = getFontLicensingStatus({
      format: "ttf",
      allowPdfEmbed: false,
      licenseNote: "Preview only",
    });
    expect(restricted.status).toBe("restricted");
    expect(restricted.badgeLabel).toBe("License Restricted");
    expect(restricted.warningText).toContain("restricted");
  });

  it("filters uploaded fonts by embedding restriction status", () => {
    const base: Omit<CustomFontRecord, "id" | "format" | "allowPdfEmbed"> = {
      ownerUid: "u1",
      displayName: "Sample",
      cssFamily: "DJFont-Sample",
      mimeType: "font/ttf",
      sizeBytes: 1000,
      source: "upload",
      licenseNote: "Personal",
      uploadedAt: "2026-12-15T00:00:00.000Z",
    };
    const fonts: CustomFontRecord[] = [
      { ...base, id: "f_installable", format: "ttf", allowPdfEmbed: true },
      { ...base, id: "f_editable", format: "otf", allowPdfEmbed: true },
      { ...base, id: "f_restricted", format: "ttf", allowPdfEmbed: false },
    ];

    expect(filterFontsByEmbeddingStatus(fonts, "all").map((f) => f.id)).toEqual([
      "f_installable",
      "f_editable",
      "f_restricted",
    ]);
    expect(filterFontsByEmbeddingStatus(fonts, "full-embed").map((f) => f.id)).toEqual([
      "f_installable",
    ]);
    expect(filterFontsByEmbeddingStatus(fonts, "web-only").map((f) => f.id)).toEqual([
      "f_editable",
    ]);
    expect(filterFontsByEmbeddingStatus(fonts, "restricted").map((f) => f.id)).toEqual([
      "f_restricted",
    ]);
  });
});

describe("fontStudio presets & account isolation", () => {
  beforeEach(() => {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.clear();
    }
  });

  it("includes all 8 requested built-in presets with distinct IDs", () => {
    const names = BUILT_IN_DESIGN_PRESETS.map((p) => p.name);
    expect(names).toEqual([
      "Minimalist Journal",
      "Academic Research Notes",
      "Personal Diary",
      "Dream Journal",
      "Gratitude Journal",
      "Scientific Field Notes",
      "Creative Story Journal",
      "Professional Life Reflection",
    ]);
    expect(new Set(BUILT_IN_DESIGN_PRESETS.map((p) => p.id)).size).toBe(8);
  });

  it("isolates custom fonts and state by ownerUid and keeps Digihand metadata", () => {
    const base = createDefaultFontStudioState();
    const aliceFont: CustomFontRecord = {
      id: "f_alice",
      ownerUid: "alice",
      displayName: "Alice Handwriting",
      cssFamily: "DJFont-Alice-01",
      format: "ttf",
      mimeType: "font/ttf",
      sizeBytes: 12000,
      source: "digihand",
      licenseNote: "Personal Digihand export",
      allowPdfEmbed: true,
      uploadedAt: "2026-12-15T00:00:00.000Z",
    };

    const bobNormalized = normalizeFontStudioState(
      { ...base, fonts: [aliceFont] },
      "bob"
    );
    expect(bobNormalized.fonts).toHaveLength(0);

    const aliceNormalized = normalizeFontStudioState(
      { ...base, fonts: [aliceFont], defaultFontFamily: aliceFont.cssFamily },
      "alice"
    );
    expect(aliceNormalized.fonts).toHaveLength(1);
    expect(aliceNormalized.fonts[0].source).toBe("digihand");
    expect(aliceNormalized.defaultFontFamily).toBe(aliceFont.cssFamily);
  });

  it("persists presets and user-scoped binaries", async () => {
    const dreamPreset = BUILT_IN_DESIGN_PRESETS.find((p) => p.id === "dream-journal")!;
    const next = applyPresetToFontStudioState(createDefaultFontStudioState(), dreamPreset);
    writeFontStudioState(next, "user_42");
    const restored = readFontStudioState("user_42");

    // In Node without localStorage, readFontStudioState safely returns default
    if (typeof window !== "undefined" && window.localStorage) {
      expect(restored.activePresetId).toBe("dream-journal");
      expect(restored.design.texture).toBe("dots");
    } else {
      expect(restored.activePresetId).toBe("minimalist-journal");
    }

    await storeUserFontBinary("user_42", "font_x", "data:font/ttf;base64,AAEAAA==");
    expect(await loadUserFontBinary("user_42", "font_x")).toBe("data:font/ttf;base64,AAEAAA==");
    expect(await loadUserFontBinary("other_user", "font_x")).toBeNull();
    await deleteUserFontBinary("user_42", "font_x");
    expect(await loadUserFontBinary("user_42", "font_x")).toBeNull();
  });
});

describe("designExport SVG, HTML, PDF & Canva outputs", () => {
  it("generates XSS-safe SVG and respects font embedding license flag", () => {
    const state = createDefaultFontStudioState();
    const restrictedFont: CustomFontRecord = {
      id: "f_restricted",
      ownerUid: "u1",
      displayName: "Restricted Script",
      cssFamily: "DJFont-Restricted-99",
      format: "woff2",
      mimeType: "font/woff2",
      sizeBytes: 4000,
      source: "upload",
      licenseNote: "Preview only",
      allowPdfEmbed: false,
      uploadedAt: "2026-12-15T00:00:00.000Z",
    };
    state.fonts = [restrictedFont];
    state.roles.title.fontFamily = restrictedFont.cssFamily;

    const svgResult = buildJournalDesignSvgString(
      { entry: SAMPLE_ENTRY, state, ownerUid: "u1" },
      { f_restricted: "data:font/woff2;base64,d09GMg==" }
    );
    expect(svgResult.svg.startsWith("<svg")).toBe(true);
    expect(svgResult.svg).not.toContain("<script>");
    expect(svgResult.svg).toContain("&lt;script&gt;");
    expect(svgResult.svg).not.toContain("@font-face");
    expect(svgResult.warnings.length).toBeGreaterThan(0);

    // When licensed and permitted, embeds @font-face
    state.fonts[0].allowPdfEmbed = true;
    const licensedSvg = buildJournalDesignSvgString(
      { entry: SAMPLE_ENTRY, state, ownerUid: "u1" },
      { f_restricted: "data:font/woff2;base64,d09GMg==" }
    );
    expect(licensedSvg.svg).toContain("@font-face");
    expect(licensedSvg.embeddedFontNames).toContain("Restricted Script");
  });

  it("generates self-contained XSS-safe HTML document", () => {
    const state = createDefaultFontStudioState();
    const { html } = buildJournalDesignHtmlString({ entry: SAMPLE_ENTRY, state });
    expect(html.toLowerCase()).toContain("<!doctype html>");
    expect(html).not.toContain("<script>alert('xss')</script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("Page 1 of 1");
  });

  it("builds valid PDF binary and warns honestly for non-TTF fonts", () => {
    const state = createDefaultFontStudioState();
    const otfFont: CustomFontRecord = {
      id: "f_otf",
      ownerUid: "u1",
      displayName: "Digihand OTF",
      cssFamily: "DJFont-Digihand-OTF",
      format: "otf",
      mimeType: "font/otf",
      sizeBytes: 8000,
      source: "digihand",
      licenseNote: "Personal",
      allowPdfEmbed: true,
      uploadedAt: "2026-12-15T00:00:00.000Z",
    };
    state.fonts = [otfFont];
    state.roles.paragraph.fontFamily = otfFont.cssFamily;

    const { doc, warnings } = createDesignPdfDocument(
      { entry: SAMPLE_ENTRY, state, ownerUid: "u1" },
      { f_otf: "data:font/otf;base64,T1RUTw==" }
    );
    const pdfOutput = doc.output("arraybuffer");
    const header = new TextDecoder().decode(new Uint8Array(pdfOutput.slice(0, 5)));
    expect(header).toBe("%PDF-");
    expect(warnings.some((w) => w.includes("TTF"))).toBe(true);

    expect(buildDesignExportFilename(SAMPLE_ENTRY, state.design, "pdf", true)).toBe(
      "gratitude-minimalist-journal-2026-12-15-canva.pdf"
    );
    expect(buildDesignExportFilename(SAMPLE_ENTRY, state.design, "png", true)).toBe(
      "gratitude-minimalist-journal-2026-12-15-canva.png"
    );
  });
});

function makeSfntWithOs2FsType(fsType: number): Uint8Array {
  // 12-byte offset table + 16-byte OS/2 table record + 10-byte OS/2 table body
  const buf = new Uint8Array(38);
  const view = new DataView(buf.buffer);
  // TTF signature 0x00010000
  view.setUint32(0, 0x00010000, false);
  // numTables = 1
  view.setUint16(4, 1, false);
  // Table tag "OS/2"
  buf[12] = "O".charCodeAt(0);
  buf[13] = "S".charCodeAt(0);
  buf[14] = "/".charCodeAt(0);
  buf[15] = "2".charCodeAt(0);
  // tableOffset = 28, tableLength = 10
  view.setUint32(20, 28, false);
  view.setUint32(24, 10, false);
  // OS/2 fsType at offset 28 + 8 = 36
  view.setUint16(36, fsType, false);
  return buf;
}

describe("OS/2 fsType parsing & cloud sync payloads", () => {
  it("reads OS/2 fsType flags safely for TTF/OTF and skips compressed WOFF/WOFF2", () => {
    expect(parseFontOs2FsType(makeSfntWithOs2FsType(0x0000), "ttf").kind).toBe("installable");
    expect(parseFontOs2FsType(makeSfntWithOs2FsType(0x0002), "ttf").kind).toBe("restricted");
    expect(parseFontOs2FsType(makeSfntWithOs2FsType(0x0004), "ttf").kind).toBe("preview-print");
    expect(parseFontOs2FsType(makeSfntWithOs2FsType(0x0008), "otf").kind).toBe("editable");
    expect(parseFontOs2FsType(makeFontBytes("wOF2"), "woff2").kind).toBe("unknown");

    // Restricted OS/2 header overrides allowPdfEmbed=true in licensing badge
    const status = getFontLicensingStatus({
      format: "ttf",
      allowPdfEmbed: true,
      licenseNote: "Commercial",
      fsTypeKind: "restricted",
    });
    expect(status.status).toBe("restricted");
    expect(status.warningText).toContain("OS/2 fsType");
  });

  it("strips inserted images and binaries in cloud payload and preserves local fonts on merge", () => {
    const local = createDefaultFontStudioState();
    const localFont: CustomFontRecord = {
      id: "f_local",
      ownerUid: "alice",
      displayName: "Local Hand",
      cssFamily: "DJFont-Local-01",
      format: "ttf",
      mimeType: "font/ttf",
      sizeBytes: 5000,
      source: "digihand",
      licenseNote: "Personal",
      allowPdfEmbed: true,
      uploadedAt: "2026-12-15T00:00:00.000Z",
    };
    local.fonts = [localFont];
    local.design.insertedImage = {
      dataUrl: "data:image/png;base64,iVBORw0KGgo=",
      alt: "Sketch",
      caption: "",
      position: "top",
      widthPercent: 100,
    };

    const payload = extractCloudFontStudioPayload(local);
    expect("insertedImage" in payload.design).toBe(false);
    expect("fonts" in payload).toBe(false);

    const merged = mergeCloudFontStudioState(
      local,
      {
        defaultFontFamily: "'Georgia', serif",
        activePresetId: "dream-journal",
      },
      "alice"
    );
    expect(merged.defaultFontFamily).toBe("'Georgia', serif");
    expect(merged.activePresetId).toBe("dream-journal");
    expect(merged.fonts).toHaveLength(1);
    expect(merged.fonts[0].id).toBe("f_local");
    expect(merged.design.insertedImage?.dataUrl).toBe("data:image/png;base64,iVBORw0KGgo=");
  });
});

