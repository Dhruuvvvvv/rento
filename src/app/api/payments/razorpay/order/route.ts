import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  getSessionFromCookies,
  checkRateLimit,
  getClientIp,
} from "@/lib/auth";
import { getFallbackBookingById } from "@/lib/bid-store";

const createOrderSchema = z.object({
  bookingId: z.string().min(1, "bookingId is required to create a Razorpay order."),
});

function getConfiguredRazorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  const isConfigured =
    keyId.startsWith("rzp_") &&
    keySecret.length > 8 &&
    keySecret !== "your_razorpay_key_secret" &&
    keySecret !== "your-razorpay-secret";
  return { keyId, keySecret, isConfigured };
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

    const session = await getSessionFromCookies();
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
        const orderId = `order_test_${Date.now().toString(36)}${Math.random().toString(36).substring(2, 6)}`;
        const testPaymentId = `pay_test_${Date.now().toString(36)}`;
        const devSecret = process.env.JWT_SECRET || "dev-only-razorpay-sandbox";
        const testSignature = crypto
          .createHmac("sha256", devSecret)
          .update(`${orderId}|${testPaymentId}`)
          .digest("hex");

        return NextResponse.json({
          orderId,
          amount: amountInPaise,
          amountInRupees: fb.totalAmount,
          currency: "INR",
          bookingId: fb.id,
          bookingCode: fb.bookingCode || fb.id,
          negotiatedDailyRate: fb.negotiatedDailyRate ?? null,
          keyId: "rzp_test_sandbox_mode",
          mode: "RAZORPAY_TEST_SANDBOX",
          sandboxPayload: {
            razorpay_order_id: orderId,
            razorpay_payment_id: testPaymentId,
            razorpay_signature: testSignature,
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

    if (booking.payment?.status === "COMPLETED") {
      return NextResponse.json(
        { error: "Payment for this booking has already been completed." },
        { status: 409 }
      );
    }

    const amountInPaise = Math.round(booking.totalAmount * 100);
    const { keyId, keySecret, isConfigured } = getConfiguredRazorpayCredentials();

    if (!isConfigured && process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Payment gateway is not configured on this server." },
        { status: 503 }
      );
    }

    let orderId = `order_dev_${crypto.randomBytes(8).toString("hex")}`;
    let mode: "RAZORPAY_API" | "RAZORPAY_DEV_SANDBOX" = "RAZORPAY_DEV_SANDBOX";

    if (isConfigured) {
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpResponse = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${authHeader}`,
        },
        body: JSON.stringify({
          amount: amountInPaise,
          currency: "INR",
          receipt: booking.bookingCode,
          notes: {
            bookingId: booking.id,
            listingTitle: booking.listing.title,
          },
        }),
      });

      if (!rzpResponse.ok) {
        console.error("Razorpay order creation failed:", await rzpResponse.text());
        return NextResponse.json(
          { error: "Unable to initialize Razorpay checkout order." },
          { status: 502 }
        );
      }

      const orderData = await rzpResponse.json();
      orderId = orderData.id;
      mode = "RAZORPAY_API";
    }

    const payment = await prisma.payment.upsert({
      where: { bookingId: booking.id },
      update: {
        amount: booking.totalAmount,
        currency: "INR",
        status: "PENDING",
        paymentProvider: "RAZORPAY",
        razorpayOrderId: orderId,
      },
      create: {
        bookingId: booking.id,
        amount: booking.totalAmount,
        currency: "INR",
        status: "PENDING",
        paymentProvider: "RAZORPAY",
        razorpayOrderId: orderId,
      },
    });

    // Only allow dev sandbox payload when explicitly outside production
    let sandboxPayload:
      | {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }
      | undefined;

    if (mode === "RAZORPAY_DEV_SANDBOX" && process.env.NODE_ENV !== "production") {
      const devSecret = process.env.JWT_SECRET || "dev-only-razorpay-sandbox";
      const testPaymentId = `pay_dev_${crypto.randomBytes(6).toString("hex")}`;
      const testSignature = crypto
        .createHmac("sha256", devSecret)
        .update(`${orderId}|${testPaymentId}`)
        .digest("hex");
      sandboxPayload = {
        razorpay_order_id: orderId,
        razorpay_payment_id: testPaymentId,
        razorpay_signature: testSignature,
      };
    }

    return NextResponse.json({
      orderId,
      amount: amountInPaise,
      amountInRupees: booking.totalAmount,
      currency: "INR",
      bookingId: booking.id,
      bookingCode: booking.bookingCode,
      keyId: isConfigured ? keyId : undefined,
      mode,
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
