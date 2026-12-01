import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";

const adminActionSchema = z.object({
  action: z.enum([
    "VERIFY_USER",
    "TOGGLE_SUSPEND_USER",
    "CHANGE_USER_ROLE",
    "MODERATE_LISTING",
    "RESOLVE_REPORT",
    "RESOLVE_DISPUTE",
    "MODERATE_REVIEW",
    "PROCESS_PAYOUT",
  ]),
  targetId: z.string().min(1, "targetId is required"),
  status: z.string().optional(),
  role: z.enum(["RENTER", "OWNER", "ADMIN"]).optional(),
  resolution: z.string().max(1000).optional(),
  adminNotes: z.string().max(1000).optional(),
  payload: z
    .object({
      status: z.string().optional(),
      role: z.enum(["RENTER", "OWNER", "ADMIN"]).optional(),
      adminNotes: z.string().max(1000).optional(),
      resolutionNotes: z.string().max(1000).optional(),
      resolvedAmount: z.number().min(0).optional(),
      isApproved: z.boolean().optional(),
      isFlagged: z.boolean().optional(),
      targetType: z.string().max(50).optional(),
    })
    .optional(),
});

async function requireAdminSession() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "ADMIN") return null;
  const adminUser = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, role: true, isSuspended: true },
  });
  if (!adminUser || adminUser.role !== "ADMIN" || adminUser.isSuspended) {
    return null;
  }
  return session;
}

export async function GET() {
  try {
    const session = await requireAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Forbidden: Admin privileges required" },
        { status: 403 }
      );
    }

    const [
      users,
      listings,
      bookings,
      reports,
      disputes,
      reviews,
      payouts,
      adminLogs,
      totalUsers,
      totalOwners,
      totalRenters,
      totalListings,
      activeListings,
      totalBookings,
      activeBookings,
      openReports,
      openDisputes,
    ] = await Promise.all([
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          rating: true,
          totalReviews: true,
          verificationStatus: true,
          emailVerified: true,
          isSuspended: true,
          avatarUrl: true,
          city: true,
          createdAt: true,
        },
      }),
      prisma.listing.findMany({
        include: {
          owner: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.booking.findMany({
        include: {
          listing: { select: { id: true, title: true, pricePerDay: true } },
          renter: { select: { id: true, name: true, email: true } },
          payment: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.report.findMany({
        include: {
          reporter: { select: { id: true, name: true, email: true } },
          listing: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.dispute.findMany({
        include: {
          initiator: { select: { id: true, name: true, email: true } },
          booking: {
            include: { listing: { select: { id: true, title: true } } },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.review.findMany({
        include: {
          reviewer: { select: { id: true, name: true } },
          listing: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.ownerPayout.findMany({
        include: {
          owner: { select: { id: true, name: true, email: true } },
          booking: { select: { id: true, bookingCode: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.adminActivityLog.findMany({
        include: {
          admin: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.user.count(),
      prisma.user.count({ where: { role: "OWNER" } }),
      prisma.user.count({ where: { role: "RENTER" } }),
      prisma.listing.count(),
      prisma.listing.count({ where: { status: "ACTIVE", isAvailable: true } }),
      prisma.booking.count(),
      prisma.booking.count({
        where: { status: { in: ["PENDING", "APPROVED", "CONFIRMED", "ACTIVE"] } },
      }),
      prisma.report.count({ where: { status: "OPEN" } }),
      prisma.dispute.count({ where: { status: "OPEN" } }),
    ]);

    const nonCancelledBookings = bookings.filter(
      (b) => !["CANCELLED", "REJECTED"].includes(b.status)
    );
    const grossBookingVolume = nonCancelledBookings.reduce(
      (sum, b) => sum + b.totalAmount,
      0
    );
    const platformRevenue = nonCancelledBookings.reduce(
      (sum, b) => sum + b.serviceFee + Math.round(b.rentalAmount * 0.08),
      0
    );
    const escrowHeld = bookings
      .filter((b) => b.depositStatus === "HELD")
      .reduce((sum, b) => sum + b.depositAmount, 0);

    return NextResponse.json({
      metrics: {
        totalUsers,
        totalOwners,
        totalRenters,
        activeListings,
        totalListings,
        totalBookings,
        activeBookings,
        grossBookingVolume,
        platformRevenue,
        escrowHeld,
        openReports,
        openDisputes,
      },
      users: users.map((u) => ({
        ...u,
        createdAt: u.createdAt.toISOString(),
      })),
      listings: listings.map((l) => ({
        ...l,
        createdAt: l.createdAt.toISOString(),
      })),
      bookings: bookings.map((b) => ({
        ...b,
        startDate: b.startDate.toISOString(),
        endDate: b.endDate.toISOString(),
        createdAt: b.createdAt.toISOString(),
      })),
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
      reviews: reviews.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
      payouts: payouts.map((p) => ({
        ...p,
        createdAt: p.createdAt.toISOString(),
        paidAt: p.paidAt?.toISOString() || null,
      })),
      adminLogs: adminLogs.map((a) => ({
        ...a,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/admin error:", error);
    return NextResponse.json(
      { error: "Failed to load admin telemetry" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Forbidden: Admin privileges required" },
        { status: 403 }
      );
    }

    const rawBody = await request.json();
    const parsed = adminActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid admin action" },
        { status: 400 }
      );
    }

    const { action, targetId, payload } = parsed.data;
    const effectiveStatus = parsed.data.status ?? payload?.status;
    const effectiveRole = parsed.data.role ?? payload?.role;
    const effectiveAdminNotes =
      parsed.data.resolution ?? parsed.data.adminNotes ?? payload?.adminNotes;

    let logDetails = "";

    if (action === "VERIFY_USER") {
      await prisma.user.update({
        where: { id: targetId },
        data: { verificationStatus: "VERIFIED", emailVerified: true },
      });
      logDetails = `Verified KYC & identity for user ${targetId}`;
    } else if (action === "TOGGLE_SUSPEND_USER") {
      const user = await prisma.user.findUnique({ where: { id: targetId } });
      if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
      const nextState = !user.isSuspended;
      await prisma.user.update({
        where: { id: targetId },
        data: { isSuspended: nextState },
      });
      logDetails = `${nextState ? "Suspended" : "Reinstated"} user ${targetId}`;
    } else if (action === "CHANGE_USER_ROLE") {
      if (!effectiveRole) {
        return NextResponse.json({ error: "role is required" }, { status: 400 });
      }
      await prisma.user.update({
        where: { id: targetId },
        data: { role: effectiveRole },
      });
      logDetails = `Updated user ${targetId} role to ${effectiveRole}`;
    } else if (action === "MODERATE_LISTING") {
      const validListingStatus =
        effectiveStatus === "ACTIVE" ||
        effectiveStatus === "PAUSED" ||
        effectiveStatus === "PENDING_REVIEW" ||
        effectiveStatus === "REJECTED"
          ? effectiveStatus
          : "PAUSED";
      await prisma.listing.update({
        where: { id: targetId },
        data: {
          status: validListingStatus,
          isAvailable: validListingStatus === "ACTIVE",
        },
      });
      logDetails = `Moderated listing ${targetId} -> ${validListingStatus}`;
    } else if (action === "RESOLVE_REPORT") {
      const validReportStatus =
        effectiveStatus === "RESOLVED" ||
        effectiveStatus === "DISMISSED" ||
        effectiveStatus === "UNDER_REVIEW"
          ? effectiveStatus
          : "RESOLVED";
      await prisma.report.update({
        where: { id: targetId },
        data: {
          status: validReportStatus,
          adminNotes:
            effectiveAdminNotes || "Reviewed and resolved by moderation team.",
          resolvedAt: new Date(),
        },
      });
      logDetails = `Resolved report ${targetId} (${validReportStatus})`;
    } else if (action === "RESOLVE_DISPUTE") {
      const resolvedAmount = Number(payload?.resolvedAmount || 0);
      const dispute = await prisma.dispute.update({
        where: { id: targetId },
        data: {
          status: "RESOLVED",
          resolutionNotes:
            payload?.resolutionNotes ||
            effectiveAdminNotes ||
            "Settled by Rento Escrow Arbitration.",
          resolvedAmount,
          resolvedAt: new Date(),
        },
      });
      await prisma.booking.update({
        where: { id: dispute.bookingId },
        data: {
          status: "COMPLETED",
          depositStatus:
            resolvedAmount > 0 ? "PARTIALLY_DEDUCTED" : "REFUNDED",
        },
      });
      logDetails = `Resolved dispute ${targetId} on booking ${dispute.bookingId}`;
    } else if (action === "MODERATE_REVIEW") {
      const isApproved = payload?.isApproved ?? false;
      const isFlagged = payload?.isFlagged ?? true;
      await prisma.review.update({
        where: { id: targetId },
        data: { isApproved, isFlagged },
      });
      logDetails = `Updated review ${targetId} visibility (approved=${isApproved})`;
    } else if (action === "PROCESS_PAYOUT") {
      await prisma.ownerPayout.update({
        where: { id: targetId },
        data: {
          status: "PAID",
          referenceId: `UTR${Date.now().toString().slice(-10)}`,
          paidAt: new Date(),
        },
      });
      logDetails = `Disbursed owner payout ${targetId}`;
    }

    const log = await prisma.adminActivityLog.create({
      data: {
        adminId: session.id,
        action,
        targetType: String(payload?.targetType || "ENTITY"),
        targetId: String(targetId),
        details: logDetails,
      },
      include: {
        admin: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({
      success: true,
      log: {
        ...log,
        createdAt: log.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("POST /api/admin error:", error);
    return NextResponse.json(
      { error: "Failed to execute admin action" },
      { status: 500 }
    );
  }
}

export { POST as PATCH };
