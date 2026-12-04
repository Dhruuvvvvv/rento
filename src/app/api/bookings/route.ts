import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { getActiveSession } from "@/lib/session";
import {
  calculateBookingBreakdown,
  hasDateConflict,
  normalizeUtcDate,
} from "@/lib/pricing";
import { generateBookingId } from "@/lib/utils";

const createBookingSchema = z.object({
  listingId: z.string().min(1, "Listing ID is required").max(100),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
  renterNotes: z.string().max(500).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized", bookings: [] },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const roleView = searchParams.get("view") || "renter"; // renter | owner | admin
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 50)));
    const userId =
      session.role === "ADMIN" && searchParams.get("userId")
        ? searchParams.get("userId")!
        : session.id;

    const whereClause =
      roleView === "admin" && session.role === "ADMIN"
        ? {}
        : roleView === "owner"
        ? { listing: { ownerId: userId } }
        : { renterId: userId };

    const bookings = await prisma.booking.findMany({
      where: whereClause,
      include: {
        listing: {
          include: {
            owner: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                avatarUrl: true,
                verificationStatus: true,
                city: true,
              },
            },
          },
        },
        renter: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatarUrl: true,
            verificationStatus: true,
            rating: true,
          },
        },
        payment: true,
        refunds: true,
        review: true,
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return NextResponse.json({
      bookings: bookings.map((b) => ({
        ...b,
        startDate: b.startDate.toISOString(),
        endDate: b.endDate.toISOString(),
        createdAt: b.createdAt.toISOString(),
        updatedAt: b.updatedAt.toISOString(),
        handoverAt: b.handoverAt?.toISOString() || null,
        returnedAt: b.returnedAt?.toISOString() || null,
        cancelledAt: b.cancelledAt?.toISOString() || null,
        listing: b.listing
          ? {
              ...b.listing,
              createdAt: b.listing.createdAt.toISOString(),
            }
          : undefined,
        payment: b.payment
          ? {
              ...b.payment,
              createdAt: b.payment.createdAt.toISOString(),
            }
          : null,
        refunds: b.refunds.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
          processedAt: r.processedAt?.toISOString() || null,
        })),
      })),
    });
  } catch (error) {
    console.error("GET /api/bookings error:", error);
    return NextResponse.json(
      { error: "Failed to load bookings", bookings: [] },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`create-booking:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many booking requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in to book equipment." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const parsed = createBookingSchema.safeParse({
      ...body,
      renterNotes: body.renterNotes ?? body.notes,
    });
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid booking parameters",
        },
        { status: 400 }
      );
    }

    const { listingId, startDate, endDate, renterNotes } = parsed.data;
    const renterId = session.id;

    // Prevent booking dates in the past
    const todayUtc = normalizeUtcDate(new Date());
    const startUtc = normalizeUtcDate(startDate);
    if (isNaN(startUtc.getTime()) || startUtc < todayUtc) {
      return NextResponse.json(
        { error: "Start date cannot be in the past." },
        { status: 400 }
      );
    }

    // Serializable transaction to prevent concurrent double-booking race conditions
    const result = await prisma.$transaction(
      async (tx) => {
        const listing = await tx.listing.findUnique({
          where: { id: listingId },
          include: {
            availabilityBlocks: true,
            bookings: {
              where: {
                status: { in: ["APPROVED", "CONFIRMED", "ACTIVE"] },
              },
            },
          },
        });

        if (!listing) {
          throw new Error("LISTING_NOT_FOUND");
        }

        if (!listing.isAvailable || listing.status !== "ACTIVE") {
          throw new Error("LISTING_UNAVAILABLE");
        }

        if (listing.ownerId === renterId) {
          throw new Error("SELF_BOOKING");
        }

        const allBlockedRanges = [
          ...listing.availabilityBlocks.map((b) => ({
            startDate: b.startDate,
            endDate: b.endDate,
          })),
          ...listing.bookings.map((b) => ({
            startDate: b.startDate,
            endDate: b.endDate,
          })),
        ];

        if (hasDateConflict(startDate, endDate, allBlockedRanges)) {
          throw new Error("DATE_CONFLICT");
        }

        // Server-side authoritative pricing calculation
        const breakdown = calculateBookingBreakdown(
          listing.pricePerDay,
          listing.securityDeposit,
          startDate,
          endDate
        );

        if (
          breakdown.daysCount < listing.minRentalDays ||
          breakdown.daysCount > listing.maxRentalDays
        ) {
          throw new Error(
            `RENTAL_DURATION:${listing.minRentalDays}:${listing.maxRentalDays}`
          );
        }

        const bookingCode = generateBookingId();

        // Always start in PENDING / deposit PENDING until payment is cryptographically verified
        const createdBooking = await tx.booking.create({
          data: {
            bookingCode,
            listingId: listing.id,
            renterId,
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            daysCount: breakdown.daysCount,
            rentalAmount: breakdown.rentalAmount,
            serviceFee: breakdown.serviceFee,
            depositAmount: breakdown.depositAmount,
            totalAmount: breakdown.totalAmount,
            status: "PENDING",
            depositStatus: "PENDING",
            renterNotes: renterNotes?.trim() || null,
          },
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
              },
            },
          },
        });

        await tx.bookingItem.create({
          data: {
            bookingId: createdBooking.id,
            listingId: listing.id,
            name: listing.title,
            quantity: 1,
            pricePerDay: listing.pricePerDay,
            days: breakdown.daysCount,
            subtotal: breakdown.rentalAmount,
          },
        });

        await tx.availabilityBlock.create({
          data: {
            listingId: listing.id,
            bookingId: createdBooking.id,
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            reason: "BOOKED",
          },
        });

        await tx.listing.update({
          where: { id: listing.id },
          data: { totalBookings: { increment: 1 } },
        });

        await tx.notification.create({
          data: {
            userId: listing.ownerId,
            title: `New Booking Request (${bookingCode})`,
            message: `Reservation request for "${listing.title}" (${breakdown.daysCount} days, ₹${breakdown.totalAmount.toLocaleString("en-IN")} total).`,
            type: "OWNER_REQUEST",
            link: "/owner",
          },
        });

        await tx.notification.create({
          data: {
            userId: renterId,
            title: `Booking ${bookingCode} Created`,
            message: `Your reservation for "${listing.title}" is recorded. Complete payment or track status in My Rentals.`,
            type: "BOOKING",
            link: "/rentals",
          },
        });

        return { booking: createdBooking, breakdown };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    return NextResponse.json(
      {
        booking: {
          ...result.booking,
          startDate: result.booking.startDate.toISOString(),
          endDate: result.booking.endDate.toISOString(),
          createdAt: result.booking.createdAt.toISOString(),
        },
        breakdown: result.breakdown,
      },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "LISTING_NOT_FOUND") {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }
    if (message === "LISTING_UNAVAILABLE") {
      return NextResponse.json(
        { error: "This item is currently paused or unavailable for rental." },
        { status: 400 }
      );
    }
    if (message === "SELF_BOOKING") {
      return NextResponse.json(
        { error: "You cannot rent your own equipment listing." },
        { status: 400 }
      );
    }
    if (message === "DATE_CONFLICT") {
      return NextResponse.json(
        {
          error:
            "Selected dates conflict with an existing reservation or blocked period. Please choose different dates.",
        },
        { status: 409 }
      );
    }
    if (message.startsWith("RENTAL_DURATION:")) {
      const [, minD, maxD] = message.split(":");
      return NextResponse.json(
        { error: `Rental duration must be between ${minD} and ${maxD} days.` },
        { status: 400 }
      );
    }
    console.error("POST /api/bookings error:", error);
    return NextResponse.json(
      { error: "Could not create booking. Please check your dates and try again." },
      { status: 500 }
    );
  }
}
