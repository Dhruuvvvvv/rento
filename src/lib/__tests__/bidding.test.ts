import { describe, it, expect, beforeEach } from "vitest";
import {
  calculateCompositeBidScore,
  calculateNegotiatedEscrow,
  getEffectiveMinBidRate,
  rankAndBadgeBids,
  validateBidIncrease,
  validateBidSubmission,
} from "@/lib/bidding";
import {
  applyBidAction,
  createBidRecord,
  getFallbackNotifications,
  listBidsForListing,
  resetFallbackBidStore,
} from "@/lib/bid-store";

describe("Rento 2.0 — Bidding & Renter Rating Scoring Engine", () => {
  it("computes effective minimum bid floor (70% default or explicit floor)", () => {
    expect(getEffectiveMinBidRate(1000, null)).toBe(700);
    expect(getEffectiveMinBidRate(1000, undefined)).toBe(700);
    expect(getEffectiveMinBidRate(1000, 820)).toBe(820);
  });

  it("ranks a slightly lower bid from a 5.0 KYC-verified renter above a higher bid from a low-rated unverified renter", () => {
    const trustedRenter = calculateCompositeBidScore({
      proposedDailyRate: 920,
      basePrice: 1000,
      renterRating: 5.0,
      totalReviews: 12,
      verificationStatus: "VERIFIED",
      completedRentals: 6,
      disputeCount: 0,
    });

    const riskyHighBidder = calculateCompositeBidScore({
      proposedDailyRate: 1050,
      basePrice: 1000,
      renterRating: 2.0,
      totalReviews: 4,
      verificationStatus: "UNVERIFIED",
      completedRentals: 0,
      disputeCount: 2,
    });

    expect(trustedRenter.totalScore).toBeGreaterThan(riskyHighBidder.totalScore);
    expect(trustedRenter.ratingScore).toBe(30);
    expect(trustedRenter.trustScore).toBe(20);
    expect(riskyHighBidder.trustScore).toBe(0);
    expect(riskyHighBidder.priceScore).toBeLessThanOrEqual(50);
  });

  it("uses a neutral 3.5 rating baseline for new renters with 0 reviews", () => {
    const newRenter = calculateCompositeBidScore({
      proposedDailyRate: 1000,
      basePrice: 1000,
      renterRating: 0,
      totalReviews: 0,
      verificationStatus: "VERIFIED",
      completedRentals: 0,
      disputeCount: 0,
    });

    expect(newRenter.ratingScore).toBe(21); // 3.5 / 5 * 30
    expect(newRenter.trustScore).toBe(13); // KYC +10 + 0-dispute +3
  });

  it("assigns Best Overall, Highest Bid, and Top Rated Renter badges accurately", () => {
    const ranked = rankAndBadgeBids(
      [
        {
          id: "b1",
          proposedDailyRate: 950,
          compositeScore: 89.2,
          status: "PENDING",
          createdAt: "2026-12-01T10:00:00Z",
          renter: { rating: 4.8, totalReviews: 10 },
        },
        {
          id: "b2",
          proposedDailyRate: 1100,
          compositeScore: 76.5,
          status: "PENDING",
          createdAt: "2026-12-01T10:05:00Z",
          renter: { rating: 3.9, totalReviews: 3 },
        },
        {
          id: "b3",
          proposedDailyRate: 880,
          compositeScore: 84.0,
          status: "PENDING",
          createdAt: "2026-12-01T10:10:00Z",
          renter: { rating: 5.0, totalReviews: 15 },
        },
      ],
      "score"
    );

    expect(ranked[0].id).toBe("b1");
    expect(ranked[0].scoreBreakdown?.badge).toBe("Best Overall");
    expect(ranked.find((b) => b.id === "b2")?.scoreBreakdown?.badge).toBe(
      "Highest Bid"
    );
    expect(ranked.find((b) => b.id === "b3")?.scoreBreakdown?.badge).toBe(
      "Top Rated Renter"
    );
  });

  it("rejects bids below minBidDailyRate, self-bidding, and overlapping booked dates", () => {
    const belowFloor = validateBidSubmission({
      listingOwnerId: "owner-1",
      renterId: "renter-1",
      allowBidding: true,
      isAvailable: true,
      basePrice: 1000,
      minBidDailyRate: 750,
      proposedDailyRate: 700,
      startDate: "2026-12-20",
      endDate: "2026-12-23",
      existingBlocks: [],
    });
    expect(belowFloor.valid).toBe(false);
    expect(belowFloor.code).toBe("BELOW_MIN_BID");

    const selfBid = validateBidSubmission({
      listingOwnerId: "owner-1",
      renterId: "owner-1",
      allowBidding: true,
      isAvailable: true,
      basePrice: 1000,
      minBidDailyRate: 700,
      proposedDailyRate: 900,
      startDate: "2026-12-20",
      endDate: "2026-12-23",
      existingBlocks: [],
    });
    expect(selfBid.valid).toBe(false);
    expect(selfBid.code).toBe("SELF_BID");

    const overlap = validateBidSubmission({
      listingOwnerId: "owner-1",
      renterId: "renter-1",
      allowBidding: true,
      isAvailable: true,
      basePrice: 1000,
      minBidDailyRate: 700,
      proposedDailyRate: 900,
      startDate: "2026-12-20",
      endDate: "2026-12-23",
      existingBlocks: [{ startDate: "2026-12-22", endDate: "2026-12-25" }],
    });
    expect(overlap.valid).toBe(false);
    expect(overlap.code).toBe("DATE_CONFLICT");

    expect(validateBidIncrease(800, 800).valid).toBe(false);
    expect(validateBidIncrease(800, 850).valid).toBe(true);
  });

  it("calculates server-side negotiated escrow totals with multi-day discounts and savings", () => {
    const escrow = calculateNegotiatedEscrow({
      agreedDailyRate: 750,
      securityDeposit: 3000,
      startDate: "2026-12-10",
      endDate: "2026-12-17", // 7 days → 10% discount
      baseDailyRate: 1000,
    });

    expect(escrow.daysCount).toBe(7);
    expect(escrow.baseRentalAmount).toBe(5250);
    expect(escrow.discountPercent).toBe(10);
    expect(escrow.rentalAmount).toBe(4725);
    expect(escrow.serviceFee).toBe(236); // 5% of 4725
    expect(escrow.totalAmount).toBe(4725 + 236 + 3000);
    expect(escrow.savingsVsBase).toBeGreaterThan(0);
  });
});

describe("Rento 2.0 — Atomic Bid Acceptance & Outbidding Workflow", () => {
  beforeEach(() => {
    resetFallbackBidStore();
  });

  it("locks eventualDailyRate, creates escrow booking, and marks competing overlapping bids OUTBID", async () => {
    const bidA = await createBidRecord({
      listingId: "listing-1",
      renterId: "user-3",
      startDate: "2027-01-10",
      endDate: "2027-01-13",
      proposedDailyRate: 760,
      renterNote: "Renter A offer",
    });
    expect(bidA.ok).toBe(true);

    const bidB = await createBidRecord({
      listingId: "listing-1",
      renterId: "user-5",
      startDate: "2027-01-11",
      endDate: "2027-01-14",
      proposedDailyRate: 740,
      renterNote: "Renter B competing offer",
    });
    expect(bidB.ok).toBe(true);

    if (!bidA.ok || !bidB.ok) return;

    // Owner nudges Renter A to increase to ₹790/day
    const nudge = await applyBidAction({
      bidId: bidA.bid.id,
      actorId: "user-1",
      actorRole: "OWNER",
      payload: {
        action: "NUDGE_INCREASE",
        ownerTargetRate: 790,
        ownerMessage: "Can you do ₹790/day?",
      },
    });
    expect(nudge.ok).toBe(true);
    if (nudge.ok) {
      expect(nudge.bid.status).toBe("COUNTERED");
      expect(nudge.bid.ownerTargetRate).toBe(790);
    }

    // Renter A increases bid to ₹790/day
    const raised = await applyBidAction({
      bidId: bidA.bid.id,
      actorId: "user-3",
      actorRole: "RENTER",
      payload: {
        action: "INCREASE_BID",
        proposedDailyRate: 790,
      },
    });
    expect(raised.ok).toBe(true);
    if (raised.ok) {
      expect(raised.bid.status).toBe("PENDING");
      expect(raised.bid.proposedDailyRate).toBe(790);
    }

    // Owner accepts Renter A's bid
    const accepted = await applyBidAction({
      bidId: bidA.bid.id,
      actorId: "user-1",
      actorRole: "OWNER",
      payload: { action: "ACCEPT" },
    });
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) return;

    expect(accepted.bid.status).toBe("ACCEPTED");
    expect(accepted.bid.eventualDailyRate).toBe(790);
    expect(accepted.booking).toBeTruthy();
    expect(accepted.booking?.negotiatedDailyRate).toBe(790);
    expect(accepted.outbidCount).toBeGreaterThanOrEqual(1);

    // Verify Renter B's competing overlapping bid is now OUTBID
    const listingBids = await listBidsForListing({
      listingId: "listing-1",
      viewerId: "user-1",
      viewerRole: "OWNER",
    });
    const bAfter = listingBids?.bids.find((b) => b.id === bidB.bid.id);
    expect(bAfter?.status).toBe("OUTBID");

    // Verify notifications were dispatched
    const renterANotifs = getFallbackNotifications("user-3");
    expect(renterANotifs.some((n) => n.type === "BID_ACCEPTED")).toBe(true);
    const renterBNotifs = getFallbackNotifications("user-5");
    expect(renterBNotifs.some((n) => n.type === "BID_OUTBID")).toBe(true);
  });
});
