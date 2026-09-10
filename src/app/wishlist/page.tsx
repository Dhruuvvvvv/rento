"use client";

import { useEffect, useState } from "react";
import { getWishlist } from "@/lib/wishlist";
import { mockListings } from "@/lib/mock-data";
import { ListingCard } from "@/components/listing-card";
import { Heart } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Listing } from "@/lib/types";

export default function WishlistPage() {
  const [wishlistedItems, setWishlistedItems] = useState<Listing[]>([]);

  const loadWishlist = () => {
    try {
      const ids = getWishlist();
      const items = mockListings.filter(l => ids.includes(l.id));
      setWishlistedItems(items);
    } catch (e) {
      if (typeof window !== "undefined") {
        const ids = JSON.parse(localStorage.getItem("rento_wishlist") || "[]");
        setWishlistedItems(mockListings.filter(l => ids.includes(l.id)));
      }
    }
  };

  useEffect(() => {
    loadWishlist();

    const handleWishlistChange = () => {
      loadWishlist();
    };

    window.addEventListener("wishlist-change", handleWishlistChange);
    return () => window.removeEventListener("wishlist-change", handleWishlistChange);
  }, []);

  return (
    <div className="container mx-auto py-8 px-4">
      <h1 className="text-3xl font-bold mb-8">My Wishlist</h1>
      
      {wishlistedItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Heart className="w-16 h-16 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">Your wishlist is empty</h2>
          <p className="text-muted-foreground mb-6">Browse items and save your favorites</p>
          <Link href="/">
            <Button className="bg-primary hover:bg-primary/90 text-white">Browse Items</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {wishlistedItems.map(listing => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      )}
    </div>
  );
}
