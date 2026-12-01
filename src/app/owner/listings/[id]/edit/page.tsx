"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { categories } from "@/lib/mock-data";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { ArrowLeft, Loader2, Lock } from "lucide-react";

export default function EditListingPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoggedIn, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [pricePerDay, setPricePerDay] = useState("");
  const [deposit, setDeposit] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("Cameras");
  const [allowBidding, setAllowBidding] = useState(true);
  const [minBidDailyRate, setMinBidDailyRate] = useState("");
  const [ownerId, setOwnerId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/listings/${id}`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        const l = data?.listing;
        if (!l) {
          setNotFoundError(true);
          return;
        }
        setTitle(l.title || "");
        setPricePerDay(String(l.pricePerDay ?? ""));
        setDeposit(String(l.securityDeposit ?? l.deposit ?? 0));
        setDescription(l.description || "");
        setLocation(l.location || "");
        setCategory(l.category || "Cameras");
        setAllowBidding(l.allowBidding !== false);
        setMinBidDailyRate(l.minBidDailyRate ? String(l.minBidDailyRate) : "");
        setOwnerId(l.ownerId || null);
      })
      .catch(() => {
        if (active) setNotFoundError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/listings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title,
          category,
          pricePerDay: Number(pricePerDay),
          securityDeposit: Number(deposit),
          allowBidding,
          minBidDailyRate:
            allowBidding && minBidDailyRate !== ""
              ? Number(minBidDailyRate)
              : null,
          description,
          location,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Update Failed",
          description: data.error || "Could not save listing changes.",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Listing Updated",
        description: `Changes to "${title}" have been saved.`,
        variant: "success",
      });
      router.push("/owner");
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to reach the server. Please try again.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading listing...
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-4 text-center space-y-4">
        <Lock className="w-10 h-10 text-muted-foreground" />
        <h1 className="text-xl font-bold font-display">Sign in required</h1>
        <p className="text-sm text-muted-foreground">
          You must sign in as the listing owner to edit this equipment.
        </p>
        <Button asChild>
          <Link href={`/login?next=/owner/listings/${id}/edit`}>Sign In</Link>
        </Button>
      </div>
    );
  }

  if (notFoundError) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-4 text-center space-y-4">
        <h1 className="text-xl font-bold font-display">Listing not found</h1>
        <Button asChild variant="outline">
          <Link href="/owner">Back to Owner Studio</Link>
        </Button>
      </div>
    );
  }

  if (ownerId && user?.id !== ownerId && user?.role !== "ADMIN") {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-4 text-center space-y-4">
        <Lock className="w-10 h-10 text-destructive" />
        <h1 className="text-xl font-bold font-display">Access Denied</h1>
        <p className="text-sm text-muted-foreground">
          You do not have permission to edit this listing.
        </p>
        <Button asChild variant="outline">
          <Link href="/owner">Back to Owner Studio</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => router.back()}
        className="mb-4 gap-1.5"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Owner Studio
      </Button>

      <h1 className="text-2xl font-extrabold font-display mb-6">
        Edit Equipment Listing
      </h1>

      <form
        onSubmit={handleSave}
        className="bg-card border border-border rounded-2xl p-6 space-y-5"
      >
        <div>
          <Label htmlFor="edit-title" className="text-xs font-semibold block mb-1.5">
            Title
          </Label>
          <Input
            id="edit-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="edit-category" className="text-xs font-semibold block mb-1.5">
              Category
            </Label>
            <select
              id="edit-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 rounded-lg border border-border bg-card px-3 text-sm"
            >
              {categories.map((c) => (
                <option key={c.slug} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="edit-location" className="text-xs font-semibold block mb-1.5">
              Location
            </Label>
            <Input
              id="edit-location"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="edit-price" className="text-xs font-semibold block mb-1.5">
              Price per Day (₹)
            </Label>
            <Input
              id="edit-price"
              type="number"
              min={1}
              required
              value={pricePerDay}
              onChange={(e) => setPricePerDay(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="edit-deposit" className="text-xs font-semibold block mb-1.5">
              Security Deposit (₹)
            </Label>
            <Input
              id="edit-deposit"
              type="number"
              min={0}
              required
              value={deposit}
              onChange={(e) => setDeposit(e.target.value)}
            />
          </div>
        </div>

        {/* Negotiation & Bidding */}
        <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-foreground">
                Negotiation &amp; Bidding
              </p>
              <p className="text-[11px] text-muted-foreground">
                Allow renters to submit competing offers ranked by Renter Rating
                &amp; Bid Score.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={allowBidding}
                onChange={(e) => setAllowBidding(e.target.checked)}
                className="rounded border-border accent-primary w-4 h-4"
              />
              Allow Renters to Bid
            </label>
          </div>
          {allowBidding && (
            <div className="pt-2 border-t border-border/70">
              <Label
                htmlFor="edit-min-bid"
                className="text-xs font-semibold block mb-1.5"
              >
                Minimum Bid Price (₹/day, Optional)
              </Label>
              <Input
                id="edit-min-bid"
                type="number"
                min={1}
                placeholder={`Defaults to ₹${Math.round(Number(pricePerDay || 1000) * 0.7)} (70% of base)`}
                value={minBidDailyRate}
                onChange={(e) => setMinBidDailyRate(e.target.value)}
                className="font-mono text-xs"
              />
            </div>
          )}
        </div>

        <div>
          <Label htmlFor="edit-description" className="text-xs font-semibold block mb-1.5">
            Description
          </Label>
          <textarea
            id="edit-description"
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-border bg-background p-3 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/owner")}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}
