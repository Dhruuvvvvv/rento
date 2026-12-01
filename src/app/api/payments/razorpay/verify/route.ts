import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionFromCookies } from "@/lib/auth";
import { getFallbackBookingById, markFallbackBookingPaid } from "@/lib/bid-store";

const verifySchema = z.object({
  bookingId: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  method: z.string().max(80).optional().default("UPI / Razorpay Checkout"),
});

function getVerificationSecret(): string | null {
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  if (
    keySecret.length > 8 &&
    keySecret !== "your_razorpay_key_secret" &&
    keySecret !== "your-razorpay-secret"
  ) {
    return keySecret;
  }
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  return process.env.JWT_SECRET || "dev-only-razorpay-sandbox";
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
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const secret = getVerificationSecret();
    if (!secret) {
      return NextResponse.json(
        { error: "Payment verification is not configured on this server." },
        { status: 503 }
      );
    }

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
    }

    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (booking.renterId !== session.id && session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: You cannot verify payment for another user's booking." },
        { status: 403 }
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

      await tx.notification.create({
        data: {
          userId: booking.renterId,
          title: `Payment Verified (${booking.bookingCode})`,
          message: `₹${booking.totalAmount.toLocaleString("en-IN")} received via Razorpay (${razorpay_payment_id}). Your ₹${booking.depositAmount.toLocaleString("en-IN")} deposit is held in Rento Escrow.`,
          type: "PAYMENT",
          link: "/rentals",
        },
      });

      await tx.notification.create({
        data: {
          userId: booking.listing.ownerId,
          title: `Escrow Funded for ${booking.bookingCode}`,
          message: `Payment of ₹${booking.totalAmount.toLocaleString("en-IN")} is verified for "${booking.listing.title}". Review and manage handover in Owner Studio.`,
          type: "PAYMENT",
          link: "/owner",
        },
      });

      return { booking: updatedBooking, payment };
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
    });
  } catch (error) {
    console.error("POST /api/payments/razorpay/verify error:", error);
    return NextResponse.json(
      { error: "Failed to verify payment." },
      { status: 500 }
    );
  }
}
