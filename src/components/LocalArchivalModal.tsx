import { useState, useMemo } from "react";
import { JournalEntry } from "../types";
import { downloadAllJournalCsv, downloadJournalJson } from "../csvExport";
import {
  Archive,
  Check,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  HardDrive,
  ShieldCheck,
  X,
} from "lucide-react";

interface LocalArchivalModalProps {
  isOpen: boolean;
  onClose: () => void;
  entries: JournalEntry[];
  onOpenAdvancedSettings?: () => void;
  onOpenPdfExport?: () => void;
}

export default function LocalArchivalModal({
  isOpen,
  onClose,
  entries,
  onOpenAdvancedSettings,
  onOpenPdfExport,
}: LocalArchivalModalProps) {
  const [downloadSuccessMessage, setDownloadSuccessMessage] = useState<string | null>(null);

  const stats = useMemo(() => {
    const categories = new Set(entries.map((e) => e.category));
    let oldestDate = "";
    let newestDate = "";

    if (entries.length > 0) {
      const timestamps = entries
        .map((e) => new Date(e.timestamp).getTime())
        .filter((t) => !Number.isNaN(t))
        .sort((a, b) => a - b);

      if (timestamps.length > 0) {
        oldestDate = new Date(timestamps[0]).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
        newestDate = new Date(timestamps[timestamps.length - 1]).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
      }
    }

    return {
      total: entries.length,
      categoryCount: categories.size,
      oldestDate,
      newestDate,
    };
  }, [entries]);

  if (!isOpen) return null;

  const handleDownloadJson = () => {
    const { filename, exportedCount } = downloadJournalJson(entries);
    setDownloadSuccessMessage(`JSON archive saved to browser downloads: ${filename} (${exportedCount} entries)`);
    setTimeout(() => {
      setDownloadSuccessMessage(null);
    }, 4000);
  };

  const handleDownloadCsv = () => {
    const { filename, exportedCount } = downloadAllJournalCsv(entries);
    setDownloadSuccessMessage(`CSV archive saved to browser downloads: ${filename} (${exportedCount} entries)`);
    setTimeout(() => {
      setDownloadSuccessMessage(null);
    }, 4000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="local-archival-title"
        className="w-full max-w-2xl bg-white dark:bg-[#0E1017] border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl overflow-hidden text-left"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-neutral-200/80 dark:border-neutral-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <Archive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="local-archival-title"
                className="text-base font-semibold text-neutral-900 dark:text-neutral-100 tracking-tight"
              >
                Local Journal Archival
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Export all journal reflections directly to your browser download folder.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Local Archival Dialog"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Notebook Stats Box */}
          <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200/70 dark:border-neutral-800/80 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-neutral-500" />
                Local Archival Payload
              </span>
              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                {stats.total} {stats.total === 1 ? "entry" : "entries"} total
              </span>
            </div>

            <div className="text-[11px] text-neutral-500 dark:text-neutral-400 flex flex-wrap items-center gap-1.5 pt-1">
              <span>{stats.categoryCount} reflection modules</span>
              {stats.oldestDate && stats.newestDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Span: {stats.oldestDate} to {stats.newestDate}
                  </span>
                </>
              )}
            </div>
          </div>

          {downloadSuccessMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{downloadSuccessMessage}</span>
            </div>
          )}

          {/* Export Format Selection Cards */}
          <div className="space-y-3">
            <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 block">
              Choose Archival File Format
            </span>

            <div className={onOpenPdfExport ? "grid grid-cols-1 sm:grid-cols-3 gap-3" : "grid grid-cols-1 sm:grid-cols-2 gap-3"}>
              {/* Option 1: JSON Archive */}
              <button
                type="button"
                onClick={handleDownloadJson}
                className="group p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-[#12151E] hover:border-amber-400/80 dark:hover:border-amber-600/80 hover:shadow-xs transition-all text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center">
                      <FileJson className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200/40">
                      .JSON
                    </span>
                  </div>
                  <h3 className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                    JSON Archive
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-snug">
                    Full structured backup with metadata, nested sub-modules, and complete reflection fidelity.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 group-hover:underline">
                  <Download className="w-3.5 h-3.5" />
                  <span>Download JSON</span>
                </div>
              </button>

              {/* Option 2: CSV Archive */}
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="group p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-[#12151E] hover:border-emerald-400/80 dark:hover:border-emerald-600/80 hover:shadow-xs transition-all text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                      <FileSpreadsheet className="w-4 h-4" />
                    </span>
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200/40">
                      .CSV
                    </span>
                  </div>
                  <h3 className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                    CSV Spreadsheet
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-snug">
                    Standard tabular format with RFC 4180 escaping, category metrics, and sentiment trends.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 group-hover:underline">
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </div>
              </button>

              {/* Option 3: Styled PDF Document */}
              {onOpenPdfExport && (
                <button
                  type="button"
                  data-testid="archival-open-pdf-button"
                  onClick={() => {
                    onClose();
                    onOpenPdfExport();
                  }}
                  className="group p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-[#12151E] hover:border-indigo-400/80 dark:hover:border-indigo-600/80 hover:shadow-xs transition-all text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                        <FileText className="w-4 h-4" />
                      </span>
                      <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 border border-indigo-200/40">
                        .PDF
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                      Styled PDF
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 leading-snug">
                      Custom paper themes, fonts, page margins, and section toggles for clean printing.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:underline">
                    <Download className="w-3.5 h-3.5" />
                    <span>Customize PDF</span>
                  </div>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-neutral-400 dark:text-neutral-500 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Files are processed securely in your browser and saved to your device.</span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-neutral-50/80 dark:bg-neutral-900/60 border-t border-neutral-200/80 dark:border-neutral-800 flex items-center justify-between gap-3">
          {onOpenAdvancedSettings ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAdvancedSettings();
              }}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Filter by date or category first →
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E1017] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900 text-xs font-medium transition-colors cursor-pointer shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
