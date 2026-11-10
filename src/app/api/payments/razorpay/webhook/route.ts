import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") || "";
    const webhookSecret =
      process.env.RAZORPAY_WEBHOOK_SECRET || "rento_webhook_secret_test";

    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    if (signature !== expectedSignature) {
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
      });

      if (payment) {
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
        where: { razorpayOrderId: paymentEntity.order_id },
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

