"use client";

import { useEffect, useState, useCallback } from "react";
import { getWishlist } from "@/lib/wishlist";
import { useAuth } from "@/contexts/auth-context";
import { ListingCard } from "@/components/listing-card";
import { EmptyState3D } from "@/components/3d/EmptyState3D";
import { Modal } from "@/components/ui/modal";
import { Heart, Trash2, Loader2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Listing } from "@/lib/types";

export default function WishlistPage() {
  const { isLoggedIn } = useAuth();
  const [wishlistedItems, setWishlistedItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const loadWishlist = useCallback(async () => {
    setLoading(true);
    try {
      if (isLoggedIn) {
        const res = await fetch("/api/wishlist", { credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.listings)) {
            setWishlistedItems(data.listings);
            if (Array.isArray(data.listingIds)) {
              localStorage.setItem("rento_wishlist", JSON.stringify(data.listingIds));
            }
            setLoading(false);
            return;
          }
        }
      }

      // Guest fallback: fetch live catalog and filter by local wishlist IDs
      const ids = getWishlist();
      if (ids.length === 0) {
        setWishlistedItems([]);
        setLoading(false);
        return;
      }
      const res = await fetch("/api/listings?limit=100");
      if (res.ok) {
        const data = await res.json();
        const all: Listing[] = Array.isArray(data?.listings) ? data.listings : [];
        setWishlistedItems(all.filter((l) => ids.includes(l.id)));
      }
    } catch {
      // Keep current list on transient failure
    } finally {
      setLoading(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadWishlist();
    });
    const handleWishlistChange = () => void loadWishlist();
    window.addEventListener("wishlist-change", handleWishlistChange);
    return () => {
      active = false;
      window.removeEventListener("wishlist-change", handleWishlistChange);
    };
  }, [loadWishlist]);

  const handleConfirmClearAll = async () => {
    if (isLoggedIn) {
      await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ clearAll: true }),
      }).catch(() => {});
    }
    localStorage.setItem("rento_wishlist", "[]");
    setWishlistedItems([]);
    setConfirmClearOpen(false);
    window.dispatchEvent(new CustomEvent("wishlist-change"));
  };

  return (
    <div className="min-h-screen bg-background py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 pb-6 border-b border-border">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold mb-1">
              Saved Equipment Collection
            </p>
            <h1 className="text-3xl font-extrabold font-display text-foreground">
              My Wishlist
            </h1>
          </div>
          {wishlistedItems.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirmClearOpen(true)}
              className="gap-1.5 text-muted-foreground"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear Saved Items
            </Button>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 gap-2 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading saved items...
          </div>
        ) : wishlistedItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center bg-card rounded-2xl border border-border">
            <EmptyState3D
              categoryKey="cameras"
              FallbackIcon={Heart}
              label="Empty wishlist 3D camera illustration"
            />
            <h2 className="text-xl font-bold font-display mb-1">
              Your wishlist is empty
            </h2>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm">
              Save cameras, tools, and outdoor gear while browsing so you can compare
              daily rates and book when your project starts.
            </p>
            <Button asChild>
              <Link href="/browse">Browse Items</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {wishlistedItems.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </div>

      <Modal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Clear Saved Wishlist?"
        description="This will remove all items from your saved collection."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setConfirmClearOpen(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleConfirmClearAll}>
            Clear All
          </Button>
        </div>
      </Modal>
    </div>
  );
}
