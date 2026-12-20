import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, FileDown, Printer, X } from "lucide-react";
import { JournalEntry, ReadingSpeed } from "../types";
import { getEntryDisplayTitle, normalizeTag } from "../entrySearch";
import { estimateEntryReadingTime } from "../utils";
import { downloadSingleEntryPdf } from "../pdfExport";

interface PrintableEntrySheetProps {
  entry: JournalEntry | null;
  onClose: () => void;
  readingSpeed?: ReadingSpeed;
}

export default function PrintableEntrySheet({
  entry,
  onClose,
  readingSpeed = "average",
}: PrintableEntrySheetProps) {
  const [exportedPdf, setExportedPdf] = useState(false);

  useEffect(() => {
    setExportedPdf(false);
  }, [entry?.id]);

  useEffect(() => {
    if (!entry) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
    };
  }, [entry, onClose]);

  if (!entry || typeof document === "undefined") {
    return null;
  }

  const title = getEntryDisplayTitle(entry);
  const readingTime = estimateEntryReadingTime(entry, readingSpeed);
  const formattedDate = new Date(entry.timestamp).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const printedAt = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const normalizedSentiment = (entry.sentiment || "neutral").toUpperCase();
  const normalizedTags = (entry.moodTags || [])
    .map((tag) => normalizeTag(tag))
    .filter((tag) => tag.length > 1);

  return createPortal(
    <div
      id="single-entry-print-modal"
      data-testid="single-entry-print-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-sheet-entry-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[70] bg-neutral-950/70 dark:bg-black/80 backdrop-blur-sm flex flex-col items-center overflow-y-auto p-3 sm:p-6 md:p-8"
    >
      {/* Screen-only Print Preview Action Bar (hidden in @media print) */}
      <div className="print:hidden w-full max-w-3xl mb-3 flex items-center justify-between gap-3 bg-white dark:bg-[#12151E] border border-gray-200/80 dark:border-neutral-800 rounded-2xl px-4 py-2.5 shadow-lg shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Printer
            className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 block truncate">
              Print-Friendly Entry View
            </span>
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block truncate tabular-nums">
              {entry.category} · {readingTime.label}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="print-sheet-export-pdf-button"
            onClick={() => {
              downloadSingleEntryPdf(entry, { readingSpeed });
              setExportedPdf(true);
              window.setTimeout(() => setExportedPdf(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            {exportedPdf ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>PDF Saved</span>
              </>
            ) : (
              <>
                <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Export PDF</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="print-sheet-trigger-button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Print Journal Entry</span>
          </button>

          <button
            type="button"
            data-testid="print-sheet-close-button"
            onClick={onClose}
            aria-label="Close print preview"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-neutral-800 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Close</span>
          </button>
        </div>
      </div>

      {/* Dedicated White-Paper Print Sheet */}
      <div
        id="single-entry-print-sheet"
        data-testid="single-entry-print-sheet"
        className="w-full max-w-3xl bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200/90 p-6 sm:p-10"
      >
        <article className="space-y-6 text-left">
          {/* Document Header */}
          <header className="space-y-3 border-b border-slate-300 pb-4">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 font-mono">
              <span className="font-bold uppercase tracking-wider text-slate-900">
                {entry.category}
              </span>
              <span aria-hidden="true">·</span>
              <span>Sentiment: {normalizedSentiment}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formattedDate}</span>
              {readingTime.wordCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {readingTime.wordCount}{" "}
                    {readingTime.wordCount === 1 ? "word" : "words"}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{readingTime.label}</span>
            </div>

            <h1
              id="print-sheet-entry-title"
              className="text-2xl font-bold tracking-tight text-slate-950 leading-tight"
            >
              {title}
            </h1>

            {normalizedTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-slate-600">
                {normalizedTags.map((tag, idx) => (
                  <span key={tag} className="inline-flex items-center gap-2.5">
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span>{tag}</span>
                  </span>
                ))}
              </div>
            )}
          </header>

          {/* Summary Section */}
          {entry.summary && (
            <section
              aria-label="Entry summary"
              className="rounded-xl border border-slate-300 bg-slate-50 p-4 space-y-1.5 break-inside-avoid"
            >
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Summary
              </h2>
              <p className="text-sm leading-relaxed text-slate-900 italic font-serif">
                "{entry.summary}"
              </p>
            </section>
          )}

        {/* Full Narrative Content */}
        <section aria-label="Full entry content" className="space-y-2">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
            Reflection Content
          </h2>
          {entry.content?.trim() ? (
            <div className="font-serif text-sm leading-relaxed text-slate-900 whitespace-pre-wrap">
              {entry.content}
            </div>
          ) : (
            <p className="text-xs italic text-slate-500">
              No additional freeform narrative recorded beyond the structured module details below.
            </p>
          )}
        </section>

        {/* Category-Specific Full Structured Details */}

        {/* 1. Dream Details */}
        {entry.category === "Dream" && entry.dreamDetails && (
          <section className="space-y-4 pt-4 border-t border-slate-200 break-inside-avoid">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Dream Details & Subconscious Indices
            </h2>

            <div className="grid grid-cols-5 gap-3 text-xs border border-slate-200 rounded-xl p-3">
              <div>
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Sleep Quality
                </span>
                <span className="font-semibold capitalize text-slate-900">
                  {entry.dreamDetails.sleepQuality}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Time Woke
                </span>
                <span className="font-semibold tabular-nums text-slate-900">
                  {entry.dreamDetails.timeWokeUp || "N/A"}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Dream Nature
                </span>
                <span className="font-semibold capitalize text-slate-900">
                  {entry.dreamDetails.dreamCategory}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Lucidity
                </span>
                <span className="font-semibold capitalize text-slate-900">
                  {entry.dreamDetails.lucidityLevel}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Intensity
                </span>
                <span className="font-mono font-bold tabular-nums text-slate-900">
                  {entry.dreamDetails.intensity || 5} / 10
                </span>
              </div>
            </div>

            {(entry.dreamDetails.keyEmotions?.length > 0 ||
              entry.dreamDetails.otherEmotion) && (
              <div className="text-xs space-y-1">
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Key Emotions
                </span>
                <p className="text-slate-900">
                  {[
                    ...(entry.dreamDetails.keyEmotions || []),
                    entry.dreamDetails.otherEmotion,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 text-xs">
              {entry.dreamDetails.symbols && (
                <div className="border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-semibold uppercase text-slate-500 block mb-1">
                    Symbols & Motifs
                  </span>
                  <p className="text-slate-900">{entry.dreamDetails.symbols}</p>
                </div>
              )}
              {entry.dreamDetails.peopleOrAnimals && (
                <div className="border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-semibold uppercase text-slate-500 block mb-1">
                    People or Animals
                  </span>
                  <p className="text-slate-900">
                    {entry.dreamDetails.peopleOrAnimals}
                  </p>
                </div>
              )}
              {entry.dreamDetails.places && (
                <div className="border border-slate-200 rounded-xl p-3">
                  <span className="text-[10px] font-semibold uppercase text-slate-500 block mb-1">
                    Places & Settings
                  </span>
                  <p className="text-slate-900">{entry.dreamDetails.places}</p>
                </div>
              )}
            </div>

            {entry.dreamDetails.meaningReflection && (
              <div className="border border-slate-200 rounded-xl p-3 space-y-1">
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Personal Meaning Reflection
                </span>
                <p className="font-serif text-sm leading-relaxed text-slate-900 whitespace-pre-wrap">
                  {entry.dreamDetails.meaningReflection}
                </p>
              </div>
            )}

            {entry.dreamDetails.realityCheckUsed && (
              <p className="text-xs text-slate-700">
                <span className="font-semibold">Reality Check Anchor:</span>{" "}
                {entry.dreamDetails.realityCheckUsed}
              </p>
            )}
          </section>
        )}

        {/* 2. Gratitude Details */}
        {entry.category === "Gratitude" && entry.gratitudeDetails && (
          <section className="space-y-3 pt-4 border-t border-slate-200 break-inside-avoid">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Gratitude & Daily Growth
            </h2>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="border border-slate-200 rounded-xl p-3 space-y-1">
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Grateful For
                </span>
                <p className="text-slate-900 leading-relaxed">
                  {entry.gratitudeDetails.gratefulFor || "Not specified"}
                </p>
              </div>
              <div className="border border-slate-200 rounded-xl p-3 space-y-1">
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Small Win
                </span>
                <p className="text-slate-900 leading-relaxed">
                  {entry.gratitudeDetails.smallWin || "Not specified"}
                </p>
              </div>
              <div className="border border-slate-200 rounded-xl p-3 space-y-1">
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Improvement Goal
                </span>
                <p className="text-slate-900 leading-relaxed">
                  {entry.gratitudeDetails.improvementGoal || "Not specified"}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* 3. SWOT Details */}
        {entry.category === "SWOT" && entry.swotDetails && (
          <section className="space-y-4 pt-4 border-t border-slate-200">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Strategic SWOT Analysis
            </h2>

            {entry.swotDetails.objective && (
              <p className="text-sm text-slate-900">
                <span className="font-semibold">Objective:</span>{" "}
                {entry.swotDetails.objective}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs break-inside-avoid">
              {[
                { label: "Strengths", items: entry.swotDetails.strengths },
                { label: "Weaknesses", items: entry.swotDetails.weaknesses },
                { label: "Opportunities", items: entry.swotDetails.opportunities },
                { label: "Threats", items: entry.swotDetails.threats },
              ].map((quad) => (
                <div key={quad.label} className="border border-slate-200 rounded-xl p-3 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-700 block">
                    {quad.label}
                  </span>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-900">
                    {(quad.items || []).filter(Boolean).length > 0 ? (
                      quad.items.filter(Boolean).map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))
                    ) : (
                      <li className="list-none italic text-slate-400">None logged</li>
                    )}
                  </ul>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-3 text-xs border border-slate-200 rounded-xl p-3 font-mono tabular-nums">
              <div>Strength: {entry.swotDetails.strengthLevel ?? 5}/10</div>
              <div>Weakness: {entry.swotDetails.weaknessImpact ?? 5}/10</div>
              <div>Opportunity: {entry.swotDetails.opportunityPotential ?? 5}/10</div>
              <div>Threat: {entry.swotDetails.threatSeverity ?? 5}/10</div>
            </div>

            {entry.swotDetails.reflection && (
              <div className="border border-slate-200 rounded-xl p-3 space-y-1 break-inside-avoid">
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Strategic Reflection
                </span>
                <p className="font-serif text-sm leading-relaxed text-slate-900 whitespace-pre-wrap">
                  {entry.swotDetails.reflection}
                </p>
              </div>
            )}

            {entry.swotDetails.actionPlan && entry.swotDetails.actionPlan.length > 0 && (
              <table className="w-full border-collapse border border-slate-200 text-xs text-left break-inside-avoid">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-semibold">
                    <th className="p-2 border-r border-slate-200">Target</th>
                    <th className="p-2 border-r border-slate-200">Action Item</th>
                    <th className="p-2 border-r border-slate-200">Deadline</th>
                    <th className="p-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {entry.swotDetails.actionPlan.map((row) => (
                    <tr key={row.id}>
                      <td className="p-2 border-r border-slate-200 font-medium">{row.problem}</td>
                      <td className="p-2 border-r border-slate-200">{row.action}</td>
                      <td className="p-2 border-r border-slate-200 font-mono tabular-nums">{row.deadline}</td>
                      <td className="p-2 font-mono uppercase">{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}

        {/* 4. Calling Details */}
        {entry.category === "Calling" && entry.callingDetails && (
          <section className="space-y-4 pt-4 border-t border-slate-200">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Identity Evolution & Alignment
            </h2>

            {entry.callingDetails.purpose && (
              <div className="border border-slate-200 rounded-xl p-3 space-y-1 break-inside-avoid">
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Declared Purpose
                </span>
                <p className="font-serif text-sm text-slate-900">
                  {entry.callingDetails.purpose}
                </p>
              </div>
            )}

            <div className="grid grid-cols-5 gap-2 text-xs border border-slate-200 rounded-xl p-3 font-mono tabular-nums text-center">
              <div>Align: {entry.callingDetails.lifeAlignment ?? 5}/10</div>
              <div>Clarity: {entry.callingDetails.mentalClarity ?? 5}/10</div>
              <div>Stability: {entry.callingDetails.emotionalStability ?? 5}/10</div>
              <div>Purpose: {entry.callingDetails.purposeDirection ?? 5}/10</div>
              <div>Discipline: {entry.callingDetails.disciplineConsistency ?? 5}/10</div>
            </div>

            {entry.callingDetails.identityComparison &&
              entry.callingDetails.identityComparison.length > 0 && (
                <table className="w-full border-collapse border border-slate-200 text-xs text-left break-inside-avoid">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-semibold">
                      <th className="p-2 border-r border-slate-200">Area</th>
                      <th className="p-2 border-r border-slate-200">Past Self</th>
                      <th className="p-2 border-r border-slate-200">Present Self</th>
                      <th className="p-2">Future Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {entry.callingDetails.identityComparison.map((row, idx) => (
                      <tr key={idx}>
                        <td className="p-2 border-r border-slate-200 font-semibold">{row.area}</td>
                        <td className="p-2 border-r border-slate-200">{row.pastSelf || "N/A"}</td>
                        <td className="p-2 border-r border-slate-200">{row.presentSelf || "N/A"}</td>
                        <td className="p-2">{row.futureDirection || "N/A"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

            {entry.callingDetails.emotionalTracker &&
              entry.callingDetails.emotionalTracker.length > 0 && (
                <div className="grid grid-cols-3 gap-2 text-xs break-inside-avoid">
                  {entry.callingDetails.emotionalTracker.map((row, idx) => (
                    <div key={idx} className="border border-slate-200 rounded-lg p-2">
                      <div className="font-semibold">{row.emotion}</div>
                      <div className="font-mono text-[11px] text-slate-600">
                        Past: {row.pastFrequency} · Now: {row.presentFrequency}
                        {row.desiredState ? ` · Goal: ${row.desiredState}` : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}

            {entry.callingDetails.callingSignals && (
              <div className="border border-slate-200 rounded-xl p-3 space-y-1 break-inside-avoid">
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Subconscious Signals Observed
                </span>
                <p className="font-serif text-sm text-slate-900">
                  {entry.callingDetails.callingSignals}
                </p>
              </div>
            )}

            {entry.callingDetails.reflectionQuestions &&
              entry.callingDetails.reflectionQuestions
                .filter((q) => q.answer?.trim())
                .map((q, idx) => (
                  <div key={idx} className="border border-slate-200 rounded-xl p-3 space-y-1 break-inside-avoid">
                    <p className="text-xs font-semibold text-slate-700">{q.question}</p>
                    <p className="font-serif text-sm text-slate-900">{q.answer}</p>
                  </div>
                ))}

            {entry.callingDetails.nextStep && (
              <p className="text-xs text-slate-900">
                <span className="font-semibold">Next Alignment Step:</span>{" "}
                {entry.callingDetails.nextStep}
              </p>
            )}
          </section>
        )}

        {/* 5. Decision Details */}
        {entry.category === "Decision" && entry.decisionDetails && (
          <section className="space-y-4 pt-4 border-t border-slate-200">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Weighted Decision Matrix
            </h2>

            {entry.decisionDetails.optionsComparison &&
              entry.decisionDetails.optionsComparison.length > 0 && (
                <table className="w-full border-collapse border border-slate-200 text-xs text-left break-inside-avoid">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-semibold">
                      <th className="p-2 border-r border-slate-200">Option</th>
                      <th className="p-2 border-r border-slate-200">Benefits</th>
                      <th className="p-2 border-r border-slate-200">Risks</th>
                      <th className="p-2 border-r border-slate-200">Long-Term Impact</th>
                      <th className="p-2">Intuitive Vibe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {entry.decisionDetails.optionsComparison.map((row) => (
                      <tr key={row.id}>
                        <td className="p-2 border-r border-slate-200 font-semibold">{row.option}</td>
                        <td className="p-2 border-r border-slate-200">{row.benefits || "N/A"}</td>
                        <td className="p-2 border-r border-slate-200">{row.risks || "N/A"}</td>
                        <td className="p-2 border-r border-slate-200">{row.longTermImpact || "N/A"}</td>
                        <td className="p-2 italic">{row.emotionalFeeling || "N/A"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

            {entry.decisionDetails.decisionHeatmap &&
              entry.decisionDetails.decisionHeatmap.length > 0 && (
                <table className="w-full border-collapse border border-slate-200 text-xs text-center break-inside-avoid">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-semibold">
                      <th className="p-2 border-r border-slate-200 text-left">Factor</th>
                      <th className="p-2 border-r border-slate-200">Option 1</th>
                      <th className="p-2 border-r border-slate-200">Option 2</th>
                      <th className="p-2">Option 3</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                    {entry.decisionDetails.decisionHeatmap.map((row, idx) => (
                      <tr key={idx}>
                        <td className="p-2 border-r border-slate-200 text-left font-sans font-medium">
                          {row.factor}
                        </td>
                        <td className="p-2 border-r border-slate-200">{row.option1Rating || 5} pts</td>
                        <td className="p-2 border-r border-slate-200">{row.option2Rating || 5} pts</td>
                        <td className="p-2">{row.option3Rating || 5} pts</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

            {entry.decisionDetails.finalReflection && (
              <div className="border border-slate-200 rounded-xl p-3 space-y-1 break-inside-avoid">
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Final Decision Reflection
                </span>
                <p className="font-serif text-sm leading-relaxed text-slate-900 whitespace-pre-wrap">
                  {entry.decisionDetails.finalReflection}
                </p>
              </div>
            )}
          </section>
        )}

        {/* 6. Habit Details */}
        {entry.category === "Habit" && entry.habitDetails && (
          <section className="space-y-4 pt-4 border-t border-slate-200">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Habit Loops & Trigger Map
            </h2>

            {entry.habitDetails.triggerAnalysis &&
              entry.habitDetails.triggerAnalysis.length > 0 && (
                <div className="space-y-2 break-inside-avoid">
                  {entry.habitDetails.triggerAnalysis.map((row) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-4 gap-3 border border-slate-200 rounded-xl p-3 text-xs"
                    >
                      <div>
                        <span className="text-[10px] uppercase text-slate-500 block">Trigger</span>
                        <span className="font-semibold">{row.trigger}</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-slate-500 block">Emotion</span>
                        <span>{row.emotion}</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-slate-500 block">Action</span>
                        <span className="font-semibold">{row.actionTaken}</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-slate-500 block">Outcome</span>
                        <span className="font-semibold">{row.result}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

            {entry.habitDetails.weeklyVisualization &&
              entry.habitDetails.weeklyVisualization.length > 0 && (
                <div className="grid grid-cols-7 gap-2 text-xs text-center break-inside-avoid">
                  {entry.habitDetails.weeklyVisualization.map((row, idx) => (
                    <div key={idx} className="border border-slate-200 rounded-lg p-2">
                      <div className="font-semibold">{row.day.slice(0, 3)}</div>
                      <div className="font-mono text-[10px] uppercase mt-1 space-y-0.5">
                        <div>E: {row.energy}</div>
                        <div>F: {row.focus}</div>
                        <div>M: {row.mood}</div>
                        <div>D: {row.discipline}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

            {entry.habitDetails.insight && (
              <div className="border border-slate-200 rounded-xl p-3 space-y-1 break-inside-avoid">
                <span className="text-[10px] font-semibold uppercase text-slate-500 block">
                  Core Habit Insight
                </span>
                <p className="font-serif text-sm text-slate-900">
                  {entry.habitDetails.insight}
                </p>
              </div>
            )}
          </section>
        )}

        {/* Print Footer */}
        <footer className="pt-4 border-t border-slate-200 flex items-center justify-between text-[11px] font-mono text-slate-500">
          <span>Entry ID: {entry.id}</span>
          <span>Printed {printedAt}</span>
        </footer>
        </article>
      </div>
    </div>,
    document.body
  );
}
