import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";

const createReportSchema = z.object({
  type: z.enum(["REPORT", "DISPUTE"]).default("REPORT"),
  listingId: z.string().optional(),
  targetUserId: z.string().optional(),
  bookingId: z.string().optional(),
  reason: z.string().min(3, "Reason is required"),
  details: z.string().min(10, "Please provide at least 10 characters of detail"),
  claimAmount: z.number().min(0).optional().default(0),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    const [reports, disputes] = await Promise.all([
      prisma.report.findMany({
        where: userId ? { reporterId: userId } : {},
        include: {
          reporter: { select: { id: true, name: true, email: true } },
          listing: { select: { id: true, title: true, location: true } },
          targetUser: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.dispute.findMany({
        where: userId ? { initiatorId: userId } : {},
        include: {
          initiator: { select: { id: true, name: true, email: true } },
          booking: {
            include: {
              listing: { select: { id: true, title: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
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
    return NextResponse.json({ reports: [], disputes: [] });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    const body = await request.json();

    const parsed = createReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid report" },
        { status: 400 }
      );
    }

    const userId = session?.id || body.reporterId || "user-3";
    const {
      type,
      listingId,
      targetUserId,
      bookingId,
      reason,
      details,
      claimAmount,
    } = parsed.data;

    if (type === "DISPUTE" && bookingId) {
      const dispute = await prisma.dispute.create({
        data: {
          bookingId,
          initiatorId: userId,
          reason: reason.trim(),
          description: details.trim(),
          claimAmount: claimAmount || 0,
        },
      });

      await prisma.booking.update({
        where: { id: bookingId },
        data: { status: "DISPUTED" },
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

    const report = await prisma.report.create({
      data: {
        reporterId: userId,
        listingId: listingId || null,
        targetUserId: targetUserId || null,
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

