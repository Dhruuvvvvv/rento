import {
  calculateBookingBreakdown,
  computeBookingFinancials,
  hasDateConflict,
  normalizeUtcDate,
  type DateRangeBlock,
  type PricingBreakdown,
} from "@/lib/pricing";
import type {
  BidBadge,
  BidScoreBreakdown,
  BidStatus,
  VerificationStatus,
} from "@/lib/types";

export interface BidScoreInput {
  proposedDailyRate: number;
  basePrice: number;
  renterRating: number;
  totalReviews: number;
  verificationStatus: VerificationStatus;
  completedRentals: number;
  disputeCount?: number;
}

export interface NegotiatedEscrowResult extends PricingBreakdown {
  agreedDailyRate: number;
  baseDailyRate?: number;
  savingsVsBase?: number;
  ownerCommission: number;
  ownerNetPayout: number;
}

export interface BidValidationInput {
  listingOwnerId: string;
  renterId: string;
  allowBidding: boolean;
  isAvailable: boolean;
  basePrice: number;
  minBidDailyRate?: number | null;
  proposedDailyRate: number;
  startDate: Date | string;
  endDate: Date | string;
  existingBlocks: DateRangeBlock[];
}

export interface BidValidationResult {
  valid: boolean;
  code?:
    | "BIDDING_DISABLED"
    | "LISTING_UNAVAILABLE"
    | "SELF_BID"
    | "BELOW_MIN_BID"
    | "INVALID_DATES"
    | "DATE_CONFLICT";
  error?: string;
  effectiveMinBid: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Computes the effective minimum bid floor in ₹/day.
 * Defaults to 70% of basePrice if the owner did not set an explicit floor.
 */
export function getEffectiveMinBidRate(
  basePrice: number,
  minBidDailyRate?: number | null
): number {
  if (
    typeof minBidDailyRate === "number" &&
    Number.isFinite(minBidDailyRate) &&
    minBidDailyRate > 0
  ) {
    return Math.round(minBidDailyRate);
  }
  return Math.max(1, Math.round(basePrice * 0.7));
}

/**
 * Pure server-side Composite Bid Score (0–100):
 * - Price Competitiveness: 50% weight (0–50 pts; above-base bids get a capped bonus)
 * - Renter Rating:         30% weight (0–30 pts; neutral 3.5 baseline when 0 reviews)
 * - Trust & Track Record:  20% weight (KYC +10, completed rentals up to +7, zero disputes +3)
 */
export function calculateCompositeBidScore(
  input: BidScoreInput
): BidScoreBreakdown {
  const safeBase = Math.max(1, input.basePrice);
  const ratio = Math.max(0, input.proposedDailyRate) / safeBase;

  // 1. Price Competitiveness (0–50)
  let rawPriceScore = 0;
  if (ratio <= 0.5) {
    rawPriceScore = Math.max(0, (ratio / 0.5) * 10);
  } else if (ratio <= 1.0) {
    // 0.5 → 10 pts, 0.7 → 22.8 pts, 1.0 → 42 pts
    rawPriceScore = 10 + ((ratio - 0.5) / 0.5) * 32;
  } else {
    // Above-base bonus: 1.0 → 42 pts, capped at 50 pts at 1.2x base
    rawPriceScore = 42 + Math.min(1, (ratio - 1.0) / 0.2) * 8;
  }
  const priceScore = round1(Math.min(50, Math.max(0, rawPriceScore)));

  // 2. Renter Rating (0–30)
  const effectiveRating =
    input.totalReviews > 0 && input.renterRating > 0
      ? Math.min(5, Math.max(0, input.renterRating))
      : 3.5;
  const ratingScore = round1((effectiveRating / 5) * 30);

  // 3. Trust & Track Record (0–20)
  const kycPoints =
    input.verificationStatus === "VERIFIED"
      ? 10
      : input.verificationStatus === "PENDING"
      ? 3
      : 0;
  const rentalPoints = Math.min(7, Math.max(0, input.completedRentals) * 1.4);
  const disputes = Math.max(0, input.disputeCount ?? 0);
  const disputePoints = disputes === 0 ? 3 : -Math.min(10, disputes * 3);

  const trustScore = round1(
    Math.min(20, Math.max(0, kycPoints + rentalPoints + disputePoints))
  );

  const totalScore = round1(
    Math.min(100, Math.max(0, priceScore + ratingScore + trustScore))
  );

  return {
    priceScore,
    ratingScore,
    trustScore,
    totalScore,
    badge: null,
  };
}

export type BidSortMode = "score" | "price" | "rating" | "newest";

/**
 * Assigns comparative badges ("Best Overall", "Highest Bid", "Top Rated Renter")
 * across active bids for a listing and returns the sorted list.
 */
export function rankAndBadgeBids<
  T extends {
    id: string;
    proposedDailyRate: number;
    compositeScore: number;
    status: BidStatus;
    createdAt: string | Date;
    scoreBreakdown?: BidScoreBreakdown;
    renter?: {
      rating?: number;
      totalReviews?: number;
    };
  },
>(bids: T[], sortBy: BidSortMode = "score"): Array<T & { scoreBreakdown: BidScoreBreakdown }> {
  const activeStatuses: BidStatus[] = ["PENDING", "COUNTERED"];
  const active = bids.filter((b) => activeStatuses.includes(b.status));

  let bestOverallId: string | null = null;
  let highestBidId: string | null = null;
  let topRatedId: string | null = null;

  if (active.length > 0) {
    const byScore = [...active].sort(
      (a, b) =>
        b.compositeScore - a.compositeScore ||
        b.proposedDailyRate - a.proposedDailyRate
    );
    bestOverallId = byScore[0].id;

    const byPrice = [...active].sort(
      (a, b) =>
        b.proposedDailyRate - a.proposedDailyRate ||
        b.compositeScore - a.compositeScore
    );
    if (byPrice[0].id !== bestOverallId) {
      highestBidId = byPrice[0].id;
    }

    const ratedActive = active.filter(
      (b) => (b.renter?.totalReviews ?? 0) > 0 && (b.renter?.rating ?? 0) >= 4.5
    );
    if (ratedActive.length > 0) {
      const byRating = [...ratedActive].sort(
        (a, b) =>
          (b.renter?.rating ?? 0) - (a.renter?.rating ?? 0) ||
          (b.renter?.totalReviews ?? 0) - (a.renter?.totalReviews ?? 0)
      );
      if (
        byRating[0].id !== bestOverallId &&
        byRating[0].id !== highestBidId
      ) {
        topRatedId = byRating[0].id;
      }
    }
  }

  const badged = bids.map((bid) => {
    let badge: BidBadge = null;
    if (bid.id === bestOverallId) badge = "Best Overall";
    else if (bid.id === highestBidId) badge = "Highest Bid";
    else if (bid.id === topRatedId) badge = "Top Rated Renter";

    return {
      ...bid,
      scoreBreakdown: bid.scoreBreakdown
        ? { ...bid.scoreBreakdown, badge }
        : {
            priceScore: 0,
            ratingScore: 0,
            trustScore: 0,
            totalScore: bid.compositeScore,
            badge,
          },
    };
  });

  const sorted = [...badged];
  switch (sortBy) {
    case "price":
      sorted.sort(
        (a, b) =>
          b.proposedDailyRate - a.proposedDailyRate ||
          b.compositeScore - a.compositeScore
      );
      break;
    case "rating":
      sorted.sort(
        (a, b) =>
          (b.renter?.rating ?? 3.5) - (a.renter?.rating ?? 3.5) ||
          b.compositeScore - a.compositeScore
      );
      break;
    case "newest":
      sorted.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      break;
    case "score":
    default:
      sorted.sort(
        (a, b) =>
          b.compositeScore - a.compositeScore ||
          b.proposedDailyRate - a.proposedDailyRate
      );
      break;
  }

  return sorted;
}

/**
 * Server-authoritative escrow calculator for a negotiated/agreed daily rate.
 * Reuses Rento's existing duration discount tiers (5%–15%), 5% protection fee,
 * refundable security deposit, and owner payout computation.
 */
export function calculateNegotiatedEscrow(params: {
  agreedDailyRate: number;
  securityDeposit: number;
  startDate: Date | string;
  endDate: Date | string;
  baseDailyRate?: number;
}): NegotiatedEscrowResult {
  const breakdown = calculateBookingBreakdown(
    params.agreedDailyRate,
    params.securityDeposit,
    params.startDate,
    params.endDate
  );

  const financials = computeBookingFinancials({
    startDate: params.startDate,
    endDate: params.endDate,
    pricePerDay: params.agreedDailyRate,
    deposit: params.securityDeposit,
    quantity: 1,
  });

  let savingsVsBase: number | undefined;
  if (params.baseDailyRate && params.baseDailyRate > 0) {
    const baseBreakdown = calculateBookingBreakdown(
      params.baseDailyRate,
      params.securityDeposit,
      params.startDate,
      params.endDate
    );
    savingsVsBase = baseBreakdown.totalAmount - breakdown.totalAmount;
  }

  return {
    ...breakdown,
    agreedDailyRate: Math.round(params.agreedDailyRate),
    baseDailyRate: params.baseDailyRate,
    savingsVsBase,
    ownerCommission: financials.ownerCommission,
    ownerNetPayout: financials.ownerNetPayout,
  };
}

/**
 * Pure validator for new bid submissions.
 */
export function validateBidSubmission(
  input: BidValidationInput
): BidValidationResult {
  const effectiveMinBid = getEffectiveMinBidRate(
    input.basePrice,
    input.minBidDailyRate
  );

  if (!input.allowBidding) {
    return {
      valid: false,
      code: "BIDDING_DISABLED",
      error: "This listing is set to fixed-price Instant Book only.",
      effectiveMinBid,
    };
  }

  if (!input.isAvailable) {
    return {
      valid: false,
      code: "LISTING_UNAVAILABLE",
      error: "This equipment is currently paused or unavailable.",
      effectiveMinBid,
    };
  }

  if (input.listingOwnerId === input.renterId) {
    return {
      valid: false,
      code: "SELF_BID",
      error: "You cannot place a bid on your own equipment listing.",
      effectiveMinBid,
    };
  }

  if (
    !Number.isFinite(input.proposedDailyRate) ||
    input.proposedDailyRate < effectiveMinBid
  ) {
    return {
      valid: false,
      code: "BELOW_MIN_BID",
      error: `Bid must be at least ₹${effectiveMinBid.toLocaleString("en-IN")}/day (owner minimum floor).`,
      effectiveMinBid,
    };
  }

  const start = new Date(input.startDate);
  const end = new Date(input.endDate);
  const todayUtc = normalizeUtcDate(new Date());
  if (
    isNaN(start.getTime()) ||
    isNaN(end.getTime()) ||
    end < start ||
    normalizeUtcDate(start) < todayUtc
  ) {
    return {
      valid: false,
      code: "INVALID_DATES",
      error: "Please select a valid upcoming start and end date range.",
      effectiveMinBid,
    };
  }

  if (hasDateConflict(start, end, input.existingBlocks)) {
    return {
      valid: false,
      code: "DATE_CONFLICT",
      error:
        "Selected dates overlap with an existing confirmed booking or blocked period.",
      effectiveMinBid,
    };
  }

  return { valid: true, effectiveMinBid };
}

/**
 * Validates a renter's bid increase request.
 */
export function validateBidIncrease(
  currentProposedDailyRate: number,
  newProposedDailyRate: number
): { valid: boolean; error?: string } {
  if (!Number.isFinite(newProposedDailyRate) || newProposedDailyRate <= 0) {
    return { valid: false, error: "Please enter a valid ₹ daily rate." };
  }
  if (newProposedDailyRate <= currentProposedDailyRate) {
    return {
      valid: false,
      error: `New bid must be strictly higher than your current bid of ₹${currentProposedDailyRate.toLocaleString("en-IN")}/day.`,
    };
  }
  return { valid: true };
}

/**
 * Formats the percentage delta between a bid and the listing's base daily rate.
 */
export function formatDeltaVsBase(proposedRate: number, basePrice: number): string {
  if (basePrice <= 0) return "Base";
  const pct = Math.round(((proposedRate - basePrice) / basePrice) * 100);
  if (pct === 0) return "At Base";
  return pct > 0 ? `+${pct}% vs Base` : `${pct}% vs Base`;
}
