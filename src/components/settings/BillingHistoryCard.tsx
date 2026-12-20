import React, { useState } from "react";
import {
  Check,
  Clock,
  Copy,
  Download,
  FileText,
  FlaskConical,
  ShieldCheck,
} from "lucide-react";
import type { PaymentReceipt } from "../../types";
import { downloadPaymentReceiptPdf } from "../../membership";

interface BillingHistoryCardProps {
  receipts: PaymentReceipt[];
  customerEmail?: string | null;
}

function formatReceiptDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function BillingHistoryCard({
  receipts,
  customerEmail,
}: BillingHistoryCardProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  const handleCopyRef = async (receipt: PaymentReceipt) => {
    const value = receipt.referenceCode || receipt.invoiceNumber;
    if (!value || typeof navigator === "undefined") return;
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedId(receipt.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadPdf = (receipt: PaymentReceipt) => {
    downloadPaymentReceiptPdf(receipt, customerEmail);
    setDownloadedId(receipt.id);
    window.setTimeout(() => setDownloadedId(null), 1800);
  };

  return (
    <div
      data-testid="billing-history-card"
      className="bg-white dark:bg-[#0E1017] p-5 sm:p-6 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4 text-left"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-gray-100 dark:border-neutral-800/70">
        <div className="flex items-start gap-2.5">
          <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
            <FileText className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
              Payment Receipts &amp; Invoice History
            </h4>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
              Download PDF invoices for each subscription record. Simulated sandbox entries are clearly marked.
            </p>
          </div>
        </div>

        <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
          {receipts.length} {receipts.length === 1 ? "receipt" : "receipts"}
        </span>
      </div>

      {receipts.length === 0 ? (
        <div
          data-testid="billing-history-empty"
          className="rounded-2xl border border-dashed border-gray-200 dark:border-neutral-800 p-6 text-center space-y-1"
        >
          <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
            No payment receipts recorded yet
          </p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Receipts and downloadable PDF invoices appear here whenever you activate or test the ₹9/month Plus plan.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-gray-100 dark:border-neutral-800 text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <th className="py-2.5 pr-3">Invoice</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Amount</th>
                <th className="py-2.5 px-3">Method / Ref</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-neutral-800/70 text-xs">
              {receipts.map((receipt) => {
                const isVerified = receipt.status === "verified";
                const isSimulated = receipt.status === "simulated";
                return (
                  <tr
                    key={receipt.id}
                    data-testid={`receipt-row-${receipt.id}`}
                    className="align-middle hover:bg-gray-50/70 dark:hover:bg-neutral-900/40 transition-colors"
                  >
                    <td className="py-3 pr-3 font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100 whitespace-nowrap">
                      {receipt.invoiceNumber}
                    </td>
                    <td className="py-3 px-3 text-neutral-600 dark:text-neutral-400 whitespace-nowrap">
                      {formatReceiptDate(receipt.issuedAt)}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums font-bold text-neutral-900 dark:text-neutral-100 whitespace-nowrap">
                      ₹{receipt.amountInr.toFixed(2)}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-neutral-700 dark:text-neutral-300 truncate max-w-[140px]">
                          {receipt.referenceCode || receipt.paymentMethodLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyRef(receipt)}
                          aria-label={`Copy reference for ${receipt.invoiceNumber}`}
                          title="Copy reference code"
                          className="p-1 rounded-md text-neutral-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                        >
                          {copiedId === receipt.id ? (
                            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        data-preserve-sentiment="true"
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold tracking-tight ${
                          isVerified
                            ? "border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300"
                            : isSimulated
                              ? "border-sky-200 dark:border-sky-800/80 bg-sky-50/80 dark:bg-sky-950/35 text-sky-700 dark:text-sky-300"
                              : "border-amber-200 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300"
                        }`}
                      >
                        {isVerified ? (
                          <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                        ) : isSimulated ? (
                          <FlaskConical className="w-3 h-3 shrink-0" aria-hidden="true" />
                        ) : (
                          <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {isVerified
                            ? "Verified"
                            : isSimulated
                              ? "Simulated"
                              : "Pending Verification"}
                        </span>
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        data-testid={`download-receipt-pdf-${receipt.id}`}
                        onClick={() => handleDownloadPdf(receipt)}
                        className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-gray-200 dark:border-neutral-700 bg-white dark:bg-[#0E1017] hover:border-emerald-400 dark:hover:border-emerald-600 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                      >
                        {downloadedId === receipt.id ? (
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Download className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        )}
                        <span>{downloadedId === receipt.id ? "Saved" : "PDF"}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
