"use client";

import { useEffect, useState } from "react";
import { getWishlist } from "@/lib/wishlist";
import { mockListings } from "@/lib/mock-data";
import { ListingCard } from "@/components/listing-card";
import { EmptyState3D } from "@/components/3d/EmptyState3D";
import { Heart, Trash2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Listing } from "@/lib/types";

export default function WishlistPage() {
  const [wishlistedItems, setWishlistedItems] = useState<Listing[]>([]);

  const loadWishlist = () => {
    try {
      const ids = getWishlist();
      const items = mockListings.filter((l) => ids.includes(l.id));
      setWishlistedItems(items);
    } catch {
      if (typeof window !== "undefined") {
        const ids = JSON.parse(localStorage.getItem("rento_wishlist") || "[]");
        setWishlistedItems(mockListings.filter((l) => ids.includes(l.id)));
      }
    }
  };

  useEffect(() => {
    loadWishlist();
    const handleWishlistChange = () => loadWishlist();
    window.addEventListener("wishlist-change", handleWishlistChange);
    return () => window.removeEventListener("wishlist-change", handleWishlistChange);
  }, []);

  const clearAll = () => {
    localStorage.setItem("rento_wishlist", "[]");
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
              onClick={clearAll}
              className="gap-1.5 text-muted-foreground"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Saved Items
            </Button>
          )}
        </div>

        {wishlistedItems.length === 0 ? (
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
            <Link href="/browse">
              <Button>Browse Items</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {wishlistedItems.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
