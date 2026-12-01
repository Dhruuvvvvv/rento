import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";
import { listBidsForOwner } from "@/lib/bid-store";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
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
    const totalEarnings = bookings
      .filter((b) => ["CONFIRMED", "ACTIVE", "COMPLETED"].includes(b.status))
      .reduce((sum, b) => sum + b.rentalAmount, 0);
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
        avgRating,
        activeBidsCount: bids.filter((b) =>
          ["PENDING", "COUNTERED"].includes(b.status)
        ).length,
      },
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

