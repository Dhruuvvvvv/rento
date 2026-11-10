"use client";

import { useState, useEffect } from "react";
import { Heart } from "lucide-react";
import { toggleWishlist, isInWishlist } from "@/lib/wishlist";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

interface WishlistButtonProps {
  listingId: string;
  className?: string;
}

export function WishlistButton({ listingId, className }: WishlistButtonProps) {
  const [wishlisted, setWishlisted] = useState(false);
  const [animating, setAnimating] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setWishlisted(isInWishlist(listingId));
    const handleSync = () => setWishlisted(isInWishlist(listingId));
    window.addEventListener("wishlist-change", handleSync);
    return () => window.removeEventListener("wishlist-change", handleSync);
  }, [listingId]);

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const newState = toggleWishlist(listingId);
    setWishlisted(newState);
    setAnimating(true);
    setTimeout(() => setAnimating(false), 240);

    // Sync with backend if authenticated
    fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ listingId }),
    }).catch(() => {});

    window.dispatchEvent(new CustomEvent("wishlist-change"));

    toast({
      title: newState ? "Saved to Wishlist" : "Removed from Wishlist",
      description: newState
        ? "You can compare and book this gear anytime from your saved items."
        : "Item removed from your saved collection.",
      variant: "info",
    });
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      style={{
        transition: "transform 180ms var(--ease-out), background-color 180ms var(--ease-out)",
      }}
      className={cn(
        "p-2 rounded-full bg-card/90 backdrop-blur-md hover:bg-card border border-border/80 shadow-xs cursor-pointer",
        animating && "scale-115",
        className
      )}
      aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
    >
      <Heart
        className={cn(
          "w-4 h-4 transition-colors",
          wishlisted
            ? "fill-[#D95D39] text-[#D95D39]"
            : "text-foreground/75 hover:text-[#D95D39]"
        )}
      />
    </button>
  );
}
