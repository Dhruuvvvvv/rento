"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { Package, ShieldCheck, Sparkles, Lock, Loader2 } from "lucide-react";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google Sign-In is not configured on this server yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in your environment variables.",
  google_cancelled: "Google sign-in was cancelled.",
  google_state_expired: "Google sign-in session expired. Please try again.",
  google_state_mismatch: "Security verification failed. Please try signing in again.",
  google_token_failed: "Could not complete Google authentication. Please try again.",
  google_profile_failed: "Could not retrieve your Google profile. Please try again.",
  account_suspended: "This account has been suspended by platform moderation.",
  google_server_error: "Something went wrong during Google sign-in. Please try again.",
};

function GoogleIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loginWithServer } = useAuth();
  const { toast } = useToast();

  const nextPath = searchParams.get("next") || "";
  const oauthErrorCode = searchParams.get("error") || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(
    oauthErrorCode ? OAUTH_ERROR_MESSAGES[oauthErrorCode] || "Sign-in failed." : ""
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }

    setError("");
    setIsSubmitting(true);
    const result = await loginWithServer(email, password);
    setIsSubmitting(false);

    if (result.ok && result.user) {
      toast({
        title: "Signed in to Rento",
        description: `Welcome back, ${result.user.name}`,
        variant: "success",
      });
      if (nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")) {
        router.push(nextPath);
      } else if (result.user.role === "ADMIN") {
        router.push("/admin");
      } else if (result.user.role === "OWNER") {
        router.push("/owner");
      } else {
        router.push("/browse");
      }
    } else {
      setError(result.error || "Invalid email or password");
    }
  };

  const quickLogin = async (
    demoEmail: string,
    roleLabel: string,
    redirectPath: string
  ) => {
    setError("");
    setIsSubmitting(true);
    const result = await loginWithServer(demoEmail, "password123");
    setIsSubmitting(false);

    if (result.ok) {
      toast({
        title: `Signed in as ${roleLabel}`,
        description: `Active session: ${demoEmail}`,
        variant: "success",
      });
      router.push(
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : redirectPath
      );
    } else {
      setError(result.error || "Unable to sign in with demo account");
    }
  };

  const googleHref = nextPath
    ? `/api/auth/google?next=${encodeURIComponent(nextPath)}`
    : "/api/auth/google";

  return (
    <div className="min-h-[85vh] flex items-center justify-center p-4 py-12 bg-ledger-grid">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link href="/" className="flex items-center gap-2.5 mb-5">
            <div className="w-10 h-10 bg-primary text-primary-foreground rounded-xl flex items-center justify-center shadow-xs">
              <Package className="w-5 h-5" />
            </div>
            <span className="font-extrabold font-display text-2xl tracking-tight text-foreground">
              Rento
            </span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-foreground">
            Welcome back
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Sign in to manage your equipment bookings, listings, and escrow payouts
          </p>
        </div>

        <div className="bg-card border border-border shadow-md rounded-2xl p-6 sm:p-8 space-y-5">
          {error && (
            <div className="p-3 text-xs font-medium text-destructive bg-destructive/10 border border-destructive/20 rounded-lg">
              {error}
            </div>
          )}

          {/* Google OAuth Sign-In */}
          <a
            href={googleHref}
            className="w-full h-11 inline-flex items-center justify-center gap-2.5 rounded-lg border border-border bg-background hover:bg-muted text-sm font-semibold text-foreground transition-colors"
          >
            <GoogleIcon />
            Continue with Google
          </a>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase font-mono">
              <span className="bg-card px-2.5 text-muted-foreground">
                or sign in with email
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 font-bold gap-2"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              {isSubmitting ? "Signing in..." : "Login"}
            </Button>
          </form>

          {/* Instant Role Evaluation Bar */}
          <div className="pt-4 border-t border-border space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                Instant Demo Accounts
              </span>
              <span className="text-[11px] text-muted-foreground font-mono">
                pw: password123
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() =>
                  quickLogin("sneha@example.com", "Verified Renter", "/browse")
                }
              >
                Renter
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() =>
                  quickLogin("arjun@example.com", "Gear Owner", "/owner")
                }
              >
                Owner
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() =>
                  quickLogin("admin@rento.com", "Platform Admin", "/admin")
                }
              >
                Admin
              </Button>
            </div>
          </div>

          <p className="text-center text-xs text-muted-foreground pt-1">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-primary hover:underline font-bold">
              Sign up
            </Link>
          </p>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="w-4 h-4 text-primary" />
          <span>Protected by HTTP-only JWT Sessions &amp; Google OAuth 2.0</span>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[85vh] flex items-center justify-center text-sm text-muted-foreground">
          Loading sign-in...
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
