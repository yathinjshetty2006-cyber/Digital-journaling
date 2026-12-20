import React, { useEffect, useMemo, useState } from "react";
import { User } from "firebase/auth";
import {
  AlertCircle,
  BadgeIndianRupee,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Lock,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import UpiCheckoutModal from "../UpiCheckoutModal";
import BillingHistoryCard from "./BillingHistoryCard";
import {
  CustomerMembership,
  MerchantPaymentConfig,
  PaymentCollectionMethod,
  PaymentReceipt,
} from "../../types";
import {
  ADMIN_OWNER_EMAIL,
  DEFAULT_CUSTOMER_MEMBERSHIP,
  MEMBERSHIP_FEATURES,
  MEMBERSHIP_MONTHLY_PRICE_INR,
  MEMBERSHIP_PLAN_NAME,
  buildUpiPaymentUri,
  computeNextMonthlyRenewalIso,
  createPaymentReceiptFromMembership,
  isMerchantAdminEmail,
  isValidUpiId,
  normalizeMerchantPaymentConfig,
  sanitizeBankDisplayLabel,
  sanitizeHttpsPaymentUrl,
  sanitizeTransactionRef,
} from "../../membership";

interface MembershipBillingSectionProps {
  user: User | null;
  merchantConfig: MerchantPaymentConfig;
  customerMembership: CustomerMembership;
  receipts: PaymentReceipt[];
  onSaveMerchantConfig: (config: MerchantPaymentConfig) => Promise<void> | void;
  onSaveCustomerMembership: (
    membership: CustomerMembership
  ) => Promise<void> | void;
  onSavePaymentReceipt: (receipt: PaymentReceipt) => Promise<void> | void;
  onSignIn: () => Promise<any>;
}

const METHOD_OPTIONS: {
  id: PaymentCollectionMethod;
  label: string;
  desc: string;
}[] = [
  {
    id: "upi",
    label: "UPI ID / QR",
    desc: "Direct ₹9/mo UPI collect via your VPA",
  },
  {
    id: "payment_link",
    label: "Payment Link",
    desc: "Hosted Razorpay, Cashfree, or Stripe HTTPS link",
  },
  {
    id: "razorpay_key",
    label: "UPI + Link",
    desc: "Offer both UPI ID and hosted checkout link",
  },
];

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

export default function MembershipBillingSection({
  user,
  merchantConfig,
  customerMembership,
  receipts,
  onSaveMerchantConfig,
  onSaveCustomerMembership,
  onSavePaymentReceipt,
  onSignIn,
}: MembershipBillingSectionProps) {
  const isAdmin = isMerchantAdminEmail(user?.email);
  const canEditMerchantLocally = !user || isAdmin;

  const [payeeName, setPayeeName] = useState(merchantConfig.payeeName);
  const [upiId, setUpiId] = useState(merchantConfig.upiId);
  const [paymentLinkUrl, setPaymentLinkUrl] = useState(
    merchantConfig.paymentLinkUrl
  );
  const [bankLabel, setBankLabel] = useState(merchantConfig.bankLabel);
  const [preferredMethod, setPreferredMethod] =
    useState<PaymentCollectionMethod>(merchantConfig.preferredMethod);
  const [merchantError, setMerchantError] = useState<string | null>(null);
  const [merchantSavedNote, setMerchantSavedNote] = useState<string | null>(
    null
  );
  const [isSavingMerchant, setIsSavingMerchant] = useState(false);

  const [upiTxRef, setUpiTxRef] = useState(
    customerMembership.upiTransactionRef || ""
  );
  const [customerError, setCustomerError] = useState<string | null>(null);
  const [customerFeedback, setCustomerFeedback] = useState<string | null>(null);
  const [isSavingCustomer, setIsSavingCustomer] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);

  useEffect(() => {
    setPayeeName(merchantConfig.payeeName);
    setUpiId(merchantConfig.upiId);
    setPaymentLinkUrl(merchantConfig.paymentLinkUrl);
    setBankLabel(merchantConfig.bankLabel);
    setPreferredMethod(merchantConfig.preferredMethod);
  }, [merchantConfig]);

  useEffect(() => {
    setUpiTxRef(customerMembership.upiTransactionRef || "");
  }, [customerMembership]);

  const upiUri = useMemo(
    () => buildUpiPaymentUri(merchantConfig, user?.email?.split("@")[0] || ""),
    [merchantConfig, user?.email]
  );

  const isPlusMember =
    customerMembership.planId === "plus_monthly" &&
    (customerMembership.status === "active" ||
      customerMembership.status === "pending_verification");

  const handleCopyUpi = async () => {
    if (!merchantConfig.upiId || typeof navigator === "undefined") return;
    try {
      await navigator.clipboard?.writeText(merchantConfig.upiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      // Clipboard write unavailable in non-secure context
    }
  };

  const handleMerchantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMerchantError(null);
    setMerchantSavedNote(null);

    const trimmedUpi = upiId.trim();
    const trimmedLink = paymentLinkUrl.trim();
    const trimmedPayee = payeeName.trim();

    if (!trimmedUpi && !trimmedLink) {
      setMerchantError(
        "Please add at least your UPI ID or an HTTPS checkout payment link so customers can pay ₹9/month."
      );
      return;
    }
    if (trimmedUpi && !isValidUpiId(trimmedUpi)) {
      setMerchantError(
        "Enter a valid UPI ID (for example: yourname@okaxis or merchant@upi)."
      );
      return;
    }
    if (trimmedLink && !sanitizeHttpsPaymentUrl(trimmedLink)) {
      setMerchantError(
        "Payment link must be a valid https:// URL (for example: https://rzp.io/...)."
      );
      return;
    }

    const nextConfig = normalizeMerchantPaymentConfig({
      ...merchantConfig,
      payeeName: trimmedPayee,
      upiId: trimmedUpi,
      paymentLinkUrl: trimmedLink,
      bankLabel: sanitizeBankDisplayLabel(bankLabel),
      preferredMethod,
      updatedAt: new Date().toISOString(),
    });

    setIsSavingMerchant(true);
    try {
      await onSaveMerchantConfig(nextConfig);
      setMerchantSavedNote(
        isAdmin
          ? "Payment collection details saved and published to cloud."
          : "Saved in local preview. Sign in as the owner account to publish to cloud."
      );
      window.setTimeout(() => setMerchantSavedNote(null), 3200);
    } catch (err) {
      console.error(err);
      setMerchantError(
        "Could not save payment details. Verify you are signed in with the owner email."
      );
    } finally {
      setIsSavingMerchant(false);
    }
  };

  const handleSubscribePlus = async () => {
    setCustomerError(null);
    setCustomerFeedback(null);

    const trimmedRef = upiTxRef.trim();
    if (trimmedRef && !sanitizeTransactionRef(trimmedRef)) {
      setCustomerError(
        "Transaction / UTR reference should be 4–64 letters, numbers, hyphens, or underscores."
      );
      return;
    }

    if (!merchantConfig.isConfigured) {
      setCustomerError(
        "Owner payment details are not configured yet. Ask the owner to add their UPI ID or payment link first."
      );
      return;
    }

    const cleanRef = sanitizeTransactionRef(trimmedRef);
    const nowIso = new Date().toISOString();
    const renewsAt = computeNextMonthlyRenewalIso(new Date());

    const nextMembership: CustomerMembership = {
      id: "current",
      planId: "plus_monthly",
      planName: MEMBERSHIP_PLAN_NAME,
      amountInr: MEMBERSHIP_MONTHLY_PRICE_INR,
      currency: "INR",
      interval: "month",
      status: cleanRef ? "active" : "pending_verification",
      paymentMethodLabel: merchantConfig.upiId ? "UPI (₹9/mo)" : "Payment Link (₹9/mo)",
      ...(cleanRef ? { upiTransactionRef: cleanRef } : {}),
      startedAt: customerMembership.startedAt || nowIso,
      renewsAt,
    };

    setIsSavingCustomer(true);
    try {
      await onSaveCustomerMembership(nextMembership);
      const receipt = createPaymentReceiptFromMembership(
        nextMembership,
        merchantConfig,
        {
          isSimulated: !merchantConfig.isConfigured,
        }
      );
      await onSavePaymentReceipt(receipt);
      setCustomerFeedback(
        cleanRef
          ? "Plus Monthly Membership (₹9/mo) updated and receipt recorded."
          : "Subscription saved as pending verification and receipt recorded."
      );
      window.setTimeout(() => setCustomerFeedback(null), 3500);
    } catch (err) {
      console.error(err);
      setCustomerError("Could not update subscription right now.");
    } finally {
      setIsSavingCustomer(false);
    }
  };

  const handleCancelSubscription = async () => {
    setCustomerError(null);
    setCustomerFeedback(null);
    setIsSavingCustomer(true);
    try {
      await onSaveCustomerMembership({
        ...DEFAULT_CUSTOMER_MEMBERSHIP,
        status: "cancelled",
        startedAt: customerMembership.startedAt,
        renewsAt: customerMembership.renewsAt,
        paymentMethodLabel: customerMembership.paymentMethodLabel || "UPI",
      });
      setCustomerFeedback("Subscription cancelled. Returned to Free Starter.");
      window.setTimeout(() => setCustomerFeedback(null), 3000);
    } catch (err) {
      console.error(err);
      setCustomerError("Could not cancel subscription right now.");
    } finally {
      setIsSavingCustomer(false);
    }
  };

  return (
    <div data-testid="settings-membership-section" className="space-y-6 text-left">
      {/* 1. Missing Payment Details Callout when not yet configured */}
      {!merchantConfig.isConfigured && (
        <div
          data-testid="merchant-payment-missing-banner"
          data-preserve-sentiment="true"
          className="p-5 rounded-3xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-300/70 dark:border-amber-700/50 space-y-2.5"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1 flex-1 min-w-0">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                Action Required: Add Your Payment Details
              </h3>
              <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                Your ₹9/month customer subscription plan is ready, but no payout/payment destination is saved yet. Add your <strong>UPI ID</strong>, <strong>Payee Name</strong>, or <strong>HTTPS Payment Link</strong> below so customers can subscribe and pay ₹9/month.
              </p>
            </div>
          </div>

          {!user && (
            <div className="pt-1 flex items-center justify-between gap-3 pl-8">
              <span className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                Sign in with the owner account ({ADMIN_OWNER_EMAIL}) to publish your payment details live to customers.
              </span>
              <button
                type="button"
                onClick={() => {
                  onSignIn().catch(() => {});
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Sign In as Owner
              </button>
            </div>
          )}
        </div>
      )}

      {/* 2. Customer Subscription Plan Overview (₹9 / month) */}
      <div className="bg-white dark:bg-[#0E1017] p-6 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-gray-100 dark:border-neutral-800/70">
          <div className="flex items-start gap-3">
            <span className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
              <BadgeIndianRupee className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  {MEMBERSHIP_PLAN_NAME}
                </h3>
                <span
                  data-preserve-sentiment="true"
                  className={`text-[11px] font-mono font-semibold ${
                    customerMembership.status === "active"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : customerMembership.status === "pending_verification"
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-neutral-500 dark:text-neutral-400"
                  }`}
                >
                  {customerMembership.status === "active"
                    ? "Active Member"
                    : customerMembership.status === "pending_verification"
                      ? "Pending Verification"
                      : customerMembership.status === "cancelled"
                        ? "Cancelled"
                        : "Free Starter"}
                </span>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Simple flat monthly membership for unlimited AI synthesis, custom exports, and cloud sync.
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-2xl font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
              ₹{MEMBERSHIP_MONTHLY_PRICE_INR}
              <span className="text-xs font-normal text-neutral-500 dark:text-neutral-400">
                {" "}
                / month
              </span>
            </div>
            <div className="text-[11px] font-mono text-neutral-400 dark:text-neutral-500">
              INR · Billed monthly · Cancel anytime
            </div>
          </div>
        </div>

        {/* Plan Comparison Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Free Tier */}
          <div
            className={`p-4 rounded-2xl border space-y-2.5 ${
              !isPlusMember
                ? "bg-gray-50/70 dark:bg-neutral-900/60 border-gray-200 dark:border-neutral-800"
                : "bg-gray-50/30 dark:bg-neutral-900/30 border-gray-100 dark:border-neutral-800/60 opacity-80"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                Free Starter
              </span>
              <span className="text-xs font-mono tabular-nums font-bold text-neutral-600 dark:text-neutral-300">
                ₹0 / mo
              </span>
            </div>
            <ul className="space-y-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                <span>Local journal modules, mood check-in & streak tracking</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                <span>Basic JSON / CSV export & light/dark themes</span>
              </li>
            </ul>
          </div>

          {/* Plus ₹9/month Tier */}
          <div
            className={`p-4 rounded-2xl border space-y-2.5 ${
              isPlusMember
                ? "bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-500 ring-1 ring-emerald-500/25"
                : "bg-emerald-50/30 dark:bg-emerald-950/15 border-emerald-200/80 dark:border-emerald-800/50"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                <span>Plus Monthly</span>
              </span>
              <span className="text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300">
                ₹9 / mo
              </span>
            </div>
            <ul className="space-y-1.5 text-[11px] text-neutral-700 dark:text-neutral-300">
              {MEMBERSHIP_FEATURES.map((feat) => (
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

        {/* Customer Checkout / Subscription Status Area */}
        <div className="pt-4 border-t border-gray-100 dark:border-neutral-800/70 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
              <span>Plan: {customerMembership.planName}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>Amount: ₹{customerMembership.amountInr}/mo</span>
              {customerMembership.renewsAt && (
                <>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>Next billing: {formatShortDate(customerMembership.renewsAt)}</span>
                </>
              )}
            </div>

            {isPlusMember && (
              <button
                type="button"
                disabled={isSavingCustomer}
                onClick={handleCancelSubscription}
                className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                Cancel Subscription
              </button>
            )}
          </div>

          {merchantConfig.isConfigured ? (
            <div
              data-testid="customer-checkout-box"
              className="p-4 rounded-2xl bg-gray-50/80 dark:bg-neutral-900/70 border border-gray-200/80 dark:border-neutral-800 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                    Pay ₹{MEMBERSHIP_MONTHLY_PRICE_INR} Monthly Subscription
                  </div>
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Payee: {merchantConfig.payeeName || "Workspace Owner"}
                    {merchantConfig.bankLabel ? ` · ${merchantConfig.bankLabel}` : ""}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="open-upi-checkout-btn"
                    onClick={() => setIsCheckoutModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Open QR &amp; UPI Checkout</span>
                  </button>

                  {merchantConfig.upiId && (
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0E1017] border border-gray-200 dark:border-neutral-700 text-[11px] font-mono text-neutral-700 dark:text-neutral-200 hover:border-emerald-400 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {copiedUpi ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-neutral-400" />
                      )}
                      <span>{copiedUpi ? "Copied UPI" : merchantConfig.upiId}</span>
                    </button>
                  )}

                  {upiUri && (
                    <a
                      href={upiUri}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0E1017] border border-emerald-200 dark:border-emerald-800/70 hover:border-emerald-400 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>UPI App Link</span>
                    </a>
                  )}

                  {merchantConfig.paymentLinkUrl && (
                    <a
                      href={merchantConfig.paymentLinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Open Payment Link</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-gray-200/70 dark:border-neutral-800">
                <input
                  type="text"
                  value={upiTxRef}
                  onChange={(e) => setUpiTxRef(e.target.value)}
                  placeholder="Enter UPI Transaction / UTR Reference (optional)"
                  aria-label="UPI transaction or UTR reference"
                  maxLength={64}
                  className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#0E1017] border border-gray-200 dark:border-neutral-800 text-xs font-mono text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
                <button
                  type="button"
                  data-testid="subscribe-plus-btn"
                  disabled={isSavingCustomer}
                  onClick={handleSubscribePlus}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isPlusMember ? "Update Membership" : "Activate ₹9/mo Plan"}
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-neutral-900/60 border border-dashed border-gray-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                  Preview QR &amp; UPI Gateway Simulation
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Live checkout switches to your real UPI ID once saved below. You can preview the ₹9 QR &amp; payment simulator now using sandbox mode.
                </p>
              </div>
              <button
                type="button"
                data-testid="open-upi-checkout-btn"
                onClick={() => setIsCheckoutModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open QR &amp; UPI Checkout</span>
              </button>
            </div>
          )}

          {customerError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {customerError}
            </p>
          )}
          {customerFeedback && (
            <p
              data-preserve-sentiment="true"
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{customerFeedback}</span>
            </p>
          )}
        </div>
      </div>

      {/* 3. Owner / Merchant Payment Collection Setup */}
      {canEditMerchantLocally ? (
        <form
          onSubmit={handleMerchantSubmit}
          data-testid="merchant-payment-form"
          className="bg-white dark:bg-[#0E1017] p-6 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-gray-100 dark:border-neutral-800/70">
            <div className="flex items-start gap-2.5">
              <CreditCard className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
                  Your Payment Collection Details (Owner Setup)
                </h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Add where ₹9/month customer subscription payments should be received.
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isAdmin ? "Verified Owner Sync" : "Local Preview"}</span>
            </div>
          </div>

          {/* Collection Method Selector */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
              Preferred Collection Method
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {METHOD_OPTIONS.map((m) => {
                const isSelected = preferredMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPreferredMethod(m.id)}
                    className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer space-y-0.5 ${
                      isSelected
                        ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500 ring-1 ring-emerald-500/25"
                        : "bg-gray-50/70 dark:bg-neutral-900/70 border-gray-200 dark:border-neutral-800 hover:border-gray-300"
                    }`}
                  >
                    <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                      {m.label}
                    </div>
                    <div className="text-[10px] text-neutral-500 dark:text-neutral-400 leading-snug">
                      {m.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="merchant-payee-name-input"
                className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block"
              >
                Payee / Business Name
              </label>
              <input
                id="merchant-payee-name-input"
                data-testid="merchant-payee-name-input"
                type="text"
                maxLength={80}
                value={payeeName}
                onChange={(e) => setPayeeName(e.target.value)}
                placeholder="e.g. Yathin Digital Journal"
                className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="merchant-upi-id-input"
                className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block"
              >
                UPI ID (VPA)
              </label>
              <input
                id="merchant-upi-id-input"
                data-testid="merchant-upi-id-input"
                type="text"
                maxLength={96}
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. yourname@okaxis or merchant@upi"
                className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs font-mono text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="merchant-payment-link-input"
                className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block"
              >
                Hosted Payment Link (HTTPS, Optional)
              </label>
              <input
                id="merchant-payment-link-input"
                data-testid="merchant-payment-link-input"
                type="url"
                maxLength={300}
                value={paymentLinkUrl}
                onChange={(e) => setPaymentLinkUrl(e.target.value)}
                placeholder="https://rzp.io/l/your-9-inr-plan"
                className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs font-mono text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="merchant-bank-label-input"
                className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block"
              >
                Display Payout Note (Masked, Optional)
              </label>
              <input
                id="merchant-bank-label-input"
                data-testid="merchant-bank-label-input"
                type="text"
                maxLength={80}
                value={bankLabel}
                onChange={(e) => setBankLabel(e.target.value)}
                placeholder="e.g. HDFC Savings ••1234"
                className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>

          <div className="flex items-start gap-2 text-[11px] text-neutral-500 dark:text-neutral-400 bg-gray-50 dark:bg-neutral-900/60 p-3 rounded-2xl border border-gray-100 dark:border-neutral-800">
            <Lock className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Security reminder: Only enter public checkout identifiers (UPI ID, Payee Name, or an HTTPS payment link). Never enter card numbers, CVVs, banking passwords, or gateway secret keys here.
            </span>
          </div>

          {merchantError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {merchantError}
            </p>
          )}
          {merchantSavedNote && (
            <p
              data-preserve-sentiment="true"
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{merchantSavedNote}</span>
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              data-testid="save-merchant-payment-btn"
              disabled={isSavingMerchant}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isSavingMerchant ? "Saving..." : "Save Payment Details"}
            </button>
          </div>
        </form>
      ) : (
        <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-neutral-400 shrink-0" aria-hidden="true" />
          <span>
            Merchant payout settings are restricted to the verified owner account ({ADMIN_OWNER_EMAIL}).
          </span>
        </div>
      )}
      {/* 4. Payment Receipts & Downloadable PDF Invoices */}
      <BillingHistoryCard receipts={receipts} customerEmail={user?.email} />

      <UpiCheckoutModal
        isOpen={isCheckoutModalOpen}
        onClose={() => setIsCheckoutModalOpen(false)}
        merchantConfig={merchantConfig}
        currentMembership={customerMembership}
        customerEmail={user?.email}
        onCompletePayment={async (membership) => {
          await onSaveCustomerMembership(membership);
          const isSimulated =
            !merchantConfig.isConfigured ||
            Boolean(membership.upiTransactionRef?.startsWith("SIM"));
          const receipt = createPaymentReceiptFromMembership(
            membership,
            merchantConfig,
            { isSimulated }
          );
          await onSavePaymentReceipt(receipt);
          setCustomerFeedback(
            isSimulated
              ? "Sandbox checkout recorded with a simulated receipt in Billing History."
              : "Payment recorded as pending verification — receipt saved to Billing History."
          );
          window.setTimeout(() => setCustomerFeedback(null), 3500);
        }}
      />
    </div>
  );
}
