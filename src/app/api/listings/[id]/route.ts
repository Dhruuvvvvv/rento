import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getActiveSession } from "@/lib/session";
import { isSafeImageUrl } from "@/lib/image-validation";
import { hasDateConflict } from "@/lib/pricing";

const updateListingSchema = z.object({
  title: z.string().min(5).max(160).optional(),
  description: z.string().min(10).max(3000).optional(),
  category: z.string().min(1).max(80).optional(),
  condition: z.enum(["NEW", "LIKE_NEW", "GOOD", "FAIR"]).optional(),
  status: z.enum(["ACTIVE", "PAUSED", "PENDING_REVIEW", "REJECTED"]).optional(),
  cancellationPolicy: z.enum(["FLEXIBLE", "MODERATE", "STRICT"]).optional(),
  pricePerDay: z.number().positive().max(500000).optional(),
  allowBidding: z.boolean().optional(),
  minBidDailyRate: z.number().int().positive().max(500000).nullable().optional(),
  securityDeposit: z.number().min(0).max(2000000).optional(),
  deposit: z.number().min(0).max(2000000).optional(),
  location: z.string().min(2).max(160).optional(),
  city: z.string().min(2).max(80).optional(),
  images: z
    .array(
      z
        .string()
        .min(1)
        .max(1000)
        .refine(isSafeImageUrl, "Image URL must be a valid https:// or /uploads/ path")
    )
    .min(1)
    .max(12)
    .optional(),
  rentalRules: z.array(z.string().max(300)).max(20).optional(),
  includedItems: z.array(z.string().max(200)).max(30).optional(),
  isAvailable: z.boolean().optional(),
  featured: z.boolean().optional(),
  addBlock: z
    .object({
      startDate: z.string().min(1),
      endDate: z.string().min(1),
      reason: z.string().max(100).optional(),
    })
    .optional(),
  blockDates: z
    .object({
      startDate: z.string().min(1),
      endDate: z.string().min(1),
      reason: z.string().max(100).optional(),
    })
    .optional(),
  removeBlockId: z.string().min(1).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    const listing = await prisma.listing.findUnique({
      where: { id },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            role: true,
            rating: true,
            totalReviews: true,
            verificationStatus: true,
            avatarUrl: true,
            bio: true,
            city: true,
            createdAt: true,
            profile: {
              select: {
                state: true,
                responseRate: true,
                responseTimeMinutes: true,
              },
            },
          },
        },
        availabilityBlocks: {
          orderBy: { startDate: "asc" },
        },
        reviews: {
          where: { isApproved: true },
          include: {
            reviewer: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
                verificationStatus: true,
                city: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        },
      },
    });

    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    // Increment view counter non-blockingly
    prisma.listing
      .update({
        where: { id },
        data: { viewsCount: { increment: 1 } },
      })
      .catch(() => {});

    const relatedListings = await prisma.listing.findMany({
      where: {
        category: listing.category,
        id: { not: listing.id },
        status: "ACTIVE",
      },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            rating: true,
            totalReviews: true,
            verificationStatus: true,
            avatarUrl: true,
          },
        },
      },
      take: 4,
    });

    return NextResponse.json(
      {
        listing: {
          ...listing,
          latitude: listing.latitude ?? 30.7046,
          longitude: listing.longitude ?? 76.7179,
          createdAt: listing.createdAt.toISOString(),
          owner: listing.owner
            ? {
                ...listing.owner,
                createdAt: listing.owner.createdAt.toISOString(),
              }
            : undefined,
          availabilityBlocks: listing.availabilityBlocks.map((b) => ({
            ...b,
            startDate: b.startDate.toISOString(),
            endDate: b.endDate.toISOString(),
          })),
        },
        reviews: listing.reviews.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
        })),
        relatedListings: relatedListings.map((r) => ({
          ...r,
          latitude: r.latitude ?? 30.7046,
          longitude: r.longitude ?? 76.7179,
          createdAt: r.createdAt.toISOString(),
        })),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/listings/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to load listing details" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized: Please sign in." },
        { status: 401 }
      );
    }

    const existing = await prisma.listing.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    if (session.role !== "ADMIN" && existing.ownerId !== session.id) {
      return NextResponse.json(
        { error: "Forbidden: You do not own this listing" },
        { status: 403 }
      );
    }

    const rawBody = await request.json();
    const parsed = updateListingSchema.safeParse({
      ...rawBody,
      ...(rawBody.pricePerDay !== undefined
        ? { pricePerDay: Number(rawBody.pricePerDay) }
        : {}),
      ...(rawBody.securityDeposit !== undefined
        ? { securityDeposit: Number(rawBody.securityDeposit) }
        : {}),
      ...(rawBody.deposit !== undefined
        ? { deposit: Number(rawBody.deposit) }
        : {}),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid listing update" },
        { status: 400 }
      );
    }

    const body = parsed.data;

    // Handle adding a custom availability block (maintenance / personal use)
    const blockPayload = body.addBlock || body.blockDates;
    if (blockPayload) {
      const start = new Date(blockPayload.startDate);
      const end = new Date(blockPayload.endDate);
      if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
        return NextResponse.json(
          { error: "Invalid block date range." },
          { status: 400 }
        );
      }
      const activeBookings = await prisma.booking.findMany({
        where: {
          listingId: id,
          status: { in: ["APPROVED", "CONFIRMED", "ACTIVE"] },
        },
        select: { startDate: true, endDate: true },
      });
      if (hasDateConflict(start, end, activeBookings)) {
        return NextResponse.json(
          { error: "Cannot block dates that overlap an existing confirmed or active booking." },
          { status: 409 }
        );
      }
      const block = await prisma.availabilityBlock.create({
        data: {
          listingId: id,
          startDate: start,
          endDate: end,
          reason: blockPayload.reason || "OWNER_BLOCKED",
        },
      });
      return NextResponse.json({
        block: {
          ...block,
          startDate: block.startDate.toISOString(),
          endDate: block.endDate.toISOString(),
        },
      });
    }

    if (body.removeBlockId) {
      await prisma.availabilityBlock.deleteMany({
        where: { id: body.removeBlockId, listingId: id },
      });
      return NextResponse.json({ success: true });
    }

    const nextDeposit = body.securityDeposit ?? body.deposit;
    const isAdmin = session.role === "ADMIN";

    const updated = await prisma.listing.update({
      where: { id },
      data: {
        ...(body.title ? { title: body.title.trim() } : {}),
        ...(body.description ? { description: body.description.trim() } : {}),
        ...(body.category ? { category: body.category } : {}),
        ...(body.condition ? { condition: body.condition } : {}),
        ...(body.status && (isAdmin || body.status === "ACTIVE" || body.status === "PAUSED")
          ? { status: body.status }
          : {}),
        ...(body.cancellationPolicy
          ? { cancellationPolicy: body.cancellationPolicy }
          : {}),
        ...(body.pricePerDay !== undefined
          ? { pricePerDay: Math.round(body.pricePerDay) }
          : {}),
        ...(typeof body.allowBidding === "boolean"
          ? { allowBidding: body.allowBidding }
          : {}),
        ...(body.minBidDailyRate !== undefined
          ? {
              minBidDailyRate:
                body.minBidDailyRate === null
                  ? null
                  : Math.round(body.minBidDailyRate),
            }
          : {}),
        ...(nextDeposit !== undefined
          ? { securityDeposit: Math.round(nextDeposit) }
          : {}),
        ...(body.location ? { location: body.location.trim() } : {}),
        ...(body.city ? { city: body.city.trim() } : {}),
        ...(body.images ? { images: body.images } : {}),
        ...(body.rentalRules ? { rentalRules: body.rentalRules } : {}),
        ...(body.includedItems ? { includedItems: body.includedItems } : {}),
        ...(typeof body.isAvailable === "boolean"
          ? { isAvailable: body.isAvailable }
          : {}),
        ...(isAdmin && typeof body.featured === "boolean"
          ? { featured: body.featured }
          : {}),
      },
    });

    return NextResponse.json({
      listing: {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("PATCH /api/listings/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update listing" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized: Please sign in." },
        { status: 401 }
      );
    }

    const existing = await prisma.listing.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    if (session.role !== "ADMIN" && existing.ownerId !== session.id) {
      return NextResponse.json(
        { error: "Forbidden: You cannot delete this listing" },
        { status: 403 }
      );
    }

    await prisma.listing.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/listings/[id] error:", error);
    return NextResponse.json(
      { error: "Cannot delete listing with active bookings; pause it instead." },
      { status: 400 }
    );
  }
}
