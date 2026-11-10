import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, setSessionCookie, checkRateLimit } from "@/lib/auth";

const registerSchema = z.object({
  name: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  phone: z.string().min(10, "Phone number must be at least 10 digits"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["RENTER", "OWNER"]).default("RENTER"),
  city: z.string().optional().default("Chandigarh"),
});

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    const rate = checkRateLimit(`register:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Validation failed",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please log in." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const verificationToken = `VERIFY-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: parsed.data.name.trim(),
          email,
          phone: parsed.data.phone.trim(),
          passwordHash,
          role: parsed.data.role,
          city: parsed.data.city || "Chandigarh",
          verificationStatus: "PENDING",
          emailVerified: false,
        },
      });

      await tx.profile.create({
        data: {
          userId: user.id,
          state: "Punjab / Tricity",
          preferredCities: [parsed.data.city || "Chandigarh"],
        },
      });

      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          token: verificationToken,
          purpose: "EMAIL_VERIFICATION",
          expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
        },
      });

      await tx.notification.create({
        data: {
          userId: user.id,
          title: "Welcome to Rento 2.0",
          message: `Your ${parsed.data.role === "OWNER" ? "Owner Studio" : "Renter"} account is ready. Complete your email & KYC verification in Profile to unlock instant booking approvals.`,
          type: "SYSTEM",
          link: "/profile",
        },
      });

      return user;
    });

    await setSessionCookie({
      id: createdUser.id,
      email: createdUser.email,
      name: createdUser.name,
      role: createdUser.role,
      verificationStatus: createdUser.verificationStatus,
    });

    return NextResponse.json(
      {
        user: {
          id: createdUser.id,
          name: createdUser.name,
          email: createdUser.email,
          phone: createdUser.phone,
          role: createdUser.role,
          rating: createdUser.rating,
          totalReviews: createdUser.totalReviews,
          verificationStatus: createdUser.verificationStatus,
          emailVerified: createdUser.emailVerified,
          city: createdUser.city,
          createdAt: createdUser.createdAt.toISOString(),
        },
        verificationToken,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json(
      { error: "Failed to create account. Please try again." },
      { status: 500 }
    );
  }
}

