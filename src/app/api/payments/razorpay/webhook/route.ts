import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret || webhookSecret === "your_razorpay_webhook_secret") {
      return NextResponse.json(
        { error: "Webhook secret is not configured." },
        { status: 503 }
      );
    }

    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") || "";

    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expectedSignature, "utf8");
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return NextResponse.json(
        { error: "Invalid webhook signature" },
        { status: 400 }
      );
    }

    const payload = JSON.parse(rawBody);
    const event = payload.event as string;
    const paymentEntity = payload.payload?.payment?.entity;

    if (event === "payment.captured" && paymentEntity?.order_id) {
      const payment = await prisma.payment.findUnique({
        where: { razorpayOrderId: paymentEntity.order_id },
        include: { booking: { select: { id: true, status: true } } },
      });

      const expectedPaise = payment ? Math.round(payment.amount * 100) : 0;
      const amountMatches =
        typeof paymentEntity.amount !== "number" ||
        paymentEntity.amount === expectedPaise;
      const currencyMatches =
        !paymentEntity.currency ||
        String(paymentEntity.currency).toUpperCase() === "INR";

      if (
        payment &&
        payment.status !== "COMPLETED" &&
        amountMatches &&
        currencyMatches &&
        !["CANCELLED", "REJECTED", "COMPLETED"].includes(payment.booking.status)
      ) {
        await prisma.$transaction([
          prisma.payment.update({
            where: { id: payment.id },
            data: {
              status: "COMPLETED",
              razorpayPaymentId: paymentEntity.id,
              method: paymentEntity.method || "RAZORPAY",
              capturedAt: new Date(),
            },
          }),
          prisma.booking.update({
            where: { id: payment.bookingId },
            data: {
              status: "CONFIRMED",
              depositStatus: "HELD",
            },
          }),
        ]);
      }
    } else if (event === "payment.failed" && paymentEntity?.order_id) {
      await prisma.payment.updateMany({
        where: {
          razorpayOrderId: paymentEntity.order_id,
          status: { not: "COMPLETED" },
        },
        data: {
          status: "FAILED",
          failureReason:
            paymentEntity.error_description || "Payment declined by bank",
        },
      });
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("POST /api/payments/razorpay/webhook error:", error);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
