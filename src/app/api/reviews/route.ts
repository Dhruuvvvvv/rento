import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { getActiveSession } from "@/lib/session";

const createReviewSchema = z.object({
  bookingId: z.string().optional(),
  listingId: z.string().min(1, "Listing ID is required"),
  rating: z.number().min(1).max(5),
  cleanlinessRating: z.number().min(1).max(5).optional().default(5),
  communicationRating: z.number().min(1).max(5).optional().default(5),
  valueRating: z.number().min(1).max(5).optional().default(5),
  comment: z
    .string()
    .min(5, "Review comment must be at least 5 characters")
    .max(2000),
});

const patchReviewSchema = z.object({
  reviewId: z.string().min(1),
  ownerReply: z.string().max(1000).optional(),
  isApproved: z.boolean().optional(),
  isFlagged: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const listingId = searchParams.get("listingId");
    const reviewerId = searchParams.get("reviewerId");

    const reviews = await prisma.review.findMany({
      where: {
        ...(listingId ? { listingId } : {}),
        ...(reviewerId ? { reviewerId } : {}),
        isApproved: true,
      },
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
        listing: {
          select: {
            id: true,
            title: true,
            images: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json(
      {
        reviews: reviews.map((r) => ({
          ...r,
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
    console.error("GET /api/reviews error:", error);
    return NextResponse.json(
      { error: "Failed to load reviews", reviews: [] },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in to submit a review." },
        { status: 401 }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`review:${session.id}:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many review requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = createReviewSchema.safeParse({
      ...body,
      rating: Number(body.rating),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid review" },
        { status: 400 }
      );
    }

    const reviewerId = session.id;
    const {
      listingId,
      rating,
      cleanlinessRating,
      communicationRating,
      valueRating,
      comment,
    } = parsed.data;

    let bookingId = parsed.data.bookingId;

    const created = await prisma.$transaction(async (tx) => {
      // Require an actual unreviewed booking by this user for this listing
      if (bookingId) {
        const booking = await tx.booking.findUnique({
          where: { id: bookingId },
          include: { review: true },
        });
        if (
          !booking ||
          booking.renterId !== reviewerId ||
          booking.listingId !== listingId ||
          !["CONFIRMED", "ACTIVE", "COMPLETED"].includes(booking.status)
        ) {
          throw new Error("ELIGIBLE_BOOKING_REQUIRED");
        }
        if (booking.review) {
          throw new Error("ALREADY_REVIEWED");
        }
      } else {
        const existingBooking = await tx.booking.findFirst({
          where: {
            listingId,
            renterId: reviewerId,
            status: { in: ["CONFIRMED", "ACTIVE", "COMPLETED"] },
            review: null,
          },
          orderBy: { createdAt: "desc" },
        });
        if (!existingBooking) {
          throw new Error("ELIGIBLE_BOOKING_REQUIRED");
        }
        bookingId = existingBooking.id;
      }

      const review = await tx.review.create({
        data: {
          bookingId,
          listingId,
          reviewerId,
          rating,
          cleanlinessRating,
          communicationRating,
          valueRating,
          comment: comment.trim(),
        },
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
      });

      const agg = await tx.review.aggregate({
        where: { listingId, isApproved: true },
        _avg: { rating: true },
        _count: { id: true },
      });

      const listing = await tx.listing.update({
        where: { id: listingId },
        data: {
          rating: Number((agg._avg.rating || rating).toFixed(1)),
          totalReviews: agg._count.id,
        },
      });

      await tx.notification.create({
        data: {
          userId: listing.ownerId,
          title: `New ${rating}★ Review on ${listing.title}`,
          message: `"${comment.trim().slice(0, 100)}"`,
          type: "REVIEW",
          link: `/listing/${listing.id}`,
        },
      });

      return review;
    });

    return NextResponse.json(
      {
        review: {
          ...created,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "ELIGIBLE_BOOKING_REQUIRED") {
      return NextResponse.json(
        { error: "Only renters with a confirmed or completed booking for this item can submit a review." },
        { status: 403 }
      );
    }
    if (msg === "ALREADY_REVIEWED") {
      return NextResponse.json(
        { error: "You have already submitted a review for this booking." },
        { status: 409 }
      );
    }
    console.error("POST /api/reviews error:", error);
    return NextResponse.json(
      { error: "Unable to submit review." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = patchReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { reviewId, ownerReply, isApproved, isFlagged } = parsed.data;
    const review = await prisma.review.findUnique({
      where: { id: reviewId },
      include: { listing: { select: { ownerId: true } } },
    });

    if (!review) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    const isAdmin = session.role === "ADMIN";
    const isOwner = review.listing.ownerId === session.id;

    if (!isAdmin && !isOwner) {
      return NextResponse.json(
        { error: "Forbidden: You cannot modify this review." },
        { status: 403 }
      );
    }

    // Only admins can alter moderation flags; owners can only post replies
    const updated = await prisma.review.update({
      where: { id: reviewId },
      data: {
        ...(ownerReply !== undefined && (isOwner || isAdmin)
          ? { ownerReply: ownerReply.trim() }
          : {}),
        ...(isAdmin && typeof isApproved === "boolean" ? { isApproved } : {}),
        ...(isAdmin && typeof isFlagged === "boolean" ? { isFlagged } : {}),
      },
    });

    return NextResponse.json({ review: updated });
  } catch (error) {
    console.error("PATCH /api/reviews error:", error);
    return NextResponse.json(
      { error: "Failed to update review" },
      { status: 500 }
    );
  }
}
