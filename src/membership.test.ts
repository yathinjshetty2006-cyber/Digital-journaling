import { describe, expect, it } from "vitest";
import {
  ADMIN_OWNER_EMAIL,
  MEMBERSHIP_MONTHLY_PRICE_INR,
  SIMULATION_FALLBACK_UPI_ID,
  buildUpiPaymentUri,
  buildUpiPaymentUriForCheckout,
  computeNextMonthlyRenewalIso,
  createPaymentReceiptFromMembership,
  createPaymentReceiptPdfDocument,
  formatCountdownMmSs,
  generateSimulatedOrderId,
  generateSimulatedUtrRef,
  isMerchantAdminEmail,
  isValidUpiId,
  mergePaymentReceipts,
  normalizeCustomerMembership,
  normalizeMerchantPaymentConfig,
  normalizePaymentReceipt,
  renderQrCodeDataUrl,
  resolveCheckoutUpiConfig,
  sanitizeHttpsPaymentUrl,
  sanitizeTransactionRef,
} from "./membership";

describe("membership ₹9/month and payment config helpers", () => {
  it("verifies owner admin email case-insensitively", () => {
    expect(isMerchantAdminEmail(ADMIN_OWNER_EMAIL)).toBe(true);
    expect(isMerchantAdminEmail("  YathinJShetty2006@GMAIL.com ")).toBe(true);
    expect(isMerchantAdminEmail("customer@example.com")).toBe(false);
    expect(isMerchantAdminEmail(null)).toBe(false);
  });

  it("validates UPI IDs and HTTPS payment links strictly", () => {
    expect(isValidUpiId("yathin@okaxis")).toBe(true);
    expect(isValidUpiId("merchant.123@upi")).toBe(true);
    expect(isValidUpiId("not-a-upi-id")).toBe(false);
    expect(isValidUpiId("javascript:alert(1)@upi")).toBe(false);

    expect(sanitizeHttpsPaymentUrl("https://rzp.io/l/plus10")).toBe(
      "https://rzp.io/l/plus10"
    );
    expect(sanitizeHttpsPaymentUrl("http://insecure.example.com")).toBe("");
    expect(sanitizeHttpsPaymentUrl("javascript:alert(1)")).toBe("");
  });

  it("normalizes merchant payment config and locks subscription price to 9 INR/month", () => {
    const empty = normalizeMerchantPaymentConfig({});
    expect(empty.priceInr).toBe(MEMBERSHIP_MONTHLY_PRICE_INR);
    expect(empty.currency).toBe("INR");
    expect(empty.interval).toBe("month");
    expect(empty.isConfigured).toBe(false);

    const configured = normalizeMerchantPaymentConfig({
      priceInr: 999 as any,
      payeeName: "  Digital Journal  ",
      upiId: "yathin@okaxis",
      paymentLinkUrl: "https://rzp.io/l/9inr",
      bankLabel: "HDFC ••4821",
      preferredMethod: "upi",
    });

    expect(configured.priceInr).toBe(9);
    expect(configured.payeeName).toBe("Digital Journal");
    expect(configured.upiId).toBe("yathin@okaxis");
    expect(configured.paymentLinkUrl).toBe("https://rzp.io/l/9inr");
    expect(configured.isConfigured).toBe(true);

    const upiUri = buildUpiPaymentUri(configured, "alice");
    expect(upiUri).toContain("upi://pay?");
    expect(upiUri).toContain("pa=yathin%40okaxis");
    expect(upiUri).toContain("am=9");
    expect(upiUri).toContain("cu=INR");
  });

  it("normalizes customer membership pricing and sanitizes UTR references", () => {
    expect(sanitizeTransactionRef("UTR-12345678")).toBe("UTR-12345678");
    expect(sanitizeTransactionRef("ab")).toBe("");

    const plus = normalizeCustomerMembership({
      planId: "plus_monthly",
      amountInr: 0,
      status: "active",
      upiTransactionRef: "UTR987654321",
    });

    expect(plus.planId).toBe("plus_monthly");
    expect(plus.amountInr).toBe(9);
    expect(plus.currency).toBe("INR");
    expect(plus.status).toBe("active");
    expect(plus.upiTransactionRef).toBe("UTR987654321");

    const free = normalizeCustomerMembership({
      planId: "free",
      amountInr: 9,
      status: "free",
    });
    expect(free.amountInr).toBe(0);
    expect(free.status).toBe("free");
  });

  it("computes next monthly renewal timestamp cleanly", () => {
    const start = new Date("2026-01-15T10:00:00.000Z");
    const next = new Date(computeNextMonthlyRenewalIso(start));
    expect(next.getUTCFullYear()).toBe(2026);
    expect(next.getUTCMonth()).toBe(1);
    expect(next.getUTCDate()).toBe(15);
  });

  it("resolves checkout UPI config with sandbox fallback when unconfigured", () => {
    const empty = normalizeMerchantPaymentConfig({});
    const fallback = resolveCheckoutUpiConfig(empty);
    expect(fallback.upiId).toBe(SIMULATION_FALLBACK_UPI_ID);
    expect(fallback.isSandboxFallback).toBe(true);

    const configured = normalizeMerchantPaymentConfig({
      payeeName: "Journal Studio",
      upiId: "owner@okaxis",
      bankLabel: "ICICI ••9012",
    });
    const live = resolveCheckoutUpiConfig(configured);
    expect(live.upiId).toBe("owner@okaxis");
    expect(live.payeeName).toBe("Journal Studio");
    expect(live.bankLabel).toBe("ICICI ••9012");
    expect(live.isSandboxFallback).toBe(false);
  });

  it("generates valid order IDs, simulated UTR refs, and countdown strings", () => {
    const orderId = generateSimulatedOrderId(1700000000000);
    expect(orderId).toMatch(/^ORD-[A-Z0-9]{5}-\d{4}$/);

    const utr = generateSimulatedUtrRef(1700000000000);
    expect(utr).toMatch(/^SIM\d{12}$/);
    expect(sanitizeTransactionRef(utr)).toBe(utr);

    expect(formatCountdownMmSs(300)).toBe("05:00");
    expect(formatCountdownMmSs(65)).toBe("01:05");
    expect(formatCountdownMmSs(-10)).toBe("00:00");
  });

  it("builds checkout UPI URI with formatted amount and transaction ref and renders QR PNG", async () => {
    const configured = normalizeMerchantPaymentConfig({
      payeeName: "Digital Journal",
      upiId: "owner@okaxis",
    });
    const { uri, resolved } = buildUpiPaymentUriForCheckout(
      configured,
      "ORD-ABC12-3456",
      "bob"
    );

    expect(resolved.isSandboxFallback).toBe(false);
    expect(uri).toContain("upi://pay?");
    expect(uri).toContain("pa=owner%40okaxis");
    expect(uri).toContain("am=9.00");
    expect(uri).toContain("cu=INR");
    expect(uri).toContain("tr=ORD-ABC12-3456");

    const dataUrl = await renderQrCodeDataUrl(uri, 200);
    expect(dataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(dataUrl.length).toBeGreaterThan(200);
  });

  it("creates honest simulated and pending receipts, merges cloud updates, and renders PDF invoices", () => {
    const emptyConfig = normalizeMerchantPaymentConfig({});
    const simMembership = normalizeCustomerMembership({
      planId: "plus_monthly",
      status: "active",
      paymentMethodLabel: "UPI Sandbox",
      upiTransactionRef: "SIM123456789012",
      startedAt: "2026-12-01T10:00:00.000Z",
      renewsAt: "2027-01-01T10:00:00.000Z",
    });

    const simReceipt = createPaymentReceiptFromMembership(simMembership, emptyConfig);
    expect(simReceipt.status).toBe("simulated");
    expect(simReceipt.invoiceNumber).toMatch(/^INV-\d{8}-\d{4}$/);
    expect(simReceipt.amountInr).toBe(9);

    const liveConfig = normalizeMerchantPaymentConfig({
      payeeName: "Journal Owner",
      upiId: "owner@okaxis",
    });
    const liveMembership = normalizeCustomerMembership({
      planId: "plus_monthly",
      status: "pending_verification",
      paymentMethodLabel: "UPI (₹9/mo)",
      upiTransactionRef: "UTR4455667788",
      startedAt: "2026-12-02T10:00:00.000Z",
      renewsAt: "2027-01-02T10:00:00.000Z",
    });

    const liveReceipt = createPaymentReceiptFromMembership(liveMembership, liveConfig);
    expect(liveReceipt.status).toBe("pending_verification");
    expect(liveReceipt.upiId).toBe("owner@okaxis");

    // Merging prefers cloud record (so admin verification updates propagate)
    const verifiedCloud = { ...liveReceipt, status: "verified" as const };
    const merged = mergePaymentReceipts([simReceipt, liveReceipt], [verifiedCloud]);
    expect(merged.find((r) => r.id === liveReceipt.id)?.status).toBe("verified");
    expect(normalizePaymentReceipt({ id: "" })).toBeNull();

    const pdf = createPaymentReceiptPdfDocument(simReceipt, "reader@example.com");
    const pdfBytes = new Uint8Array(pdf.output("arraybuffer").slice(0, 5));
    expect(new TextDecoder().decode(pdfBytes)).toBe("%PDF-");
  });
});

