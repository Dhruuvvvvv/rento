import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db";

const getRazorpaySecret = () =>
  process.env.RAZORPAY_KEY_SECRET &&
  process.env.RAZORPAY_KEY_SECRET !== "your_razorpay_key_secret" &&
  process.env.RAZORPAY_KEY_SECRET !== "your-razorpay-secret"
    ? process.env.RAZORPAY_KEY_SECRET
    : "rento_razorpay_test_secret_2026";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { bookingId } = body;

    if (!bookingId) {
      return NextResponse.json(
        { error: "bookingId is required to create a Razorpay order." },
        { status: 400 }
      );
    }

    const booking = await prisma.booking.findFirst({
      where: {
        OR: [{ id: bookingId }, { bookingCode: bookingId }],
      },
      include: { listing: true },
    });

    if (!booking) {
      return NextResponse.json(
        { error: "Booking not found." },
        { status: 404 }
      );
    }

    const amountInPaise = Math.round(booking.totalAmount * 100);
    const keyId = process.env.RAZORPAY_KEY_ID || "";
    const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
    const hasLiveTestKeys =
      keyId.startsWith("rzp_") &&
      keySecret.length > 5 &&
      keySecret !== "your_razorpay_key_secret";

    let orderId = `order_test_${Date.now().toString(36)}${Math.random().toString(36).substring(2, 6)}`;
    let mode: "RAZORPAY_API" | "RAZORPAY_TEST_SANDBOX" = "RAZORPAY_TEST_SANDBOX";

    if (hasLiveTestKeys) {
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

      if (rzpResponse.ok) {
        const orderData = await rzpResponse.json();
        orderId = orderData.id;
        mode = "RAZORPAY_API";
      }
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

    // For Test Sandbox mode (when live rzp_test_* API keys aren't set in .env),
    // generate a test paymentId and valid HMAC-SHA256 signature so the client can
    // execute the full server-verified cryptographic handshake.
    const testPaymentId = `pay_test_${Date.now().toString(36)}`;
    const testSignature = crypto
      .createHmac("sha256", getRazorpaySecret())
      .update(`${orderId}|${testPaymentId}`)
      .digest("hex");

    return NextResponse.json({
      orderId,
      amount: amountInPaise,
      amountInRupees: booking.totalAmount,
      currency: "INR",
      bookingId: booking.id,
      bookingCode: booking.bookingCode,
      keyId: hasLiveTestKeys ? keyId : "rzp_test_sandbox_mode",
      mode,
      paymentId: payment.id,
      sandboxPayload:
        mode === "RAZORPAY_TEST_SANDBOX"
          ? {
              razorpay_order_id: orderId,
              razorpay_payment_id: testPaymentId,
              razorpay_signature: testSignature,
            }
          : undefined,
    });
  } catch (error) {
    console.error("POST /api/payments/razorpay/order error:", error);
    return NextResponse.json(
      { error: "Failed to initialize Razorpay order." },
      { status: 500 }
    );
  }
}

