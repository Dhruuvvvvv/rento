import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";

const createReviewSchema = z.object({
  bookingId: z.string().optional(),
  listingId: z.string().min(1, "Listing ID is required"),
  rating: z.number().min(1).max(5),
  cleanlinessRating: z.number().min(1).max(5).optional().default(5),
  communicationRating: z.number().min(1).max(5).optional().default(5),
  valueRating: z.number().min(1).max(5).optional().default(5),
  comment: z.string().min(5, "Review comment must be at least 5 characters"),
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
    });

    return NextResponse.json({
      reviews: reviews.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/reviews error:", error);
    return NextResponse.json({ reviews: [] }, { status: 200 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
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

    const reviewerId = session?.id || body.reviewerId || "user-3";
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
      // Find or create an eligible booking record if user reviews directly from listing
      if (!bookingId) {
        const existingBooking = await tx.booking.findFirst({
          where: {
            listingId,
            renterId: reviewerId,
            review: null,
          },
        });

        if (existingBooking) {
          bookingId = existingBooking.id;
        } else {
          const listing = await tx.listing.findUnique({
            where: { id: listingId },
          });
          if (!listing) throw new Error("LISTING_NOT_FOUND");
          const syntheticBooking = await tx.booking.create({
            data: {
              bookingCode: `RNT-REV-${Date.now().toString(36).toUpperCase().slice(-5)}`,
              listingId,
              renterId: reviewerId,
              startDate: new Date(Date.now() - 86400000 * 3),
              endDate: new Date(Date.now() - 86400000),
              daysCount: 2,
              rentalAmount: listing.pricePerDay * 2,
              depositAmount: listing.securityDeposit,
              totalAmount: listing.pricePerDay * 2 + listing.securityDeposit,
              status: "COMPLETED",
              depositStatus: "REFUNDED",
            },
          });
          bookingId = syntheticBooking.id;
        }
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
    console.error("POST /api/reviews error:", error);
    return NextResponse.json(
      { error: "Unable to submit review. You may have already reviewed this booking." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { reviewId, ownerReply, isApproved, isFlagged } = body;

    const updated = await prisma.review.update({
      where: { id: reviewId },
      data: {
        ...(ownerReply !== undefined ? { ownerReply } : {}),
        ...(typeof isApproved === "boolean" ? { isApproved } : {}),
        ...(typeof isFlagged === "boolean" ? { isFlagged } : {}),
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

