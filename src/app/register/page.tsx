"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { Package, Store, ShoppingBag, ShieldCheck } from "lucide-react";
import { z } from "zod";

const registerSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Invalid email format"),
  phone: z.string().min(10, "Phone number should be at least 10 digits"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  city: z.string().min(2, "City is required"),
});

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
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

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.id]: e.target.value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      registerSchema.parse(formData);
      setErrors({});
      const success = register(
        formData.name,
        formData.email,
        formData.phone,
        role,
        formData.password,
        formData.city
      );
      if (success) {
        toast({
          title: "Account Created",
          description: `Welcome to Rento, ${formData.name}!`,
          variant: "success",
        });
        router.push("/browse");
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.issues.forEach((err: z.ZodIssue) => {
          if (err.path[0]) {
            newErrors[err.path[0].toString()] = err.message;
          }
        });
        setErrors(newErrors);
      }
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

        <div className="bg-card border border-border shadow-md rounded-2xl p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  placeholder="Aarav Mehta"
                  value={formData.name}
                  onChange={handleChange}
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
              />
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password}</p>
              )}
            </div>

            <Button type="submit" className="w-full h-11 font-bold">
              Create Account
            </Button>
          </form>

          <p className="text-center text-xs text-muted-foreground mt-6">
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
