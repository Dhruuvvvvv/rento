"use client";

import { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { categories } from "@/lib/mock-data";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/components/ui/toast";
import Link from "next/link";
import {
  X,
  CheckCircle2,
  Upload,
  Loader2,
  Lock,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

const listingSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  category: z.string().min(1, "Category is required"),
  description: z.string().min(20, "Description must be at least 20 characters"),
  condition: z.enum(["NEW", "LIKE_NEW", "GOOD", "FAIR"]),
  price: z.number().positive("Price must be greater than 0"),
  deposit: z.number().min(0, "Deposit cannot be negative"),
  location: z.string().min(2, "Location is required"),
  city: z.string().min(2, "City is required"),
  images: z.array(z.string().min(1)).min(1, "At least one image is required"),
});

export default function CreateListing() {
  const { user, isLoading: authLoading, refreshUser } = useAuth();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    title: "",
    category: "",
    description: "",
    condition: "LIKE_NEW" as "NEW" | "LIKE_NEW" | "GOOD" | "FAIR",
    price: "",
    deposit: "",
    location: "",
    city: "Patiala",
    cancellationPolicy: "FLEXIBLE",
    allowBidding: true,
    minBidDailyRate: "",
    images: [] as string[],
  });

  const [imageUrl, setImageUrl] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [createdListingId, setCreatedListingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleAddImage = () => {
    const trimmed = imageUrl.trim();
    if (!trimmed) return;
    if (
      !trimmed.startsWith("http://") &&
      !trimmed.startsWith("https://") &&
      !trimmed.startsWith("/")
    ) {
      setErrors((prev) => ({
        ...prev,
        images: "Please enter a valid https:// image URL or upload a file.",
      }));
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.images;
      return next;
    });
    setFormData((prev) => ({
      ...prev,
      images: [...prev.images, trimmed],
    }));
    setImageUrl("");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setServerError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.url) {
        setFormData((prev) => ({
          ...prev,
          images: [...prev.images, data.url],
        }));
        setErrors((prev) => {
          const next = { ...prev };
          delete next.images;
          return next;
        });
        toast({
          title: "Photo Uploaded",
          description: "Equipment photo attached to your listing.",
          variant: "success",
        });
      } else {
        const msg = data?.error || "Image upload failed. Try a smaller JPEG/PNG/WebP.";
        setServerError(msg);
        toast({ title: "Upload Failed", description: msg, variant: "error" });
      }
    } catch {
      const msg = "Network error while uploading image.";
      setServerError(msg);
      toast({ title: "Upload Failed", description: msg, variant: "error" });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleRemoveImage = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");

    const parsed = listingSchema.safeParse({
      ...formData,
      price: Number(formData.price),
      deposit: formData.deposit === "" ? 0 : Number(formData.deposit),
    });

    if (!parsed.success) {
      const newErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err: z.ZodIssue) => {
        if (err.path[0]) newErrors[err.path[0].toString()] = err.message;
      });
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: parsed.data.title,
          category: parsed.data.category,
          description: parsed.data.description,
          condition: parsed.data.condition,
          pricePerDay: parsed.data.price,
          securityDeposit: parsed.data.deposit,
          allowBidding: formData.allowBidding,
          minBidDailyRate:
            formData.allowBidding && formData.minBidDailyRate !== ""
              ? Number(formData.minBidDailyRate)
              : null,
          location: parsed.data.location,
          city: parsed.data.city,
          cancellationPolicy: formData.cancellationPolicy,
          images: parsed.data.images,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg = data?.error || "Failed to publish listing. Please check your inputs.";
        setServerError(msg);
        toast({
          title: "Could Not Publish Listing",
          description: msg,
          variant: "error",
        });
        return;
      }

      await refreshUser();
      setCreatedListingId(data?.listing?.id || "published");
      toast({
        title: "Equipment Listing Published Live",
        description: `${parsed.data.title} is now live in ${parsed.data.city}.`,
        variant: "success",
      });
    } catch {
      const msg = "Network error while publishing listing. Please try again.";
      setServerError(msg);
      toast({ title: "Publish Failed", description: msg, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-extrabold font-display text-foreground">
          Sign in to Publish Equipment
        </h1>
        <p className="text-sm text-muted-foreground">
          Create a free account or sign in with Google to list your gear on Rento and
          start receiving escrow-protected bookings.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link href="/login?next=/owner/listings/new">
            <Button className="font-bold px-6">Sign In</Button>
          </Link>
          <Link href="/register">
            <Button variant="outline" className="px-6">
              Create Account
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (createdListingId) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-6">
        <div className="bg-success/10 border border-success/30 text-success p-8 rounded-2xl flex flex-col items-center gap-3">
          <CheckCircle2 className="w-12 h-12" />
          <h2 className="text-2xl font-extrabold font-display">
            Listing published to database!
          </h2>
          <p className="text-xs text-muted-foreground">
            Your equipment is now live in the marketplace and ready for real bookings.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          {createdListingId !== "published" && (
            <Link href={`/listing/${createdListingId}`} className="flex-1">
              <Button className="w-full gap-1.5 font-bold">
                <ExternalLink className="w-4 h-4" />
                View Live Listing
              </Button>
            </Link>
          )}
          <Link href="/owner" className="flex-1">
            <Button variant="outline" className="w-full">
              Owner Studio
            </Button>
          </Link>
          <Link href="/browse" className="flex-1">
            <Button variant="outline" className="w-full">
              Browse Marketplace
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-10 px-4 sm:px-6">
      <div className="mb-8">
        <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold mb-1">
          Owner Inventory Onboarding
        </p>
        <h1 className="text-3xl font-extrabold font-display text-foreground">
          List New Item
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-8 bg-card p-6 sm:p-8 rounded-2xl border border-border shadow-xs"
      >
        {serverError && (
          <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 flex items-start gap-2.5 text-xs text-destructive">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="font-medium">{serverError}</p>
          </div>
        )}

        {/* Item Details */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold font-display border-b border-border pb-2">
            01 / Equipment Specifications
          </h2>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Title</label>
            <Input
              type="text"
              placeholder="e.g., Sony Alpha A7 III Full-Frame Mirrorless Camera"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
            />
            {errors.title && (
              <p className="text-destructive text-xs mt-1">{errors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Category
              </label>
              <select
                className="w-full h-10 border border-border rounded-lg px-3 bg-card text-sm"
                value={formData.category}
                onChange={(e) =>
                  setFormData({ ...formData, category: e.target.value })
                }
              >
                <option value="">Select Category...</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p className="text-destructive text-xs mt-1">
                  {errors.category}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Condition
              </label>
              <select
                className="w-full h-10 border border-border rounded-lg px-3 bg-card text-sm"
                value={formData.condition}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    condition: e.target.value as "NEW" | "LIKE_NEW" | "GOOD" | "FAIR",
                  })
                }
              >
                <option value="NEW">Brand New</option>
                <option value="LIKE_NEW">Like New</option>
                <option value="GOOD">Good / Field Tested</option>
                <option value="FAIR">Fair</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Description &amp; Included Accessories
            </label>
            <textarea
              className="w-full border border-border rounded-lg p-3 bg-card text-sm h-28"
              placeholder="Detail the model, lens/attachments included, battery count, and condition (at least 20 characters)..."
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
            />
            {errors.description && (
              <p className="text-destructive text-xs mt-1">
                {errors.description}
              </p>
            )}
          </div>
        </section>

        {/* Pricing */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold font-display border-b border-border pb-2">
            02 / Daily Rate &amp; Security Deposit
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Price per day (₹)
              </label>
              <Input
                type="number"
                min="1"
                placeholder="1500"
                value={formData.price}
                onChange={(e) =>
                  setFormData({ ...formData, price: e.target.value })
                }
              />
              {errors.price && (
                <p className="text-destructive text-xs mt-1">{errors.price}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Refundable Security Deposit (₹)
              </label>
              <Input
                type="number"
                min="0"
                placeholder="5000"
                value={formData.deposit}
                onChange={(e) =>
                  setFormData({ ...formData, deposit: e.target.value })
                }
              />
              {errors.deposit && (
                <p className="text-destructive text-xs mt-1">
                  {errors.deposit}
                </p>
              )}
            </div>
          </div>
          {/* Negotiation & Bidding Controls */}
          <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-foreground">
                  Negotiation &amp; Bidding
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Allow renters to submit competing daily offers ranked by our
                  Renter Rating &amp; Bid Score.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={formData.allowBidding}
                  onChange={(e) =>
                    setFormData({ ...formData, allowBidding: e.target.checked })
                  }
                  className="rounded border-border accent-primary w-4 h-4"
                />
                Allow Renters to Bid
              </label>
            </div>

            {formData.allowBidding && (
              <div className="pt-2 border-t border-border/70">
                <label className="block text-xs font-semibold mb-1.5">
                  Minimum Bid Price (₹/day, Optional)
                </label>
                <Input
                  type="number"
                  min="1"
                  placeholder={
                    formData.price
                      ? `Defaults to ₹${Math.round(Number(formData.price) * 0.7)} (70% of base)`
                      : "Defaults to 70% of base daily price"
                  }
                  value={formData.minBidDailyRate}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      minBidDailyRate: e.target.value,
                    })
                  }
                  className="font-mono text-xs"
                />
              </div>
            )}
          </div>
        </section>

        {/* Location */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold font-display border-b border-border pb-2">
            03 / Handover Location
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Neighborhood / Pickup Landmark
              </label>
              <Input
                type="text"
                placeholder="Model Town, Phase 2"
                value={formData.location}
                onChange={(e) =>
                  setFormData({ ...formData, location: e.target.value })
                }
              />
              {errors.location && (
                <p className="text-destructive text-xs mt-1">
                  {errors.location}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">City</label>
              <select
                className="w-full h-10 border border-border rounded-lg px-3 bg-card text-sm"
                value={formData.city}
                onChange={(e) =>
                  setFormData({ ...formData, city: e.target.value })
                }
              >
                <option value="Patiala">Patiala</option>
                <option value="Chandigarh">Chandigarh</option>
                <option value="Mohali">Mohali</option>
                <option value="Delhi">Delhi NCR</option>
                <option value="Amritsar">Amritsar</option>
                <option value="Bengaluru">Bengaluru</option>
                <option value="Mumbai">Mumbai</option>
              </select>
            </div>
          </div>
        </section>

        {/* Images */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold font-display border-b border-border pb-2">
            04 / Equipment Photos
          </h2>
          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              type="url"
              placeholder="Paste image URL (https://...)"
              className="flex-1"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
            <Button type="button" onClick={handleAddImage} variant="secondary">
              Add
            </Button>
            <label className="inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-lg border border-border bg-muted hover:bg-muted/80 text-xs font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? "Uploading..." : "Upload File"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleFileUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>
          </div>
          {errors.images && (
            <p className="text-destructive text-xs mt-1">{errors.images}</p>
          )}

          {formData.images.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-3">
              {formData.images.map((url, i) => (
                <div
                  key={i}
                  className="relative group rounded-xl overflow-hidden border border-border aspect-[4/3] bg-muted"
                >
                  <img
                    src={url}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(i)}
                    className="absolute top-2 right-2 p-1 rounded-full bg-foreground/80 text-white hover:bg-destructive cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <Button
          type="submit"
          disabled={submitting || uploading}
          className="w-full h-12 font-bold text-base gap-2"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          {submitting ? "Publishing to Database..." : "Publish Listing"}
        </Button>
      </form>
    </div>
  );
}
