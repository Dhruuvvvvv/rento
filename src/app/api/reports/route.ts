import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { getActiveSession } from "@/lib/session";

const createReportSchema = z.object({
  type: z.enum(["REPORT", "DISPUTE"]).default("REPORT"),
  listingId: z.string().optional(),
  targetUserId: z.string().optional(),
  bookingId: z.string().optional(),
  reason: z.string().min(3, "Reason is required").max(200),
  details: z
    .string()
    .min(10, "Please provide at least 10 characters of detail")
    .max(2000),
  claimAmount: z.number().min(0).max(2000000).optional().default(0),
});

export async function GET() {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isAdmin = session.role === "ADMIN";

    const [reports, disputes] = await Promise.all([
      prisma.report.findMany({
        where: isAdmin ? {} : { reporterId: session.id },
        include: {
          reporter: { select: { id: true, name: true } },
          listing: { select: { id: true, title: true, location: true } },
          targetUser: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.dispute.findMany({
        where: isAdmin ? {} : { initiatorId: session.id },
        include: {
          initiator: { select: { id: true, name: true } },
          booking: {
            include: {
              listing: { select: { id: true, title: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);

    return NextResponse.json({
      reports: reports.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        resolvedAt: r.resolvedAt?.toISOString() || null,
      })),
      disputes: disputes.map((d) => ({
        ...d,
        createdAt: d.createdAt.toISOString(),
        resolvedAt: d.resolvedAt?.toISOString() || null,
      })),
    });
  } catch (error) {
    console.error("GET /api/reports error:", error);
    return NextResponse.json(
      { error: "Failed to load reports", reports: [], disputes: [] },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json(
        { error: "Please sign in to submit a report or dispute." },
        { status: 401 }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`report:${session.id}:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many submissions. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = createReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid report" },
        { status: 400 }
      );
    }

    const userId = session.id;
    const {
      type,
      listingId,
      targetUserId,
      bookingId,
      reason,
      details,
      claimAmount,
    } = parsed.data;

    if (type === "DISPUTE") {
      if (!bookingId) {
        return NextResponse.json(
          { error: "bookingId is required to open a dispute." },
          { status: 400 }
        );
      }

      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: { listing: true },
      });
      if (!booking) {
        return NextResponse.json({ error: "Booking not found." }, { status: 404 });
      }
      if (
        session.role !== "ADMIN" &&
        booking.renterId !== userId &&
        booking.listing.ownerId !== userId
      ) {
        return NextResponse.json(
          { error: "Forbidden: You can only open disputes on your own bookings." },
          { status: 403 }
        );
      }

      if (["CANCELLED", "REJECTED"].includes(booking.status)) {
        return NextResponse.json(
          { error: "Cannot open a dispute on a cancelled or rejected booking." },
          { status: 400 }
        );
      }

      const existingOpenDispute = await prisma.dispute.findFirst({
        where: {
          bookingId: booking.id,
          status: { in: ["OPEN", "UNDER_REVIEW"] },
        },
        select: { id: true },
      });
      if (existingOpenDispute) {
        return NextResponse.json(
          { error: "An active dispute is already open for this booking." },
          { status: 409 }
        );
      }

      const dispute = await prisma.$transaction(async (tx) => {
        const created = await tx.dispute.create({
          data: {
            bookingId: booking.id,
            initiatorId: userId,
            reason: reason.trim(),
            description: details.trim(),
            claimAmount: Math.min(claimAmount || 0, booking.totalAmount),
          },
        });

        await tx.booking.update({
          where: { id: booking.id },
          data: { status: "DISPUTED" },
        });

        return created;
      });

      return NextResponse.json(
        {
          dispute: {
            ...dispute,
            createdAt: dispute.createdAt.toISOString(),
          },
        },
        { status: 201 }
      );
    }

    let validListingId: string | null = null;
    if (listingId) {
      const exists = await prisma.listing.findUnique({
        where: { id: listingId },
        select: { id: true },
      });
      if (!exists) {
        return NextResponse.json({ error: "Listing not found." }, { status: 404 });
      }
      validListingId = exists.id;
    }

    let validTargetUserId: string | null = null;
    if (targetUserId) {
      const exists = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true },
      });
      if (!exists) {
        return NextResponse.json({ error: "Target user not found." }, { status: 404 });
      }
      validTargetUserId = exists.id;
    }

    const report = await prisma.report.create({
      data: {
        reporterId: userId,
        listingId: validListingId,
        targetUserId: validTargetUserId,
        reason: reason.trim(),
        details: details.trim(),
      },
    });

    return NextResponse.json(
      {
        report: {
          ...report,
          createdAt: report.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/reports error:", error);
    return NextResponse.json(
      { error: "Failed to submit report" },
      { status: 500 }
    );
  }
}
