import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";

const verifySchema = z.object({
  bookingId: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  method: z.string().optional().default("UPI / Razorpay Checkout"),
});

const getRazorpaySecret = () =>
  process.env.RAZORPAY_KEY_SECRET &&
  process.env.RAZORPAY_KEY_SECRET !== "your_razorpay_key_secret" &&
  process.env.RAZORPAY_KEY_SECRET !== "your-razorpay-secret"
    ? process.env.RAZORPAY_KEY_SECRET
    : "rento_razorpay_test_secret_2026";

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret = getRazorpaySecret()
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

    const isValidSignature = verifyRazorpaySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    );

    if (!isValidSignature) {
      await prisma.payment.updateMany({
        where: { razorpayOrderId: razorpay_order_id },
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
      const booking = await tx.booking.findFirst({
        where: {
          OR: [{ id: bookingId }, { bookingCode: bookingId }],
        },
        include: { listing: true },
      });

      if (!booking) {
        throw new Error("BOOKING_NOT_FOUND");
      }

      const payment = await tx.payment.upsert({
        where: { bookingId: booking.id },
        update: {
          status: "COMPLETED",
          method,
          razorpayOrderId: razorpay_order_id,
          razorpayPaymentId: razorpay_payment_id,
          razorpaySignature: razorpay_signature,
          transactionId: `TXN-${booking.bookingCode}`,
          capturedAt: new Date(),
        },
        create: {
          bookingId: booking.id,
          amount: booking.totalAmount,
          currency: "INR",
          status: "COMPLETED",
          paymentProvider: "RAZORPAY",
          method,
          razorpayOrderId: razorpay_order_id,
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
