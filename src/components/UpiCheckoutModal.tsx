import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BadgeIndianRupee,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { CustomerMembership, MerchantPaymentConfig } from "../types";
import {
  CHECKOUT_SESSION_SECONDS,
  MEMBERSHIP_FEATURES,
  MEMBERSHIP_MONTHLY_PRICE_INR,
  MEMBERSHIP_PLAN_NAME,
  UPI_APP_OPTIONS,
  UpiAppId,
  buildUpiPaymentUriForCheckout,
  computeNextMonthlyRenewalIso,
  formatCountdownMmSs,
  generateSimulatedOrderId,
  generateSimulatedUtrRef,
  isValidUpiId,
  renderQrCodeDataUrl,
  sanitizeTransactionRef,
} from "../membership";

interface UpiCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  merchantConfig: MerchantPaymentConfig;
  currentMembership: CustomerMembership;
  customerEmail?: string | null;
  onCompletePayment: (membership: CustomerMembership) => Promise<void> | void;
}

type CheckoutTab = "qr" | "upi_id" | "link";
type GatewayStage = "idle" | "processing" | "success" | "pending" | "failed";
type SimulationOutcome = "success" | "pending" | "failed";

const PROCESSING_STEPS = [
  "Creating secure UPI payment intent",
  "Awaiting approval in UPI app",
  "Confirming settlement with bank",
] as const;

function formatShortDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function UpiCheckoutModal({
  isOpen,
  onClose,
  merchantConfig,
  currentMembership,
  customerEmail,
  onCompletePayment,
}: UpiCheckoutModalProps) {
  const [activeTab, setActiveTab] = useState<CheckoutTab>("qr");
  const [selectedApp, setSelectedApp] = useState<UpiAppId>("gpay");
  const [orderId, setOrderId] = useState<string>(() => generateSimulatedOrderId());
  const [secondsLeft, setSecondsLeft] = useState<number>(CHECKOUT_SESSION_SECONDS);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrLoading, setQrLoading] = useState<boolean>(false);
  const [qrError, setQrError] = useState<string | null>(null);

  const [payerUpiId, setPayerUpiId] = useState<string>("");
  const [manualUtr, setManualUtr] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);

  const [stage, setStage] = useState<GatewayStage>("idle");
  const [processingStep, setProcessingStep] = useState<number>(0);
  const [activeOutcome, setActiveOutcome] = useState<SimulationOutcome>("success");
  const [txRef, setTxRef] = useState<string>("");
  const [paidAtIso, setPaidAtIso] = useState<string>("");
  const [renewsAtIso, setRenewsAtIso] = useState<string>("");
  const [isPersisting, setIsPersisting] = useState<boolean>(false);

  const [copiedKey, setCopiedKey] = useState<"upi" | "uri" | "utr" | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const customerHint = useMemo(
    () => (customerEmail ? customerEmail.split("@")[0] : ""),
    [customerEmail]
  );

  const { uri: upiUri, resolved: resolvedUpi } = useMemo(
    () => buildUpiPaymentUriForCheckout(merchantConfig, orderId, customerHint),
    [merchantConfig, orderId, customerHint]
  );

  const selectedAppMeta = useMemo(
    () => UPI_APP_OPTIONS.find((a) => a.id === selectedApp) ?? UPI_APP_OPTIONS[0],
    [selectedApp]
  );

  const resetSession = useCallback(() => {
    clearScheduledTimers();
    setOrderId(generateSimulatedOrderId());
    setSecondsLeft(CHECKOUT_SESSION_SECONDS);
    setStage("idle");
    setProcessingStep(0);
    setFormError(null);
    setTxRef("");
    setPaidAtIso("");
    setRenewsAtIso("");
    setCopiedKey(null);
  }, [clearScheduledTimers]);

  // Reset state whenever the modal opens
  useEffect(() => {
    if (!isOpen) {
      clearScheduledTimers();
      return;
    }
    resetSession();
    setActiveTab("qr");
    setManualUtr("");
  }, [isOpen, resetSession, clearScheduledTimers]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  // Generate real scannable QR code data URL whenever URI changes
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setQrLoading(true);
    setQrError(null);

    renderQrCodeDataUrl(upiUri, 260)
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
          setQrLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrError("Could not generate QR code preview. Use Copy UPI ID below.");
          setQrLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, upiUri]);

  // Countdown timer for active QR session
  useEffect(() => {
    if (!isOpen || stage === "success" || secondsLeft <= 0) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isOpen, stage, secondsLeft]);

  const isExpired = secondsLeft === 0 && stage === "idle";

  const handleCopy = async (value: string, key: "upi" | "uri" | "utr") => {
    if (!value || typeof navigator === "undefined") return;
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard unavailability in restricted iframes
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl || typeof document === "undefined") return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `plus-9inr-upi-qr-${orderId.toLowerCase()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const persistMembership = async (
    status: "active" | "pending_verification",
    utr: string,
    methodLabel: string,
    startedAt: string,
    renewsAt: string
  ) => {
    const cleanRef = sanitizeTransactionRef(utr);
    const nextMembership: CustomerMembership = {
      id: "current",
      planId: "plus_monthly",
      planName: MEMBERSHIP_PLAN_NAME,
      amountInr: MEMBERSHIP_MONTHLY_PRICE_INR,
      currency: "INR",
      interval: "month",
      status,
      paymentMethodLabel: methodLabel.slice(0, 48),
      ...(cleanRef ? { upiTransactionRef: cleanRef } : {}),
      startedAt,
      renewsAt,
    };

    setIsPersisting(true);
    try {
      await onCompletePayment(nextMembership);
    } catch (err) {
      console.error("Failed to save simulated membership:", err);
      setFormError(
        "Payment state updated in this window, but cloud sync could not complete."
      );
    } finally {
      setIsPersisting(false);
    }
  };

  const startGatewaySimulation = (outcome: SimulationOutcome) => {
    setFormError(null);

    if (activeTab === "upi_id" && !isValidUpiId(payerUpiId)) {
      setFormError(
        "Enter your valid UPI ID first (for example: yourname@okaxis)."
      );
      return;
    }

    if (isExpired) {
      setFormError("This QR session has expired. Click Refresh QR to continue.");
      return;
    }

    clearScheduledTimers();
    setActiveOutcome(outcome);
    setStage("processing");
    setProcessingStep(0);

    const step1 = window.setTimeout(() => setProcessingStep(1), 650);
    const step2 = window.setTimeout(() => setProcessingStep(2), 1450);
    const finish = window.setTimeout(() => {
      const nowIso = new Date().toISOString();
      const nextRenewIso = computeNextMonthlyRenewalIso(new Date());
      const simulatedUtr = generateSimulatedUtrRef();
      const methodLabel =
        activeTab === "upi_id"
          ? `UPI Collect · ${selectedAppMeta.label} (Sim)`
          : activeTab === "link"
            ? "Payment Link (Sim)"
            : `UPI QR · ${selectedAppMeta.label} (Sim)`;

      setTxRef(simulatedUtr);
      setPaidAtIso(nowIso);
      setRenewsAtIso(nextRenewIso);

      if (outcome === "success") {
        setStage("success");
        void persistMembership("active", simulatedUtr, methodLabel, nowIso, nextRenewIso);
      } else if (outcome === "pending") {
        setStage("pending");
        void persistMembership(
          "pending_verification",
          simulatedUtr,
          methodLabel,
          currentMembership.startedAt || nowIso,
          nextRenewIso
        );
      } else {
        setStage("failed");
      }
    }, 2250);

    timersRef.current = [step1, step2, finish];
  };

  const handleManualUtrSubmit = async () => {
    setFormError(null);
    const cleanRef = sanitizeTransactionRef(manualUtr);
    if (!cleanRef) {
      setFormError(
        "Enter a valid UTR / transaction reference (4–64 letters, numbers, hyphens, or underscores)."
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const nextRenewIso = computeNextMonthlyRenewalIso(new Date());
    const methodLabel =
      activeTab === "link" ? "Payment Link · UTR" : `UPI · ${selectedAppMeta.label}`;

    setTxRef(cleanRef);
    setPaidAtIso(nowIso);
    setRenewsAtIso(nextRenewIso);
    setStage("success");
    await persistMembership("active", cleanRef, methodLabel, nowIso, nextRenewIso);
  };

  const handleResolvePendingToSuccess = async () => {
    setFormError(null);
    setStage("processing");
    setProcessingStep(2);
    const finish = window.setTimeout(() => {
      const nowIso = paidAtIso || new Date().toISOString();
      const nextRenewIso = renewsAtIso || computeNextMonthlyRenewalIso(new Date());
      const finalRef = txRef || generateSimulatedUtrRef();
      setTxRef(finalRef);
      setPaidAtIso(nowIso);
      setRenewsAtIso(nextRenewIso);
      setStage("success");
      void persistMembership(
        "active",
        finalRef,
        `UPI QR · ${selectedAppMeta.label} (Sim)`,
        nowIso,
        nextRenewIso
      );
    }, 900);
    timersRef.current = [finish];
  };

  if (!isOpen) return null;

  return (
    <div
      data-testid="upi-checkout-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/65 backdrop-blur-sm overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upi-checkout-modal-title"
        data-testid="upi-checkout-modal"
        className="w-full max-w-4xl bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 rounded-3xl border border-gray-200 dark:border-neutral-800 shadow-2xl overflow-hidden my-auto"
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-gray-150 dark:border-neutral-800">
          <div className="flex items-center gap-3 min-w-0">
            <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
              <BadgeIndianRupee className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="upi-checkout-modal-title"
                className="text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate"
              >
                Plus Monthly Checkout · ₹{MEMBERSHIP_MONTHLY_PRICE_INR}/month
              </h2>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                QR code &amp; UPI payment gateway simulator · Order {orderId}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-upi-checkout-btn"
            onClick={onClose}
            aria-label="Close checkout modal"
            className="p-2 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Two-Column Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Order Summary & Trust */}
          <div className="lg:col-span-5 p-6 bg-gray-50/75 dark:bg-neutral-900/50 border-b lg:border-b-0 lg:border-r border-gray-150 dark:border-neutral-800 flex flex-col justify-between gap-6 text-left">
            <div className="space-y-5">
              <div>
                <div className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Amount Due
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                    ₹{MEMBERSHIP_MONTHLY_PRICE_INR}.00
                  </span>
                  <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                    INR / month
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                  Renews monthly · Cancel anytime from Membership &amp; Billing
                </p>
              </div>

              {/* Clean Hairline Order Summary */}
              <div className="pt-4 border-t border-gray-200/80 dark:border-neutral-800 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500 dark:text-neutral-400">Plan</span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-100">
                    Plus Monthly
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500 dark:text-neutral-400">Order ID</span>
                  <span className="font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                    {orderId}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500 dark:text-neutral-400">Payee</span>
                  <span className="font-medium text-neutral-800 dark:text-neutral-100 truncate max-w-[180px]">
                    {resolvedUpi.payeeName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500 dark:text-neutral-400">UPI ID</span>
                  <span className="font-mono text-[11px] text-neutral-700 dark:text-neutral-300 truncate max-w-[185px]">
                    {resolvedUpi.upiId}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-200/70 dark:border-neutral-800">
                  <span className="text-neutral-500 dark:text-neutral-400">
                    Session expires in
                  </span>
                  <span
                    data-testid="checkout-countdown"
                    data-preserve-sentiment="true"
                    className={`font-mono tabular-nums font-semibold ${
                      isExpired
                        ? "text-rose-600 dark:text-rose-400"
                        : secondsLeft < 60
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {isExpired ? "Expired" : formatCountdownMmSs(secondsLeft)}
                  </span>
                </div>
              </div>

              {/* Included highlights */}
              <div className="pt-4 border-t border-gray-200/80 dark:border-neutral-800 space-y-2">
                <div className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300">
                  Included in Plus Monthly
                </div>
                <ul className="space-y-1.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                  {MEMBERSHIP_FEATURES.slice(0, 3).map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check
                        className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Sandbox & Security Notice */}
            <div className="space-y-2 text-[11px] text-neutral-500 dark:text-neutral-400">
              <div className="flex items-start gap-2">
                <ShieldCheck
                  data-preserve-sentiment="true"
                  className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  {resolvedUpi.isSandboxFallback
                    ? "Demo sandbox UPI active because owner payment details are not saved yet. No real money is charged when using Simulate buttons."
                    : "QR code encodes your configured owner UPI ID. Use Simulate buttons to test gateway states without charging real money."}
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[10px] text-neutral-400 dark:text-neutral-500">
                <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>UPI deep link · Simulated payment gateway</span>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive QR Code & Gateway Simulation */}
          <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-5 text-left">
            {stage === "idle" && (
              <div className="space-y-5">
                {/* Payment Method Tabs */}
                <div
                  role="tablist"
                  aria-label="Checkout payment methods"
                  className="flex items-center gap-1 p-1 rounded-xl bg-gray-100 dark:bg-neutral-900"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "qr"}
                    data-testid="checkout-tab-qr"
                    onClick={() => {
                      setActiveTab("qr");
                      setFormError(null);
                    }}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === "qr"
                        ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-xs"
                        : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Scan QR Code</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "upi_id"}
                    data-testid="checkout-tab-upi"
                    onClick={() => {
                      setActiveTab("upi_id");
                      setFormError(null);
                    }}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === "upi_id"
                        ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-xs"
                        : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>UPI ID / App</span>
                  </button>

                  {merchantConfig.paymentLinkUrl && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "link"}
                      data-testid="checkout-tab-link"
                      onClick={() => {
                        setActiveTab("link");
                        setFormError(null);
                      }}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        activeTab === "link"
                          ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-xs"
                          : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                      }`}
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Payment Link</span>
                    </button>
                  )}
                </div>

                {/* Tab Panel: QR Code */}
                {activeTab === "qr" && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row items-center gap-5">
                      {/* Crisp white quiet-zone mat ensures QR scans reliably in dark & light mode */}
                      <div className="relative shrink-0 p-3 rounded-2xl bg-white border border-gray-200 shadow-xs">
                        {qrLoading ? (
                          <div className="w-[184px] h-[184px] flex items-center justify-center text-neutral-400">
                            <Loader2 className="w-6 h-6 animate-spin" />
                          </div>
                        ) : qrDataUrl ? (
                          <img
                            src={qrDataUrl}
                            alt={`UPI payment QR code for ₹${MEMBERSHIP_MONTHLY_PRICE_INR} to ${resolvedUpi.upiId}`}
                            data-testid="upi-qr-image"
                            className={`w-[184px] h-[184px] block rounded-lg transition-opacity ${
                              isExpired ? "opacity-25 blur-[1px]" : "opacity-100"
                            }`}
                          />
                        ) : (
                          <div className="w-[184px] h-[184px] flex items-center justify-center p-3 text-center text-xs text-neutral-500">
                            {qrError || "QR unavailable"}
                          </div>
                        )}

                        {isExpired && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3">
                            <span className="text-xs font-bold text-neutral-900 bg-white/95 px-2.5 py-1 rounded-lg border border-gray-200">
                              QR Expired
                            </span>
                            <button
                              type="button"
                              onClick={resetSession}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Refresh QR</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
                        <div>
                          <div className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                            Scan with any UPI app
                          </div>
                          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                            Open GPay, PhonePe, Paytm, or BHIM and scan this code to pre-fill{" "}
                            <span className="font-mono font-semibold text-neutral-800 dark:text-neutral-200">
                              ₹{MEMBERSHIP_MONTHLY_PRICE_INR}.00
                            </span>
                            .
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopy(resolvedUpi.upiId, "upi")}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 hover:border-emerald-400 text-[11px] font-mono text-neutral-700 dark:text-neutral-200 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {copiedKey === "upi" ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-neutral-400" />
                            )}
                            <span>{copiedKey === "upi" ? "Copied ID" : "Copy UPI ID"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleDownloadQr}
                            disabled={!qrDataUrl}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 hover:border-emerald-400 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Download className="w-3.5 h-3.5 text-neutral-400" />
                            <span>Save QR</span>
                          </button>

                          <button
                            type="button"
                            data-testid="refresh-qr-btn"
                            onClick={resetSession}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 hover:border-emerald-400 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <RefreshCw className="w-3.5 h-3.5 text-neutral-400" />
                            <span>Refresh</span>
                          </button>
                        </div>

                        <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                          <a
                            href={upiUri}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
                          >
                            <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Open UPI App directly</span>
                          </a>
                          <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
                            ·
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(upiUri, "uri")}
                            className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 hover:underline cursor-pointer whitespace-nowrap"
                          >
                            {copiedKey === "uri" ? "Copied link" : "Copy UPI link"}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* App selector for gateway simulation */}
                    <div className="pt-3 border-t border-gray-150 dark:border-neutral-800 space-y-2">
                      <div className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400">
                        Select app for payment gateway simulation
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {UPI_APP_OPTIONS.map((app) => {
                          const isSelected = selectedApp === app.id;
                          return (
                            <button
                              key={app.id}
                              type="button"
                              data-testid={`upi-app-${app.id}`}
                              onClick={() => setSelectedApp(app.id)}
                              className={`px-2 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                isSelected
                                  ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200"
                                  : "border-gray-200 dark:border-neutral-800 bg-gray-50/70 dark:bg-neutral-900/60 text-neutral-600 dark:text-neutral-300 hover:border-gray-300"
                              }`}
                            >
                              {app.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Tab Panel: Enter Customer UPI ID */}
                {activeTab === "upi_id" && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="checkout-payer-upi-input"
                        className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block"
                      >
                        Your UPI ID (Collect Request)
                      </label>
                      <input
                        id="checkout-payer-upi-input"
                        data-testid="checkout-payer-upi-input"
                        type="text"
                        value={payerUpiId}
                        onChange={(e) => {
                          setPayerUpiId(e.target.value);
                          setFormError(null);
                        }}
                        placeholder="e.g. name@okaxis or 9876543210@ybl"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs font-mono text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        We&apos;ll simulate sending a ₹{MEMBERSHIP_MONTHLY_PRICE_INR}.00 collect request to your selected UPI app.
                      </p>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {UPI_APP_OPTIONS.map((app) => {
                        const isSelected = selectedApp === app.id;
                        return (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => setSelectedApp(app.id)}
                            className={`px-2 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200"
                                : "border-gray-200 dark:border-neutral-800 bg-gray-50/70 dark:bg-neutral-900/60 text-neutral-600 dark:text-neutral-300 hover:border-gray-300"
                            }`}
                          >
                            {app.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Tab Panel: External HTTPS Payment Link */}
                {activeTab === "link" && merchantConfig.paymentLinkUrl && (
                  <div className="space-y-3 p-4 rounded-2xl bg-gray-50 dark:bg-neutral-900/70 border border-gray-200 dark:border-neutral-800">
                    <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                      Owner Hosted Payment Link
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                      Open the owner&apos;s verified HTTPS checkout link to pay ₹{MEMBERSHIP_MONTHLY_PRICE_INR}/month, then enter your transaction reference below.
                    </p>
                    <a
                      href={merchantConfig.paymentLinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>Open Hosted Checkout</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}

                {/* Gateway Simulation Actions */}
                <div className="pt-3 border-t border-gray-150 dark:border-neutral-800 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="simulate-pay-success-btn"
                      onClick={() => startGatewaySimulation("success")}
                      className="flex-1 min-w-[180px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Simulate Pay ₹{MEMBERSHIP_MONTHLY_PRICE_INR} ({selectedAppMeta.label})
                    </button>

                    <button
                      type="button"
                      data-testid="simulate-pay-pending-btn"
                      onClick={() => startGatewaySimulation("pending")}
                      className="px-3 py-2.5 rounded-xl border border-amber-300 dark:border-amber-700/70 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Simulate Pending
                    </button>

                    <button
                      type="button"
                      data-testid="simulate-pay-fail-btn"
                      onClick={() => startGatewaySimulation("failed")}
                      className="px-3 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Simulate Fail
                    </button>
                  </div>

                  {/* Manual UTR Verification Input */}
                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <input
                      type="text"
                      value={manualUtr}
                      onChange={(e) => {
                        setManualUtr(e.target.value);
                        setFormError(null);
                      }}
                      placeholder="Already paid? Enter UTR / Ref ID"
                      aria-label="Manual UTR or transaction reference"
                      maxLength={64}
                      className="flex-1 px-3 py-2 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs font-mono text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    />
                    <button
                      type="button"
                      onClick={handleManualUtrSubmit}
                      className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-neutral-700 hover:border-emerald-400 text-xs font-semibold text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Verify UTR
                    </button>
                  </div>

                  {formError && (
                    <p
                      data-preserve-sentiment="true"
                      className="text-xs font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1.5"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{formError}</span>
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Gateway Processing State */}
            {stage === "processing" && (
              <div
                data-testid="gateway-processing-state"
                className="py-8 flex flex-col items-center justify-center text-center space-y-6 my-auto"
              >
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
                </div>

                <div className="space-y-1">
                  <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                    Processing ₹{MEMBERSHIP_MONTHLY_PRICE_INR}.00 via {selectedAppMeta.label}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Simulating {activeOutcome === "failed" ? "decline response" : activeOutcome === "pending" ? "delayed bank confirmation" : "instant UPI authorization"}...
                  </p>
                </div>

                <div className="w-full max-w-sm space-y-2.5 text-left">
                  {PROCESSING_STEPS.map((label, idx) => {
                    const done = idx < processingStep;
                    const active = idx === processingStep;
                    return (
                      <div
                        key={label}
                        className="flex items-center gap-2.5 text-xs"
                      >
                        {done ? (
                          <CheckCircle2
                            data-preserve-sentiment="true"
                            className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                            aria-hidden="true"
                          />
                        ) : active ? (
                          <Loader2
                            className="w-4 h-4 text-emerald-600 dark:text-emerald-400 animate-spin shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Clock
                            className="w-4 h-4 text-neutral-300 dark:text-neutral-700 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={
                            done || active
                              ? "text-neutral-900 dark:text-neutral-100 font-medium"
                              : "text-neutral-400 dark:text-neutral-600"
                          }
                        >
                          {label}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={resetSession}
                  className="text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 underline cursor-pointer"
                >
                  Cancel Simulation
                </button>
              </div>
            )}

            {/* Gateway Success Receipt */}
            {stage === "success" && (
              <div
                data-testid="gateway-success-state"
                className="py-4 space-y-5 my-auto"
              >
                <div className="flex items-start gap-3">
                  <span
                    data-preserve-sentiment="true"
                    className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0"
                  >
                    <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                      Plus Monthly Membership Activated
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Simulated ₹{MEMBERSHIP_MONTHLY_PRICE_INR}.00 UPI payment confirmed. Your subscription status is now active.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-neutral-900/70 border border-gray-200 dark:border-neutral-800 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-500 dark:text-neutral-400">Amount</span>
                    <span className="font-mono tabular-nums font-bold text-neutral-900 dark:text-neutral-100">
                      ₹{MEMBERSHIP_MONTHLY_PRICE_INR}.00 INR
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-500 dark:text-neutral-400">Order ID</span>
                    <span className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                      {orderId}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-500 dark:text-neutral-400">UTR Reference</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(txRef, "utr")}
                      className="inline-flex items-center gap-1.5 font-mono tabular-nums text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                    >
                      <span>{txRef}</span>
                      {copiedKey === "utr" ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-500 dark:text-neutral-400">Paid on</span>
                    <span className="font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                      {formatShortDate(paidAtIso)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-500 dark:text-neutral-400">Next billing</span>
                    <span className="font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                      {formatShortDate(renewsAtIso)}
                    </span>
                  </div>
                </div>

                {formError && (
                  <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                    {formError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetSession}
                    className="px-4 py-2 rounded-xl border border-gray-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-gray-50 dark:hover:bg-neutral-900 cursor-pointer whitespace-nowrap"
                  >
                    New Simulation
                  </button>
                  <button
                    type="button"
                    data-testid="checkout-done-btn"
                    disabled={isPersisting}
                    onClick={onClose}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {isPersisting ? "Saving..." : "Done"}
                  </button>
                </div>
              </div>
            )}

            {/* Gateway Pending State */}
            {stage === "pending" && (
              <div
                data-testid="gateway-pending-state"
                className="py-4 space-y-5 my-auto"
              >
                <div className="flex items-start gap-3">
                  <span
                    data-preserve-sentiment="true"
                    className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0"
                  >
                    <Clock className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                      Awaiting Bank Confirmation
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Your membership is saved as Pending Verification with reference{" "}
                      <span className="font-mono font-semibold text-neutral-800 dark:text-neutral-200">
                        {txRef}
                      </span>
                      .
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetSession}
                    className="px-4 py-2 rounded-xl border border-gray-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 cursor-pointer whitespace-nowrap"
                  >
                    Try Again
                  </button>
                  <button
                    type="button"
                    data-testid="check-pending-status-btn"
                    onClick={handleResolvePendingToSuccess}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Check Status &amp; Confirm
                  </button>
                </div>
              </div>
            )}

            {/* Gateway Failed State */}
            {stage === "failed" && (
              <div
                data-testid="gateway-failed-state"
                className="py-4 space-y-5 my-auto"
              >
                <div className="flex items-start gap-3">
                  <span
                    data-preserve-sentiment="true"
                    className="p-2.5 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 shrink-0"
                  >
                    <XCircle className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                      Simulated Payment Declined
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      The UPI gateway returned a timeout/decline response for order {orderId}. No money was charged.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl border border-gray-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 cursor-pointer whitespace-nowrap"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    data-testid="retry-payment-btn"
                    onClick={resetSession}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Retry Payment
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
