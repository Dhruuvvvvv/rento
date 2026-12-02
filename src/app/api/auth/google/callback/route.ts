import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";

const OAUTH_STATE_COOKIE = "rento_oauth_state";

interface GoogleUserInfo {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const loginErrorUrl = (code: string) => {
    const url = new URL("/login", origin);
    url.searchParams.set("error", code);
    return NextResponse.redirect(url);
  };

  try {
    const { searchParams } = request.nextUrl;
    const oauthError = searchParams.get("error");
    if (oauthError) {
      return loginErrorUrl("google_cancelled");
    }

    const code = searchParams.get("code");
    const returnedState = searchParams.get("state");
    if (!code || !returnedState) {
      return loginErrorUrl("google_invalid_callback");
    }

    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
    cookieStore.delete(OAUTH_STATE_COOKIE);

    if (!rawCookie) {
      return loginErrorUrl("google_state_expired");
    }

    let stored: { state: string; next: string; role: "RENTER" | "OWNER" };
    try {
      stored = JSON.parse(rawCookie);
    } catch {
      return loginErrorUrl("google_state_invalid");
    }

    const a = Buffer.from(stored.state || "", "utf8");
    const b = Buffer.from(returnedState, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return loginErrorUrl("google_state_mismatch");
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return loginErrorUrl("google_not_configured");
    }

    const redirectUri =
      process.env.GOOGLE_REDIRECT_URI || `${origin}/api/auth/google/callback`;

    // Exchange authorization code for tokens
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      console.error("Google token exchange failed:", await tokenRes.text());
      return loginErrorUrl("google_token_failed");
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token as string | undefined;
    if (!accessToken) {
      return loginErrorUrl("google_token_failed");
    }

    // Fetch Google user profile
    const profileRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!profileRes.ok) {
      console.error("Google userinfo failed:", await profileRes.text());
      return loginErrorUrl("google_profile_failed");
    }

    const profile = (await profileRes.json()) as GoogleUserInfo;
    if (!profile.sub || !profile.email || profile.email_verified !== true) {
      return loginErrorUrl("google_profile_incomplete");
    }

    const email = profile.email.trim().toLowerCase();
    const displayName = profile.name?.trim() || email.split("@")[0];

    let userRecord = await prisma.user.findFirst({
      where: {
        OR: [{ googleId: profile.sub }, { email }],
      },
    });

    if (userRecord) {
      if (userRecord.isSuspended) {
        return loginErrorUrl("account_suspended");
      }

      userRecord = await prisma.user.update({
        where: { id: userRecord.id },
        data: {
          googleId: userRecord.googleId || profile.sub,
          emailVerified: true,
          avatarUrl: userRecord.avatarUrl || profile.picture || null,
        },
      });
    } else {
      const requestedRole = stored.role === "OWNER" ? "OWNER" : "RENTER";
      userRecord = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            name: displayName,
            email,
            googleId: profile.sub,
            passwordHash: null,
            role: requestedRole,
            emailVerified: true,
            verificationStatus: "UNVERIFIED",
            avatarUrl: profile.picture || null,
            city: "Patiala",
          },
        });

        await tx.profile.create({
          data: {
            userId: created.id,
            state: "Punjab / Tricity",
            preferredCities: ["Patiala", "Chandigarh"],
          },
        });

        await tx.notification.create({
          data: {
            userId: created.id,
            title: "Welcome to Rento",
            message: `Signed in with Google as ${displayName}. You can now publish equipment, book gear, and message owners.`,
            type: "SYSTEM",
            link: "/browse",
          },
        });

        return created;
      });
    }

    const token = await signSessionToken({
      id: userRecord.id,
      email: userRecord.email,
      name: userRecord.name,
      role: userRecord.role,
      verificationStatus: userRecord.verificationStatus,
    });

    const destination =
      stored.next && stored.next.startsWith("/") && !stored.next.startsWith("//")
        ? stored.next
        : userRecord.role === "OWNER"
        ? "/owner"
        : "/browse";

    const response = NextResponse.redirect(new URL(destination, origin));
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (error) {
    console.error("GET /api/auth/google/callback error:", error);
    return loginErrorUrl("google_server_error");
  }
}
