"use client";

import { useState, useEffect } from "react";
import { Heart } from "lucide-react";
import { toggleWishlist, isInWishlist } from "@/lib/wishlist";
import { cn } from "@/lib/utils";

interface WishlistButtonProps {
  listingId: string;
  className?: string;
}

export function WishlistButton({ listingId, className }: WishlistButtonProps) {
  const [wishlisted, setWishlisted] = useState(false);

  useEffect(() => {
    setWishlisted(isInWishlist(listingId));
  }, [listingId]);

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const newState = toggleWishlist(listingId);
    setWishlisted(newState);
    // Dispatch custom event so wishlist page can react
    window.dispatchEvent(new CustomEvent("wishlist-change"));
  };

  return (
    <button
      onClick={handleToggle}
      className={cn(
        "p-2 rounded-full bg-white/80 backdrop-blur-sm hover:bg-white shadow-sm transition-all duration-200 cursor-pointer",
        className
      )}
      aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
    >
      <Heart
        className={cn(
          "w-4 h-4 transition-colors",
          wishlisted
            ? "fill-red-500 text-red-500"
            : "text-gray-600 hover:text-red-500"
        )}
      />
    </button>
  );
}
