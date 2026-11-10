import type { CancellationPolicy } from "@/lib/types";

export interface PricingBreakdown {
  daysCount: number;
  baseRentalAmount: number;
  discountPercent: number;
  discountAmount: number;
  rentalAmount: number;
  serviceFee: number;
  depositAmount: number;
  totalAmount: number;
}

export interface DateRangeBlock {
  startDate: Date | string;
  endDate: Date | string;
}

/**
 * Normalizes a date to UTC midnight for consistent calendar day comparisons.
 */
export function normalizeUtcDate(input: Date | string): Date {
  const d = typeof input === "string" ? new Date(input) : new Date(input.getTime());
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Validates start and end rental dates and returns the number of rental days.
 * Throws descriptive errors if dates are invalid.
 */
export function calculateRentalDays(
  startInput: Date | string,
  endInput: Date | string
): number {
  const start = normalizeUtcDate(startInput);
  const end = normalizeUtcDate(endInput);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    throw new Error("Invalid rental dates provided.");
  }

  if (end < start) {
    throw new Error("End date cannot be earlier than start date.");
  }

  const diffMs = end.getTime() - start.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(diffDays, 1);
}

/**
 * Server-trusted booking price calculation with multi-day duration discounts,
 * 5% platform protection & escrow service fee, and refundable security deposit.
 */
export function calculateBookingBreakdown(
  pricePerDay: number,
  securityDeposit: number,
  startInput: Date | string,
  endInput: Date | string
): PricingBreakdown {
  if (pricePerDay <= 0) {
    throw new Error("Price per day must be greater than zero.");
  }
  if (securityDeposit < 0) {
    throw new Error("Security deposit cannot be negative.");
  }

  const daysCount = calculateRentalDays(startInput, endInput);
  const baseRentalAmount = Math.round(pricePerDay * daysCount);

  // Duration discount tiers: 14+ days = 15% off, 7+ days = 10% off, 3+ days = 5% off
  let discountPercent = 0;
  if (daysCount >= 14) {
    discountPercent = 15;
  } else if (daysCount >= 7) {
    discountPercent = 10;
  } else if (daysCount >= 3) {
    discountPercent = 5;
  }

  const discountAmount = Math.round((baseRentalAmount * discountPercent) / 100);
  const rentalAmount = baseRentalAmount - discountAmount;

  // 5% platform escrow & equipment protection fee (minimum ₹49, capped at ₹1,500)
  const rawServiceFee = Math.round(rentalAmount * 0.05);
  const serviceFee = Math.min(1500, Math.max(49, rawServiceFee));

  const depositAmount = Math.round(securityDeposit);
  const totalAmount = rentalAmount + serviceFee + depositAmount;

  return {
    daysCount,
    baseRentalAmount,
    discountPercent,
    discountAmount,
    rentalAmount,
    serviceFee,
    depositAmount,
    totalAmount,
  };
}

export function getDurationDiscountRate(days: number): number {
  if (days >= 14) return 0.15;
  if (days >= 7) return 0.1;
  if (days >= 3) return 0.05;
  return 0;
}

export function computeBookingFinancials(input: {
  startDate: Date | string;
  endDate: Date | string;
  pricePerDay: number;
  deposit: number;
  quantity?: number;
}) {
  const qty = Math.max(input.quantity || 1, 1);
  const breakdown = calculateBookingBreakdown(
    input.pricePerDay * qty,
    input.deposit * qty,
    input.startDate,
    input.endDate
  );
  const ownerCommission = Math.round(breakdown.rentalAmount * 0.05);
  const ownerNetPayout = breakdown.rentalAmount - ownerCommission;
  return {
    totalDays: breakdown.daysCount,
    subtotal: breakdown.baseRentalAmount,
    discountAmount: breakdown.discountAmount,
    rentalAmount: breakdown.rentalAmount,
    serviceFee: breakdown.serviceFee,
    depositAmount: breakdown.depositAmount,
    totalAmount: breakdown.totalAmount,
    ownerCommission,
    ownerNetPayout,
  };
}

/**
 * Checks whether [requestedStart, requestedEnd] overlaps with any existing blocked/booked date range.
 * Two inclusive date ranges [A, B] and [C, D] overlap iff A <= D and C <= B.
 */
export function hasDateConflict(
  requestedStart: Date | string,
  requestedEnd: Date | string,
  existingBlocks: DateRangeBlock[]
): boolean {
  const start = normalizeUtcDate(requestedStart).getTime();
  const end = normalizeUtcDate(requestedEnd).getTime();

  if (isNaN(start) || isNaN(end) || end < start) {
    return true;
  }

  for (const block of existingBlocks) {
    const bStart = normalizeUtcDate(block.startDate).getTime();
    const bEnd = normalizeUtcDate(block.endDate).getTime();
    if (start <= bEnd && bStart <= end) {
      return true;
    }
  }

  return false;
}

/**
 * Calculates refund eligibility based on the listing's cancellation policy and hours before rental start.
 * Security deposit is ALWAYS 100% refunded on cancellation prior to handover.
 */
export function calculateRefundBreakdown(params: {
  rentalAmount: number;
  serviceFee: number;
  depositAmount: number;
  startDate: Date | string;
  cancelledAt?: Date | string;
  policy?: CancellationPolicy;
  bookingStatus?: string;
}): {
  refundableRental: number;
  refundableServiceFee: number;
  refundableDeposit: number;
  totalRefund: number;
  refundPercentage: number;
  policyExplanation: string;
} {
  const {
    rentalAmount,
    serviceFee,
    depositAmount,
    startDate,
    cancelledAt = new Date(),
    policy = "FLEXIBLE",
    bookingStatus = "CONFIRMED",
  } = params;

  // If booking was still PENDING (not yet approved by owner) or REJECTED by owner, 100% full refund
  if (bookingStatus === "PENDING" || bookingStatus === "REJECTED") {
    const totalRefund = rentalAmount + serviceFee + depositAmount;
    return {
      refundableRental: rentalAmount,
      refundableServiceFee: serviceFee,
      refundableDeposit: depositAmount,
      totalRefund,
      refundPercentage: 100,
      policyExplanation: "100% full refund (cancelled prior to owner confirmation).",
    };
  }

  const startMs = new Date(startDate).getTime();
  const cancelMs = new Date(cancelledAt).getTime();
  const hoursBeforeStart = (startMs - cancelMs) / (1000 * 60 * 60);

  let rentalRefundRatio = 0;
  let feeRefundRatio = 0;
  let policyExplanation = "";

  if (policy === "FLEXIBLE") {
    if (hoursBeforeStart >= 24) {
      rentalRefundRatio = 1;
      feeRefundRatio = 1;
      policyExplanation = "Flexible policy: 100% rental + deposit refund (cancelled ≥24h before start).";
    } else if (hoursBeforeStart > 0) {
      rentalRefundRatio = 0.5;
      feeRefundRatio = 0;
      policyExplanation = "Flexible policy: 50% rental + 100% deposit refund (cancelled <24h before start).";
    } else {
      rentalRefundRatio = 0;
      feeRefundRatio = 0;
      policyExplanation = "Cancelled after start time: 100% security deposit refunded; rental fee non-refundable.";
    }
  } else if (policy === "MODERATE") {
    if (hoursBeforeStart >= 72) {
      rentalRefundRatio = 1;
      feeRefundRatio = 1;
      policyExplanation = "Moderate policy: 100% rental + deposit refund (cancelled ≥72h before start).";
    } else if (hoursBeforeStart >= 24) {
      rentalRefundRatio = 0.5;
      feeRefundRatio = 0;
      policyExplanation = "Moderate policy: 50% rental + 100% deposit refund (cancelled 24–72h before start).";
    } else {
      rentalRefundRatio = 0;
      feeRefundRatio = 0;
      policyExplanation = "Moderate policy: 100% security deposit refunded; rental fee non-refundable (<24h).";
    }
  } else {
    // STRICT
    if (hoursBeforeStart >= 168) {
      rentalRefundRatio = 1;
      feeRefundRatio = 0.5;
      policyExplanation = "Strict policy: 100% rental + deposit refund (cancelled ≥7 days before start).";
    } else if (hoursBeforeStart >= 48) {
      rentalRefundRatio = 0.5;
      feeRefundRatio = 0;
      policyExplanation = "Strict policy: 50% rental + 100% deposit refund (cancelled 2–7 days before start).";
    } else {
      rentalRefundRatio = 0;
      feeRefundRatio = 0;
      policyExplanation = "Strict policy: 100% security deposit refunded; rental fee non-refundable (<48h).";
    }
  }

  const refundableRental = Math.round(rentalAmount * rentalRefundRatio);
  const refundableServiceFee = Math.round(serviceFee * feeRefundRatio);
  const refundableDeposit = depositAmount;
  const totalRefund = refundableRental + refundableServiceFee + refundableDeposit;
  const totalPaid = rentalAmount + serviceFee + depositAmount;
  const refundPercentage =
    totalPaid > 0 ? Math.round((totalRefund / totalPaid) * 100) : 100;

  return {
    refundableRental,
    refundableServiceFee,
    refundableDeposit,
    totalRefund,
    refundPercentage,
    policyExplanation,
  };
}

/**
 * Calculates distance in km between two lat/lng points using the Haversine formula.
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

