import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getActiveSession } from "@/lib/session";
import { listBidsForOwner } from "@/lib/bid-store";

export async function GET(request: NextRequest) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in to access Owner Studio." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const ownerId =
      session.role === "ADMIN" && searchParams.get("ownerId")
        ? searchParams.get("ownerId")!
        : session.id;

    const [listings, bookings, payouts, reviews, bids] = await Promise.all([
      prisma.listing.findMany({
        where: { ownerId },
        include: {
          availabilityBlocks: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.booking.findMany({
        where: { listing: { ownerId } },
        include: {
          listing: true,
          renter: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              avatarUrl: true,
              verificationStatus: true,
              rating: true,
              city: true,
            },
          },
          payment: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.ownerPayout.findMany({
        where: { ownerId },
        include: {
          booking: {
            include: {
              listing: { select: { id: true, title: true } },
              renter: { select: { id: true, name: true } },
              payment: {
                select: {
                  id: true,
                  method: true,
                  transactionId: true,
                  amount: true,
                  capturedAt: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.review.findMany({
        where: { listing: { ownerId } },
        include: {
          reviewer: { select: { id: true, name: true, avatarUrl: true } },
          listing: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      listBidsForOwner(ownerId, "score"),
    ]);

    const activeBookings = bookings.filter((b) =>
      ["PENDING", "APPROVED", "CONFIRMED", "ACTIVE"].includes(b.status)
    );
    const completedBookings = bookings.filter((b) => b.status === "COMPLETED");

    // Build unified received payments ledger (payout records + any paid/confirmed bookings without a payout row yet)
    const payoutByBookingId = new Map(payouts.map((p) => [p.bookingId, p]));
    const receivedPayments: Array<{
      id: string;
      bookingId: string;
      bookingCode: string;
      listingTitle: string;
      renterName: string;
      grossAmount: number;
      platformFee: number;
      netAmount: number;
      totalPaidByRenter: number;
      depositAmount: number;
      method: string;
      referenceId: string;
      status: string;
      paidAt: string;
    }> = [];

    for (const p of payouts) {
      receivedPayments.push({
        id: p.id,
        bookingId: p.bookingId,
        bookingCode: p.booking?.bookingCode || p.bookingId,
        listingTitle: p.booking?.listing?.title || "Equipment Rental",
        renterName: p.booking?.renter?.name || "Verified Renter",
        grossAmount: p.grossAmount,
        platformFee: p.platformFee,
        netAmount: p.netAmount,
        totalPaidByRenter: p.booking?.totalAmount ?? p.grossAmount,
        depositAmount: p.booking?.depositAmount ?? 0,
        method: p.booking?.payment?.method || p.payoutMethod || "Dummy Instant",
        referenceId:
          p.referenceId || p.booking?.payment?.transactionId || "AUTO-SETTLED",
        status: p.status,
        paidAt: (p.paidAt || p.createdAt).toISOString(),
      });
    }

    for (const b of bookings) {
      const isPaid =
        b.payment?.status === "COMPLETED" ||
        ["CONFIRMED", "ACTIVE", "COMPLETED"].includes(b.status);
      if (!isPaid || payoutByBookingId.has(b.id)) continue;

      const grossAmount = b.rentalAmount;
      const platformFee = Math.round(grossAmount * 0.05);
      const netAmount = Math.max(0, grossAmount - platformFee);
      receivedPayments.push({
        id: b.payment?.id || `pay-${b.id}`,
        bookingId: b.id,
        bookingCode: b.bookingCode || b.id,
        listingTitle: b.listing?.title || "Equipment Rental",
        renterName: b.renter?.name || "Verified Renter",
        grossAmount,
        platformFee,
        netAmount,
        totalPaidByRenter: b.totalAmount,
        depositAmount: b.depositAmount,
        method: b.payment?.method || "Dummy Instant",
        referenceId: b.payment?.transactionId || `TXN-${b.bookingCode}`,
        status: "PAID",
        paidAt: (b.payment?.capturedAt || b.createdAt).toISOString(),
      });
    }

    receivedPayments.sort(
      (a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime()
    );

    const accountBalance = receivedPayments.reduce(
      (sum, item) => sum + item.netAmount,
      0
    );
    const totalPaymentsReceived = receivedPayments.reduce(
      (sum, item) => sum + item.grossAmount,
      0
    );
    const totalPlatformFees = receivedPayments.reduce(
      (sum, item) => sum + item.platformFee,
      0
    );
    const totalDepositsHeld = bookings
      .filter((b) => b.depositStatus === "HELD")
      .reduce((sum, b) => sum + b.depositAmount, 0);
    const totalEarnings = totalPaymentsReceived;
    const avgRating =
      listings.length > 0
        ? Number(
            (
              listings.reduce((acc, l) => acc + l.rating, 0) / listings.length
            ).toFixed(1)
          )
        : 4.8;

    return NextResponse.json({
      analytics: {
        activeListings: listings.filter((l) => l.isAvailable).length,
        totalListings: listings.length,
        totalRentals: bookings.length,
        pendingRequests: bookings.filter((b) => b.status === "PENDING").length,
        activeHandovers: activeBookings.length,
        completedRentals: completedBookings.length,
        totalEarnings,
        accountBalance,
        totalPaymentsReceived,
        totalPlatformFees,
        totalDepositsHeld,
        paidBookingsCount: receivedPayments.length,
        avgRating,
        activeBidsCount: bids.filter((b) =>
          ["PENDING", "COUNTERED"].includes(b.status)
        ).length,
      },
      receivedPayments,
      bids,
      listings: listings.map((l) => ({
        ...l,
        createdAt: l.createdAt.toISOString(),
        availabilityBlocks: l.availabilityBlocks.map((b) => ({
          ...b,
          startDate: b.startDate.toISOString(),
          endDate: b.endDate.toISOString(),
        })),
      })),
      bookings: bookings.map((b) => ({
        ...b,
        startDate: b.startDate.toISOString(),
        endDate: b.endDate.toISOString(),
        createdAt: b.createdAt.toISOString(),
        handoverAt: b.handoverAt?.toISOString() || null,
        returnedAt: b.returnedAt?.toISOString() || null,
      })),
      payouts: payouts.map((p) => ({
        ...p,
        createdAt: p.createdAt.toISOString(),
        paidAt: p.paidAt?.toISOString() || null,
      })),
      reviews: reviews.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/owner error:", error);
    return NextResponse.json(
      { error: "Failed to load owner studio data" },
      { status: 500 }
    );
  }
}

