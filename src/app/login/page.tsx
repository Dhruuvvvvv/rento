"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { Package, ShieldCheck, Sparkles, Lock } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please fill in all fields");
      return;
    }

    const success = login(email, password);
    if (success) {
      toast({
        title: "Signed in to Rento",
        description: `Welcome back, ${email}`,
        variant: "success",
      });
      if (email.toLowerCase().includes("admin")) {
        router.push("/admin");
      } else {
        router.push("/browse");
      }
    } else {
      setError("Invalid credentials");
    }
  };

  const quickLogin = (demoEmail: string, roleLabel: string, redirectPath: string) => {
    login(demoEmail, "password123");
    toast({
      title: `Signed in as ${roleLabel}`,
      description: `Active session: ${demoEmail}`,
      variant: "success",
    });
    router.push(redirectPath);
  };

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

        <div className="bg-card border border-border shadow-md rounded-2xl p-6 sm:p-8 space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 text-xs font-medium text-destructive bg-destructive/10 border border-destructive/20 rounded-lg">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
              />
            </div>

            <Button type="submit" className="w-full h-11 font-bold gap-2">
              <Lock className="w-4 h-4" />
              Login
            </Button>
          </form>

          {/* Instant Role Evaluation Bar */}
          <div className="pt-5 border-t border-border space-y-3">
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
                onClick={() =>
                  quickLogin("admin@rento.com", "Platform Admin", "/admin")
                }
              >
                Admin
              </Button>
            </div>
          </div>

          <p className="text-center text-xs text-muted-foreground pt-2">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-primary hover:underline font-bold">
              Sign up
            </Link>
          </p>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="w-4 h-4 text-primary" />
          <span>Protected by HTTP-only JWT Sessions &amp; KYC Verification</span>
        </div>
      </div>
    </div>
  );
}
