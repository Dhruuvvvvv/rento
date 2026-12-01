"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { Package, Store, ShoppingBag, ShieldCheck, Loader2 } from "lucide-react";
import { z } from "zod";

const registerSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Invalid email format"),
  phone: z.string().min(10, "Phone number should be at least 10 digits"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  city: z.string().min(2, "City is required"),
});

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

export default function RegisterPage() {
  const router = useRouter();
  const { registerWithServer } = useAuth();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    city: "Patiala",
  });
  const [role, setRole] = useState<"RENTER" | "OWNER">("RENTER");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.id]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");

    const parsed = registerSchema.safeParse(formData);
    if (!parsed.success) {
      const newErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err: z.ZodIssue) => {
        if (err.path[0]) {
          newErrors[err.path[0].toString()] = err.message;
        }
      });
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    const result = await registerWithServer({
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      password: formData.password,
      role,
      city: formData.city,
    });
    setIsSubmitting(false);

    if (result.ok && result.user) {
      toast({
        title: "Account Created",
        description: `Welcome to Rento, ${result.user.name}!`,
        variant: "success",
      });
      router.push(role === "OWNER" ? "/owner" : "/browse");
    } else {
      setServerError(result.error || "Could not create account. Please try again.");
    }
  };

  return (
    <div className="min-h-[90vh] flex items-center justify-center p-4 py-12 bg-ledger-grid">
      <div className="w-full max-w-xl space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link href="/" className="flex items-center gap-2.5 mb-5">
            <div className="w-10 h-10 bg-primary text-primary-foreground rounded-xl flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <span className="font-extrabold font-display text-2xl tracking-tight text-foreground">
              Rento
            </span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-foreground">
            Create your account
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Join India&apos;s verified peer-to-peer equipment rental community
          </p>
        </div>

        <div className="bg-card border border-border shadow-md rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <Label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Select Primary Account Mode
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole("RENTER")}
                className={`flex flex-col items-center p-4 rounded-xl border-2 transition-all cursor-pointer ${
                  role === "RENTER"
                    ? "border-primary bg-primary/6 text-primary"
                    : "border-border hover:border-primary/40 text-muted-foreground"
                }`}
              >
                <ShoppingBag className="w-7 h-7 mb-1.5" />
                <span className="font-bold text-sm text-foreground">
                  Rent Items
                </span>
                <span className="text-xs mt-0.5 text-muted-foreground text-center">
                  I want to borrow verified gear near me
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRole("OWNER")}
                className={`flex flex-col items-center p-4 rounded-xl border-2 transition-all cursor-pointer ${
                  role === "OWNER"
                    ? "border-primary bg-primary/6 text-primary"
                    : "border-border hover:border-primary/40 text-muted-foreground"
                }`}
              >
                <Store className="w-7 h-7 mb-1.5" />
                <span className="font-bold text-sm text-foreground">
                  List Items
                </span>
                <span className="text-xs mt-0.5 text-muted-foreground text-center">
                  I want to rent out my equipment &amp; earn
                </span>
              </button>
            </div>
          </div>

          <a
            href={`/api/auth/google?role=${role}&next=${encodeURIComponent(
              role === "OWNER" ? "/owner" : "/browse"
            )}`}
            className="w-full h-11 inline-flex items-center justify-center gap-2.5 rounded-lg border border-border bg-background hover:bg-muted text-sm font-semibold text-foreground transition-colors"
          >
            <GoogleIcon />
            Continue with Google as {role === "OWNER" ? "Equipment Owner" : "Renter"}
          </a>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase font-mono">
              <span className="bg-card px-2.5 text-muted-foreground">
                or register with email
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {serverError && (
              <div className="p-3 text-xs font-medium text-destructive bg-destructive/10 border border-destructive/20 rounded-lg">
                {serverError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  placeholder="Aarav Mehta"
                  value={formData.name}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
                {errors.name && (
                  <p className="text-xs text-destructive">{errors.name}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  placeholder="+91 98765 43210"
                  value={formData.phone}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
                {errors.phone && (
                  <p className="text-xs text-destructive">{errors.phone}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  disabled={isSubmitting}
                />
                {errors.email && (
                  <p className="text-xs text-destructive">{errors.email}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="city">Primary City</Label>
                <select
                  id="city"
                  value={formData.city}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  className="flex h-10 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
                >
                  <option value="Patiala">Patiala</option>
                  <option value="Chandigarh">Chandigarh</option>
                  <option value="Mohali">Mohali</option>
                  <option value="Delhi">Delhi NCR</option>
                  <option value="Amritsar">Amritsar</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="At least 6 characters"
                value={formData.password}
                onChange={handleChange}
                disabled={isSubmitting}
              />
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password}</p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 font-bold gap-2"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {isSubmitting ? "Creating account..." : "Create Account"}
            </Button>
          </form>

          <p className="text-center text-xs text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="text-primary hover:underline font-bold">
              Login
            </Link>
          </p>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="w-4 h-4 text-primary" />
          <span>Instant KYC &amp; Email verification available inside account settings</span>
        </div>
      </div>
    </div>
  );
}
