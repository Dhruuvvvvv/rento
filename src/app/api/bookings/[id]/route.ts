import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getActiveSession } from "@/lib/session";
import { calculateRefundBreakdown } from "@/lib/pricing";
import { getFallbackBookingById } from "@/lib/bid-store";

const SAFE_PARTICIPANT_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  avatarUrl: true,
  verificationStatus: true,
  rating: true,
  city: true,
} as const;

const patchBookingSchema = z.object({
  action: z
    .enum([
      "APPROVE",
      "REJECT",
      "START_RENTAL",
      "START_ACTIVE",
      "COMPLETE_RENTAL",
      "COMPLETE",
      "CANCEL",
    ])
    .default("CANCEL"),
  ownerNotes: z.string().max(500).optional(),
  reason: z.string().max(500).optional(),
  depositDeduction: z.number().min(0).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const booking = await prisma.booking.findFirst({
      where: {
        OR: [{ id }, { bookingCode: id }],
      },
      include: {
        listing: {
          include: {
            owner: { select: SAFE_PARTICIPANT_SELECT },
          },
        },
        renter: { select: SAFE_PARTICIPANT_SELECT },
        payment: true,
        refunds: true,
        review: true,
        items: true,
      },
    });

    if (!booking) {
      if (process.env.NODE_ENV !== "production") {
        const fallback = getFallbackBookingById(id);
        if (fallback) {
          const isFallbackParticipant =
            session.role === "ADMIN" ||
            fallback.renterId === session.id ||
            fallback.ownerId === session.id ||
            fallback.listing?.ownerId === session.id;
          if (!isFallbackParticipant) {
            return NextResponse.json(
              { error: "Forbidden: You do not have access to this booking." },
              { status: 403 }
            );
          }
          return NextResponse.json({ booking: fallback });
        }
      }
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const isParticipant =
      session.role === "ADMIN" ||
      booking.renterId === session.id ||
      booking.listing.ownerId === session.id;

    if (!isParticipant) {
      return NextResponse.json(
        { error: "Forbidden: You do not have access to this booking." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      booking: {
        ...booking,
        startDate: booking.startDate.toISOString(),
        endDate: booking.endDate.toISOString(),
        createdAt: booking.createdAt.toISOString(),
      },
    });
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      const { id } = await context.params;
      const fallback = getFallbackBookingById(id);
      if (fallback) {
        const isFallbackParticipant =
          session.role === "ADMIN" ||
          fallback.renterId === session.id ||
          fallback.ownerId === session.id ||
          fallback.listing?.ownerId === session.id;
        if (isFallbackParticipant) {
          return NextResponse.json({ booking: fallback });
        }
      }
    }
    console.error("GET /api/bookings/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to load booking" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const rawBody = await request.json();
    const parsed = patchBookingSchema.safeParse({
      ...rawBody,
      action: rawBody.action ? String(rawBody.action).toUpperCase() : "CANCEL",
      ...(rawBody.depositDeduction !== undefined
        ? { depositDeduction: Number(rawBody.depositDeduction) }
        : {}),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid booking update" },
        { status: 400 }
      );
    }

    const { action, ownerNotes, reason, depositDeduction } = parsed.data;

    const booking = await prisma.booking.findFirst({
      where: {
        OR: [{ id }, { bookingCode: id }],
      },
      include: {
        listing: true,
        payment: true,
      },
    });

    if (!booking) {
      if (process.env.NODE_ENV !== "production") {
        const fallback = getFallbackBookingById(id);
        if (fallback) {
          const isFallbackParticipant =
            session.role === "ADMIN" ||
            fallback.renterId === session.id ||
            fallback.ownerId === session.id ||
            fallback.listing?.ownerId === session.id;
          if (!isFallbackParticipant) {
            return NextResponse.json(
              { error: "Forbidden: You do not have permission to modify this booking." },
              { status: 403 }
            );
          }
          return NextResponse.json({ booking: fallback });
        }
      }
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const isAdmin = session.role === "ADMIN";
    const isOwner = booking.listing.ownerId === session.id;
    const isRenter = booking.renterId === session.id;

    if (!isAdmin && !isOwner && !isRenter) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to modify this booking." },
        { status: 403 }
      );
    }

    // Strict role-per-action authorization
    const ownerOnlyActions = [
      "APPROVE",
      "REJECT",
      "START_RENTAL",
      "START_ACTIVE",
      "COMPLETE_RENTAL",
      "COMPLETE",
    ];
    if (ownerOnlyActions.includes(action) && !isOwner && !isAdmin) {
      return NextResponse.json(
        { error: "Forbidden: Only the equipment owner or an admin can perform this action." },
        { status: 403 }
      );
    }

    // Strict state-machine validation
    const terminalStatuses = ["COMPLETED", "CANCELLED", "REJECTED"];
    if (terminalStatuses.includes(booking.status)) {
      return NextResponse.json(
        { error: `Booking is already ${booking.status} and cannot be modified.` },
        { status: 400 }
      );
    }

    if (action === "APPROVE" && !["PENDING", "APPROVED"].includes(booking.status)) {
      return NextResponse.json(
        { error: "Only pending bookings can be approved." },
        { status: 400 }
      );
    }
    if (action === "REJECT" && !["PENDING", "APPROVED", "CONFIRMED"].includes(booking.status)) {
      return NextResponse.json(
        { error: "Cannot reject a booking that is already active." },
        { status: 400 }
      );
    }
    if (
      (action === "START_RENTAL" || action === "START_ACTIVE") &&
      !["APPROVED", "CONFIRMED"].includes(booking.status)
    ) {
      return NextResponse.json(
        { error: "Booking must be confirmed before starting handover." },
        { status: 400 }
      );
    }
    if (
      (action === "COMPLETE_RENTAL" || action === "COMPLETE") &&
      !["CONFIRMED", "ACTIVE"].includes(booking.status)
    ) {
      return NextResponse.json(
        { error: "Only confirmed or active rentals can be marked completed." },
        { status: 400 }
      );
    }
    if (action === "CANCEL" && booking.status === "ACTIVE" && !isAdmin) {
      return NextResponse.json(
        { error: "Active rentals cannot be cancelled directly. Please open a dispute." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (action === "APPROVE") {
        const res = await tx.booking.update({
          where: { id: booking.id },
          data: {
            status: "CONFIRMED",
            depositStatus: booking.payment?.status === "COMPLETED" ? "HELD" : booking.depositStatus,
            ownerNotes: ownerNotes || "Approved by owner. Ready for pickup.",
          },
          include: {
            listing: true,
            renter: { select: SAFE_PARTICIPANT_SELECT },
            payment: true,
          },
        });

        await tx.notification.create({
          data: {
            userId: booking.renterId,
            title: `Booking ${booking.bookingCode} Approved!`,
            message: `Owner approved your rental of "${booking.listing.title}". Coordinate handover in Messages.`,
            type: "BOOKING",
            link: "/rentals",
          },
        });

        return { booking: res, refund: null };
      }

      if (action === "REJECT") {
        const res = await tx.booking.update({
          where: { id: booking.id },
          data: {
            status: "REJECTED",
            depositStatus: "REFUNDED",
            ownerNotes: ownerNotes || "Owner unavailable for selected dates.",
          },
          include: {
            listing: true,
            renter: { select: SAFE_PARTICIPANT_SELECT },
            payment: true,
          },
        });

        await tx.availabilityBlock.deleteMany({
          where: { bookingId: booking.id },
        });

        let refundRecord = null;
        if (booking.payment && booking.payment.status === "COMPLETED") {
          await tx.payment.update({
            where: { id: booking.payment.id },
            data: { status: "REFUNDED" },
          });

          refundRecord = await tx.refund.create({
            data: {
              paymentId: booking.payment.id,
              bookingId: booking.id,
              amount: booking.totalAmount,
              reason: "100% full refund — Owner declined booking request",
              status: "PROCESSED",
              razorpayRefundId: `rfnd_${Date.now().toString(36)}`,
              processedAt: new Date(),
            },
          });
        }

        await tx.notification.create({
          data: {
            userId: booking.renterId,
            title: `Booking ${booking.bookingCode} Declined — Full Refund Issued`,
            message: `The owner could not fulfill "${booking.listing.title}" for these dates. 100% of ₹${booking.totalAmount.toLocaleString("en-IN")} has been refunded.`,
            type: "REFUND",
            link: "/rentals",
          },
        });

        return { booking: res, refund: refundRecord };
      }

      if (action === "START_RENTAL" || action === "START_ACTIVE") {
        const res = await tx.booking.update({
          where: { id: booking.id },
          data: {
            status: "ACTIVE",
            handoverAt: new Date(),
          },
          include: {
            listing: true,
            renter: { select: SAFE_PARTICIPANT_SELECT },
            payment: true,
          },
        });

        await tx.notification.create({
          data: {
            userId: booking.renterId,
            title: `Rental Active: ${booking.listing.title}`,
            message: `Equipment handover recorded. Enjoy your rental and return by ${booking.endDate.toLocaleDateString("en-IN")}.`,
            type: "BOOKING",
            link: "/rentals",
          },
        });

        return { booking: res, refund: null };
      }

      if (action === "COMPLETE_RENTAL" || action === "COMPLETE") {
        // Bound deduction strictly between 0 and depositAmount
        const deduction = Math.min(
          booking.depositAmount,
          Math.max(0, Math.round(depositDeduction ?? 0))
        );
        const refundedDeposit = Math.max(0, booking.depositAmount - deduction);
        const depositStatus =
          deduction > 0 ? "PARTIALLY_DEDUCTED" : "REFUNDED";

        const res = await tx.booking.update({
          where: { id: booking.id },
          data: {
            status: "COMPLETED",
            returnedAt: new Date(),
            depositStatus,
            ownerNotes:
              ownerNotes ||
              `Returned in great condition. ₹${refundedDeposit.toLocaleString("en-IN")} security deposit released.`,
          },
          include: {
            listing: true,
            renter: { select: SAFE_PARTICIPANT_SELECT },
            payment: true,
          },
        });

        await tx.availabilityBlock.deleteMany({
          where: { bookingId: booking.id },
        });

        const gross = booking.rentalAmount + deduction;
        const platformFee = Math.round(gross * 0.05);
        const netAmount = gross - platformFee;

        await tx.ownerPayout.upsert({
          where: { bookingId: booking.id },
          update: {
            grossAmount: gross,
            platformFee,
            netAmount,
            status: "PAID",
            paidAt: new Date(),
          },
          create: {
            ownerId: booking.listing.ownerId,
            bookingId: booking.id,
            grossAmount: gross,
            platformFee,
            netAmount,
            status: "PAID",
            payoutMethod: "UPI Instant Settlement",
            referenceId: `UTR${Date.now().toString().slice(-10)}`,
            paidAt: new Date(),
          },
        });

        let refundRecord = null;
        if (booking.payment && refundedDeposit > 0) {
          refundRecord = await tx.refund.create({
            data: {
              paymentId: booking.payment.id,
              bookingId: booking.id,
              amount: refundedDeposit,
              reason: "Security deposit escrow release upon equipment return",
              status: "PROCESSED",
              razorpayRefundId: `rfnd_dep_${Date.now().toString(36)}`,
              processedAt: new Date(),
            },
          });
        }

        await tx.notification.create({
          data: {
            userId: booking.renterId,
            title: `Rental Completed & Deposit Released (₹${refundedDeposit.toLocaleString("en-IN")})`,
            message: `Thank you for returning "${booking.listing.title}". Your security deposit of ₹${refundedDeposit.toLocaleString("en-IN")} has been refunded. Leave a review!`,
            type: "BOOKING",
            link: "/rentals",
          },
        });

        return { booking: res, refund: refundRecord };
      }

      // CANCEL booking
      const refundCalc = calculateRefundBreakdown({
        rentalAmount: booking.rentalAmount,
        serviceFee: booking.serviceFee,
        depositAmount: booking.depositAmount,
        startDate: booking.startDate,
        cancelledAt: new Date(),
        policy: booking.listing.cancellationPolicy,
        bookingStatus: booking.status,
      });

      const res = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: "CANCELLED",
          depositStatus: "REFUNDED",
          cancelledAt: new Date(),
          cancellationReason:
            reason ||
            `Cancelled by ${isAdmin ? "Admin" : isOwner ? "Owner" : "Renter"}. ${refundCalc.policyExplanation}`,
        },
        include: {
          listing: true,
          renter: { select: SAFE_PARTICIPANT_SELECT },
          payment: true,
        },
      });

      await tx.availabilityBlock.deleteMany({
        where: { bookingId: booking.id },
      });

      let refundRecord = null;
      if (
        booking.payment &&
        booking.payment.status === "COMPLETED" &&
        refundCalc.totalRefund > 0
      ) {
        await tx.payment.update({
          where: { id: booking.payment.id },
          data: {
            status:
              refundCalc.refundPercentage === 100
                ? "REFUNDED"
                : "PARTIALLY_REFUNDED",
          },
        });

        refundRecord = await tx.refund.create({
          data: {
            paymentId: booking.payment.id,
            bookingId: booking.id,
            amount: refundCalc.totalRefund,
            reason: refundCalc.policyExplanation,
            status: "PROCESSED",
            razorpayRefundId: `rfnd_cancel_${Date.now().toString(36)}`,
            processedAt: new Date(),
          },
        });
      }

      await tx.notification.create({
        data: {
          userId: booking.renterId,
          title: `Booking ${booking.bookingCode} Cancelled`,
          message: `${refundCalc.policyExplanation} Refund of ₹${refundCalc.totalRefund.toLocaleString("en-IN")} initiated.`,
          type: "REFUND",
          link: "/rentals",
        },
      });

      return { booking: res, refund: refundRecord, refundBreakdown: refundCalc };
    });

    return NextResponse.json({
      booking: {
        ...updated.booking,
        startDate: updated.booking.startDate.toISOString(),
        endDate: updated.booking.endDate.toISOString(),
        createdAt: updated.booking.createdAt.toISOString(),
      },
      refund: updated.refund,
    });
  } catch (error) {
    console.error("PATCH /api/bookings/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update booking status" },
      { status: 500 }
    );
  }
}
