import React, { useMemo } from "react";
import type { JournalEntry, ReadingSpeed } from "../../types";
import {
  FontStudioState,
  buildPaperTextureCss,
  resolveFontFamilyMatch,
} from "../../fontStudio";
import { buildSingleEntryPdfModel } from "../../pdfExport";
import { cn } from "../../utils";

interface DesignedPagePreviewProps {
  entry: JournalEntry;
  state: FontStudioState;
  readingSpeed?: ReadingSpeed;
  pageNumber?: number;
  totalPages?: number;
  compact?: boolean;
  className?: string;
}

export default function DesignedPagePreview({
  entry,
  state,
  readingSpeed = "average",
  pageNumber = 1,
  totalPages = 1,
  compact = false,
  className,
}: DesignedPagePreviewProps) {
  const { design, roles, fonts } = state;

  const model = useMemo(
    () => buildSingleEntryPdfModel(entry, { readingSpeed }),
    [entry, readingSpeed]
  );

  const resolveFamily = (cssFamily: string) => {
    const match = resolveFontFamilyMatch(cssFamily, fonts);
    if (match.custom) {
      return `"${match.custom.cssFamily.replace(/['"]/g, "")}", Georgia, serif`;
    }
    return match.builtin?.cssFamily || cssFamily;
  };

  const textureBackgroundImage = buildPaperTextureCss(
    design.texture,
    design.mutedColor
  );
  const textureSize =
    design.texture === "grid"
      ? "24px 24px"
      : design.texture === "dots"
        ? "18px 18px"
        : design.texture === "ruled"
          ? "100% 28px"
          : design.texture === "linen"
            ? "12px 12px"
            : undefined;

  const padClass = compact
    ? design.margin === "narrow"
      ? "p-4"
      : design.margin === "wide"
        ? "p-7"
        : "p-5"
    : design.margin === "narrow"
      ? "p-6 sm:p-8"
      : design.margin === "wide"
        ? "p-9 sm:p-14"
        : "p-7 sm:p-10";

  const gapStyle =
    design.spacing === "compact" ? 12 : design.spacing === "airy" ? 26 : 18;
  const scaleFactor = compact ? 0.78 : 1;
  const scaledPx = (px: number) => `${Math.max(8.5, Math.round(px * scaleFactor * 10) / 10)}px`;

  const renderDivider = () => {
    if (design.dividerStyle === "none") return null;
    if (design.dividerStyle === "double") {
      return (
        <div
          aria-hidden="true"
          style={{
            marginTop: gapStyle,
            marginBottom: gapStyle,
            borderTop: `1px solid ${design.accentColor}B3`,
            borderBottom: `1px solid ${design.mutedColor}55`,
            height: 4,
          }}
        />
      );
    }
    if (design.dividerStyle === "dots") {
      return (
        <div
          aria-hidden="true"
          className="text-center tracking-[0.55em] select-none"
          style={{
            marginTop: gapStyle,
            marginBottom: gapStyle,
            color: design.accentColor,
            fontSize: compact ? 10 : 12,
          }}
        >
          •••
        </div>
      );
    }
    if (design.dividerStyle === "ornament") {
      return (
        <div
          aria-hidden="true"
          className="flex items-center gap-3 select-none"
          style={{
            marginTop: gapStyle,
            marginBottom: gapStyle,
          }}
        >
          <span
            className="h-px flex-1"
            style={{ backgroundColor: `${design.mutedColor}44` }}
          />
          <span
            style={{
              color: design.accentColor,
              fontSize: compact ? 9 : 11,
            }}
          >
            ◆
          </span>
          <span
            className="h-px flex-1"
            style={{ backgroundColor: `${design.mutedColor}44` }}
          />
        </div>
      );
    }
    return (
      <hr
        aria-hidden="true"
        style={{
          marginTop: gapStyle,
          marginBottom: gapStyle,
          border: 0,
          borderTop: `1px solid ${design.mutedColor}44`,
        }}
      />
    );
  };

  const renderInsertedImage = (position: "top" | "side" | "bottom") => {
    if (!design.insertedImage || design.insertedImage.position !== position) {
      return null;
    }
    const img = design.insertedImage;
    return (
      <figure
        className={cn(
          position === "top" && "mx-auto",
          position === "bottom" && "mx-auto",
          position === "side" && "w-full"
        )}
        style={{
          width: position === "side" ? "100%" : `${img.widthPercent}%`,
          marginTop: position === "bottom" ? gapStyle : 0,
          marginBottom: position === "top" ? gapStyle : 0,
        }}
      >
        <img
          src={img.dataUrl}
          alt={img.alt || "Journal design illustration"}
          className="w-full rounded-lg object-cover block"
          style={{
            maxHeight: compact ? 140 : 220,
            border: `1px solid ${design.mutedColor}26`,
          }}
        />
        {img.caption.trim() && (
          <figcaption
            className="mt-1.5 text-center"
            style={{
              fontFamily: resolveFamily(roles.caption.fontFamily),
              fontSize: scaledPx(roles.caption.fontSizePx),
              fontWeight: roles.caption.fontWeight,
              lineHeight: roles.caption.lineHeight,
              letterSpacing: `${roles.caption.letterSpacingEm}em`,
              color: design.mutedColor,
            }}
          >
            {img.caption}
          </figcaption>
        )}
      </figure>
    );
  };

  return (
    <div
      data-preserve-sentiment="true"
      data-testid="designed-page-preview"
      className={cn(
        "relative w-full overflow-hidden rounded-xl border border-gray-200/90 dark:border-neutral-800 shadow-sm",
        className
      )}
      style={{
        aspectRatio: design.pageFormat === "a4" ? "210 / 297" : "8.5 / 11",
        backgroundColor: design.backgroundColor,
        backgroundImage:
          textureBackgroundImage === "none" ? undefined : textureBackgroundImage,
        backgroundSize: textureSize,
        color: design.textColor,
      }}
    >
      {/* Background image layer */}
      {design.insertedImage?.position === "background" && (
        <img
          src={design.insertedImage.dataUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          style={{ opacity: 0.12 }}
        />
      )}

      {/* Decorative top bar & frame */}
      {design.showDecorativeElements && (
        <>
          <div
            aria-hidden="true"
            className="absolute top-0 left-0 right-0 h-1.5"
            style={{ backgroundColor: design.accentColor }}
          />
          {(design.layout === "letterhead" || design.layout === "editorial") && (
            <div
              aria-hidden="true"
              className="absolute inset-3 sm:inset-4 rounded-md pointer-events-none"
              style={{ border: `1px solid ${design.accentColor}26` }}
            />
          )}
        </>
      )}

      {/* Page interior */}
      <article
        className={cn(
          "relative z-10 flex flex-col h-full justify-between overflow-hidden",
          padClass
        )}
      >
        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
          {/* Header */}
          {(design.headerText.trim() || design.showCategory) && (
            <header
              className="flex items-center justify-between gap-2 pb-2"
              style={{
                marginBottom: gapStyle * 0.85,
                borderBottom: `1px solid ${design.mutedColor}33`,
              }}
            >
              <span
                className="truncate"
                style={{
                  fontFamily: resolveFamily(roles.caption.fontFamily),
                  fontSize: scaledPx(roles.caption.fontSizePx),
                  fontWeight: roles.caption.fontWeight,
                  letterSpacing: `${roles.caption.letterSpacingEm}em`,
                  color: design.mutedColor,
                }}
              >
                {design.headerText}
              </span>
              {design.showCategory && (
                <span
                  className="uppercase shrink-0"
                  style={{
                    fontFamily: resolveFamily(roles.date.fontFamily),
                    fontSize: scaledPx(roles.date.fontSizePx),
                    fontWeight: roles.date.fontWeight,
                    letterSpacing: `${roles.date.letterSpacingEm}em`,
                    color: design.accentColor,
                  }}
                >
                  {entry.category}
                </span>
              )}
            </header>
          )}

          {/* Date & metadata */}
          {design.showDate && (
            <div
              className="mb-1.5"
              style={{
                fontFamily: resolveFamily(roles.date.fontFamily),
                fontSize: scaledPx(roles.date.fontSizePx),
                fontWeight: roles.date.fontWeight,
                lineHeight: roles.date.lineHeight,
                letterSpacing: `${roles.date.letterSpacingEm}em`,
                color: design.mutedColor,
              }}
            >
              {model.formattedDate} · {model.sentimentLabel} · {model.readingTimeLabel}
            </div>
          )}

          {/* Title */}
          <h1
            className="m-0 break-words"
            style={{
              fontFamily: resolveFamily(roles.title.fontFamily),
              fontSize: scaledPx(roles.title.fontSizePx),
              fontWeight: roles.title.fontWeight,
              lineHeight: roles.title.lineHeight,
              letterSpacing: `${roles.title.letterSpacingEm}em`,
              color: design.textColor,
            }}
          >
            {model.title}
          </h1>

          {/* Tags */}
          {design.showTags && model.moodTags.length > 0 && (
            <div
              className="mt-2 flex flex-wrap gap-x-2.5 gap-y-1"
              style={{
                fontFamily: resolveFamily(roles.date.fontFamily),
                fontSize: scaledPx(roles.date.fontSizePx),
                color: design.accentColor,
              }}
            >
              {model.moodTags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
          )}

          {renderDivider()}
          {renderInsertedImage("top")}

          {/* Summary Quote */}
          {design.showSummary && model.summary && (
            <blockquote
              className="m-0 rounded-lg px-3.5 py-2.5 italic"
              style={{
                marginBottom: gapStyle,
                backgroundColor: `${design.accentColor}0E`,
                border: `1px solid ${design.accentColor}2E`,
                fontFamily: resolveFamily(roles.quote.fontFamily),
                fontSize: scaledPx(roles.quote.fontSizePx),
                fontWeight: roles.quote.fontWeight,
                lineHeight: roles.quote.lineHeight,
                letterSpacing: `${roles.quote.letterSpacingEm}em`,
                color: design.textColor,
              }}
            >
              “{model.summary}”
            </blockquote>
          )}

          {/* Section Heading */}
          <h2
            className="m-0 mb-2"
            style={{
              fontFamily: resolveFamily(roles.heading.fontFamily),
              fontSize: scaledPx(roles.heading.fontSizePx),
              fontWeight: roles.heading.fontWeight,
              lineHeight: roles.heading.lineHeight,
              letterSpacing: `${roles.heading.letterSpacingEm}em`,
              color: design.accentColor,
            }}
          >
            Journal Reflection
          </h2>

          {/* Main narrative body with optional two-column or side image */}
          {design.insertedImage?.position === "side" ? (
            <div className="grid grid-cols-1 sm:grid-cols-[1.45fr_1fr] gap-4 items-start">
              <div
                className="whitespace-pre-wrap break-words"
                style={{
                  fontFamily: resolveFamily(roles.paragraph.fontFamily),
                  fontSize: scaledPx(roles.paragraph.fontSizePx),
                  fontWeight: roles.paragraph.fontWeight,
                  lineHeight: roles.paragraph.lineHeight,
                  letterSpacing: `${roles.paragraph.letterSpacingEm}em`,
                  color: design.textColor,
                }}
              >
                {model.content || "No narrative content recorded for this entry."}
              </div>
              {renderInsertedImage("side")}
            </div>
          ) : (
            <div
              className="whitespace-pre-wrap break-words"
              style={{
                columnCount: design.layout === "two-column" ? 2 : 1,
                columnGap: compact ? 14 : 22,
                fontFamily: resolveFamily(roles.paragraph.fontFamily),
                fontSize: scaledPx(roles.paragraph.fontSizePx),
                fontWeight: roles.paragraph.fontWeight,
                lineHeight: roles.paragraph.lineHeight,
                letterSpacing: `${roles.paragraph.letterSpacingEm}em`,
                color: design.textColor,
              }}
            >
              {model.content || "No narrative content recorded for this entry."}
            </div>
          )}

          {renderInsertedImage("bottom")}

          {/* Structured details snippet */}
          {design.showStructuredDetails && model.detailSections.length > 0 && (
            <div
              style={{
                marginTop: gapStyle,
                paddingTop: gapStyle * 0.65,
                borderTop: `1px solid ${design.mutedColor}28`,
              }}
            >
              <h3
                className="m-0 mb-2"
                style={{
                  fontFamily: resolveFamily(roles.heading.fontFamily),
                  fontSize: scaledPx(Math.max(11, roles.heading.fontSizePx - 1)),
                  fontWeight: roles.heading.fontWeight,
                  color: design.accentColor,
                }}
              >
                {model.detailSections[0].title}
              </h3>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 m-0">
                {(model.detailSections[0].items || []).slice(0, 4).map((item) => (
                  <div key={`${item.label}-${item.value}`}>
                    <dt
                      style={{
                        fontFamily: resolveFamily(roles.caption.fontFamily),
                        fontSize: scaledPx(Math.max(9, roles.caption.fontSizePx - 1)),
                        color: design.mutedColor,
                      }}
                    >
                      {item.label}
                    </dt>
                    <dd
                      className="m-0 mt-0.5 truncate"
                      style={{
                        fontFamily: resolveFamily(roles.paragraph.fontFamily),
                        fontSize: scaledPx(Math.max(11, roles.paragraph.fontSizePx - 1)),
                        color: design.textColor,
                      }}
                    >
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>

        {/* Footer */}
        {(design.footerText.trim() || design.showPageNumber) && (
          <footer
            className="flex items-center justify-between gap-2 pt-2.5 shrink-0"
            style={{
              marginTop: gapStyle * 0.65,
              borderTop: `1px solid ${design.mutedColor}33`,
            }}
          >
            <span
              className="truncate"
              style={{
                fontFamily: resolveFamily(roles.caption.fontFamily),
                fontSize: scaledPx(roles.caption.fontSizePx),
                color: design.mutedColor,
              }}
            >
              {design.footerText}
            </span>
            {design.showPageNumber && (
              <span
                className="shrink-0 font-mono tabular-nums"
                style={{
                  fontFamily: resolveFamily(roles.date.fontFamily),
                  fontSize: scaledPx(roles.date.fontSizePx),
                  color: design.mutedColor,
                }}
              >
                Page {pageNumber} of {totalPages}
              </span>
            )}
          </footer>
        )}
      </article>
    </div>
  );
}
