import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";
import { getListingById, getReviewsByListing, mockListings } from "@/lib/mock-data";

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
          include: { profile: true },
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
        },
      },
    });

    if (!listing) {
      const fallback = getListingById(id);
      if (!fallback) {
        return NextResponse.json({ error: "Listing not found" }, { status: 404 });
      }
      const fallbackReviews = getReviewsByListing(id);
      const related = mockListings
        .filter((l) => l.category === fallback.category && l.id !== fallback.id)
        .slice(0, 4);
      return NextResponse.json({
        listing: fallback,
        reviews: fallbackReviews,
        relatedListings: related,
      });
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

    return NextResponse.json({
      listing: {
        ...listing,
        latitude: listing.latitude ?? 30.7046,
        longitude: listing.longitude ?? 76.7179,
        createdAt: listing.createdAt.toISOString(),
        owner: listing.owner
          ? {
              id: listing.owner.id,
              name: listing.owner.name,
              email: listing.owner.email,
              phone: listing.owner.phone,
              role: listing.owner.role,
              rating: listing.owner.rating,
              totalReviews: listing.owner.totalReviews,
              verificationStatus: listing.owner.verificationStatus,
              avatarUrl: listing.owner.avatarUrl,
              bio: listing.owner.bio,
              city: listing.owner.city,
              createdAt: listing.owner.createdAt.toISOString(),
              profile: listing.owner.profile,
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
    });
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
    const session = await getSessionFromCookies();
    const body = await request.json();

    const existing = await prisma.listing.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    if (
      session &&
      session.role !== "ADMIN" &&
      existing.ownerId !== session.id
    ) {
      return NextResponse.json(
        { error: "Forbidden: You do not own this listing" },
        { status: 403 }
      );
    }

    // Handle adding a custom availability block (maintenance / personal use)
    const blockPayload = body.addBlock || body.blockDates;
    if (blockPayload) {
      const { startDate, endDate, reason } = blockPayload;
      const block = await prisma.availabilityBlock.create({
        data: {
          listingId: id,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          reason: reason || "OWNER_BLOCKED",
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
      await prisma.availabilityBlock.delete({
        where: { id: body.removeBlockId },
      });
      return NextResponse.json({ success: true });
    }

    const nextDeposit = body.securityDeposit ?? body.deposit;

    const updated = await prisma.listing.update({
      where: { id },
      data: {
        ...(body.title ? { title: String(body.title).trim() } : {}),
        ...(body.description
          ? { description: String(body.description).trim() }
          : {}),
        ...(body.category ? { category: String(body.category) } : {}),
        ...(body.condition ? { condition: body.condition } : {}),
        ...(body.status ? { status: body.status } : {}),
        ...(body.cancellationPolicy
          ? { cancellationPolicy: body.cancellationPolicy }
          : {}),
        ...(body.pricePerDay !== undefined
          ? { pricePerDay: Number(body.pricePerDay) }
          : {}),
        ...(nextDeposit !== undefined
          ? { securityDeposit: Number(nextDeposit) }
          : {}),
        ...(body.location ? { location: String(body.location).trim() } : {}),
        ...(body.city ? { city: String(body.city).trim() } : {}),
        ...(Array.isArray(body.images) && body.images.length > 0
          ? { images: body.images }
          : {}),
        ...(Array.isArray(body.rentalRules)
          ? { rentalRules: body.rentalRules }
          : {}),
        ...(Array.isArray(body.includedItems)
          ? { includedItems: body.includedItems }
          : {}),
        ...(typeof body.isAvailable === "boolean"
          ? { isAvailable: body.isAvailable }
          : {}),
        ...(typeof body.featured === "boolean"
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
    const session = await getSessionFromCookies();

    const existing = await prisma.listing.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    if (
      session &&
      session.role !== "ADMIN" &&
      existing.ownerId !== session.id
    ) {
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

