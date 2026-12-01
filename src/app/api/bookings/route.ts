import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";
import {
  calculateBookingBreakdown,
  hasDateConflict,
} from "@/lib/pricing";
import { generateBookingId } from "@/lib/utils";
import { getListingById } from "@/lib/mock-data";

const createBookingSchema = z.object({
  listingId: z.string().min(1, "Listing ID is required"),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
  renterNotes: z.string().max(500).optional(),
  instantConfirm: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json({ bookings: [] }, { status: 200 });
    }
    const { searchParams } = new URL(request.url);
    const roleView = searchParams.get("view") || "renter"; // renter | owner | admin
    const userId =
      session.role === "ADMIN" && searchParams.get("userId")
        ? searchParams.get("userId")!
        : session.id;

    const whereClause =
      roleView === "admin" && session?.role === "ADMIN"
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
    return NextResponse.json({ bookings: [] }, { status: 200 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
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

    const { listingId, startDate, endDate, renterNotes, instantConfirm } =
      parsed.data;
    const renterId = session.id;

    // Transactional booking creation to prevent race conditions & date conflicts
    const result = await prisma.$transaction(async (tx) => {
      let listing = await tx.listing.findUnique({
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
        const mockFallback = getListingById(listingId);
        if (!mockFallback) {
          throw new Error("LISTING_NOT_FOUND");
        }
        listing = await tx.listing.create({
          data: {
            id: mockFallback.id,
            ownerId: mockFallback.ownerId,
            title: mockFallback.title,
            description: mockFallback.description,
            category: mockFallback.category,
            condition: mockFallback.condition,
            pricePerDay: mockFallback.pricePerDay,
            securityDeposit: mockFallback.securityDeposit,
            location: mockFallback.location,
            city: mockFallback.city || "Chandigarh",
            latitude: mockFallback.latitude,
            longitude: mockFallback.longitude,
            images: mockFallback.images,
            isAvailable: true,
          },
          include: {
            availabilityBlocks: true,
            bookings: true,
          },
        });
      }

      if (!listing.isAvailable || listing.status !== "ACTIVE") {
        throw new Error("LISTING_UNAVAILABLE");
      }

      if (listing.ownerId === renterId) {
        throw new Error("SELF_BOOKING");
      }

      // Check date conflicts against both AvailabilityBlock and active Bookings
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

      const bookingCode = generateBookingId();
      const initialStatus = instantConfirm ? "CONFIRMED" : "PENDING";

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
          status: initialStatus,
          depositStatus: instantConfirm ? "HELD" : "PENDING",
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
    });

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
      return NextResponse.json(
        { error: "Listing not found." },
        { status: 404 }
      );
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
    console.error("POST /api/bookings error:", error);
    return NextResponse.json(
      { error: "Could not create booking. Please check your dates and try again." },
      { status: 500 }
    );
  }
}

