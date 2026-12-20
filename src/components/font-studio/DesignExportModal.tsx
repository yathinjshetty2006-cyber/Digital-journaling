import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Code2,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Palette,
  Shapes,
  X,
} from "lucide-react";
import type { JournalEntry, ReadingSpeed } from "../../types";
import {
  BUILT_IN_DESIGN_PRESETS,
  FontStudioState,
  applyPresetToFontStudioState,
} from "../../fontStudio";
import {
  DesignExportFormat,
  DesignExportResult,
  exportDesignedJournalDocument,
} from "../../designExport";
import { cn } from "../../utils";
import DesignedPagePreview from "./DesignedPagePreview";

interface DesignExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  entry: JournalEntry | null;
  fontStudioState: FontStudioState;
  onUpdateFontStudioState: (next: FontStudioState) => void;
  onOpenFontStudio: (tab?: "library" | "typography" | "design" | "canva") => void;
  ownerUid?: string | null;
  readingSpeed?: ReadingSpeed;
}

const FORMAT_CARDS: Array<{
  id: DesignExportFormat;
  label: string;
  ext: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: "pdf",
    label: "Designed PDF",
    ext: "PDF",
    desc: "Preserves layout & embeds TTF fonts when permitted.",
    icon: FileText,
  },
  {
    id: "png",
    label: "High-Res Page",
    ext: "PNG",
    desc: "2x rasterized image keeping full web & custom fonts.",
    icon: ImageIcon,
  },
  {
    id: "svg",
    label: "Vector Layout",
    ext: "SVG",
    desc: "Editable vector shapes & typography layers.",
    icon: Shapes,
  },
  {
    id: "html",
    label: "Self-Contained Web",
    ext: "HTML",
    desc: "Printable web document with embedded font assets.",
    icon: Code2,
  },
  {
    id: "canva-pdf",
    label: "Canva Import (PDF)",
    ext: "PDF",
    desc: "Editable vector PDF formatted for Canva upload.",
    icon: ExternalLink,
  },
  {
    id: "canva-png",
    label: "Canva Import (PNG)",
    ext: "PNG",
    desc: "Crisp flat image preserving custom font shapes.",
    icon: ImageIcon,
  },
];

export default function DesignExportModal({
  isOpen,
  onClose,
  entry,
  fontStudioState,
  onUpdateFontStudioState,
  onOpenFontStudio,
  ownerUid,
  readingSpeed = "average",
}: DesignExportModalProps) {
  const [selectedFormat, setSelectedFormat] = useState<DesignExportFormat>("pdf");
  const [isExporting, setIsExporting] = useState(false);
  const [lastResult, setLastResult] = useState<DesignExportResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLastResult(null);
    setErrorMsg(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !entry) return null;

  const allPresets = [...BUILT_IN_DESIGN_PRESETS, ...fontStudioState.savedPresets];

  const handleExport = async () => {
    setIsExporting(true);
    setErrorMsg(null);
    setLastResult(null);
    try {
      const result = await exportDesignedJournalDocument(selectedFormat, {
        entry,
        state: fontStudioState,
        ownerUid,
        readingSpeed,
      });
      setLastResult(result);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not export designed document."
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="design-export-modal-title"
        className="w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-2xl bg-white dark:bg-[#0D1117] border border-gray-200 dark:border-neutral-800 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-100 dark:border-neutral-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 shrink-0">
              <Palette className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="design-export-modal-title"
                className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white truncate"
              >
                Export Designed Journal Page
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                Choose a template, output format, or Canva-ready download
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFontStudio("design");
              }}
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-gray-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-gray-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Palette className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit in Studio</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close export design dialog"
              className="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-5 p-5">
          {/* Live Preview */}
          <div className="flex flex-col gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Live Preview
              </span>
              <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                {fontStudioState.design.pageFormat.toUpperCase()} · {fontStudioState.design.layout}
              </span>
            </div>
            <div className="rounded-xl bg-gray-100/80 dark:bg-neutral-900/70 border border-gray-200/70 dark:border-neutral-800 p-3 sm:p-4">
              <DesignedPagePreview
                entry={entry}
                state={fontStudioState}
                readingSpeed={readingSpeed}
                compact
              />
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-col gap-4 min-w-0">
            {/* Template Preset Picker */}
            <div className="space-y-1.5">
              <label
                htmlFor="export-modal-preset"
                className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block"
              >
                Design Template
              </label>
              <select
                id="export-modal-preset"
                value={fontStudioState.activePresetId}
                onChange={(e) => {
                  const chosen = allPresets.find((p) => p.id === e.target.value);
                  if (chosen) {
                    onUpdateFontStudioState(
                      applyPresetToFontStudioState(fontStudioState, chosen)
                    );
                  }
                }}
                className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-medium text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                <optgroup label="Built-in Presets">
                  {BUILT_IN_DESIGN_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
                {fontStudioState.savedPresets.length > 0 && (
                  <optgroup label="My Saved Templates">
                    {fontStudioState.savedPresets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            {/* Output Format Selection */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                Export Format
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FORMAT_CARDS.map((card) => {
                  const Icon = card.icon;
                  const active = selectedFormat === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        setSelectedFormat(card.id);
                        setLastResult(null);
                      }}
                      className={cn(
                        "text-left p-3 rounded-xl border transition-colors cursor-pointer flex flex-col gap-1",
                        active
                          ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-neutral-900 dark:text-white"
                          : "border-gray-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 text-neutral-700 dark:text-neutral-300 hover:border-gray-300 dark:hover:border-neutral-700"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                          <Icon
                            className={cn(
                              "w-3.5 h-3.5 shrink-0",
                              active ? "text-emerald-600 dark:text-emerald-400" : "text-neutral-500"
                            )}
                            aria-hidden="true"
                          />
                          {card.label}
                        </span>
                        <span className="text-[10px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                          {card.ext}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug">
                        {card.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Canva Note */}
            {(selectedFormat === "canva-pdf" || selectedFormat === "canva-png") && (
              <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/25 p-3 space-y-2">
                <p className="text-[11px] text-indigo-900 dark:text-indigo-200 leading-relaxed">
                  Downloads a Canva-compatible file to your device. Direct automatic upload to Canva is not simulated — upload the file directly in Canva using <strong>Create a design → Import file</strong>.
                </p>
                <a
                  href="https://www.canva.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
                >
                  <span>Open Canva</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
            )}

            {/* Honest result / font licensing warnings */}
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {lastResult && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 space-y-2">
                <div className="flex items-start gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                  <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="break-all">Downloaded {lastResult.filename}</span>
                </div>
                {lastResult.embeddedFontNames.length > 0 && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    Embedded custom fonts: {lastResult.embeddedFontNames.join(", ")}
                  </p>
                )}
                {lastResult.warnings.length > 0 && (
                  <ul className="space-y-1 pt-1 border-t border-emerald-200/60 dark:border-emerald-800/50">
                    {lastResult.warnings.map((w) => (
                      <li
                        key={w}
                        className="text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-1.5"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFontStudio("canva");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Canva import guide</span>
              </button>

              <button
                type="button"
                data-testid="design-export-download-button"
                disabled={isExporting}
                onClick={handleExport}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>{isExporting ? "Preparing…" : "Download Export"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
