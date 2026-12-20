import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import type {
  CustomerMembership,
  MembershipPlanId,
  MerchantPaymentConfig,
  PaymentCollectionMethod,
  PaymentReceipt,
  PaymentReceiptStatus,
  SubscriptionStatus,
} from "./types";

export const ADMIN_OWNER_EMAIL = "yathinjshetty2006@gmail.com";

export const MEMBERSHIP_MONTHLY_PRICE_INR = 9;
export const MEMBERSHIP_CURRENCY = "INR" as const;
export const MEMBERSHIP_PLAN_NAME = "Plus Monthly Membership";
export const SIMULATION_FALLBACK_UPI_ID = "sandbox.journal@upi";
export const SIMULATION_FALLBACK_PAYEE_NAME = "Digital Journal Plus (Sandbox)";
export const CHECKOUT_SESSION_SECONDS = 300; // 5 minutes

export const MERCHANT_PAYMENT_STORAGE_KEY = "merchant_payment_config";
export const CUSTOMER_MEMBERSHIP_STORAGE_KEY = "customer_membership_state";
export const PAYMENT_RECEIPTS_STORAGE_PREFIX = "payment_receipts_v1::";
export const MAX_RECEIPTS_LOCAL = 100;

export const UPI_APP_OPTIONS = [
  { id: "gpay", label: "GPay", accent: "#1A73E8" },
  { id: "phonepe", label: "PhonePe", accent: "#5F259F" },
  { id: "paytm", label: "Paytm", accent: "#00BAF2" },
  { id: "bhim", label: "BHIM", accent: "#00897B" },
] as const;

export type UpiAppId = (typeof UPI_APP_OPTIONS)[number]["id"];

export const MEMBERSHIP_FEATURES: readonly string[] = [
  "Unlimited AI psychological & dream synthesis entries",
  "Weekly AI reflection digests and life-story chapters",
  "Custom PDF export themes & structured archival bundles",
  "Cross-device cloud sync for entries, templates & daily mood check-ins",
  "Voice reflection audio notes attached to journal entries",
];

export const DEFAULT_MERCHANT_PAYMENT_CONFIG: MerchantPaymentConfig = {
  planName: MEMBERSHIP_PLAN_NAME,
  priceInr: MEMBERSHIP_MONTHLY_PRICE_INR,
  currency: MEMBERSHIP_CURRENCY,
  interval: "month",
  payeeName: "",
  upiId: "",
  paymentLinkUrl: "",
  bankLabel: "",
  preferredMethod: "upi",
  isConfigured: false,
  updatedAt: "",
};

export const DEFAULT_CUSTOMER_MEMBERSHIP: CustomerMembership = {
  id: "current",
  planId: "free",
  planName: "Free Starter",
  amountInr: 0,
  currency: MEMBERSHIP_CURRENCY,
  interval: "month",
  status: "free",
  paymentMethodLabel: "None",
  startedAt: "",
  renewsAt: "",
};

const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/;
const TRANSACTION_REF_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

export function isMerchantAdminEmail(email?: string | null): boolean {
  if (typeof email !== "string") return false;
  return email.trim().toLowerCase() === ADMIN_OWNER_EMAIL;
}

export function isValidUpiId(raw: string): boolean {
  return UPI_ID_REGEX.test(raw.trim());
}

export function sanitizeHttpsPaymentUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().slice(0, 300);
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function sanitizeBankDisplayLabel(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, 80);
}

export function sanitizeTransactionRef(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  if (!TRANSACTION_REF_REGEX.test(cleaned)) return "";
  return cleaned;
}

export function normalizePaymentMethod(raw: unknown): PaymentCollectionMethod {
  if (raw === "upi" || raw === "payment_link" || raw === "razorpay_key") {
    return raw;
  }
  return "upi";
}

export function normalizeMerchantPaymentConfig(
  raw?: Partial<MerchantPaymentConfig> | null
): MerchantPaymentConfig {
  const payeeName =
    typeof raw?.payeeName === "string"
      ? raw.payeeName.replace(/[\r\n\t]+/g, " ").trim().slice(0, 80)
      : "";
  const rawUpi = typeof raw?.upiId === "string" ? raw.upiId.trim().slice(0, 96) : "";
  const upiId = isValidUpiId(rawUpi) ? rawUpi : "";
  const paymentLinkUrl = sanitizeHttpsPaymentUrl(raw?.paymentLinkUrl);
  const bankLabel = sanitizeBankDisplayLabel(raw?.bankLabel);
  const preferredMethod = normalizePaymentMethod(raw?.preferredMethod);
  const isConfigured = Boolean(upiId || paymentLinkUrl);

  return {
    planName: MEMBERSHIP_PLAN_NAME,
    priceInr: MEMBERSHIP_MONTHLY_PRICE_INR,
    currency: MEMBERSHIP_CURRENCY,
    interval: "month",
    payeeName,
    upiId,
    paymentLinkUrl,
    bankLabel,
    preferredMethod,
    isConfigured,
    updatedAt:
      typeof raw?.updatedAt === "string" ? raw.updatedAt.slice(0, 64) : "",
  };
}

export function normalizeSubscriptionStatus(raw: unknown): SubscriptionStatus {
  if (
    raw === "free" ||
    raw === "active" ||
    raw === "pending_verification" ||
    raw === "cancelled"
  ) {
    return raw;
  }
  return "free";
}

export function normalizePlanId(raw: unknown): MembershipPlanId {
  if (raw === "free" || raw === "plus_monthly") {
    return raw;
  }
  return "free";
}

export function normalizeCustomerMembership(
  raw?: Partial<CustomerMembership> | null
): CustomerMembership {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_CUSTOMER_MEMBERSHIP };
  }

  const planId = normalizePlanId(raw.planId);
  const status = normalizeSubscriptionStatus(raw.status);
  const isPaidPlan = planId === "plus_monthly";
  const amountInr = isPaidPlan ? MEMBERSHIP_MONTHLY_PRICE_INR : 0;
  const planName = isPaidPlan ? MEMBERSHIP_PLAN_NAME : "Free Starter";
  const paymentMethodLabel =
    typeof raw.paymentMethodLabel === "string" && raw.paymentMethodLabel.trim()
      ? raw.paymentMethodLabel.trim().slice(0, 48)
      : isPaidPlan
        ? "UPI"
        : "None";
  const upiTransactionRef = sanitizeTransactionRef(raw.upiTransactionRef);

  return {
    id: "current",
    planId,
    planName,
    amountInr,
    currency: MEMBERSHIP_CURRENCY,
    interval: "month",
    status: isPaidPlan && status === "free" ? "pending_verification" : status,
    paymentMethodLabel,
    ...(upiTransactionRef ? { upiTransactionRef } : {}),
    startedAt:
      typeof raw.startedAt === "string" ? raw.startedAt.slice(0, 64) : "",
    renewsAt: typeof raw.renewsAt === "string" ? raw.renewsAt.slice(0, 64) : "",
  };
}

export interface ResolvedCheckoutUpiConfig {
  upiId: string;
  payeeName: string;
  bankLabel: string;
  isSandboxFallback: boolean;
}

export function resolveCheckoutUpiConfig(
  config: MerchantPaymentConfig
): ResolvedCheckoutUpiConfig {
  if (isValidUpiId(config.upiId)) {
    return {
      upiId: config.upiId.trim(),
      payeeName: config.payeeName.trim() || "Digital Journal Plus",
      bankLabel: config.bankLabel.trim(),
      isSandboxFallback: false,
    };
  }
  return {
    upiId: SIMULATION_FALLBACK_UPI_ID,
    payeeName: config.payeeName.trim() || SIMULATION_FALLBACK_PAYEE_NAME,
    bankLabel: config.bankLabel.trim(),
    isSandboxFallback: true,
  };
}

export function generateSimulatedOrderId(now = Date.now()): string {
  const timePart = Math.floor(now / 1000)
    .toString(36)
    .toUpperCase()
    .slice(-5);
  const randPart = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${timePart}-${randPart}`;
}

export function generateSimulatedUtrRef(now = Date.now()): string {
  const tail = String(now).slice(-6);
  const rand = String(Math.floor(100000 + Math.random() * 900000));
  return `SIM${tail}${rand}`;
}

export function buildUpiPaymentUri(
  config: MerchantPaymentConfig,
  customerHint = "",
  orderId = ""
): string | null {
  if (!isValidUpiId(config.upiId)) return null;
  const params = new URLSearchParams({
    pa: config.upiId.trim(),
    pn: config.payeeName.trim() || "Digital Journal Plus",
    am: String(MEMBERSHIP_MONTHLY_PRICE_INR),
    cu: MEMBERSHIP_CURRENCY,
    tn: customerHint
      ? `Plus Monthly 9 INR - ${customerHint.slice(0, 24)}`
      : "Plus Monthly Subscription 9 INR",
  });
  if (orderId.trim()) {
    params.set("tr", orderId.trim().slice(0, 35));
  }
  return `upi://pay?${params.toString()}`;
}

export function buildUpiPaymentUriForCheckout(
  config: MerchantPaymentConfig,
  orderId: string,
  customerHint = ""
): { uri: string; resolved: ResolvedCheckoutUpiConfig } {
  const resolved = resolveCheckoutUpiConfig(config);
  const params = new URLSearchParams({
    pa: resolved.upiId,
    pn: resolved.payeeName,
    am: MEMBERSHIP_MONTHLY_PRICE_INR.toFixed(2),
    cu: MEMBERSHIP_CURRENCY,
    tr: orderId.trim().slice(0, 35) || generateSimulatedOrderId(),
    tn: customerHint
      ? `Plus Monthly 9 INR - ${customerHint.slice(0, 24)}`
      : "Plus Monthly Subscription 9 INR",
  });
  return {
    uri: `upi://pay?${params.toString()}`,
    resolved,
  };
}

export async function renderQrCodeDataUrl(
  payload: string,
  width = 240
): Promise<string> {
  return QRCode.toDataURL(payload, {
    width,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
}

export function formatCountdownMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function computeNextMonthlyRenewalIso(fromDate = new Date()): string {
  const next = new Date(fromDate.getTime());
  next.setMonth(next.getMonth() + 1);
  return next.toISOString();
}

export function readLocalMerchantPaymentConfig(): MerchantPaymentConfig {
  if (typeof window === "undefined" || !window.localStorage) {
    return { ...DEFAULT_MERCHANT_PAYMENT_CONFIG };
  }
  try {
    const raw = window.localStorage.getItem(MERCHANT_PAYMENT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MERCHANT_PAYMENT_CONFIG };
    return normalizeMerchantPaymentConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_MERCHANT_PAYMENT_CONFIG };
  }
}

export function writeLocalMerchantPaymentConfig(
  config: MerchantPaymentConfig
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      MERCHANT_PAYMENT_STORAGE_KEY,
      JSON.stringify(normalizeMerchantPaymentConfig(config))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function readLocalCustomerMembership(): CustomerMembership {
  if (typeof window === "undefined" || !window.localStorage) {
    return { ...DEFAULT_CUSTOMER_MEMBERSHIP };
  }
  try {
    const raw = window.localStorage.getItem(CUSTOMER_MEMBERSHIP_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CUSTOMER_MEMBERSHIP };
    return normalizeCustomerMembership(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CUSTOMER_MEMBERSHIP };
  }
}

export function writeLocalCustomerMembership(
  membership: CustomerMembership
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      CUSTOMER_MEMBERSHIP_STORAGE_KEY,
      JSON.stringify(normalizeCustomerMembership(membership))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function normalizeReceiptStatus(raw: unknown): PaymentReceiptStatus {
  if (raw === "verified" || raw === "pending_verification" || raw === "simulated") {
    return raw;
  }
  return "pending_verification";
}

export function generateInvoiceNumber(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `INV-${y}${m}${d}-${rand}`;
}

export function normalizePaymentReceipt(
  raw?: Partial<PaymentReceipt> | null
): PaymentReceipt | null {
  if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !raw.id.trim()) {
    return null;
  }
  const safeId = raw.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  if (!safeId) return null;

  const planId = normalizePlanId(raw.planId);
  const amountInr =
    typeof raw.amountInr === "number" && Number.isFinite(raw.amountInr)
      ? Math.max(0, Math.min(1000, Math.round(raw.amountInr)))
      : MEMBERSHIP_MONTHLY_PRICE_INR;
  const referenceCode = sanitizeTransactionRef(raw.referenceCode);
  const upiId = typeof raw.upiId === "string" && isValidUpiId(raw.upiId) ? raw.upiId.trim() : "";

  return {
    id: safeId,
    invoiceNumber:
      typeof raw.invoiceNumber === "string" && raw.invoiceNumber.trim()
        ? raw.invoiceNumber.trim().slice(0, 48)
        : generateInvoiceNumber(),
    planId,
    planName:
      typeof raw.planName === "string" && raw.planName.trim()
        ? raw.planName.trim().slice(0, 64)
        : MEMBERSHIP_PLAN_NAME,
    amountInr,
    currency: MEMBERSHIP_CURRENCY,
    status: normalizeReceiptStatus(raw.status),
    paymentMethodLabel:
      typeof raw.paymentMethodLabel === "string" && raw.paymentMethodLabel.trim()
        ? raw.paymentMethodLabel.trim().slice(0, 48)
        : "UPI (₹9/mo)",
    ...(referenceCode ? { referenceCode } : {}),
    payeeName:
      typeof raw.payeeName === "string" && raw.payeeName.trim()
        ? raw.payeeName.trim().slice(0, 80)
        : "Digital Journal Plus",
    ...(upiId ? { upiId } : {}),
    issuedAt:
      typeof raw.issuedAt === "string" && raw.issuedAt.trim()
        ? raw.issuedAt.slice(0, 64)
        : new Date().toISOString(),
    periodStart:
      typeof raw.periodStart === "string" ? raw.periodStart.slice(0, 64) : "",
    periodEnd:
      typeof raw.periodEnd === "string" ? raw.periodEnd.slice(0, 64) : "",
    ...(typeof raw.note === "string" && raw.note.trim()
      ? { note: raw.note.trim().slice(0, 200) }
      : {}),
  };
}

export function createPaymentReceiptFromMembership(
  membership: CustomerMembership,
  merchantConfig: MerchantPaymentConfig,
  options?: { isSimulated?: boolean; note?: string }
): PaymentReceipt {
  const now = new Date();
  const isSimulated =
    Boolean(options?.isSimulated) ||
    Boolean(membership.upiTransactionRef?.startsWith("SIM")) ||
    !merchantConfig.isConfigured;

  const status: PaymentReceiptStatus = isSimulated
    ? "simulated"
    : "pending_verification";

  const id = `rcpt_${now.getTime()}_${Math.random().toString(36).slice(2, 6)}`;
  const periodStart = membership.startedAt || now.toISOString();
  const periodEnd = membership.renewsAt || computeNextMonthlyRenewalIso(now);

  return {
    id,
    invoiceNumber: generateInvoiceNumber(now),
    planId: membership.planId === "plus_monthly" ? "plus_monthly" : "free",
    planName: membership.planName || MEMBERSHIP_PLAN_NAME,
    amountInr:
      membership.planId === "plus_monthly"
        ? MEMBERSHIP_MONTHLY_PRICE_INR
        : 0,
    currency: MEMBERSHIP_CURRENCY,
    status,
    paymentMethodLabel: (membership.paymentMethodLabel || "UPI (₹9/mo)").slice(0, 48),
    ...(membership.upiTransactionRef
      ? { referenceCode: sanitizeTransactionRef(membership.upiTransactionRef) }
      : {}),
    payeeName:
      merchantConfig.payeeName.trim() ||
      (isSimulated ? SIMULATION_FALLBACK_PAYEE_NAME : "Digital Journal Plus"),
    ...(isValidUpiId(merchantConfig.upiId) ? { upiId: merchantConfig.upiId.trim() } : {}),
    issuedAt: now.toISOString(),
    periodStart,
    periodEnd,
    note:
      options?.note?.trim().slice(0, 200) ||
      (isSimulated
        ? "Sandbox simulation receipt — no real bank settlement occurred."
        : "Awaiting manual UTR/payment verification by the workspace owner."),
  };
}

function getReceiptsStorageKey(ownerUid?: string | null): string {
  const safeUid = (ownerUid || "local").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "local";
  return `${PAYMENT_RECEIPTS_STORAGE_PREFIX}${safeUid}`;
}

export function readLocalPaymentReceipts(ownerUid?: string | null): PaymentReceipt[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(getReceiptsStorageKey(ownerUid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizePaymentReceipt(item))
      .filter((item): item is PaymentReceipt => item !== null)
      .sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime())
      .slice(0, MAX_RECEIPTS_LOCAL);
  } catch {
    return [];
  }
}

export function writeLocalPaymentReceipts(
  receipts: PaymentReceipt[],
  ownerUid?: string | null
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    const clean = receipts
      .map((item) => normalizePaymentReceipt(item))
      .filter((item): item is PaymentReceipt => item !== null)
      .sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime())
      .slice(0, MAX_RECEIPTS_LOCAL);
    window.localStorage.setItem(getReceiptsStorageKey(ownerUid), JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergePaymentReceipts(
  local: PaymentReceipt[],
  cloud: PaymentReceipt[]
): PaymentReceipt[] {
  const byId = new Map<string, PaymentReceipt>();
  for (const r of local) {
    byId.set(r.id, r);
  }
  for (const r of cloud) {
    // Prefer cloud record when present (allows owner-verified status updates to propagate)
    byId.set(r.id, r);
  }
  return Array.from(byId.values())
    .sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime())
    .slice(0, MAX_RECEIPTS_LOCAL);
}

export function createPaymentReceiptPdfDocument(
  receipt: PaymentReceipt,
  customerEmail?: string | null
): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pad = 52;
  const contentW = pageW - pad * 2;

  // Top accent bar
  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, pageW, 8, "F");

  let y = 58;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text("Payment Receipt", pad, y);

  doc.setFont("courier", "bold");
  doc.setFontSize(11);
  doc.setTextColor(5, 150, 105);
  doc.text(receipt.invoiceNumber, pageW - pad, y, { align: "right" });

  y += 20;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(receipt.payeeName || "Digital Journal Plus", pad, y);
  const statusLabel =
    receipt.status === "verified"
      ? "VERIFIED"
      : receipt.status === "simulated"
        ? "SIMULATED (SANDBOX)"
        : "PENDING VERIFICATION";
  doc.text(`Status: ${statusLabel}`, pageW - pad, y, { align: "right" });

  y += 22;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.8);
  doc.line(pad, y, pageW - pad, y);
  y += 28;

  const drawRow = (label: string, value: string) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(label, pad, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(value || "—", pageW - pad, y, { align: "right" });
    y += 22;
  };

  drawRow("Issued Date", new Date(receipt.issuedAt).toLocaleString());
  drawRow("Plan", receipt.planName);
  drawRow("Payment Method", receipt.paymentMethodLabel);
  if (receipt.referenceCode) {
    drawRow("UTR / Reference", receipt.referenceCode);
  }
  if (receipt.upiId) {
    drawRow("Payee UPI ID", receipt.upiId);
  }
  if (customerEmail) {
    drawRow("Customer Account", customerEmail);
  }
  if (receipt.periodStart && receipt.periodEnd) {
    drawRow(
      "Billing Period",
      `${new Date(receipt.periodStart).toLocaleDateString()} – ${new Date(receipt.periodEnd).toLocaleDateString()}`
    );
  }

  y += 10;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(pad, y, contentW, 56, 8, 8, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("Total Amount", pad + 18, y + 34);
  doc.setFont("courier", "bold");
  doc.setFontSize(18);
  doc.setTextColor(5, 150, 105);
  doc.text(`INR ${receipt.amountInr.toFixed(2)}`, pageW - pad - 18, y + 35, {
    align: "right",
  });

  y += 88;
  if (receipt.note) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    const noteLines = doc.splitTextToSize(receipt.note, contentW);
    doc.text(noteLines, pad, y);
  }

  return doc;
}

export function downloadPaymentReceiptPdf(
  receipt: PaymentReceipt,
  customerEmail?: string | null
): string {
  const doc = createPaymentReceiptPdfDocument(receipt, customerEmail);
  const filename = `${receipt.invoiceNumber.toLowerCase()}.pdf`;
  doc.save(filename);
  return filename;
}

