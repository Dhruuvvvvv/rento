import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";
import { calculateRefundBreakdown } from "@/lib/pricing";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const booking = await prisma.booking.findFirst({
      where: {
        OR: [{ id }, { bookingCode: id }],
      },
      include: {
        listing: {
          include: { owner: true },
        },
        renter: true,
        payment: true,
        refunds: true,
        review: true,
        items: true,
      },
    });

    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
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
    const { id } = await context.params;
    const session = await getSessionFromCookies();
    const body = await request.json();
    const action = String(body.action || "").toUpperCase(); // APPROVE | REJECT | START_RENTAL | COMPLETE_RENTAL | CANCEL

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
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (action === "APPROVE") {
        const res = await tx.booking.update({
          where: { id: booking.id },
          data: {
            status: "CONFIRMED",
            depositStatus: "HELD",
            ownerNotes: body.ownerNotes || "Approved by owner. Ready for pickup.",
          },
          include: { listing: true, renter: true, payment: true },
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
            ownerNotes: body.ownerNotes || "Owner unavailable for selected dates.",
          },
          include: { listing: true, renter: true, payment: true },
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
          include: { listing: true, renter: true, payment: true },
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
        const deduction = Number(body.depositDeduction || 0);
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
              body.ownerNotes ||
              `Returned in great condition. ₹${refundedDeposit.toLocaleString("en-IN")} security deposit released.`,
          },
          include: { listing: true, renter: true, payment: true },
        });

        await tx.availabilityBlock.deleteMany({
          where: { bookingId: booking.id },
        });

        await tx.listing.update({
          where: { id: booking.listingId },
          data: { totalBookings: { increment: 1 } },
        });

        // Create Owner Payout record (92% net to owner, 8% platform commission)
        const gross = booking.rentalAmount + deduction;
        const platformFee = Math.round(gross * 0.08);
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

      // Default: CANCEL booking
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
            body.reason ||
            `Cancelled by ${session?.role === "ADMIN" ? "Admin" : "User"}. ${refundCalc.policyExplanation}`,
        },
        include: { listing: true, renter: true, payment: true },
      });

      await tx.availabilityBlock.deleteMany({
        where: { bookingId: booking.id },
      });

      let refundRecord = null;
      if (booking.payment && refundCalc.totalRefund > 0) {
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

