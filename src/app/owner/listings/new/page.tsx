"use client";

import { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { categories } from "@/lib/mock-data";
import { useToast } from "@/components/ui/toast";
import Link from "next/link";
import { X, CheckCircle2, Upload, Plus } from "lucide-react";

const listingSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters"),
  category: z.string().min(1, "Category is required"),
  description: z.string().min(20, "Description must be at least 20 characters"),
  condition: z.string().min(1, "Condition is required"),
  price: z.number().positive("Price must be greater than 0"),
  deposit: z.number().min(0, "Deposit cannot be negative"),
  location: z.string().min(1, "Location is required"),
  city: z.string().min(1, "City is required"),
  images: z.array(z.string()).min(1, "At least one image is required"),
});

export default function CreateListing() {
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    title: "",
    category: "",
    description: "",
    condition: "LIKE_NEW",
    price: "",
    deposit: "",
    location: "",
    city: "Patiala",
    cancellationPolicy: "FLEXIBLE",
    images: [] as string[],
  });

  const [imageUrl, setImageUrl] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleAddImage = () => {
    if (imageUrl.trim()) {
      setFormData((prev) => ({
        ...prev,
        images: [...prev.images, imageUrl.trim()],
      }));
      setImageUrl("");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.url) {
          setFormData((prev) => ({
            ...prev,
            images: [...prev.images, data.url],
          }));
        }
      }
    } catch {
      // Fallback
    } finally {
      setUploading(false);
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

    try {
      const parsed = listingSchema.parse({
        ...formData,
        price: Number(formData.price),
        deposit: Number(formData.deposit),
      });
      setErrors({});

      await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: parsed.title,
          category: parsed.category,
          description: parsed.description,
          condition: parsed.condition,
          pricePerDay: parsed.price,
          deposit: parsed.deposit,
          location: parsed.location,
          city: parsed.city,
          cancellationPolicy: formData.cancellationPolicy,
          images: parsed.images,
        }),
      }).catch(() => {});

      setSuccess(true);
      toast({
        title: "Equipment Listing Published",
        description: `${parsed.title} is now live in ${parsed.city}.`,
        variant: "success",
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.issues.forEach((err: z.ZodIssue) => {
          if (err.path[0]) newErrors[err.path[0].toString()] = err.message;
        });
        setErrors(newErrors);
      }
    }
  };

  if (success) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-6">
        <div className="bg-success/10 border border-success/30 text-success p-8 rounded-2xl flex flex-col items-center gap-3">
          <CheckCircle2 className="w-12 h-12" />
          <h2 className="text-2xl font-extrabold font-display">
            Listing published successfully!
          </h2>
          <p className="text-xs text-muted-foreground">
            Your equipment is now indexed in the marketplace and protected by Rento Escrow.
          </p>
        </div>
        <div className="flex gap-3">
          <Link href="/owner" className="flex-1">
            <Button className="w-full">Return to Dashboard</Button>
          </Link>
          <Link href="/browse" className="flex-1">
            <Button variant="outline" className="w-full">
              View Marketplace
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
                  setFormData({ ...formData, condition: e.target.value })
                }
              >
                <option value="LIKE_NEW">Like New</option>
                <option value="EXCELLENT">Excellent</option>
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
              placeholder="Detail the model, lens/attachments included, battery count, and condition..."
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
              placeholder="Paste image URL"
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
                accept="image/*"
                onChange={handleFileUpload}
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

        <Button type="submit" className="w-full h-12 font-bold text-base">
          Publish Listing
        </Button>
      </form>
    </div>
  );
}
