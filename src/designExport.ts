import { jsPDF } from "jspdf";
import { JournalEntry, ReadingSpeed } from "./types";
import {
  CustomFontRecord,
  FontStudioState,
  JournalDesignConfig,
  RoleTypographyMap,
  extractBase64FromDataUrl,
  loadUserFontBinary,
  resolveFontFamilyMatch,
} from "./fontStudio";
import { buildSingleEntryPdfModel, sanitizePdfText } from "./pdfExport";

export type DesignExportFormat = "pdf" | "png" | "svg" | "html" | "canva-pdf" | "canva-png";

export interface DesignExportContext {
  entry: JournalEntry;
  state: FontStudioState;
  ownerUid?: string | null;
  readingSpeed?: ReadingSpeed;
  pageNumber?: number;
  totalPages?: number;
  fontBinaries?: Record<string, string>; // fontId -> dataUrl (optional preload for sync tests/exports)
}

export interface DesignExportResult {
  format: DesignExportFormat;
  filename: string;
  warnings: string[];
  embeddedFontNames: string[];
  pageCount: number;
}

export function escapeXml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function escapeHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : "0F172A";
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function slugifyFilenamePart(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "journal-design"
  );
}

export function buildDesignExportFilename(
  entry: JournalEntry,
  design: JournalDesignConfig,
  ext: "pdf" | "png" | "svg" | "html",
  canvaSuffix = false
): string {
  const cat = slugifyFilenamePart(entry.category);
  const preset = slugifyFilenamePart(design.presetId || "custom");
  const datePart = new Date(entry.timestamp || Date.now());
  const y = Number.isNaN(datePart.getTime()) ? new Date().getFullYear() : datePart.getFullYear();
  const m = String(
    (Number.isNaN(datePart.getTime()) ? new Date().getMonth() : datePart.getMonth()) + 1
  ).padStart(2, "0");
  const d = String(
    Number.isNaN(datePart.getTime()) ? new Date().getDate() : datePart.getDate()
  ).padStart(2, "0");
  return `${cat}-${preset}-${y}-${m}-${d}${canvaSuffix ? "-canva" : ""}.${ext}`;
}

export async function preloadCustomFontBinaries(
  ownerUid: string | null | undefined,
  fonts: CustomFontRecord[],
  provided?: Record<string, string>
): Promise<Record<string, string>> {
  const result: Record<string, string> = { ...(provided || {}) };
  const uid = ownerUid || "local";
  for (const font of fonts) {
    if (result[font.id] || !font.allowPdfEmbed) continue;
    const binary = await loadUserFontBinary(uid, font.id);
    if (binary) {
      result[font.id] = binary;
    }
  }
  return result;
}

function wrapLines(text: string, maxChars: number): string[] {
  const paragraphs = String(text || "").split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = "";
    for (const word of words) {
      if (!current) {
        current = word;
      } else if ((current + " " + word).length <= maxChars) {
        current += " " + word;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function getPageMetricsPx(design: JournalDesignConfig): {
  width: number;
  height: number;
  pad: number;
  gap: number;
} {
  const isA4 = design.pageFormat === "a4";
  const width = isA4 ? 794 : 816; // 96 DPI approx
  const height = isA4 ? 1123 : 1056;
  const pad = design.margin === "narrow" ? 44 : design.margin === "wide" ? 84 : 62;
  const gap = design.spacing === "compact" ? 16 : design.spacing === "airy" ? 30 : 22;
  return { width, height, pad, gap };
}

function resolveCssFallbackFamily(family: string, customFonts: CustomFontRecord[]): string {
  const match = resolveFontFamilyMatch(family, customFonts);
  if (match.custom) {
    return `"${match.custom.cssFamily.replace(/['"]/g, "")}", Georgia, serif`;
  }
  return match.builtin?.cssFamily || family;
}

export function buildFontFaceCss(
  roles: RoleTypographyMap,
  customFonts: CustomFontRecord[],
  binaries: Record<string, string>
): { css: string; embeddedFontNames: string[]; warnings: string[] } {
  const usedNames = new Set(
    Object.values(roles).map((r) => r.fontFamily.replace(/['"]/g, "").trim().toLowerCase())
  );
  const embeddedFontNames: string[] = [];
  const warnings: string[] = [];
  let css = "";

  for (const font of customFonts) {
    const key = font.cssFamily.replace(/['"]/g, "").trim().toLowerCase();
    if (!usedNames.has(key)) continue;

    if (!font.allowPdfEmbed) {
      warnings.push(
        `"${font.displayName}" embedding is disabled by its license setting; a fallback font was used.`
      );
      continue;
    }

    const dataUrl = binaries[font.id];
    if (!dataUrl) {
      warnings.push(
        `Binary data for "${font.displayName}" was not available locally; a fallback font was used.`
      );
      continue;
    }

    const fmtHint =
      font.format === "ttf"
        ? "truetype"
        : font.format === "otf"
          ? "opentype"
          : font.format;
    const cleanFamily = font.cssFamily.replace(/['"]/g, "");
    css += `@font-face { font-family: "${escapeXml(cleanFamily)}"; src: url("${dataUrl}") format("${fmtHint}"); font-display: block; }\n`;
    embeddedFontNames.push(font.displayName);
  }

  return { css, embeddedFontNames, warnings };
}

function renderSvgTexturePattern(
  design: JournalDesignConfig,
  width: number,
  height: number
): string {
  if (design.texture === "plain") return "";
  const stroke = escapeXml(design.mutedColor);
  if (design.texture === "grid") {
    return `<defs><pattern id="paperTex" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="${stroke}" stroke-opacity="0.14" stroke-width="0.75"/></pattern></defs><rect width="${width}" height="${height}" fill="url(#paperTex)"/>`;
  }
  if (design.texture === "dots") {
    return `<defs><pattern id="paperTex" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="${stroke}" fill-opacity="0.22"/></pattern></defs><rect width="${width}" height="${height}" fill="url(#paperTex)"/>`;
  }
  if (design.texture === "ruled") {
    return `<defs><pattern id="paperTex" width="100" height="28" patternUnits="userSpaceOnUse"><line x1="0" y1="27" x2="100" y2="27" stroke="${stroke}" stroke-opacity="0.18" stroke-width="0.8"/></pattern></defs><rect width="${width}" height="${height}" fill="url(#paperTex)"/>`;
  }
  if (design.texture === "linen") {
    return `<defs><pattern id="paperTex" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="12" stroke="${stroke}" stroke-opacity="0.06" stroke-width="1"/></pattern></defs><rect width="${width}" height="${height}" fill="url(#paperTex)"/>`;
  }
  return "";
}

function renderSvgDivider(
  design: JournalDesignConfig,
  x: number,
  y: number,
  w: number
): string {
  if (design.dividerStyle === "none") return "";
  const accent = escapeXml(design.accentColor);
  const muted = escapeXml(design.mutedColor);
  if (design.dividerStyle === "hairline") {
    return `<line x1="${x}" y1="${y}" x2="${x + w}" y2="${y}" stroke="${muted}" stroke-opacity="0.35" stroke-width="1"/>`;
  }
  if (design.dividerStyle === "double") {
    return `<line x1="${x}" y1="${y}" x2="${x + w}" y2="${y}" stroke="${accent}" stroke-opacity="0.65" stroke-width="1.2"/><line x1="${x}" y1="${y + 4}" x2="${x + w}" y2="${y + 4}" stroke="${muted}" stroke-opacity="0.35" stroke-width="0.8"/>`;
  }
  if (design.dividerStyle === "dots") {
    const cx = x + w / 2;
    return `<circle cx="${cx - 14}" cy="${y}" r="2" fill="${accent}"/><circle cx="${cx}" cy="${y}" r="2.5" fill="${accent}"/><circle cx="${cx + 14}" cy="${y}" r="2" fill="${accent}"/>`;
  }
  // ornament
  const cx = x + w / 2;
  return `<line x1="${x}" y1="${y}" x2="${cx - 24}" y2="${y}" stroke="${muted}" stroke-opacity="0.35" stroke-width="1"/><polygon points="${cx},${y - 5} ${cx + 6},${y} ${cx},${y + 5} ${cx - 6},${y}" fill="${accent}" fill-opacity="0.85"/><line x1="${cx + 24}" y1="${y}" x2="${x + w}" y2="${y}" stroke="${muted}" stroke-opacity="0.35" stroke-width="1"/>`;
}

export function buildJournalDesignSvgString(
  ctx: DesignExportContext,
  fontBinaries: Record<string, string> = {}
): { svg: string; width: number; height: number; warnings: string[]; embeddedFontNames: string[] } {
  const { state, entry, readingSpeed = "average", pageNumber = 1, totalPages = 1 } = ctx;
  const { design, roles, fonts } = state;
  const { width, height, pad, gap } = getPageMetricsPx(design);
  const contentWidth = width - pad * 2;
  const model = buildSingleEntryPdfModel(entry, { readingSpeed });
  const { css: fontFaceCss, embeddedFontNames, warnings } = buildFontFaceCss(roles, fonts, fontBinaries);

  const fTitle = escapeXml(resolveCssFallbackFamily(roles.title.fontFamily, fonts));
  const fHeading = escapeXml(resolveCssFallbackFamily(roles.heading.fontFamily, fonts));
  const fBody = escapeXml(resolveCssFallbackFamily(roles.paragraph.fontFamily, fonts));
  const fDate = escapeXml(resolveCssFallbackFamily(roles.date.fontFamily, fonts));
  const fQuote = escapeXml(resolveCssFallbackFamily(roles.quote.fontFamily, fonts));
  const fCaption = escapeXml(resolveCssFallbackFamily(roles.caption.fontFamily, fonts));

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
  );
  if (fontFaceCss) {
    parts.push(`<style>${fontFaceCss}</style>`);
  }

  // Background & texture
  parts.push(`<rect width="${width}" height="${height}" fill="${escapeXml(design.backgroundColor)}"/>`);
  parts.push(renderSvgTexturePattern(design, width, height));

  // Optional background image
  if (design.insertedImage && design.insertedImage.position === "background") {
    parts.push(
      `<image href="${escapeXml(design.insertedImage.dataUrl)}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" opacity="0.14"/>`
    );
  }

  // Decorative top bar / frame
  if (design.showDecorativeElements) {
    parts.push(`<rect x="0" y="0" width="${width}" height="8" fill="${escapeXml(design.accentColor)}"/>`);
    if (design.layout === "letterhead" || design.layout === "editorial") {
      parts.push(
        `<rect x="${Math.round(pad * 0.45)}" y="${Math.round(pad * 0.45)}" width="${width - Math.round(pad * 0.9)}" height="${height - Math.round(pad * 0.9)}" fill="none" stroke="${escapeXml(design.accentColor)}" stroke-opacity="0.2" stroke-width="1" rx="8"/>`
      );
    }
  }

  let y = pad;

  // Header
  if (design.headerText.trim() || design.showCategory) {
    if (design.headerText.trim()) {
      parts.push(
        `<text x="${pad}" y="${y}" font-family="${fCaption}" font-size="${roles.caption.fontSizePx}" font-weight="${roles.caption.fontWeight}" fill="${escapeXml(design.mutedColor)}" letter-spacing="${roles.caption.letterSpacingEm}em">${escapeXml(design.headerText.trim())}</text>`
      );
    }
    if (design.showCategory) {
      parts.push(
        `<text x="${width - pad}" y="${y}" text-anchor="end" font-family="${fDate}" font-size="${roles.date.fontSizePx}" font-weight="${roles.date.fontWeight}" fill="${escapeXml(design.accentColor)}" letter-spacing="${roles.date.letterSpacingEm}em">${escapeXml(entry.category.toUpperCase())}</text>`
      );
    }
    y += Math.max(14, roles.caption.fontSizePx) + 8;
    parts.push(
      `<line x1="${pad}" y1="${y}" x2="${width - pad}" y2="${y}" stroke="${escapeXml(design.mutedColor)}" stroke-opacity="0.25" stroke-width="0.75"/>`
    );
    y += gap;
  }

  // Date & metadata
  if (design.showDate) {
    const metaText = `${model.formattedDate} · ${model.sentimentLabel} · ${model.readingTimeLabel}`;
    parts.push(
      `<text x="${pad}" y="${y}" font-family="${fDate}" font-size="${roles.date.fontSizePx}" font-weight="${roles.date.fontWeight}" fill="${escapeXml(design.mutedColor)}" letter-spacing="${roles.date.letterSpacingEm}em">${escapeXml(metaText)}</text>`
    );
    y += Math.max(16, roles.date.fontSizePx * 1.6);
  }

  // Title
  const titleChars = Math.max(24, Math.floor(contentWidth / (roles.title.fontSizePx * 0.56)));
  const titleLines = wrapLines(model.title, titleChars).slice(0, 3);
  for (const line of titleLines) {
    parts.push(
      `<text x="${pad}" y="${y + roles.title.fontSizePx * 0.85}" font-family="${fTitle}" font-size="${roles.title.fontSizePx}" font-weight="${roles.title.fontWeight}" fill="${escapeXml(design.textColor)}" letter-spacing="${roles.title.letterSpacingEm}em">${escapeXml(line)}</text>`
    );
    y += roles.title.fontSizePx * roles.title.lineHeight;
  }

  // Tags
  if (design.showTags && model.moodTags.length > 0) {
    y += 4;
    parts.push(
      `<text x="${pad}" y="${y + roles.caption.fontSizePx}" font-family="${fDate}" font-size="${roles.date.fontSizePx}" fill="${escapeXml(design.accentColor)}">${escapeXml(model.moodTags.join("   "))}</text>`
    );
    y += roles.date.fontSizePx + gap * 0.65;
  } else {
    y += gap * 0.5;
  }

  parts.push(renderSvgDivider(design, pad, y, contentWidth));
  y += gap;

  // Top image
  if (design.insertedImage && design.insertedImage.position === "top") {
    const imgW = Math.round((contentWidth * design.insertedImage.widthPercent) / 100);
    const imgH = Math.min(220, Math.round(imgW * 0.42));
    const imgX = pad + Math.round((contentWidth - imgW) / 2);
    parts.push(
      `<image href="${escapeXml(design.insertedImage.dataUrl)}" x="${imgX}" y="${y}" width="${imgW}" height="${imgH}" preserveAspectRatio="xMidYMid cover"/>`
    );
    y += imgH + 14;
    if (design.insertedImage.caption.trim()) {
      parts.push(
        `<text x="${width / 2}" y="${y}" text-anchor="middle" font-family="${fCaption}" font-size="${roles.caption.fontSizePx}" fill="${escapeXml(design.mutedColor)}">${escapeXml(design.insertedImage.caption.trim())}</text>`
      );
      y += roles.caption.fontSizePx + gap * 0.6;
    } else {
      y += gap * 0.4;
    }
  }

  // Summary / Quote block
  if (design.showSummary && model.summary) {
    const qChars = Math.max(30, Math.floor((contentWidth - 36) / (roles.quote.fontSizePx * 0.54)));
    const qLines = wrapLines(`“${model.summary}”`, qChars).slice(0, 4);
    const boxH = qLines.length * roles.quote.fontSizePx * roles.quote.lineHeight + 24;
    parts.push(
      `<rect x="${pad}" y="${y}" width="${contentWidth}" height="${boxH}" rx="10" fill="${escapeXml(design.accentColor)}" fill-opacity="0.06" stroke="${escapeXml(design.accentColor)}" stroke-opacity="0.22" stroke-width="1"/>`
    );
    let qy = y + 20;
    for (const line of qLines) {
      parts.push(
        `<text x="${pad + 18}" y="${qy}" font-family="${fQuote}" font-size="${roles.quote.fontSizePx}" font-style="italic" font-weight="${roles.quote.fontWeight}" fill="${escapeXml(design.textColor)}">${escapeXml(line)}</text>`
      );
      qy += roles.quote.fontSizePx * roles.quote.lineHeight;
    }
    y += boxH + gap;
  }

  // Narrative heading
  parts.push(
    `<text x="${pad}" y="${y}" font-family="${fHeading}" font-size="${roles.heading.fontSizePx}" font-weight="${roles.heading.fontWeight}" fill="${escapeXml(design.accentColor)}" letter-spacing="${roles.heading.letterSpacingEm}em">Journal Reflection</text>`
  );
  y += roles.heading.fontSizePx * 1.45;

  const isSideImage = design.insertedImage?.position === "side";
  const bodyColumnWidth = isSideImage
    ? Math.round(contentWidth * 0.62)
    : design.layout === "two-column"
      ? Math.round((contentWidth - 28) / 2)
      : contentWidth;

  const bodyChars = Math.max(24, Math.floor(bodyColumnWidth / (roles.paragraph.fontSizePx * 0.53)));
  const maxBodyBottom =
    height - pad - (design.insertedImage?.position === "bottom" ? 190 : 52);
  const bodyLines = wrapLines(
    model.content || "No narrative content recorded for this entry.",
    bodyChars
  );

  if (design.layout === "two-column" && !isSideImage) {
    let col = 0;
    let cy = y;
    const colStartY = y;
    for (const line of bodyLines) {
      if (cy > maxBodyBottom) {
        if (col === 0) {
          col = 1;
          cy = colStartY;
        } else {
          break;
        }
      }
      const xPos = col === 0 ? pad : pad + bodyColumnWidth + 28;
      if (line) {
        parts.push(
          `<text x="${xPos}" y="${cy}" font-family="${fBody}" font-size="${roles.paragraph.fontSizePx}" font-weight="${roles.paragraph.fontWeight}" fill="${escapeXml(design.textColor)}" letter-spacing="${roles.paragraph.letterSpacingEm}em">${escapeXml(line)}</text>`
        );
      }
      cy += roles.paragraph.fontSizePx * roles.paragraph.lineHeight;
    }
    y = Math.max(y + 40, cy + gap);
  } else {
    let cy = y;
    for (const line of bodyLines) {
      if (cy > maxBodyBottom) break;
      if (line) {
        parts.push(
          `<text x="${pad}" y="${cy}" font-family="${fBody}" font-size="${roles.paragraph.fontSizePx}" font-weight="${roles.paragraph.fontWeight}" fill="${escapeXml(design.textColor)}" letter-spacing="${roles.paragraph.letterSpacingEm}em">${escapeXml(line)}</text>`
        );
      }
      cy += roles.paragraph.fontSizePx * roles.paragraph.lineHeight;
    }

    if (isSideImage && design.insertedImage) {
      const sideW = contentWidth - bodyColumnWidth - 20;
      const sideH = Math.min(240, Math.round(sideW * 0.9));
      const sideX = pad + bodyColumnWidth + 20;
      parts.push(
        `<image href="${escapeXml(design.insertedImage.dataUrl)}" x="${sideX}" y="${y - roles.heading.fontSizePx * 0.4}" width="${sideW}" height="${sideH}" preserveAspectRatio="xMidYMid cover"/>`
      );
      if (design.insertedImage.caption.trim()) {
        parts.push(
          `<text x="${sideX + sideW / 2}" y="${y + sideH + 10}" text-anchor="middle" font-family="${fCaption}" font-size="${roles.caption.fontSizePx}" fill="${escapeXml(design.mutedColor)}">${escapeXml(design.insertedImage.caption.trim())}</text>`
        );
      }
      cy = Math.max(cy, y + sideH + 24);
    }
    y = cy + gap * 0.7;
  }

  // Bottom image
  if (design.insertedImage && design.insertedImage.position === "bottom") {
    const imgW = Math.round((contentWidth * design.insertedImage.widthPercent) / 100);
    const imgH = Math.min(160, Math.round(imgW * 0.36));
    const imgX = pad + Math.round((contentWidth - imgW) / 2);
    const imgY = Math.min(y, height - pad - imgH - 42);
    parts.push(
      `<image href="${escapeXml(design.insertedImage.dataUrl)}" x="${imgX}" y="${imgY}" width="${imgW}" height="${imgH}" preserveAspectRatio="xMidYMid cover"/>`
    );
    if (design.insertedImage.caption.trim()) {
      parts.push(
        `<text x="${width / 2}" y="${imgY + imgH + 14}" text-anchor="middle" font-family="${fCaption}" font-size="${roles.caption.fontSizePx}" fill="${escapeXml(design.mutedColor)}">${escapeXml(design.insertedImage.caption.trim())}</text>`
      );
    }
  }

  // Structured details snippet (if room)
  if (design.showStructuredDetails && model.detailSections.length > 0 && y < height - pad - 85) {
    const sec = model.detailSections[0];
    parts.push(renderSvgDivider(design, pad, y, contentWidth));
    y += gap * 0.75;
    parts.push(
      `<text x="${pad}" y="${y}" font-family="${fHeading}" font-size="${Math.max(11, roles.heading.fontSizePx - 1)}" font-weight="${roles.heading.fontWeight}" fill="${escapeXml(design.accentColor)}">${escapeXml(sec.title)}</text>`
    );
    y += roles.caption.fontSizePx + 10;
    for (const item of (sec.items || []).slice(0, 4)) {
      if (y > height - pad - 36) break;
      parts.push(
        `<text x="${pad}" y="${y}" font-family="${fCaption}" font-size="${roles.caption.fontSizePx}" fill="${escapeXml(design.mutedColor)}">${escapeXml(item.label)}: <tspan fill="${escapeXml(design.textColor)}">${escapeXml(item.value)}</tspan></text>`
      );
      y += roles.caption.fontSizePx * 1.6;
    }
  }

  // Footer & Page numbering
  const footerY = height - Math.round(pad * 0.55);
  parts.push(
    `<line x1="${pad}" y1="${footerY - 16}" x2="${width - pad}" y2="${footerY - 16}" stroke="${escapeXml(design.mutedColor)}" stroke-opacity="0.25" stroke-width="0.75"/>`
  );
  if (design.footerText.trim()) {
    parts.push(
      `<text x="${pad}" y="${footerY}" font-family="${fCaption}" font-size="${roles.caption.fontSizePx}" fill="${escapeXml(design.mutedColor)}">${escapeXml(design.footerText.trim())}</text>`
    );
  }
  if (design.showPageNumber) {
    parts.push(
      `<text x="${width - pad}" y="${footerY}" text-anchor="end" font-family="${fDate}" font-size="${roles.date.fontSizePx}" fill="${escapeXml(design.mutedColor)}">Page ${pageNumber} of ${totalPages}</text>`
    );
  }

  parts.push(`</svg>`);
  return { svg: parts.join("\n"), width, height, warnings, embeddedFontNames };
}

export function buildJournalDesignHtmlString(
  ctx: DesignExportContext,
  fontBinaries: Record<string, string> = {}
): { html: string; warnings: string[]; embeddedFontNames: string[] } {
  const { state, entry, readingSpeed = "average", pageNumber = 1, totalPages = 1 } = ctx;
  const { design, roles, fonts } = state;
  const model = buildSingleEntryPdfModel(entry, { readingSpeed });
  const { css: fontFaceCss, embeddedFontNames, warnings } = buildFontFaceCss(roles, fonts, fontBinaries);

  const pageSizeCss = design.pageFormat === "a4" ? "A4" : "letter";
  const padPx = design.margin === "narrow" ? 36 : design.margin === "wide" ? 72 : 52;
  const gapPx = design.spacing === "compact" ? 16 : design.spacing === "airy" ? 28 : 22;

  const textureCss =
    design.texture === "grid"
      ? `background-image: linear-gradient(to right, ${design.mutedColor}22 1px, transparent 1px), linear-gradient(to bottom, ${design.mutedColor}22 1px, transparent 1px); background-size: 24px 24px;`
      : design.texture === "dots"
        ? `background-image: radial-gradient(${design.mutedColor}38 1px, transparent 1px); background-size: 18px 18px;`
        : design.texture === "ruled"
          ? `background-image: repeating-linear-gradient(to bottom, transparent 0px, transparent 27px, ${design.mutedColor}26 28px);`
          : design.texture === "linen"
            ? `background-image: repeating-linear-gradient(45deg, ${design.mutedColor}0F 0px, ${design.mutedColor}0F 2px, transparent 2px, transparent 8px);`
            : "";

  const fTitle = resolveCssFallbackFamily(roles.title.fontFamily, fonts);
  const fHeading = resolveCssFallbackFamily(roles.heading.fontFamily, fonts);
  const fBody = resolveCssFallbackFamily(roles.paragraph.fontFamily, fonts);
  const fDate = resolveCssFallbackFamily(roles.date.fontFamily, fonts);
  const fQuote = resolveCssFallbackFamily(roles.quote.fontFamily, fonts);
  const fCaption = resolveCssFallbackFamily(roles.caption.fontFamily, fonts);

  const dividerHtml =
    design.dividerStyle === "none"
      ? ""
      : design.dividerStyle === "double"
        ? `<hr style="border:0;border-top:1px solid ${design.accentColor};border-bottom:1px solid ${design.mutedColor}44;height:4px;margin:${gapPx}px 0;" />`
        : design.dividerStyle === "dots"
          ? `<div style="text-align:center;color:${design.accentColor};letter-spacing:0.6em;margin:${gapPx}px 0;">&bull;&bull;&bull;</div>`
          : design.dividerStyle === "ornament"
            ? `<div style="text-align:center;color:${design.accentColor};margin:${gapPx}px 0;font-size:12px;">&#9472;&#9472; &#9670; &#9472;&#9472;</div>`
            : `<hr style="border:0;border-top:1px solid ${design.mutedColor}44;margin:${gapPx}px 0;" />`;

  const imgHtml = (pos: "top" | "side" | "bottom") => {
    if (!design.insertedImage || design.insertedImage.position !== pos) return "";
    const widthStyle =
      pos === "side" ? "width:100%;" : `width:${design.insertedImage.widthPercent}%;`;
    return `<figure style="margin:${pos === "top" ? `0 auto ${gapPx}px` : pos === "bottom" ? `${gapPx}px auto 0` : "0"};${widthStyle}text-align:center;">
      <img src="${escapeHtml(design.insertedImage.dataUrl)}" alt="${escapeHtml(design.insertedImage.alt)}" style="max-width:100%;border-radius:10px;display:block;margin:0 auto;" />
      ${design.insertedImage.caption.trim() ? `<figcaption style="margin-top:8px;font-family:${escapeHtml(fCaption)};font-size:${roles.caption.fontSizePx}px;color:${design.mutedColor};">${escapeHtml(design.insertedImage.caption)}</figcaption>` : ""}
    </figure>`;
  };

  const detailHtml =
    design.showStructuredDetails && model.detailSections.length > 0
      ? model.detailSections
          .map(
            (sec) => `<section style="margin-top:${gapPx}px;">
              <h3 style="margin:0 0 10px;font-family:${escapeHtml(fHeading)};font-size:${roles.heading.fontSizePx}px;font-weight:${roles.heading.fontWeight};color:${design.accentColor};">${escapeHtml(sec.title)}</h3>
              ${(sec.items || []).length ? `<dl style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:0;">${(sec.items || []).map((it) => `<div><dt style="font-family:${escapeHtml(fCaption)};font-size:${Math.max(10, roles.caption.fontSizePx - 1)}px;color:${design.mutedColor};">${escapeHtml(it.label)}</dt><dd style="margin:2px 0 0;font-family:${escapeHtml(fBody)};font-size:${Math.max(12, roles.paragraph.fontSizePx - 1)}px;color:${design.textColor};">${escapeHtml(it.value)}</dd></div>`).join("")}</dl>` : ""}
            </section>`
          )
          .join("\n")
      : "";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(model.title)}</title>
  <style>
    ${fontFaceCss}
    @page { size: ${pageSizeCss}; margin: 0; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 32px 16px; background: #e5e7eb; color: ${design.textColor}; }
    .sheet {
      max-width: ${design.pageFormat === "a4" ? "210mm" : "8.5in"};
      min-height: ${design.pageFormat === "a4" ? "297mm" : "11in"};
      margin: 0 auto;
      background-color: ${design.backgroundColor};
      ${textureCss}
      padding: ${padPx}px;
      position: relative;
      display: flex;
      flex-direction: column;
      border-top: ${design.showDecorativeElements ? `8px solid ${design.accentColor}` : "none"};
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.12);
    }
    .narrative {
      ${design.layout === "two-column" && design.insertedImage?.position !== "side" ? "column-count: 2; column-gap: 28px;" : ""}
      white-space: pre-wrap;
      font-family: ${escapeHtml(fBody)};
      font-size: ${roles.paragraph.fontSizePx}px;
      font-weight: ${roles.paragraph.fontWeight};
      line-height: ${roles.paragraph.lineHeight};
      letter-spacing: ${roles.paragraph.letterSpacingEm}em;
      color: ${design.textColor};
    }
    .side-grid {
      display: grid;
      grid-template-columns: 1.5fr 1fr;
      gap: 24px;
      align-items: start;
    }
    @media print {
      body { padding: 0; background: ${design.backgroundColor}; }
      .sheet { box-shadow: none; margin: 0; max-width: none; }
    }
    @media (max-width: 640px) {
      .side-grid { grid-template-columns: 1fr; }
      .narrative { column-count: 1; }
    }
  </style>
</head>
<body>
  <article class="sheet">
    ${design.insertedImage?.position === "background" ? `<img src="${escapeHtml(design.insertedImage.dataUrl)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.12;pointer-events:none;" />` : ""}
    <div style="position:relative;flex:1;">
      ${design.headerText.trim() || design.showCategory ? `<header style="display:flex;justify-content:space-between;align-items:center;padding-bottom:10px;margin-bottom:${gapPx}px;border-bottom:1px solid ${design.mutedColor}33;">
        <span style="font-family:${escapeHtml(fCaption)};font-size:${roles.caption.fontSizePx}px;font-weight:${roles.caption.fontWeight};letter-spacing:${roles.caption.letterSpacingEm}em;color:${design.mutedColor};">${escapeHtml(design.headerText)}</span>
        ${design.showCategory ? `<span style="font-family:${escapeHtml(fDate)};font-size:${roles.date.fontSizePx}px;font-weight:${roles.date.fontWeight};letter-spacing:${roles.date.letterSpacingEm}em;color:${design.accentColor};text-transform:uppercase;">${escapeHtml(entry.category)}</span>` : ""}
      </header>` : ""}

      ${design.showDate ? `<div style="font-family:${escapeHtml(fDate)};font-size:${roles.date.fontSizePx}px;font-weight:${roles.date.fontWeight};letter-spacing:${roles.date.letterSpacingEm}em;color:${design.mutedColor};margin-bottom:8px;">${escapeHtml(model.formattedDate)} &middot; ${escapeHtml(model.sentimentLabel)} &middot; ${escapeHtml(model.readingTimeLabel)}</div>` : ""}

      <h1 style="margin:0;font-family:${escapeHtml(fTitle)};font-size:${roles.title.fontSizePx}px;font-weight:${roles.title.fontWeight};line-height:${roles.title.lineHeight};letter-spacing:${roles.title.letterSpacingEm}em;color:${design.textColor};">${escapeHtml(model.title)}</h1>

      ${design.showTags && model.moodTags.length > 0 ? `<div style="margin-top:10px;font-family:${escapeHtml(fDate)};font-size:${roles.date.fontSizePx}px;color:${design.accentColor};">${model.moodTags.map((t) => escapeHtml(t)).join(" &nbsp; ")}</div>` : ""}

      ${dividerHtml}
      ${imgHtml("top")}

      ${design.showSummary && model.summary ? `<blockquote style="margin:0 0 ${gapPx}px;padding:14px 18px;border-radius:10px;background:${design.accentColor}0F;border:1px solid ${design.accentColor}30;font-family:${escapeHtml(fQuote)};font-size:${roles.quote.fontSizePx}px;font-weight:${roles.quote.fontWeight};line-height:${roles.quote.lineHeight};letter-spacing:${roles.quote.letterSpacingEm}em;font-style:italic;color:${design.textColor};">&ldquo;${escapeHtml(model.summary)}&rdquo;</blockquote>` : ""}

      <h2 style="margin:0 0 10px;font-family:${escapeHtml(fHeading)};font-size:${roles.heading.fontSizePx}px;font-weight:${roles.heading.fontWeight};line-height:${roles.heading.lineHeight};letter-spacing:${roles.heading.letterSpacingEm}em;color:${design.accentColor};">Journal Reflection</h2>

      ${design.insertedImage?.position === "side"
        ? `<div class="side-grid"><div class="narrative">${escapeHtml(model.content || "No narrative content recorded.")}</div>${imgHtml("side")}</div>`
        : `<div class="narrative">${escapeHtml(model.content || "No narrative content recorded.")}</div>`}

      ${imgHtml("bottom")}
      ${detailHtml}
    </div>

    <footer style="position:relative;margin-top:${gapPx}px;padding-top:12px;border-top:1px solid ${design.mutedColor}33;display:flex;justify-content:space-between;align-items:center;">
      <span style="font-family:${escapeHtml(fCaption)};font-size:${roles.caption.fontSizePx}px;color:${design.mutedColor};">${escapeHtml(design.footerText)}</span>
      ${design.showPageNumber ? `<span style="font-family:${escapeHtml(fDate)};font-size:${roles.date.fontSizePx}px;color:${design.mutedColor};">Page ${pageNumber} of ${totalPages}</span>` : ""}
    </footer>
  </article>
</body>
</html>`;

  return { html, warnings, embeddedFontNames };
}

export function createDesignPdfDocument(
  ctx: DesignExportContext,
  fontBinaries: Record<string, string> = {}
): { doc: jsPDF; filename: string; warnings: string[]; embeddedFontNames: string[] } {
  const { state, entry, readingSpeed = "average" } = ctx;
  const { design, roles, fonts } = state;
  const model = buildSingleEntryPdfModel(entry, { readingSpeed });
  const warnings: string[] = [];
  const embeddedFontNames: string[] = [];

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: design.pageFormat,
  });

  const registeredPdfFamilies = new Map<string, string>();
  const registerRoleFont = (cssFamily: string): string => {
    const cleanKey = cssFamily.replace(/['"]/g, "").trim().toLowerCase();
    if (registeredPdfFamilies.has(cleanKey)) {
      return registeredPdfFamilies.get(cleanKey)!;
    }

    const match = resolveFontFamilyMatch(cssFamily, fonts);
    if (match.custom) {
      if (!match.custom.allowPdfEmbed) {
        warnings.push(
          `"${match.custom.displayName}" PDF embedding is disabled by license settings; falling back to serif.`
        );
        registeredPdfFamilies.set(cleanKey, "times");
        return "times";
      }
      const dataUrl = fontBinaries[match.custom.id];
      if (match.custom.format === "ttf" && dataUrl) {
        try {
          const vfsName = `${match.custom.id.replace(/[^a-zA-Z0-9_-]/g, "")}.ttf`;
          const pdfFamilyName = match.custom.cssFamily.replace(/['"]/g, "").slice(0, 48);
          doc.addFileToVFS(vfsName, extractBase64FromDataUrl(dataUrl));
          doc.addFont(vfsName, pdfFamilyName, "normal");
          registeredPdfFamilies.set(cleanKey, pdfFamilyName);
          embeddedFontNames.push(match.custom.displayName);
          return pdfFamilyName;
        } catch {
          warnings.push(
            `Could not embed "${match.custom.displayName}" directly in PDF; using serif fallback.`
          );
        }
      } else if (match.custom.format !== "ttf") {
        warnings.push(
          `"${match.custom.displayName}" is ${match.custom.format.toUpperCase()}; direct PDF embedding requires TTF (HTML/SVG/PNG keep full font fidelity).`
        );
      } else {
        warnings.push(
          `Binary data for "${match.custom.displayName}" is not loaded; using serif fallback.`
        );
      }
      registeredPdfFamilies.set(cleanKey, "times");
      return "times";
    }

    const fallback = match.builtin?.pdfFallback ?? "helvetica";
    registeredPdfFamilies.set(cleanKey, fallback);
    return fallback;
  };

  const titleFont = registerRoleFont(roles.title.fontFamily);
  const headingFont = registerRoleFont(roles.heading.fontFamily);
  const bodyFont = registerRoleFont(roles.paragraph.fontFamily);
  const dateFont = registerRoleFont(roles.date.fontFamily);
  const quoteFont = registerRoleFont(roles.quote.fontFamily);
  const captionFont = registerRoleFont(roles.caption.fontFamily);

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const pad = design.margin === "narrow" ? 36 : design.margin === "wide" ? 68 : 50;
  const gap = design.spacing === "compact" ? 14 : design.spacing === "airy" ? 24 : 18;
  const contentW = pageW - pad * 2;

  const [bgR, bgG, bgB] = hexToRgb(design.backgroundColor);
  const [txR, txG, txB] = hexToRgb(design.textColor);
  const [acR, acG, acB] = hexToRgb(design.accentColor);
  const [muR, muG, muB] = hexToRgb(design.mutedColor);

  const paintPageBackground = () => {
    doc.setFillColor(bgR, bgG, bgB);
    doc.rect(0, 0, pageW, pageH, "F");

    // Subtle paper textures
    doc.setDrawColor(muR, muG, muB);
    doc.setLineWidth(0.35);
    if (design.texture === "ruled") {
      doc.setGState(doc.GState({ opacity: 0.16 }));
      for (let ty = pad + 40; ty < pageH - pad; ty += 24) {
        doc.line(pad, ty, pageW - pad, ty);
      }
      doc.setGState(doc.GState({ opacity: 1 }));
    } else if (design.texture === "grid") {
      doc.setGState(doc.GState({ opacity: 0.12 }));
      for (let tx = 0; tx < pageW; tx += 22) {
        doc.line(tx, 0, tx, pageH);
      }
      for (let ty = 0; ty < pageH; ty += 22) {
        doc.line(0, ty, pageW, ty);
      }
      doc.setGState(doc.GState({ opacity: 1 }));
    } else if (design.texture === "dots") {
      doc.setFillColor(muR, muG, muB);
      doc.setGState(doc.GState({ opacity: 0.2 }));
      for (let tx = 20; tx < pageW; tx += 20) {
        for (let ty = 20; ty < pageH; ty += 20) {
          doc.circle(tx, ty, 0.7, "F");
        }
      }
      doc.setGState(doc.GState({ opacity: 1 }));
    }

    if (design.showDecorativeElements) {
      doc.setFillColor(acR, acG, acB);
      doc.rect(0, 0, pageW, 6, "F");
    }
  };

  paintPageBackground();
  let y = pad;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - pad - 28) {
      doc.addPage();
      paintPageBackground();
      y = pad;
    }
  };

  const applyFontSafely = (family: string, sizePt: number, style: "normal" | "bold" | "italic" = "normal") => {
    const isStandard = family === "helvetica" || family === "times" || family === "courier";
    doc.setFont(family, isStandard ? style : "normal");
    doc.setFontSize(sizePt);
  };

  // Header
  if (design.headerText.trim() || design.showCategory) {
    applyFontSafely(captionFont, Math.max(8, roles.caption.fontSizePx * 0.78));
    doc.setTextColor(muR, muG, muB);
    if (design.headerText.trim()) {
      doc.text(sanitizePdfText(design.headerText), pad, y);
    }
    if (design.showCategory) {
      applyFontSafely(dateFont, Math.max(8, roles.date.fontSizePx * 0.8), "bold");
      doc.setTextColor(acR, acG, acB);
      doc.text(sanitizePdfText(entry.category.toUpperCase()), pageW - pad, y, { align: "right" });
    }
    y += 10;
    doc.setDrawColor(muR, muG, muB);
    doc.setLineWidth(0.5);
    doc.line(pad, y, pageW - pad, y);
    y += gap;
  }

  // Date & metadata
  if (design.showDate) {
    applyFontSafely(dateFont, Math.max(8, roles.date.fontSizePx * 0.82));
    doc.setTextColor(muR, muG, muB);
    doc.text(
      sanitizePdfText(`${model.formattedDate} · ${model.sentimentLabel} · ${model.readingTimeLabel}`),
      pad,
      y
    );
    y += gap * 0.9;
  }

  // Title
  const titlePt = Math.max(14, roles.title.fontSizePx * 0.85);
  applyFontSafely(titleFont, titlePt, "bold");
  doc.setTextColor(txR, txG, txB);
  const titleLines = doc.splitTextToSize(sanitizePdfText(model.title), contentW);
  doc.text(titleLines, pad, y + titlePt * 0.65);
  y += titleLines.length * titlePt * roles.title.lineHeight + 6;

  // Tags
  if (design.showTags && model.moodTags.length > 0) {
    applyFontSafely(dateFont, Math.max(8, roles.date.fontSizePx * 0.82));
    doc.setTextColor(acR, acG, acB);
    doc.text(sanitizePdfText(model.moodTags.join("   ")), pad, y);
    y += gap * 0.7;
  }

  // Divider
  if (design.dividerStyle !== "none") {
    doc.setDrawColor(acR, acG, acB);
    doc.setLineWidth(design.dividerStyle === "double" ? 0.9 : 0.6);
    doc.line(pad, y, pageW - pad, y);
    if (design.dividerStyle === "double") {
      doc.line(pad, y + 3, pageW - pad, y + 3);
    }
    y += gap;
  }

  // Optional top image
  if (design.insertedImage && design.insertedImage.position === "top") {
    try {
      const imgW = (contentW * design.insertedImage.widthPercent) / 100;
      const imgH = Math.min(180, imgW * 0.44);
      const imgX = pad + (contentW - imgW) / 2;
      const formatHint = design.insertedImage.dataUrl.includes("image/png") ? "PNG" : "JPEG";
      ensureSpace(imgH + 20);
      doc.addImage(design.insertedImage.dataUrl, formatHint, imgX, y, imgW, imgH);
      y += imgH + 10;
      if (design.insertedImage.caption.trim()) {
        applyFontSafely(captionFont, Math.max(8, roles.caption.fontSizePx * 0.78));
        doc.setTextColor(muR, muG, muB);
        doc.text(sanitizePdfText(design.insertedImage.caption), pageW / 2, y + 4, { align: "center" });
        y += 16;
      }
      y += gap * 0.5;
    } catch {
      warnings.push("Inserted image could not be embedded in the PDF.");
    }
  }

  // Summary quote block
  if (design.showSummary && model.summary) {
    const qPt = Math.max(9, roles.quote.fontSizePx * 0.8);
    applyFontSafely(quoteFont, qPt, "italic");
    const qLines = doc.splitTextToSize(sanitizePdfText(`"${model.summary}"`), contentW - 24);
    const boxH = qLines.length * qPt * roles.quote.lineHeight + 18;
    ensureSpace(boxH + gap);
    doc.setFillColor(acR, acG, acB);
    doc.setGState(doc.GState({ opacity: 0.06 }));
    doc.roundedRect(pad, y, contentW, boxH, 6, 6, "F");
    doc.setGState(doc.GState({ opacity: 1 }));
    doc.setDrawColor(acR, acG, acB);
    doc.setLineWidth(0.5);
    doc.roundedRect(pad, y, contentW, boxH, 6, 6, "S");
    doc.setTextColor(txR, txG, txB);
    doc.text(qLines, pad + 12, y + 15);
    y += boxH + gap;
  }

  // Narrative heading & content
  const hPt = Math.max(11, roles.heading.fontSizePx * 0.82);
  ensureSpace(hPt + 24);
  applyFontSafely(headingFont, hPt, "bold");
  doc.setTextColor(acR, acG, acB);
  doc.text("Journal Reflection", pad, y);
  y += hPt * 1.2;

  const bPt = Math.max(9, roles.paragraph.fontSizePx * 0.8);
  applyFontSafely(bodyFont, bPt);
  doc.setTextColor(txR, txG, txB);
  const bodyLines = doc.splitTextToSize(
    sanitizePdfText(model.content || "No narrative content recorded."),
    contentW
  );
  const lineStep = bPt * roles.paragraph.lineHeight;
  for (const line of bodyLines) {
    ensureSpace(lineStep);
    doc.text(line, pad, y);
    y += lineStep;
  }

  // Bottom image
  if (design.insertedImage && design.insertedImage.position === "bottom") {
    try {
      const imgW = (contentW * design.insertedImage.widthPercent) / 100;
      const imgH = Math.min(160, imgW * 0.4);
      const imgX = pad + (contentW - imgW) / 2;
      const formatHint = design.insertedImage.dataUrl.includes("image/png") ? "PNG" : "JPEG";
      ensureSpace(imgH + 24);
      y += gap * 0.6;
      doc.addImage(design.insertedImage.dataUrl, formatHint, imgX, y, imgW, imgH);
      y += imgH + 10;
      if (design.insertedImage.caption.trim()) {
        applyFontSafely(captionFont, Math.max(8, roles.caption.fontSizePx * 0.78));
        doc.setTextColor(muR, muG, muB);
        doc.text(sanitizePdfText(design.insertedImage.caption), pageW / 2, y + 4, { align: "center" });
        y += 14;
      }
    } catch {
      warnings.push("Bottom image could not be embedded in the PDF.");
    }
  }

  // Footers & page numbering on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const fy = pageH - Math.max(20, pad * 0.55);
    doc.setDrawColor(muR, muG, muB);
    doc.setLineWidth(0.4);
    doc.line(pad, fy - 12, pageW - pad, fy - 12);
    applyFontSafely(captionFont, 8);
    doc.setTextColor(muR, muG, muB);
    if (design.footerText.trim()) {
      doc.text(sanitizePdfText(design.footerText), pad, fy);
    }
    if (design.showPageNumber) {
      doc.text(`Page ${p} of ${totalPages}`, pageW - pad, fy, { align: "right" });
    }
  }

  const filename = buildDesignExportFilename(entry, design, "pdf", false);
  return { doc, filename, warnings: [...new Set(warnings)], embeddedFontNames: [...new Set(embeddedFontNames)] };
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function renderSvgToPngBlob(svg: string, width: number, height: number, scale = 2): Promise<Blob> {
  if (typeof document === "undefined") {
    throw new Error("PNG export requires a browser canvas environment.");
  }
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not rasterize the SVG page for PNG export."));
      image.src = svgUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Canvas 2D context is unavailable.");
    }
    context.scale(scale, scale);
    context.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to encode PNG image."));
      }, "image/png");
    });
    return pngBlob;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export async function exportDesignedJournalDocument(
  format: DesignExportFormat,
  ctx: DesignExportContext
): Promise<DesignExportResult> {
  const fontBinaries = await preloadCustomFontBinaries(
    ctx.ownerUid,
    ctx.state.fonts,
    ctx.fontBinaries
  );

  if (format === "pdf" || format === "canva-pdf") {
    const { doc, warnings, embeddedFontNames } = createDesignPdfDocument(ctx, fontBinaries);
    const filename = buildDesignExportFilename(
      ctx.entry,
      ctx.state.design,
      "pdf",
      format === "canva-pdf"
    );
    doc.save(filename);
    return {
      format,
      filename,
      warnings,
      embeddedFontNames,
      pageCount: doc.getNumberOfPages(),
    };
  }

  if (format === "svg") {
    const { svg, warnings, embeddedFontNames } = buildJournalDesignSvgString(ctx, fontBinaries);
    const filename = buildDesignExportFilename(ctx.entry, ctx.state.design, "svg");
    triggerBlobDownload(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), filename);
    return { format, filename, warnings, embeddedFontNames, pageCount: 1 };
  }

  if (format === "html") {
    const { html, warnings, embeddedFontNames } = buildJournalDesignHtmlString(ctx, fontBinaries);
    const filename = buildDesignExportFilename(ctx.entry, ctx.state.design, "html");
    triggerBlobDownload(new Blob([html], { type: "text/html;charset=utf-8" }), filename);
    return { format, filename, warnings, embeddedFontNames, pageCount: 1 };
  }

  // PNG or Canva-compatible high-res PNG
  const { svg, width, height, warnings, embeddedFontNames } = buildJournalDesignSvgString(
    ctx,
    fontBinaries
  );
  const blob = await renderSvgToPngBlob(svg, width, height, 2);
  const filename = buildDesignExportFilename(
    ctx.entry,
    ctx.state.design,
    "png",
    format === "canva-png"
  );
  triggerBlobDownload(blob, filename);
  return { format, filename, warnings, embeddedFontNames, pageCount: 1 };
}
