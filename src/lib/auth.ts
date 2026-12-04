import bcrypt from "bcryptjs";
import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import type { UserRole, VerificationStatus } from "@/lib/types";

export const SESSION_COOKIE_NAME = "rento_session";

// Ephemeral dev-only secret generated per process if JWT_SECRET is unset in development
let devFallbackSecret: string | null = null;

const getJwtSecret = (): Uint8Array => {
  const secret =
    process.env.JWT_SECRET ||
    process.env.JWT_Secret ||
    process.env.NEXTAUTH_SECRET;
  if (secret && secret.length >= 32) {
    return new TextEncoder().encode(secret);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "FATAL: JWT_SECRET environment variable must be set (min 32 characters) in production."
    );
  }
  if (!devFallbackSecret) {
    devFallbackSecret =
      secret && secret.length > 0
        ? secret
        : crypto.randomBytes(32).toString("hex");
  }
  return new TextEncoder().encode(devFallbackSecret);
};

export interface SessionPayload {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  verificationStatus: VerificationStatus;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.id || !payload.email || !payload.role) return null;
    return {
      id: String(payload.id),
      email: String(payload.email),
      name: String(payload.name || ""),
      role: payload.role as UserRole,
      verificationStatus:
        (payload.verificationStatus as VerificationStatus) || "UNVERIFIED",
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload) {
  const token = await signSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
  return token;
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    return verifySessionToken(token);
  } catch {
    return null;
  }
}

/**
 * Extracts a safe client identifier for rate limiting.
 * Prefers trusted platform headers over raw client-spoofable x-forwarded-for.
 */
export function getClientIp(request: NextRequest): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();

  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) return vercelIp.split(",")[0].trim();

  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((s) => s.trim()).filter(Boolean);
    // Use rightmost proxy-appended IP when behind a single reverse proxy
    if (parts.length > 0) return parts[parts.length - 1];
  }

  return "local";
}

/**
 * Validates Origin (and Referer fallback) on mutating API requests to defend against CSRF.
 */
export function isValidOrigin(request: NextRequest): boolean {
  const allowedOrigins = new Set<string>([request.nextUrl.origin]);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (appUrl) {
    try {
      allowedOrigins.add(new URL(appUrl).origin);
    } catch {
      // ignore invalid env URL
    }
  }

  const origin = request.headers.get("origin");
  if (origin) {
    return allowedOrigins.has(origin);
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return allowedOrigins.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }

  // Non-browser / same-origin clients that omit both Origin and Referer
  return true;
}

// Bounded in-memory sliding-window rate limiter with automatic eviction
const MAX_RATE_LIMIT_ENTRIES = 10_000;
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function evictExpiredRateLimits(now: number) {
  if (rateLimitStore.size < MAX_RATE_LIMIT_ENTRIES) return;
  for (const [k, v] of rateLimitStore.entries()) {
    if (now > v.resetAt) {
      rateLimitStore.delete(k);
    }
  }
  // If still full, evict oldest entries
  if (rateLimitStore.size >= MAX_RATE_LIMIT_ENTRIES) {
    const toDelete = Math.floor(MAX_RATE_LIMIT_ENTRIES * 0.2);
    let i = 0;
    for (const k of rateLimitStore.keys()) {
      rateLimitStore.delete(k);
      if (++i >= toDelete) break;
    }
  }
}

export function checkRateLimit(
  key: string,
  limit = 30,
  windowMs = 60_000
): { allowed: boolean; remaining: number; resetInMs: number } {
  const now = Date.now();
  evictExpiredRateLimits(now);

  const record = rateLimitStore.get(key);

  if (!record || now > record.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, resetInMs: windowMs };
  }

  if (record.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetInMs: Math.max(0, record.resetAt - now),
    };
  }

  record.count += 1;
  return {
    allowed: true,
    remaining: limit - record.count,
    resetInMs: Math.max(0, record.resetAt - now),
  };
}
