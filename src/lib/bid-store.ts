import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  calculateCompositeBidScore,
  calculateNegotiatedEscrow,
  getEffectiveMinBidRate,
  rankAndBadgeBids,
  validateBidIncrease,
  validateBidSubmission,
  type BidSortMode,
} from "@/lib/bidding";
import { hasDateConflict } from "@/lib/pricing";
import { generateBookingId } from "@/lib/utils";
import {
  getListingById,
  mockBids,
  mockBookings,
  mockDisputes,
  mockListings,
  mockNotifications,
  mockUsers,
} from "@/lib/mock-data";
import type {
  Bid,
  BidStatus,
  Booking,
  Listing,
  Notification,
  User,
} from "@/lib/types";

interface FallbackState {
  bids: Bid[];
  bookings: Booking[];
  notifications: Notification[];
  listingSettings: Map<
    string,
    { allowBidding?: boolean; minBidDailyRate?: number | null }
  >;
}

const globalForBidFallback = globalThis as unknown as {
  rentoBidFallback: FallbackState | undefined;
};

function getFallbackState(): FallbackState {
  if (!globalForBidFallback.rentoBidFallback) {
    globalForBidFallback.rentoBidFallback = {
      bids: mockBids.map((b) => ({ ...b })),
      bookings: mockBookings.map((b) => ({ ...b })),
      notifications: mockNotifications.map((n) => ({ ...n })),
      listingSettings: new Map(),
    };
  }
  return globalForBidFallback.rentoBidFallback;
}

export function resetFallbackBidStore() {
  globalForBidFallback.rentoBidFallback = {
    bids: mockBids.map((b) => ({ ...b })),
    bookings: mockBookings.map((b) => ({ ...b })),
    notifications: mockNotifications.map((n) => ({ ...n })),
    listingSettings: new Map(),
  };
}

export function getFallbackListingSettings(listingId: string) {
  return getFallbackState().listingSettings.get(listingId);
}

export function setFallbackListingSettings(
  listingId: string,
  settings: { allowBidding?: boolean; minBidDailyRate?: number | null }
) {
  const state = getFallbackState();
  const prev = state.listingSettings.get(listingId) || {};
  state.listingSettings.set(listingId, { ...prev, ...settings });
}

function getFallbackUser(userId: string): User {
  const found = mockUsers.find((u) => u.id === userId);
  if (found) return found;
  return {
    id: userId,
    name: "Verified Renter",
    email: `${userId}@rento.in`,
    role: "RENTER",
    rating: 4.5,
    totalReviews: 2,
    verificationStatus: "VERIFIED",
    city: "Chandigarh",
    createdAt: new Date().toISOString(),
  };
}

function getFallbackListing(listingId: string): Listing | undefined {
  const base = getListingById(listingId);
  if (!base) return undefined;
  const override = getFallbackState().listingSettings.get(listingId);
  return {
    ...base,
    allowBidding: override?.allowBidding ?? base.allowBidding ?? true,
    minBidDailyRate:
      override?.minBidDailyRate !== undefined
        ? override.minBidDailyRate
        : base.minBidDailyRate ?? getEffectiveMinBidRate(base.pricePerDay, null),
    basePrice: base.pricePerDay,
  };
}

function getRenterFallbackStats(renterId: string) {
  const state = getFallbackState();
  const completedRentals = state.bookings.filter(
    (b) => b.renterId === renterId && b.status === "COMPLETED"
  ).length;
  const disputeCount = mockDisputes.filter(
    (d) =>
      d.initiatorId === renterId ||
      state.bookings.some(
        (b) => b.id === d.bookingId && b.renterId === renterId && d.status !== "CLOSED"
      )
  ).length;
  return { completedRentals: Math.max(completedRentals, renterId === "user-3" ? 4 : renterId === "user-4" ? 6 : 1), disputeCount };
}

function hydrateFallbackBid(bid: Bid): Bid {
  const listing = getFallbackListing(bid.listingId);
  const renter = getFallbackUser(bid.renterId);
  const stats = getRenterFallbackStats(bid.renterId);
  const basePrice = listing?.pricePerDay ?? bid.proposedDailyRate;
  const scoreBreakdown = calculateCompositeBidScore({
    proposedDailyRate: bid.proposedDailyRate,
    basePrice,
    renterRating: renter.rating,
    totalReviews: renter.totalReviews,
    verificationStatus: renter.verificationStatus,
    completedRentals: stats.completedRentals,
    disputeCount: stats.disputeCount,
  });

  const booking = bid.bookingId
    ? getFallbackState().bookings.find((b) => b.id === bid.bookingId) ?? null
    : null;

  return {
    ...bid,
    compositeScore: scoreBreakdown.totalScore,
    scoreBreakdown,
    listing,
    renter: {
      ...renter,
      completedRentals: stats.completedRentals,
      disputeCount: stats.disputeCount,
    },
    booking,
  };
}

export function pushFallbackNotification(input: {
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  listingId?: string | null;
  bidId?: string | null;
  targetRate?: number | null;
}): Notification {
  const state = getFallbackState();
  const notif: Notification = {
    id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    userId: input.userId,
    type: input.type,
    title: input.title,
    message: input.message,
    body: input.message,
    link: input.link ?? "/rentals",
    listingId: input.listingId ?? null,
    bidId: input.bidId ?? null,
    targetRate: input.targetRate ?? null,
    isRead: false,
    read: false,
    createdAt: new Date().toISOString(),
  };
  state.notifications.unshift(notif);
  return notif;
}

export function getFallbackNotifications(userId: string): Notification[] {
  return getFallbackState()
    .notifications.filter((n) => n.userId === userId)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

export function markFallbackNotificationRead(
  userId: string,
  notificationId?: string
) {
  const state = getFallbackState();
  for (const n of state.notifications) {
    if (n.userId !== userId) continue;
    if (!notificationId || n.id === notificationId) {
      n.isRead = true;
      n.read = true;
    }
  }
}

export function getFallbackBookingById(id: string): Booking | undefined {
  const b = getFallbackState().bookings.find(
    (bk) => bk.id === id || bk.bookingCode === id
  );
  if (!b) return undefined;
  return {
    ...b,
    listing: b.listing || getFallbackListing(b.listingId),
    renter: b.renter || getFallbackUser(b.renterId),
  };
}

export function markFallbackBookingPaid(
  id: string,
  paymentMeta: {
    orderId: string;
    paymentId: string;
    method: string;
  }
): Booking | undefined {
  const state = getFallbackState();
  const idx = state.bookings.findIndex(
    (bk) => bk.id === id || bk.bookingCode === id
  );
  if (idx === -1) return undefined;
  const booking = state.bookings[idx];
  booking.status = "CONFIRMED";
  booking.depositStatus = "HELD";
  booking.paymentStatus = "COMPLETED";
  booking.payment = {
    id: `pay-${booking.id}`,
    bookingId: booking.id,
    amount: booking.totalAmount,
    currency: "INR",
    status: "COMPLETED",
    paymentProvider: "DUMMY_INSTANT",
    method: paymentMeta.method,
    transactionId: `TXN-${booking.bookingCode || booking.id}`,
    razorpayOrderId: paymentMeta.orderId,
    razorpayPaymentId: paymentMeta.paymentId,
    createdAt: new Date().toISOString(),
  };
  return {
    ...booking,
    listing: booking.listing || getFallbackListing(booking.listingId),
    renter: booking.renter || getFallbackUser(booking.renterId),
  };
}

// ─── DB Helpers with Automatic Fallback ───────────────────────────────────────

async function computeDbRenterStats(renterId: string) {
  try {
    const [completedRentals, disputeCount] = await Promise.all([
      prisma.booking.count({
        where: { renterId, status: "COMPLETED" },
      }),
      prisma.dispute.count({
        where: {
          booking: { renterId },
          status: { in: ["OPEN", "UNDER_REVIEW", "RESOLVED"] },
        },
      }),
    ]);
    return { completedRentals, disputeCount };
  } catch {
    return getRenterFallbackStats(renterId);
  }
}

export async function listBidsForListing(params: {
  listingId: string;
  viewerId?: string | null;
  viewerRole?: string | null;
  sortBy?: BidSortMode;
}) {
  const { listingId, viewerId, viewerRole, sortBy = "score" } = params;

  try {
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      include: {
        bids: {
          include: {
            renter: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                role: true,
                rating: true,
                totalReviews: true,
                verificationStatus: true,
                avatarUrl: true,
                city: true,
                createdAt: true,
              },
            },
            booking: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (listing) {
      const isOwnerOrAdmin =
        viewerRole === "ADMIN" || (viewerId && listing.ownerId === viewerId);
      const effectiveMinBid = getEffectiveMinBidRate(
        listing.pricePerDay,
        listing.minBidDailyRate
      );

      const hydrated: Bid[] = await Promise.all(
        listing.bids.map(async (b) => {
          const stats = await computeDbRenterStats(b.renterId);
          const breakdown = calculateCompositeBidScore({
            proposedDailyRate: b.proposedDailyRate,
            basePrice: listing.pricePerDay,
            renterRating: b.renter.rating,
            totalReviews: b.renter.totalReviews,
            verificationStatus: b.renter.verificationStatus,
            completedRentals: stats.completedRentals,
            disputeCount: stats.disputeCount,
          });
          return {
            id: b.id,
            listingId: b.listingId,
            renterId: b.renterId,
            startDate: b.startDate.toISOString(),
            endDate: b.endDate.toISOString(),
            proposedDailyRate: b.proposedDailyRate,
            eventualDailyRate: b.eventualDailyRate,
            ownerTargetRate: b.ownerTargetRate,
            renterNote: b.renterNote,
            ownerMessage: b.ownerMessage,
            status: b.status as BidStatus,
            compositeScore: breakdown.totalScore,
            scoreBreakdown: breakdown,
            bookingId: b.booking?.id ?? null,
            expiresAt: b.expiresAt?.toISOString() ?? null,
            createdAt: b.createdAt.toISOString(),
            updatedAt: b.updatedAt.toISOString(),
            renter: {
              ...b.renter,
              createdAt: b.renter.createdAt.toISOString(),
              completedRentals: stats.completedRentals,
              disputeCount: stats.disputeCount,
            },
          };
        })
      );

      const ranked = rankAndBadgeBids(hydrated, sortBy);
      const activeBids = ranked.filter((b) =>
        ["PENDING", "COUNTERED"].includes(b.status)
      );
      const highestBidRate =
        activeBids.length > 0
          ? Math.max(...activeBids.map((b) => b.proposedDailyRate))
          : null;

      return {
        isOwnerView: Boolean(isOwnerOrAdmin),
        basePrice: listing.pricePerDay,
        minBidDailyRate: effectiveMinBid,
        allowBidding: listing.allowBidding,
        telemetry: {
          activeBidCount: activeBids.length,
          highestBidRate,
          basePrice: listing.pricePerDay,
          minBidDailyRate: effectiveMinBid,
        },
        bids: isOwnerOrAdmin
          ? ranked
          : viewerId
          ? ranked.filter((b) => b.renterId === viewerId)
          : [],
      };
    }
  } catch {
    // Graceful fallback when Postgres is unavailable or schema not yet pushed
  }

  const fallbackListing = getFallbackListing(listingId);
  if (!fallbackListing) {
    return null;
  }

  const isOwnerOrAdmin =
    viewerRole === "ADMIN" ||
    (viewerId && fallbackListing.ownerId === viewerId);
  const effectiveMinBid = getEffectiveMinBidRate(
    fallbackListing.pricePerDay,
    fallbackListing.minBidDailyRate
  );

  const rawBids = getFallbackState()
    .bids.filter((b) => b.listingId === listingId)
    .map(hydrateFallbackBid);

  const ranked = rankAndBadgeBids(rawBids, sortBy);
  const activeBids = ranked.filter((b) =>
    ["PENDING", "COUNTERED"].includes(b.status)
  );
  const highestBidRate =
    activeBids.length > 0
      ? Math.max(...activeBids.map((b) => b.proposedDailyRate))
      : null;

  return {
    isOwnerView: Boolean(isOwnerOrAdmin),
    basePrice: fallbackListing.pricePerDay,
    minBidDailyRate: effectiveMinBid,
    allowBidding: fallbackListing.allowBidding ?? true,
    telemetry: {
      activeBidCount: activeBids.length,
      highestBidRate,
      basePrice: fallbackListing.pricePerDay,
      minBidDailyRate: effectiveMinBid,
    },
    bids: isOwnerOrAdmin
      ? ranked
      : viewerId
      ? ranked.filter((b) => b.renterId === viewerId)
      : [],
  };
}

export async function listBidsForOwner(ownerId: string, sortBy: BidSortMode = "score") {
  try {
    const dbBids = await prisma.bid.findMany({
      where: { listing: { ownerId } },
      include: {
        listing: true,
        renter: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            rating: true,
            totalReviews: true,
            verificationStatus: true,
            avatarUrl: true,
            city: true,
            createdAt: true,
          },
        },
        booking: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const byListing = new Map<string, Bid[]>();
    for (const b of dbBids) {
      const stats = await computeDbRenterStats(b.renterId);
      const breakdown = calculateCompositeBidScore({
        proposedDailyRate: b.proposedDailyRate,
        basePrice: b.listing.pricePerDay,
        renterRating: b.renter.rating,
        totalReviews: b.renter.totalReviews,
        verificationStatus: b.renter.verificationStatus,
        completedRentals: stats.completedRentals,
        disputeCount: stats.disputeCount,
      });

      const hydrated: Bid = {
        id: b.id,
        listingId: b.listingId,
        renterId: b.renterId,
        startDate: b.startDate.toISOString(),
        endDate: b.endDate.toISOString(),
        proposedDailyRate: b.proposedDailyRate,
        eventualDailyRate: b.eventualDailyRate,
        ownerTargetRate: b.ownerTargetRate,
        renterNote: b.renterNote,
        ownerMessage: b.ownerMessage,
        status: b.status as BidStatus,
        compositeScore: breakdown.totalScore,
        scoreBreakdown: breakdown,
        bookingId: b.booking?.id ?? null,
        expiresAt: b.expiresAt?.toISOString() ?? null,
        createdAt: b.createdAt.toISOString(),
        updatedAt: b.updatedAt.toISOString(),
        listing: {
          ...b.listing,
          latitude: b.listing.latitude ?? 30.7046,
          longitude: b.listing.longitude ?? 76.7179,
          createdAt: b.listing.createdAt.toISOString(),
          basePrice: b.listing.pricePerDay,
        },
        renter: {
          ...b.renter,
          createdAt: b.renter.createdAt.toISOString(),
          completedRentals: stats.completedRentals,
          disputeCount: stats.disputeCount,
        },
      };

      const arr = byListing.get(b.listingId) || [];
      arr.push(hydrated);
      byListing.set(b.listingId, arr);
    }

    const result: Bid[] = [];
    for (const [, list] of byListing) {
      result.push(...rankAndBadgeBids(list, sortBy));
    }
    return result;
  } catch {
    // Fallback
  }

  const ownerListingIds = new Set(
    mockListings.filter((l) => l.ownerId === ownerId).map((l) => l.id)
  );
  const byListing = new Map<string, Bid[]>();
  for (const b of getFallbackState().bids) {
    if (!ownerListingIds.has(b.listingId)) continue;
    const hydrated = hydrateFallbackBid(b);
    const arr = byListing.get(b.listingId) || [];
    arr.push(hydrated);
    byListing.set(b.listingId, arr);
  }
  const result: Bid[] = [];
  for (const [, list] of byListing) {
    result.push(...rankAndBadgeBids(list, sortBy));
  }
  return result;
}

export async function listBidsForRenter(renterId: string): Promise<Bid[]> {
  try {
    const dbBids = await prisma.bid.findMany({
      where: { renterId },
      include: {
        listing: {
          include: {
            owner: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                rating: true,
                totalReviews: true,
                verificationStatus: true,
                avatarUrl: true,
                city: true,
                createdAt: true,
              },
            },
          },
        },
        booking: true,
      },
      orderBy: { updatedAt: "desc" },
    });

    return dbBids.map((b) => ({
      id: b.id,
      listingId: b.listingId,
      renterId: b.renterId,
      startDate: b.startDate.toISOString(),
      endDate: b.endDate.toISOString(),
      proposedDailyRate: b.proposedDailyRate,
      eventualDailyRate: b.eventualDailyRate,
      ownerTargetRate: b.ownerTargetRate,
      renterNote: b.renterNote,
      ownerMessage: b.ownerMessage,
      status: b.status as BidStatus,
      compositeScore: b.compositeScore,
      bookingId: b.booking?.id ?? null,
      expiresAt: b.expiresAt?.toISOString() ?? null,
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
      listing: {
        ...b.listing,
        latitude: b.listing.latitude ?? 30.7046,
        longitude: b.listing.longitude ?? 76.7179,
        createdAt: b.listing.createdAt.toISOString(),
        basePrice: b.listing.pricePerDay,
        owner: b.listing.owner
          ? {
              ...b.listing.owner,
              createdAt: b.listing.owner.createdAt.toISOString(),
            }
          : undefined,
      },
      booking: b.booking
        ? {
            ...b.booking,
            startDate: b.booking.startDate.toISOString(),
            endDate: b.booking.endDate.toISOString(),
            createdAt: b.booking.createdAt.toISOString(),
            handoverAt: b.booking.handoverAt?.toISOString() ?? null,
            returnedAt: b.booking.returnedAt?.toISOString() ?? null,
            cancelledAt: b.booking.cancelledAt?.toISOString() ?? null,
          }
        : null,
    }));
  } catch {
    // Fallback
  }

  return getFallbackState()
    .bids.filter((b) => b.renterId === renterId)
    .map(hydrateFallbackBid)
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
}

export async function createBidRecord(input: {
  listingId: string;
  renterId: string;
  startDate: string;
  endDate: string;
  proposedDailyRate: number;
  renterNote?: string;
}): Promise<{ ok: true; bid: Bid } | { ok: false; status: number; error: string }> {
  try {
    const listing = await prisma.listing.findUnique({
      where: { id: input.listingId },
      include: {
        availabilityBlocks: true,
        bookings: {
          where: { status: { in: ["APPROVED", "CONFIRMED", "ACTIVE"] } },
        },
      },
    });

    if (listing) {
      const existingBlocks = [
        ...listing.availabilityBlocks.map((b) => ({
          startDate: b.startDate,
          endDate: b.endDate,
        })),
        ...listing.bookings.map((b) => ({
          startDate: b.startDate,
          endDate: b.endDate,
        })),
      ];

      const validation = validateBidSubmission({
        listingOwnerId: listing.ownerId,
        renterId: input.renterId,
        allowBidding: listing.allowBidding,
        isAvailable: listing.isAvailable && listing.status === "ACTIVE",
        basePrice: listing.pricePerDay,
        minBidDailyRate: listing.minBidDailyRate,
        proposedDailyRate: input.proposedDailyRate,
        startDate: input.startDate,
        endDate: input.endDate,
        existingBlocks,
      });

      if (!validation.valid) {
        return {
          ok: false,
          status: validation.code === "DATE_CONFLICT" ? 409 : 400,
          error: validation.error || "Invalid bid.",
        };
      }

      const renter = await prisma.user.findUnique({
        where: { id: input.renterId },
      });
      const stats = await computeDbRenterStats(input.renterId);
      const breakdown = calculateCompositeBidScore({
        proposedDailyRate: input.proposedDailyRate,
        basePrice: listing.pricePerDay,
        renterRating: renter?.rating ?? 0,
        totalReviews: renter?.totalReviews ?? 0,
        verificationStatus: renter?.verificationStatus ?? "UNVERIFIED",
        completedRentals: stats.completedRentals,
        disputeCount: stats.disputeCount,
      });

      const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
      const created = await prisma.$transaction(async (tx) => {
        const bid = await tx.bid.create({
          data: {
            listingId: listing.id,
            renterId: input.renterId,
            startDate: new Date(input.startDate),
            endDate: new Date(input.endDate),
            proposedDailyRate: Math.round(input.proposedDailyRate),
            renterNote: input.renterNote?.trim() || null,
            status: "PENDING",
            compositeScore: breakdown.totalScore,
            expiresAt,
          },
          include: {
            renter: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                rating: true,
                totalReviews: true,
                verificationStatus: true,
                avatarUrl: true,
                city: true,
                createdAt: true,
              },
            },
          },
        });

        await tx.notification.create({
          data: {
            userId: listing.ownerId,
            type: "BID_RECEIVED",
            title: `New Bid: ₹${Math.round(input.proposedDailyRate).toLocaleString("en-IN")}/day`,
            message: `${renter?.name || "A renter"} bid ₹${Math.round(input.proposedDailyRate).toLocaleString("en-IN")}/day for "${listing.title}" (Score ${breakdown.totalScore}/100).`,
            link: "/owner?tab=bids",
            listingId: listing.id,
            bidId: bid.id,
            targetRate: Math.round(input.proposedDailyRate),
          },
        });

        return bid;
      });

      return {
        ok: true,
        bid: {
          id: created.id,
          listingId: created.listingId,
          renterId: created.renterId,
          startDate: created.startDate.toISOString(),
          endDate: created.endDate.toISOString(),
          proposedDailyRate: created.proposedDailyRate,
          eventualDailyRate: created.eventualDailyRate,
          ownerTargetRate: created.ownerTargetRate,
          renterNote: created.renterNote,
          ownerMessage: created.ownerMessage,
          status: created.status as BidStatus,
          compositeScore: breakdown.totalScore,
          scoreBreakdown: breakdown,
          expiresAt: created.expiresAt?.toISOString() ?? null,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
          renter: {
            ...created.renter,
            createdAt: created.renter.createdAt.toISOString(),
            completedRentals: stats.completedRentals,
            disputeCount: stats.disputeCount,
          },
        },
      };
    }
  } catch {
    // Fallback mode
  }

  const listing = getFallbackListing(input.listingId);
  if (!listing) {
    return { ok: false, status: 404, error: "Listing not found." };
  }

  const state = getFallbackState();
  const existingBlocks = [
    ...(listing.blockedDates || []),
    ...state.bookings
      .filter(
        (b) =>
          b.listingId === listing.id &&
          ["APPROVED", "CONFIRMED", "ACTIVE"].includes(b.status)
      )
      .map((b) => ({ startDate: b.startDate, endDate: b.endDate })),
  ];

  const validation = validateBidSubmission({
    listingOwnerId: listing.ownerId,
    renterId: input.renterId,
    allowBidding: listing.allowBidding ?? true,
    isAvailable: listing.isAvailable,
    basePrice: listing.pricePerDay,
    minBidDailyRate: listing.minBidDailyRate,
    proposedDailyRate: input.proposedDailyRate,
    startDate: input.startDate,
    endDate: input.endDate,
    existingBlocks,
  });

  if (!validation.valid) {
    return {
      ok: false,
      status: validation.code === "DATE_CONFLICT" ? 409 : 400,
      error: validation.error || "Invalid bid.",
    };
  }

  const now = new Date().toISOString();
  const newBid: Bid = {
    id: `bid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    listingId: listing.id,
    renterId: input.renterId,
    startDate: new Date(input.startDate).toISOString(),
    endDate: new Date(input.endDate).toISOString(),
    proposedDailyRate: Math.round(input.proposedDailyRate),
    eventualDailyRate: null,
    ownerTargetRate: null,
    renterNote: input.renterNote?.trim() || null,
    ownerMessage: null,
    status: "PENDING",
    compositeScore: 0,
    expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
    createdAt: now,
    updatedAt: now,
  };

  const hydrated = hydrateFallbackBid(newBid);
  newBid.compositeScore = hydrated.compositeScore;
  state.bids.unshift(newBid);

  pushFallbackNotification({
    userId: listing.ownerId,
    type: "BID_RECEIVED",
    title: `New Bid: ₹${newBid.proposedDailyRate.toLocaleString("en-IN")}/day`,
    message: `${hydrated.renter?.name || "A renter"} bid ₹${newBid.proposedDailyRate.toLocaleString("en-IN")}/day for "${listing.title}" (Score ${hydrated.compositeScore}/100).`,
    link: "/owner?tab=bids",
    listingId: listing.id,
    bidId: newBid.id,
    targetRate: newBid.proposedDailyRate,
  });

  return { ok: true, bid: hydrated };
}

export type BidPatchAction =
  | { action: "INCREASE_BID"; proposedDailyRate: number; renterNote?: string }
  | { action: "WITHDRAW" }
  | { action: "NUDGE_INCREASE"; ownerTargetRate: number; ownerMessage?: string }
  | { action: "ACCEPT"; ownerMessage?: string }
  | { action: "REJECT"; ownerMessage?: string };

export async function applyBidAction(params: {
  bidId: string;
  actorId: string;
  actorRole: string;
  payload: BidPatchAction;
}): Promise<
  | { ok: true; bid: Bid; booking?: Booking | null; outbidCount?: number }
  | { ok: false; status: number; error: string }
> {
  const { bidId, actorId, actorRole, payload } = params;

  try {
    const existing = await prisma.bid.findUnique({
      where: { id: bidId },
      include: {
        listing: {
          include: {
            availabilityBlocks: true,
            bookings: {
              where: { status: { in: ["APPROVED", "CONFIRMED", "ACTIVE"] } },
            },
          },
        },
        renter: true,
        booking: true,
      },
    });

    if (existing) {
      const isRenter = existing.renterId === actorId;
      const isOwner =
        existing.listing.ownerId === actorId || actorRole === "ADMIN";

      if (payload.action === "INCREASE_BID" || payload.action === "WITHDRAW") {
        if (!isRenter && actorRole !== "ADMIN") {
          return { ok: false, status: 403, error: "Only the bidder can modify this bid." };
        }
        if (!["PENDING", "COUNTERED"].includes(existing.status)) {
          return {
            ok: false,
            status: 400,
            error: `Cannot modify a bid in ${existing.status} state.`,
          };
        }

        if (payload.action === "WITHDRAW") {
          const updated = await prisma.bid.update({
            where: { id: bidId },
            data: { status: "WITHDRAWN" },
          });
          return {
            ok: true,
            bid: {
              ...updated,
              startDate: updated.startDate.toISOString(),
              endDate: updated.endDate.toISOString(),
              expiresAt: updated.expiresAt?.toISOString() ?? null,
              createdAt: updated.createdAt.toISOString(),
              updatedAt: updated.updatedAt.toISOString(),
            },
          };
        }

        const incCheck = validateBidIncrease(
          existing.proposedDailyRate,
          payload.proposedDailyRate
        );
        if (!incCheck.valid) {
          return { ok: false, status: 400, error: incCheck.error! };
        }

        const stats = await computeDbRenterStats(existing.renterId);
        const breakdown = calculateCompositeBidScore({
          proposedDailyRate: payload.proposedDailyRate,
          basePrice: existing.listing.pricePerDay,
          renterRating: existing.renter.rating,
          totalReviews: existing.renter.totalReviews,
          verificationStatus: existing.renter.verificationStatus,
          completedRentals: stats.completedRentals,
          disputeCount: stats.disputeCount,
        });

        const updated = await prisma.$transaction(async (tx) => {
          const b = await tx.bid.update({
            where: { id: bidId },
            data: {
              proposedDailyRate: Math.round(payload.proposedDailyRate),
              renterNote: payload.renterNote?.trim() || existing.renterNote,
              status: "PENDING",
              compositeScore: breakdown.totalScore,
            },
          });

          await tx.notification.create({
            data: {
              userId: existing.listing.ownerId,
              type: "BID_RECEIVED",
              title: `Bid Increased to ₹${Math.round(payload.proposedDailyRate).toLocaleString("en-IN")}/day`,
              message: `${existing.renter.name} raised their offer for "${existing.listing.title}" to ₹${Math.round(payload.proposedDailyRate).toLocaleString("en-IN")}/day (Score ${breakdown.totalScore}/100).`,
              link: "/owner?tab=bids",
              listingId: existing.listingId,
              bidId: b.id,
              targetRate: Math.round(payload.proposedDailyRate),
            },
          });
          return b;
        });

        return {
          ok: true,
          bid: {
            ...updated,
            startDate: updated.startDate.toISOString(),
            endDate: updated.endDate.toISOString(),
            expiresAt: updated.expiresAt?.toISOString() ?? null,
            createdAt: updated.createdAt.toISOString(),
            updatedAt: updated.updatedAt.toISOString(),
            scoreBreakdown: breakdown,
          },
        };
      }

      // Owner actions
      if (!isOwner) {
        return {
          ok: false,
          status: 403,
          error: "Only the listing owner can perform this action.",
        };
      }

      if (!["PENDING", "COUNTERED"].includes(existing.status)) {
        return {
          ok: false,
          status: 400,
          error: `Bid is already ${existing.status}.`,
        };
      }

      if (payload.action === "NUDGE_INCREASE") {
        const target = Math.round(payload.ownerTargetRate);
        if (target <= existing.proposedDailyRate) {
          return {
            ok: false,
            status: 400,
            error: "Target rate must be higher than the renter's current bid.",
          };
        }
        const msg =
          payload.ownerMessage?.trim() ||
          `Owner requested a higher offer of ₹${target.toLocaleString("en-IN")}/day to lock your dates.`;

        const updated = await prisma.$transaction(async (tx) => {
          const b = await tx.bid.update({
            where: { id: bidId },
            data: {
              status: "COUNTERED",
              ownerTargetRate: target,
              ownerMessage: msg,
            },
          });

          await tx.notification.create({
            data: {
              userId: existing.renterId,
              type: "BID_NUDGE_INCREASE",
              title: `Owner requested ₹${target.toLocaleString("en-IN")}/day`,
              message: `${msg} — "${existing.listing.title}"`,
              link: `/rentals?tab=bids`,
              listingId: existing.listingId,
              bidId: b.id,
              targetRate: target,
            },
          });

          return b;
        });

        return {
          ok: true,
          bid: {
            ...updated,
            startDate: updated.startDate.toISOString(),
            endDate: updated.endDate.toISOString(),
            expiresAt: updated.expiresAt?.toISOString() ?? null,
            createdAt: updated.createdAt.toISOString(),
            updatedAt: updated.updatedAt.toISOString(),
          },
        };
      }

      if (payload.action === "REJECT") {
        const msg =
          payload.ownerMessage?.trim() ||
          "Owner declined this bid offer for the selected dates.";
        const updated = await prisma.$transaction(async (tx) => {
          const b = await tx.bid.update({
            where: { id: bidId },
            data: {
              status: "REJECTED",
              ownerMessage: msg,
            },
          });

          await tx.notification.create({
            data: {
              userId: existing.renterId,
              type: "BID_REJECTED",
              title: `Bid Declined — ${existing.listing.title}`,
              message: msg,
              link: `/listing/${existing.listingId}`,
              listingId: existing.listingId,
              bidId: b.id,
            },
          });

          return b;
        });

        return {
          ok: true,
          bid: {
            ...updated,
            startDate: updated.startDate.toISOString(),
            endDate: updated.endDate.toISOString(),
            expiresAt: updated.expiresAt?.toISOString() ?? null,
            createdAt: updated.createdAt.toISOString(),
            updatedAt: updated.updatedAt.toISOString(),
          },
        };
      }

      if (payload.action === "ACCEPT") {
        const txResult = await prisma.$transaction(
          async (tx) => {
            const freshBid = await tx.bid.findUnique({
              where: { id: existing.id },
              select: { status: true },
            });
            if (!freshBid || !["PENDING", "COUNTERED"].includes(freshBid.status)) {
              throw new Error("BID_NOT_ACTIVE");
            }

            const freshListing = await tx.listing.findUnique({
              where: { id: existing.listingId },
              include: {
                availabilityBlocks: true,
                bookings: {
                  where: { status: { in: ["APPROVED", "CONFIRMED", "ACTIVE"] } },
                },
              },
            });

            if (!freshListing) throw new Error("LISTING_NOT_FOUND");

            const blocks = [
              ...freshListing.availabilityBlocks.map((b) => ({
                startDate: b.startDate,
                endDate: b.endDate,
              })),
              ...freshListing.bookings.map((b) => ({
                startDate: b.startDate,
                endDate: b.endDate,
              })),
            ];

            if (hasDateConflict(existing.startDate, existing.endDate, blocks)) {
              throw new Error("DATE_CONFLICT");
            }

            const agreedRate = existing.proposedDailyRate;
            const escrow = calculateNegotiatedEscrow({
              agreedDailyRate: agreedRate,
              securityDeposit: freshListing.securityDeposit,
              startDate: existing.startDate,
              endDate: existing.endDate,
              baseDailyRate: freshListing.pricePerDay,
            });

            const bookingCode = generateBookingId();
            const createdBooking = await tx.booking.create({
              data: {
                bookingCode,
                listingId: freshListing.id,
                renterId: existing.renterId,
                startDate: existing.startDate,
                endDate: existing.endDate,
                daysCount: escrow.daysCount,
                rentalAmount: escrow.rentalAmount,
                serviceFee: escrow.serviceFee,
                depositAmount: escrow.depositAmount,
                totalAmount: escrow.totalAmount,
                bidId: existing.id,
                negotiatedDailyRate: agreedRate,
                status: "PENDING",
                depositStatus: "PENDING",
                renterNotes: existing.renterNote,
                ownerNotes: `Accepted negotiated bid at ₹${agreedRate.toLocaleString("en-IN")}/day (Base ₹${freshListing.pricePerDay}/day).`,
              },
              include: {
                listing: true,
                renter: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                    phone: true,
                    role: true,
                    rating: true,
                    totalReviews: true,
                    verificationStatus: true,
                    avatarUrl: true,
                    city: true,
                    createdAt: true,
                  },
                },
              },
            });

            const acceptedBid = await tx.bid.update({
              where: { id: existing.id },
              data: {
                status: "ACCEPTED",
                eventualDailyRate: agreedRate,
                bookingId: createdBooking.id,
                ownerMessage:
                  payload.ownerMessage?.trim() ||
                  `Bid accepted at ₹${agreedRate.toLocaleString("en-IN")}/day. Complete Razorpay escrow checkout to confirm handover.`,
              },
            });

            await tx.bookingItem.create({
              data: {
                bookingId: createdBooking.id,
                listingId: freshListing.id,
                name: freshListing.title,
                quantity: 1,
                pricePerDay: agreedRate,
                days: escrow.daysCount,
                subtotal: escrow.rentalAmount,
              },
            });

            await tx.availabilityBlock.create({
              data: {
                listingId: freshListing.id,
                bookingId: createdBooking.id,
                startDate: existing.startDate,
                endDate: existing.endDate,
                reason: "BOOKED",
              },
            });

            await tx.listing.update({
              where: { id: freshListing.id },
              data: { totalBookings: { increment: 1 } },
            });

            // Mark overlapping competing active bids as OUTBID
            const competing = await tx.bid.findMany({
              where: {
                listingId: freshListing.id,
                id: { not: existing.id },
                status: { in: ["PENDING", "COUNTERED"] },
              },
            });

            const overlapping = competing.filter((other) =>
              hasDateConflict(other.startDate, other.endDate, [
                { startDate: existing.startDate, endDate: existing.endDate },
              ])
            );

            for (const other of overlapping) {
              await tx.bid.update({
                where: { id: other.id },
                data: {
                  status: "OUTBID",
                  ownerMessage:
                    "Another competing bid was accepted for these dates.",
                },
              });

              await tx.notification.create({
                data: {
                  userId: other.renterId,
                  type: "BID_OUTBID",
                  title: `Outbid on ${freshListing.title}`,
                  message: `Another bid was selected for overlapping dates on "${freshListing.title}". Browse similar equipment or try different dates.`,
                  link: `/browse?category=${encodeURIComponent(freshListing.category)}`,
                  listingId: freshListing.id,
                  bidId: other.id,
                },
              });
            }

            await tx.notification.create({
              data: {
                userId: existing.renterId,
                type: "BID_ACCEPTED",
                title: `Bid Accepted! ₹${agreedRate.toLocaleString("en-IN")}/day Locked`,
                message: `Your offer for "${freshListing.title}" was accepted. Complete Razorpay escrow checkout (₹${escrow.totalAmount.toLocaleString("en-IN")}) now.`,
                link: `/booking/${createdBooking.id}`,
                listingId: freshListing.id,
                bidId: acceptedBid.id,
                targetRate: agreedRate,
              },
            });

            return {
              bid: acceptedBid,
              booking: createdBooking,
              outbidCount: overlapping.length,
            };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
        );

        return {
          ok: true,
          bid: {
            ...txResult.bid,
            startDate: txResult.bid.startDate.toISOString(),
            endDate: txResult.bid.endDate.toISOString(),
            expiresAt: txResult.bid.expiresAt?.toISOString() ?? null,
            createdAt: txResult.bid.createdAt.toISOString(),
            updatedAt: txResult.bid.updatedAt.toISOString(),
            bookingId: txResult.booking.id,
          },
          booking: {
            ...txResult.booking,
            startDate: txResult.booking.startDate.toISOString(),
            endDate: txResult.booking.endDate.toISOString(),
            createdAt: txResult.booking.createdAt.toISOString(),
            handoverAt: txResult.booking.handoverAt?.toISOString() ?? null,
            returnedAt: txResult.booking.returnedAt?.toISOString() ?? null,
            cancelledAt: txResult.booking.cancelledAt?.toISOString() ?? null,
            listing: txResult.booking.listing
              ? {
                  ...txResult.booking.listing,
                  latitude: txResult.booking.listing.latitude ?? 30.7046,
                  longitude: txResult.booking.listing.longitude ?? 76.7179,
                  createdAt: txResult.booking.listing.createdAt.toISOString(),
                }
              : undefined,
            renter: txResult.booking.renter
              ? {
                  ...txResult.booking.renter,
                  createdAt: txResult.booking.renter.createdAt.toISOString(),
                }
              : undefined,
          },
          outbidCount: txResult.outbidCount,
        };
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "DATE_CONFLICT") {
      return {
        ok: false,
        status: 409,
        error: "Dates are no longer available due to another confirmed booking.",
      };
    }
    if (msg === "BID_NOT_ACTIVE") {
      return {
        ok: false,
        status: 409,
        error: "This bid is no longer active.",
      };
    }
    if (process.env.NODE_ENV === "production") {
      return { ok: false, status: 500, error: "Failed to process bid action." };
    }
    // Fall through to offline fallback store in non-production only
  }

  // ─── Offline Fallback Mode ──────────────────────────────────────────────────
  const state = getFallbackState();
  const bid = state.bids.find((b) => b.id === bidId);
  if (!bid) {
    return { ok: false, status: 404, error: "Bid not found." };
  }
  const listing = getFallbackListing(bid.listingId);
  if (!listing) {
    return { ok: false, status: 404, error: "Listing not found." };
  }

  const isRenter = bid.renterId === actorId;
  const isOwner = listing.ownerId === actorId || actorRole === "ADMIN";

  if (payload.action === "INCREASE_BID" || payload.action === "WITHDRAW") {
    if (!isRenter && actorRole !== "ADMIN") {
      return { ok: false, status: 403, error: "Only the bidder can modify this bid." };
    }
    if (!["PENDING", "COUNTERED"].includes(bid.status)) {
      return { ok: false, status: 400, error: `Bid is already ${bid.status}.` };
    }
    if (payload.action === "WITHDRAW") {
      bid.status = "WITHDRAWN";
      bid.updatedAt = new Date().toISOString();
      return { ok: true, bid: hydrateFallbackBid(bid) };
    }

    const incCheck = validateBidIncrease(
      bid.proposedDailyRate,
      payload.proposedDailyRate
    );
    if (!incCheck.valid) {
      return { ok: false, status: 400, error: incCheck.error! };
    }
    bid.proposedDailyRate = Math.round(payload.proposedDailyRate);
    if (payload.renterNote?.trim()) {
      bid.renterNote = payload.renterNote.trim();
    }
    bid.status = "PENDING";
    bid.updatedAt = new Date().toISOString();
    const hydrated = hydrateFallbackBid(bid);
    bid.compositeScore = hydrated.compositeScore;

    pushFallbackNotification({
      userId: listing.ownerId,
      type: "BID_RECEIVED",
      title: `Bid Increased to ₹${bid.proposedDailyRate.toLocaleString("en-IN")}/day`,
      message: `${hydrated.renter?.name || "Renter"} raised their offer for "${listing.title}" to ₹${bid.proposedDailyRate.toLocaleString("en-IN")}/day (Score ${hydrated.compositeScore}/100).`,
      link: "/owner?tab=bids",
      listingId: listing.id,
      bidId: bid.id,
      targetRate: bid.proposedDailyRate,
    });
    return { ok: true, bid: hydrated };
  }

  if (!isOwner) {
    return { ok: false, status: 403, error: "Only the listing owner can perform this action." };
  }
  if (!["PENDING", "COUNTERED"].includes(bid.status)) {
    return { ok: false, status: 400, error: `Bid is already ${bid.status}.` };
  }

  if (payload.action === "NUDGE_INCREASE") {
    const target = Math.round(payload.ownerTargetRate);
    if (target <= bid.proposedDailyRate) {
      return {
        ok: false,
        status: 400,
        error: "Target rate must be higher than the renter's current bid.",
      };
    }
    bid.status = "COUNTERED";
    bid.ownerTargetRate = target;
    bid.ownerMessage =
      payload.ownerMessage?.trim() ||
      `Owner requested a higher offer of ₹${target.toLocaleString("en-IN")}/day to lock your dates.`;
    bid.updatedAt = new Date().toISOString();

    pushFallbackNotification({
      userId: bid.renterId,
      type: "BID_NUDGE_INCREASE",
      title: `Owner requested ₹${target.toLocaleString("en-IN")}/day`,
      message: `${bid.ownerMessage} — "${listing.title}"`,
      link: `/rentals?tab=bids`,
      listingId: listing.id,
      bidId: bid.id,
      targetRate: target,
    });

    return { ok: true, bid: hydrateFallbackBid(bid) };
  }

  if (payload.action === "REJECT") {
    bid.status = "REJECTED";
    bid.ownerMessage =
      payload.ownerMessage?.trim() ||
      "Owner declined this bid offer for the selected dates.";
    bid.updatedAt = new Date().toISOString();

    pushFallbackNotification({
      userId: bid.renterId,
      type: "BID_REJECTED",
      title: `Bid Declined — ${listing.title}`,
      message: bid.ownerMessage,
      link: `/listing/${listing.id}`,
      listingId: listing.id,
      bidId: bid.id,
    });

    return { ok: true, bid: hydrateFallbackBid(bid) };
  }

  // ACCEPT in fallback mode (atomic in-memory)
  const activeBlocks = state.bookings
    .filter(
      (b) =>
        b.listingId === listing.id &&
        ["APPROVED", "CONFIRMED", "ACTIVE"].includes(b.status)
    )
    .map((b) => ({ startDate: b.startDate, endDate: b.endDate }));

  if (hasDateConflict(bid.startDate, bid.endDate, activeBlocks)) {
    return {
      ok: false,
      status: 409,
      error: "Dates are no longer available due to another confirmed booking.",
    };
  }

  const agreedRate = bid.proposedDailyRate;
  const escrow = calculateNegotiatedEscrow({
    agreedDailyRate: agreedRate,
    securityDeposit: listing.securityDeposit,
    startDate: bid.startDate,
    endDate: bid.endDate,
    baseDailyRate: listing.pricePerDay,
  });

  const bookingCode = generateBookingId();
  const bookingId = `booking-bid-${Date.now().toString(36)}`;
  const createdBooking: Booking = {
    id: bookingId,
    bookingCode,
    listingId: listing.id,
    renterId: bid.renterId,
    ownerId: listing.ownerId,
    startDate: bid.startDate,
    endDate: bid.endDate,
    daysCount: escrow.daysCount,
    totalDays: escrow.daysCount,
    subtotal: escrow.baseRentalAmount,
    discountAmount: escrow.discountAmount,
    rentalAmount: escrow.rentalAmount,
    serviceFee: escrow.serviceFee,
    deposit: escrow.depositAmount,
    depositAmount: escrow.depositAmount,
    totalAmount: escrow.totalAmount,
    bidId: bid.id,
    negotiatedDailyRate: agreedRate,
    status: "PENDING",
    depositStatus: "PENDING",
    renterNotes: bid.renterNote ?? null,
    ownerNotes: `Accepted negotiated bid at ₹${agreedRate.toLocaleString("en-IN")}/day.`,
    createdAt: new Date().toISOString(),
    listing,
    renter: getFallbackUser(bid.renterId),
  };

  state.bookings.unshift(createdBooking);
  bid.status = "ACCEPTED";
  bid.eventualDailyRate = agreedRate;
  bid.bookingId = bookingId;
  bid.ownerMessage =
    payload.ownerMessage?.trim() ||
    `Bid accepted at ₹${agreedRate.toLocaleString("en-IN")}/day. Complete Razorpay escrow checkout.`;
  bid.updatedAt = new Date().toISOString();

  let outbidCount = 0;
  for (const other of state.bids) {
    if (
      other.listingId === listing.id &&
      other.id !== bid.id &&
      ["PENDING", "COUNTERED"].includes(other.status) &&
      hasDateConflict(other.startDate, other.endDate, [
        { startDate: bid.startDate, endDate: bid.endDate },
      ])
    ) {
      other.status = "OUTBID";
      other.ownerMessage = "Another competing bid was accepted for these dates.";
      other.updatedAt = new Date().toISOString();
      outbidCount += 1;

      pushFallbackNotification({
        userId: other.renterId,
        type: "BID_OUTBID",
        title: `Outbid on ${listing.title}`,
        message: `Another bid was selected for overlapping dates on "${listing.title}".`,
        link: `/browse?category=${encodeURIComponent(listing.category)}`,
        listingId: listing.id,
        bidId: other.id,
      });
    }
  }

  pushFallbackNotification({
    userId: bid.renterId,
    type: "BID_ACCEPTED",
    title: `Bid Accepted! ₹${agreedRate.toLocaleString("en-IN")}/day Locked`,
    message: `Your offer for "${listing.title}" was accepted. Complete Razorpay escrow checkout (₹${escrow.totalAmount.toLocaleString("en-IN")}) now.`,
    link: `/booking/${bookingId}`,
    listingId: listing.id,
    bidId: bid.id,
    targetRate: agreedRate,
  });

  return {
    ok: true,
    bid: hydrateFallbackBid(bid),
    booking: createdBooking,
    outbidCount,
  };
}

export async function nudgeCompetingBiddersForListing(params: {
  listingId: string;
  ownerId: string;
  actorRole: string;
  customTargetRate?: number;
  customMessage?: string;
}): Promise<{ ok: true; nudgedCount: number; targetRate: number } | { ok: false; status: number; error: string }> {
  const { listingId, ownerId, actorRole, customTargetRate, customMessage } = params;

  try {
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      include: {
        bids: { where: { status: { in: ["PENDING", "COUNTERED"] } } },
      },
    });

    if (listing) {
      if (listing.ownerId !== ownerId && actorRole !== "ADMIN") {
        return { ok: false, status: 403, error: "Forbidden: You do not own this listing." };
      }
      if (listing.bids.length === 0) {
        return { ok: false, status: 400, error: "No active bids to nudge on this listing." };
      }
      const leadingRate = Math.max(...listing.bids.map((b) => b.proposedDailyRate));
      const targetRate = customTargetRate
        ? Math.round(customTargetRate)
        : Math.max(leadingRate + 50, Math.round(listing.pricePerDay));

      const targets = listing.bids.filter((b) => b.proposedDailyRate < targetRate);
      const message =
        customMessage?.trim() ||
        `Current leading bid is ₹${leadingRate.toLocaleString("en-IN")}/day — increase your bid to ₹${targetRate.toLocaleString("en-IN")}/day to stay competitive.`;

      await prisma.$transaction(async (tx) => {
        for (const b of targets) {
          await tx.bid.update({
            where: { id: b.id },
            data: {
              status: "COUNTERED",
              ownerTargetRate: targetRate,
              ownerMessage: message,
            },
          });
          await tx.notification.create({
            data: {
              userId: b.renterId,
              type: "BID_NUDGE_INCREASE",
              title: `Higher Bid Requested (₹${targetRate.toLocaleString("en-IN")}/day)`,
              message: `${message} — "${listing.title}"`,
              link: "/rentals?tab=bids",
              listingId: listing.id,
              bidId: b.id,
              targetRate,
            },
          });
        }
      });

      return { ok: true, nudgedCount: targets.length, targetRate };
    }
  } catch {
    // Fallback
  }

  const listing = getFallbackListing(listingId);
  if (!listing) return { ok: false, status: 404, error: "Listing not found." };
  if (listing.ownerId !== ownerId && actorRole !== "ADMIN") {
    return { ok: false, status: 403, error: "Forbidden: You do not own this listing." };
  }
  const active = getFallbackState().bids.filter(
    (b) => b.listingId === listingId && ["PENDING", "COUNTERED"].includes(b.status)
  );
  if (active.length === 0) {
    return { ok: false, status: 400, error: "No active bids to nudge on this listing." };
  }
  const leadingRate = Math.max(...active.map((b) => b.proposedDailyRate));
  const targetRate = customTargetRate
    ? Math.round(customTargetRate)
    : Math.max(leadingRate + 50, Math.round(listing.pricePerDay));
  const targets = active.filter((b) => b.proposedDailyRate < targetRate);
  const message =
    customMessage?.trim() ||
    `Current leading bid is ₹${leadingRate.toLocaleString("en-IN")}/day — increase your bid to ₹${targetRate.toLocaleString("en-IN")}/day to stay competitive.`;

  for (const b of targets) {
    b.status = "COUNTERED";
    b.ownerTargetRate = targetRate;
    b.ownerMessage = message;
    b.updatedAt = new Date().toISOString();
    pushFallbackNotification({
      userId: b.renterId,
      type: "BID_NUDGE_INCREASE",
      title: `Higher Bid Requested (₹${targetRate.toLocaleString("en-IN")}/day)`,
      message: `${message} — "${listing.title}"`,
      link: "/rentals?tab=bids",
      listingId: listing.id,
      bidId: b.id,
      targetRate,
    });
  }

  return { ok: true, nudgedCount: targets.length, targetRate };
}
