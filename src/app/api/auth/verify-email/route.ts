import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromCookies, setSessionCookie } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const token = body.token as string | undefined;
    const session = await getSessionFromCookies();

    if (token) {
      const record = await prisma.passwordResetToken.findUnique({
        where: { token: token.trim() },
        include: { user: true },
      });

      if (!record || record.usedAt || record.expiresAt < new Date()) {
        return NextResponse.json(
          { error: "Invalid or expired verification token." },
          { status: 400 }
        );
      }

      const updatedUser = await prisma.user.update({
        where: { id: record.userId },
        data: {
          emailVerified: true,
          verificationStatus: "VERIFIED",
        },
      });

      await prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });

      if (session && session.id === updatedUser.id) {
        await setSessionCookie({
          id: updatedUser.id,
          email: updatedUser.email,
          name: updatedUser.name,
          role: updatedUser.role,
          verificationStatus: updatedUser.verificationStatus,
        });
      }

      return NextResponse.json({
        success: true,
        message: "Email and identity verified.",
      });
    }

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const updatedUser = await prisma.user.update({
      where: { id: session.id },
      data: {
        emailVerified: true,
        verificationStatus: "VERIFIED",
      },
    });

    await setSessionCookie({
      id: updatedUser.id,
      email: updatedUser.email,
      name: updatedUser.name,
      role: updatedUser.role,
      verificationStatus: updatedUser.verificationStatus,
    });

    return NextResponse.json({
      success: true,
      message: "Account verified successfully.",
    });
  } catch (error) {
    console.error("POST /api/auth/verify-email error:", error);
    return NextResponse.json(
      { error: "Verification failed." },
      { status: 500 }
    );
  }
}

