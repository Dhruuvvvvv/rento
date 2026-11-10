"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KeyRound, CheckCircle2, ArrowLeft } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [devResetToken, setDevResetToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (data?.devResetToken) {
        setDevResetToken(data.devResetToken);
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false);
      setSubmitted(true);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4 bg-ledger-grid">
      <div className="w-full max-w-md bg-card border border-border rounded-2xl p-6 sm:p-8 shadow-md space-y-6">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Login
        </Link>

        {!submitted ? (
          <>
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <h1 className="text-2xl font-extrabold font-display text-foreground">
                Reset Your Password
              </h1>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Enter the email address associated with your Rento account and we&apos;ll
                generate a one-time password recovery link.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reset-email">Account Email</Label>
                <Input
                  id="reset-email"
                  type="email"
                  required
                  placeholder="sneha@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full h-11 font-bold">
                {loading ? "Generating Recovery Link..." : "Send Recovery Link"}
              </Button>
            </form>
          </>
        ) : (
          <div className="space-y-4 text-center py-4">
            <div className="w-12 h-12 rounded-full bg-success/15 text-success flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold font-display text-foreground">
              Recovery Instructions Dispatched
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              If an account exists for <strong className="text-foreground">{email}</strong>,
              a password reset token has been generated.
            </p>
            {devResetToken && (
              <div className="p-3 rounded-xl bg-muted border border-border text-left space-y-2">
                <p className="text-[11px] font-mono uppercase text-primary font-bold">
                  Development Mode Direct Reset Link:
                </p>
                <Link
                  href={`/reset-password?token=${encodeURIComponent(devResetToken)}`}
                  className="block text-xs font-mono text-primary underline break-all"
                >
                  /reset-password?token={devResetToken.slice(0, 24)}...
                </Link>
              </div>
            )}
            <Link href="/reset-password">
              <Button variant="outline" className="w-full mt-2">
                Proceed to Password Reset Form
              </Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

