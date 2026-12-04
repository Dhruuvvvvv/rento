import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  getSessionFromCookies,
  clearSessionCookie,
  hashPassword,
  verifyPassword,
  setSessionCookie,
  checkRateLimit,
  getClientIp,
} from "@/lib/auth";
import { isSafeImageUrl } from "@/lib/image-validation";

export async function GET() {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json({ user: null }, { status: 200 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      include: {
        profile: true,
        _count: {
          select: {
            notifications: { where: { isRead: false } },
            receivedMessages: { where: { isRead: false } },
          },
        },
      },
    });

    if (!user || user.isSuspended) {
      if (user?.isSuspended) {
        await clearSessionCookie();
      }
      return NextResponse.json({ user: null }, { status: 200 });
    }

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        rating: user.rating,
        totalReviews: user.totalReviews,
        verificationStatus: user.verificationStatus,
        emailVerified: user.emailVerified,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        city: user.city,
        createdAt: user.createdAt.toISOString(),
        profile: user.profile,
      },
      unreadNotifications: user._count.notifications,
      unreadMessages: user._count.receivedMessages,
    });
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json({ user: null }, { status: 500 });
  }
}

const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  phone: z.string().min(10).max(20).optional(),
  bio: z.string().max(500).optional(),
  city: z.string().max(100).optional(),
  avatarUrl: z
    .string()
    .max(500)
    .refine(
      (val) => val === "" || isSafeImageUrl(val),
      "Avatar URL must be a valid https:// or /uploads/ path"
    )
    .optional(),
  role: z.enum(["RENTER", "OWNER"]).optional(),
  upiId: z.string().max(100).optional(),
  govIdType: z.string().max(50).optional(),
  govIdLast4: z.string().max(4).optional(),
  emailNotifications: z.boolean().optional(),
  smsNotifications: z.boolean().optional(),
  currentPassword: z.string().max(72).optional(),
  newPassword: z.string().min(8).max(72).optional(),
  requestVerification: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`profile-patch:${session.id}:${ip}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many profile updates. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const existingUser = await prisma.user.findUnique({
      where: { id: session.id },
    });
    if (!existingUser || existingUser.isSuspended) {
      return NextResponse.json({ error: "Account unavailable" }, { status: 403 });
    }

    let passwordHashUpdate: string | undefined;
    if (data.newPassword) {
      if (existingUser.passwordHash) {
        if (!data.currentPassword) {
          return NextResponse.json(
            { error: "Current password is required to set a new password." },
            { status: 400 }
          );
        }
        const valid = await verifyPassword(
          data.currentPassword,
          existingUser.passwordHash
        );
        if (!valid) {
          return NextResponse.json(
            { error: "Current password is incorrect." },
            { status: 400 }
          );
        }
      }
      passwordHashUpdate = await hashPassword(data.newPassword);
    }

    const updatedUser = await prisma.user.update({
      where: { id: session.id },
      data: {
        ...(data.name ? { name: data.name.trim() } : {}),
        ...(data.phone ? { phone: data.phone.trim() } : {}),
        ...(data.bio !== undefined ? { bio: data.bio.trim() } : {}),
        ...(data.city ? { city: data.city } : {}),
        ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
        ...(data.role && existingUser.role !== "ADMIN"
          ? { role: data.role }
          : {}),
        ...(passwordHashUpdate ? { passwordHash: passwordHashUpdate } : {}),
        // KYC verification requests enter PENDING queue for admin review, never auto-VERIFIED
        ...(data.requestVerification && existingUser.verificationStatus === "UNVERIFIED"
          ? { verificationStatus: "PENDING" }
          : {}),
      },
      include: { profile: true },
    });

    if (
      data.upiId !== undefined ||
      data.govIdType !== undefined ||
      data.govIdLast4 !== undefined ||
      data.emailNotifications !== undefined ||
      data.smsNotifications !== undefined
    ) {
      await prisma.profile.upsert({
        where: { userId: session.id },
        update: {
          ...(data.upiId !== undefined ? { upiId: data.upiId } : {}),
          ...(data.govIdType !== undefined ? { govIdType: data.govIdType } : {}),
          ...(data.govIdLast4 !== undefined
            ? { govIdLast4: data.govIdLast4 }
            : {}),
          ...(data.emailNotifications !== undefined
            ? { emailNotifications: data.emailNotifications }
            : {}),
          ...(data.smsNotifications !== undefined
            ? { smsNotifications: data.smsNotifications }
            : {}),
        },
        create: {
          userId: session.id,
          upiId: data.upiId,
          govIdType: data.govIdType,
          govIdLast4: data.govIdLast4,
          emailNotifications: data.emailNotifications ?? true,
          smsNotifications: data.smsNotifications ?? true,
        },
      });
    }

    await setSessionCookie({
      id: updatedUser.id,
      email: updatedUser.email,
      name: updatedUser.name,
      role: updatedUser.role,
      verificationStatus: updatedUser.verificationStatus,
    });

    return NextResponse.json({
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
        role: updatedUser.role,
        rating: updatedUser.rating,
        totalReviews: updatedUser.totalReviews,
        verificationStatus: updatedUser.verificationStatus,
        emailVerified: updatedUser.emailVerified,
        avatarUrl: updatedUser.avatarUrl,
        bio: updatedUser.bio,
        city: updatedUser.city,
        createdAt: updatedUser.createdAt.toISOString(),
        profile: updatedUser.profile,
      },
    });
  } catch (error) {
    console.error("PATCH /api/auth/me error:", error);
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}
