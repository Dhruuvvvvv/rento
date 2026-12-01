"use client";

import { useState, useSyncExternalStore } from "react";
import { Heart } from "lucide-react";
import { toggleWishlist, isInWishlist } from "@/lib/wishlist";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

interface WishlistButtonProps {
  listingId: string;
  className?: string;
}

function subscribeWishlist(callback: () => void) {
  window.addEventListener("wishlist-change", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("wishlist-change", callback);
    window.removeEventListener("storage", callback);
  };
}

export function WishlistButton({ listingId, className }: WishlistButtonProps) {
  const wishlisted = useSyncExternalStore(
    subscribeWishlist,
    () => isInWishlist(listingId),
    () => false
  );
  const [animating, setAnimating] = useState(false);
  const { isLoggedIn } = useAuth();
  const { toast } = useToast();

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const newState = toggleWishlist(listingId);
    setAnimating(true);
    setTimeout(() => setAnimating(false), 240);

    // Sync with backend when authenticated (server derives userId from session)
    if (isLoggedIn) {
      fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ listingId }),
      }).catch(() => {});
    }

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
      aria-pressed={wishlisted}
      style={{
        transition:
          "transform 200ms var(--ease-out), background-color 200ms var(--ease-out), border-color 200ms var(--ease-out), box-shadow 200ms var(--ease-out)",
      }}
      className={cn(
        "relative p-2 rounded-full backdrop-blur-md border shadow-xs cursor-pointer",
        wishlisted
          ? "bg-card border-[#D95D39]/45 shadow-[0_4px_12px_-2px_rgba(217,93,57,0.25)]"
          : "bg-card/90 hover:bg-card border-border/80 hover:border-[#D95D39]/35",
        animating && "motion-safe:scale-110",
        className
      )}
      aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
    >
      {animating && wishlisted && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-[#D95D39]/55 motion-safe:animate-ping"
        />
      )}
      <Heart
        className={cn(
          "w-4 h-4 transition-transform duration-200",
          wishlisted
            ? "fill-[#D95D39] text-[#D95D39] scale-105"
            : "text-foreground/75 hover:text-[#D95D39]"
        )}
      />
    </button>
  );
}
