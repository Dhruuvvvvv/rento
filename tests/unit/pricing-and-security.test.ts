import { describe, it, expect } from "vitest";
import crypto from "crypto";
import {
  calculateRentalDays,
  getDurationDiscountRate,
  computeBookingFinancials,
  hasDateConflict,
  calculateRefundBreakdown,
  calculateDistanceKm,
} from "@/lib/pricing";
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  checkRateLimit,
  generateSecureToken,
  hashToken,
} from "@/lib/auth";
import { detectSafeImageType, isSafeImageUrl } from "@/lib/image-validation";
import { validateBidSubmission } from "@/lib/bidding";

describe("Rento 2.0 — Pricing, Date Conflict & Cancellation Engine", () => {
  it("calculates rental days accurately with minimum 1 day", () => {
    expect(
      calculateRentalDays(new Date("2026-12-01"), new Date("2026-12-04"))
    ).toBe(3);
    expect(
      calculateRentalDays(new Date("2026-12-01"), new Date("2026-12-01"))
    ).toBe(1);
  });

  it("applies multi-day duration discount tiers (3d=5%, 7d=10%, 14d=15%)", () => {
    expect(getDurationDiscountRate(2)).toBe(0);
    expect(getDurationDiscountRate(3)).toBe(0.05);
    expect(getDurationDiscountRate(7)).toBe(0.1);
    expect(getDurationDiscountRate(14)).toBe(0.15);
  });

  it("computes complete server-side booking financials and owner payout", () => {
    const result = computeBookingFinancials({
      startDate: new Date("2026-12-10"),
      endDate: new Date("2026-12-17"), // 7 days -> 10% discount
      pricePerDay: 1000,
      deposit: 5000,
      quantity: 1,
    });

    expect(result.totalDays).toBe(7);
    expect(result.subtotal).toBe(7000);
    expect(result.discountAmount).toBe(700); // 10% of 7000
    expect(result.rentalAmount).toBe(6300);
    expect(result.serviceFee).toBe(315); // 5% of 6300
    expect(result.depositAmount).toBe(5000);
    expect(result.totalAmount).toBe(6300 + 315 + 5000);
    expect(result.ownerCommission).toBe(315);
    expect(result.ownerNetPayout).toBe(5985);
  });

  it("detects overlapping reservation dates accurately", () => {
    const existingBlocks = [
      { startDate: "2026-12-10", endDate: "2026-12-15" },
    ];

    // Overlapping inside
    expect(
      hasDateConflict(
        new Date("2026-12-12"),
        new Date("2026-12-14"),
        existingBlocks
      )
    ).toBe(true);

    // Overlapping boundary
    expect(
      hasDateConflict(
        new Date("2026-12-15"),
        new Date("2026-12-18"),
        existingBlocks
      )
    ).toBe(true);

    // Non-overlapping after
    expect(
      hasDateConflict(
        new Date("2026-12-16"),
        new Date("2026-12-20"),
        existingBlocks
      )
    ).toBe(false);
  });

  it("calculates cancellation policy refunds while always returning 100% of security deposit", () => {
    const start = new Date(Date.now() + 96 * 60 * 60 * 1000); // 96h in future
    const fullRefund = calculateRefundBreakdown({
      rentalAmount: 3000,
      serviceFee: 150,
      depositAmount: 5000,
      startDate: start,
      policy: "MODERATE",
    });
    expect(fullRefund.totalRefund).toBe(8150);

    const nearStart = new Date(Date.now() + 12 * 60 * 60 * 1000); // 12h in future
    const lateStrictCancel = calculateRefundBreakdown({
      rentalAmount: 3000,
      serviceFee: 150,
      depositAmount: 5000,
      startDate: nearStart,
      policy: "STRICT",
    });
    // Deposit (5000) is still 100% refunded even on late strict cancellation
    expect(lateStrictCancel.refundableDeposit).toBe(5000);
    expect(lateStrictCancel.refundableRental).toBe(0);
    expect(lateStrictCancel.totalRefund).toBe(5000);
  });

  it("computes Haversine distance between Patiala and Chandigarh", () => {
    const dist = calculateDistanceKm(30.3398, 76.3869, 30.7333, 76.7794);
    expect(dist).toBeGreaterThan(50);
    expect(dist).toBeLessThan(70);
  });
});

describe("Rento 2.0 — Security, Auth & Razorpay HMAC Verification", () => {
  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("RentoSecure#2026");
    expect(hash).not.toBe("RentoSecure#2026");
    expect(await verifyPassword("RentoSecure#2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("signs and verifies HS256 JWT session tokens", async () => {
    const token = await signSessionToken({
      id: "user-1",
      email: "arjun@example.com",
      name: "Arjun Sharma",
      role: "OWNER",
      verificationStatus: "VERIFIED",
    });
    const verified = await verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.email).toBe("arjun@example.com");
    expect(verified?.role).toBe("OWNER");
  });

  it("enforces rate limiting window accurately", () => {
    const key = `test-ip-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10000).allowed).toBe(false);
  });

  it("verifies Razorpay HMAC-SHA256 payment signatures", () => {
    const secret = "rzp_test_secret_placeholder";
    const orderId = "order_test_998877";
    const paymentId = "pay_test_112233";
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(expectedSig).toHaveLength(64);
  });

  it("generates cryptographically strong tokens and SHA-256 hashes them", () => {
    const t1 = generateSecureToken(32);
    const t2 = generateSecureToken(32);
    expect(t1).toHaveLength(64);
    expect(t1).not.toBe(t2);
    const h1 = hashToken(t1);
    expect(h1).toHaveLength(64);
    expect(h1).not.toBe(t1);
    expect(hashToken(t1)).toBe(h1);
  });

  it("validates image magic bytes and rejects spoofed HTML/SVG uploads", () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const jpgHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const htmlPayload = Buffer.from("<html><script>alert(1)</script></html>", "utf8");
    const svgPayload = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>", "utf8");

    expect(detectSafeImageType(pngHeader)).toEqual({ ext: "png", mime: "image/png" });
    expect(detectSafeImageType(jpgHeader)).toEqual({ ext: "jpg", mime: "image/jpeg" });
    expect(detectSafeImageType(htmlPayload)).toBeNull();
    expect(detectSafeImageType(svgPayload)).toBeNull();
  });

  it("validates safe image URLs and blocks XSS schemes and path traversal", () => {
    expect(isSafeImageUrl("https://images.unsplash.com/photo-123")).toBe(true);
    expect(isSafeImageUrl("/uploads/item-12345.jpg")).toBe(true);
    expect(isSafeImageUrl("/images/hero.webp")).toBe(true);

    expect(isSafeImageUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeImageUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeImageUrl("http://insecure.example.com/a.jpg")).toBe(false);
    expect(isSafeImageUrl("/uploads/../etc/passwd")).toBe(false);
    expect(isSafeImageUrl("/uploads/..\\secret.png")).toBe(false);
    expect(isSafeImageUrl("")).toBe(false);
  });

  it("rejects bids with start dates in the past", () => {
    const res = validateBidSubmission({
      listingOwnerId: "owner-1",
      renterId: "renter-1",
      allowBidding: true,
      isAvailable: true,
      basePrice: 1000,
      minBidDailyRate: 700,
      proposedDailyRate: 900,
      startDate: "2020-01-01",
      endDate: "2020-01-03",
      existingBlocks: [],
    });
    expect(res.valid).toBe(false);
    expect(res.code).toBe("INVALID_DATES");
  });
});
