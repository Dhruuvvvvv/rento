import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";

export async function GET() {
  try {
    const [
      users,
      listings,
      bookings,
      reports,
      disputes,
      reviews,
      payouts,
      adminLogs,
    ] = await Promise.all([
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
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
      }),
      prisma.booking.findMany({
        include: {
          listing: { select: { id: true, title: true, pricePerDay: true } },
          renter: { select: { id: true, name: true, email: true } },
          payment: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.report.findMany({
        include: {
          reporter: { select: { id: true, name: true, email: true } },
          listing: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.dispute.findMany({
        include: {
          initiator: { select: { id: true, name: true, email: true } },
          booking: {
            include: { listing: { select: { id: true, title: true } } },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.review.findMany({
        include: {
          reviewer: { select: { id: true, name: true } },
          listing: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.ownerPayout.findMany({
        include: {
          owner: { select: { id: true, name: true, email: true } },
          booking: { select: { id: true, bookingCode: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.adminActivityLog.findMany({
        include: {
          admin: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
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
        totalUsers: users.length,
        totalOwners: users.filter((u) => u.role === "OWNER").length,
        totalRenters: users.filter((u) => u.role === "RENTER").length,
        activeListings: listings.filter(
          (l) => l.status === "ACTIVE" && l.isAvailable
        ).length,
        totalListings: listings.length,
        totalBookings: bookings.length,
        activeBookings: bookings.filter((b) =>
          ["PENDING", "APPROVED", "CONFIRMED", "ACTIVE"].includes(b.status)
        ).length,
        grossBookingVolume,
        platformRevenue,
        escrowHeld,
        openReports: reports.filter((r) => r.status === "OPEN").length,
        openDisputes: disputes.filter((d) => d.status === "OPEN").length,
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
    const session = await getSessionFromCookies();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Admin privileges required" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { action, targetId, payload } = body;
    const effectiveStatus = body.status ?? payload?.status;
    const effectiveRole = body.role ?? payload?.role;
    const effectiveAdminNotes =
      body.resolution ?? body.adminNotes ?? payload?.adminNotes;

    let logDetails = "";

    if (action === "VERIFY_USER") {
      await prisma.user.update({
        where: { id: targetId },
        data: { verificationStatus: "VERIFIED", emailVerified: true },
      });
      logDetails = `Verified KYC & identity for user ${targetId}`;
    } else if (action === "TOGGLE_SUSPEND_USER") {
      const user = await prisma.user.findUnique({ where: { id: targetId } });
      const nextState = !user?.isSuspended;
      await prisma.user.update({
        where: { id: targetId },
        data: { isSuspended: nextState },
      });
      logDetails = `${nextState ? "Suspended" : "Reinstated"} user ${targetId}`;
    } else if (action === "CHANGE_USER_ROLE") {
      await prisma.user.update({
        where: { id: targetId },
        data: { role: effectiveRole },
      });
      logDetails = `Updated user ${targetId} role to ${effectiveRole}`;
    } else if (action === "MODERATE_LISTING") {
      await prisma.listing.update({
        where: { id: targetId },
        data: {
          status: effectiveStatus,
          isAvailable: effectiveStatus === "ACTIVE",
        },
      });
      logDetails = `Moderated listing ${targetId} -> ${effectiveStatus}`;
    } else if (action === "RESOLVE_REPORT") {
      await prisma.report.update({
        where: { id: targetId },
        data: {
          status: effectiveStatus || "RESOLVED",
          adminNotes:
            effectiveAdminNotes || "Reviewed and resolved by moderation team.",
          resolvedAt: new Date(),
        },
      });
      logDetails = `Resolved report ${targetId} (${effectiveStatus || "RESOLVED"})`;
    } else if (action === "RESOLVE_DISPUTE") {
      const dispute = await prisma.dispute.update({
        where: { id: targetId },
        data: {
          status: "RESOLVED",
          resolutionNotes:
            payload.resolutionNotes ||
            "Settled by Rento Escrow Arbitration.",
          resolvedAmount: Number(payload.resolvedAmount || 0),
          resolvedAt: new Date(),
        },
      });
      await prisma.booking.update({
        where: { id: dispute.bookingId },
        data: {
          status: "COMPLETED",
          depositStatus:
            Number(payload.resolvedAmount || 0) > 0
              ? "PARTIALLY_DEDUCTED"
              : "REFUNDED",
        },
      });
      logDetails = `Resolved dispute ${targetId} on booking ${dispute.bookingId}`;
    } else if (action === "MODERATE_REVIEW") {
      await prisma.review.update({
        where: { id: targetId },
        data: {
          isApproved: Boolean(payload.isApproved),
          isFlagged: Boolean(payload.isFlagged),
        },
      });
      logDetails = `Updated review ${targetId} visibility (approved=${payload.isApproved})`;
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

