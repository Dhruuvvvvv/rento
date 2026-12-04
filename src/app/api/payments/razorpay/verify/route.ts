import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { getActiveSession } from "@/lib/session";
import { getFallbackBookingById, markFallbackBookingPaid } from "@/lib/bid-store";

const verifySchema = z.object({
  bookingId: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  method: z.string().max(80).optional().default("UPI / Dummy Instant"),
});

function getVerificationSecret(): string {
  return process.env.JWT_SECRET || "rento-dummy-payment-secret";
}

function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): boolean {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  try {
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(signature, "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`rzp-verify:${ip}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many verification attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const secret = getVerificationSecret();

    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Missing payment verification fields." },
        { status: 400 }
      );
    }

    const {
      bookingId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      method,
    } = parsed.data;

    // Fetch booking & existing payment FIRST to verify ownership and order binding
    let booking = null;
    try {
      booking = await prisma.booking.findFirst({
        where: {
          OR: [{ id: bookingId }, { bookingCode: bookingId }],
        },
        include: { listing: true, payment: true },
      });
    } catch {
      booking = null;
    }

    if (!booking) {
      const fb = getFallbackBookingById(bookingId);
      if (fb) {
        if (fb.renterId !== session.id && session.role !== "ADMIN") {
          return NextResponse.json({ error: "Forbidden." }, { status: 403 });
        }
        const validSig = verifyRazorpaySignature(
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
          secret
        );
        if (!validSig) {
          return NextResponse.json(
            { error: "Payment signature verification failed." },
            { status: 400 }
          );
        }
        const paid = markFallbackBookingPaid(fb.id, {
          orderId: razorpay_order_id,
          paymentId: razorpay_payment_id,
          method,
        });
        return NextResponse.json({
          verified: true,
          booking: paid,
          payment: paid?.payment ?? null,
        });
      }
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (booking.renterId !== session.id && session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: You cannot verify payment for another user's booking." },
        { status: 403 }
      );
    }

    if (["CANCELLED", "REJECTED", "COMPLETED"].includes(booking.status)) {
      return NextResponse.json(
        { error: `Cannot verify payment for a ${booking.status.toLowerCase()} booking.` },
        { status: 400 }
      );
    }

    if (!booking.payment || booking.payment.razorpayOrderId !== razorpay_order_id) {
      return NextResponse.json(
        { error: "Order ID does not match this booking's initialized payment." },
        { status: 400 }
      );
    }

    if (booking.payment.status === "COMPLETED") {
      return NextResponse.json(
        { error: "Payment has already been verified for this booking." },
        { status: 409 }
      );
    }

    const isValidSignature = verifyRazorpaySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      secret
    );

    if (!isValidSignature) {
      await prisma.payment.update({
        where: { id: booking.payment.id },
        data: {
          status: "FAILED",
          failureReason: "HMAC-SHA256 signature verification failed",
        },
      });

      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.update({
        where: { id: booking.payment!.id },
        data: {
          status: "COMPLETED",
          paymentProvider: "DUMMY_INSTANT",
          method,
          razorpayPaymentId: razorpay_payment_id,
          razorpaySignature: razorpay_signature,
          transactionId: `TXN-${booking.bookingCode}`,
          capturedAt: new Date(),
        },
      });

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: "CONFIRMED",
          depositStatus: "HELD",
        },
        include: {
          listing: true,
          payment: true,
        },
      });

      // Automatically credit the owner's account balance on payment
      const grossAmount = booking.rentalAmount;
      const platformFee = Math.round(grossAmount * 0.05);
      const netAmount = Math.max(0, grossAmount - platformFee);
      const payoutRef = `UTR${Date.now().toString().slice(-10)}`;

      const ownerPayout = await tx.ownerPayout.upsert({
        where: { bookingId: booking.id },
        update: {
          grossAmount,
          platformFee,
          netAmount,
          status: "PAID",
          payoutMethod: method,
          referenceId: payoutRef,
          paidAt: new Date(),
        },
        create: {
          ownerId: booking.listing.ownerId,
          bookingId: booking.id,
          grossAmount,
          platformFee,
          netAmount,
          status: "PAID",
          payoutMethod: method,
          referenceId: payoutRef,
          paidAt: new Date(),
        },
      });

      await tx.notification.create({
        data: {
          userId: booking.renterId,
          title: `Payment Processed (${booking.bookingCode})`,
          message: `₹${booking.totalAmount.toLocaleString("en-IN")} processed automatically (${razorpay_payment_id}). Your ₹${booking.depositAmount.toLocaleString("en-IN")} refundable deposit is held safely.`,
          type: "PAYMENT",
          link: "/rentals",
        },
      });

      await tx.notification.create({
        data: {
          userId: booking.listing.ownerId,
          title: `Payment Received (+₹${netAmount.toLocaleString("en-IN")})`,
          message: `₹${netAmount.toLocaleString("en-IN")} net payout (gross ₹${grossAmount.toLocaleString("en-IN")}) credited to your Account Balance for "${booking.listing.title}" (${booking.bookingCode}).`,
          type: "PAYMENT",
          link: "/owner?tab=payouts",
        },
      });

      return { booking: updatedBooking, payment, ownerPayout };
    });

    return NextResponse.json({
      verified: true,
      booking: {
        ...result.booking,
        startDate: result.booking.startDate.toISOString(),
        endDate: result.booking.endDate.toISOString(),
        createdAt: result.booking.createdAt.toISOString(),
      },
      payment: {
        ...result.payment,
        createdAt: result.payment.createdAt.toISOString(),
      },
      ownerPayout: {
        ...result.ownerPayout,
        createdAt: result.ownerPayout.createdAt.toISOString(),
        paidAt: result.ownerPayout.paidAt?.toISOString() || null,
      },
    });
  } catch (error) {
    console.error("POST /api/payments/razorpay/verify error:", error);
    return NextResponse.json(
      { error: "Failed to verify payment." },
      { status: 500 }
    );
  }
}
