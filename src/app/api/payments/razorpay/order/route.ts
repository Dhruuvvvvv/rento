import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/auth";
import { getActiveSession } from "@/lib/session";
import { getFallbackBookingById } from "@/lib/bid-store";

const createOrderSchema = z.object({
  bookingId: z.string().min(1, "bookingId is required to create a Razorpay order."),
});

function getDummySigningSecret(): string {
  return process.env.JWT_SECRET || "rento-dummy-payment-secret";
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`rzp-order:${ip}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many payment initialization requests." },
        { status: 429 }
      );
    }

    const session = await getActiveSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "bookingId is required." },
        { status: 400 }
      );
    }

    const { bookingId } = parsed.data;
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
          return NextResponse.json(
            { error: "Forbidden: You can only pay for your own bookings." },
            { status: 403 }
          );
        }
        const amountInPaise = Math.round(fb.totalAmount * 100);
        const orderId = `order_dummy_${Date.now().toString(36)}${crypto.randomBytes(4).toString("hex")}`;
        const dummyPaymentId = `pay_dummy_${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`;
        const signingSecret = getDummySigningSecret();
        const dummySignature = crypto
          .createHmac("sha256", signingSecret)
          .update(`${orderId}|${dummyPaymentId}`)
          .digest("hex");

        return NextResponse.json({
          orderId,
          amount: amountInPaise,
          amountInRupees: fb.totalAmount,
          currency: "INR",
          bookingId: fb.id,
          bookingCode: fb.bookingCode || fb.id,
          negotiatedDailyRate: fb.negotiatedDailyRate ?? null,
          mode: "DUMMY_INSTANT",
          sandboxPayload: {
            razorpay_order_id: orderId,
            razorpay_payment_id: dummyPaymentId,
            razorpay_signature: dummySignature,
          },
        });
      }
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (booking.renterId !== session.id && session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: You can only pay for your own bookings." },
        { status: 403 }
      );
    }

    if (["CANCELLED", "REJECTED", "COMPLETED"].includes(booking.status)) {
      return NextResponse.json(
        { error: `Cannot initialize payment for a ${booking.status.toLowerCase()} booking.` },
        { status: 400 }
      );
    }

    if (booking.payment?.status === "COMPLETED") {
      return NextResponse.json(
        { error: "Payment for this booking has already been completed." },
        { status: 409 }
      );
    }

    const amountInPaise = Math.round(booking.totalAmount * 100);
    const orderId = `order_dummy_${crypto.randomBytes(8).toString("hex")}`;
    const dummyPaymentId = `pay_dummy_${crypto.randomBytes(6).toString("hex")}`;
    const signingSecret = getDummySigningSecret();
    const dummySignature = crypto
      .createHmac("sha256", signingSecret)
      .update(`${orderId}|${dummyPaymentId}`)
      .digest("hex");

    const payment = await prisma.payment.upsert({
      where: { bookingId: booking.id },
      update: {
        amount: booking.totalAmount,
        currency: "INR",
        status: "PENDING",
        paymentProvider: "DUMMY_INSTANT",
        razorpayOrderId: orderId,
      },
      create: {
        bookingId: booking.id,
        amount: booking.totalAmount,
        currency: "INR",
        status: "PENDING",
        paymentProvider: "DUMMY_INSTANT",
        razorpayOrderId: orderId,
      },
    });

    const sandboxPayload = {
      razorpay_order_id: orderId,
      razorpay_payment_id: dummyPaymentId,
      razorpay_signature: dummySignature,
    };

    return NextResponse.json({
      orderId,
      amount: amountInPaise,
      amountInRupees: booking.totalAmount,
      currency: "INR",
      bookingId: booking.id,
      bookingCode: booking.bookingCode,
      mode: "DUMMY_INSTANT",
      paymentId: payment.id,
      sandboxPayload,
    });
  } catch (error) {
    console.error("POST /api/payments/razorpay/order error:", error);
    return NextResponse.json(
      { error: "Failed to initialize Razorpay order." },
      { status: 500 }
    );
  }
}
