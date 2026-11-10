"use client";

import Link from "next/link";
import { Star, MapPin, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { WishlistButton } from "@/components/wishlist-button";
import { formatCurrency, getDistanceText } from "@/lib/utils";
import type { Listing } from "@/lib/types";

interface ListingCardProps {
  listing: Listing;
}

const CONDITION_LABELS: Record<string, string> = {
  LIKE_NEW: "Like New",
  EXCELLENT: "Excellent",
  GOOD: "Field Tested",
  FAIR: "Working",
};

export function ListingCard({ listing }: ListingCardProps) {
  const conditionLabel = listing.condition
    ? CONDITION_LABELS[listing.condition] || listing.condition
    : "Verified Gear";

  return (
    <Link href={`/listing/${listing.id}`} className="block h-full group">
      <article className="bg-card rounded-xl border border-border overflow-hidden hover-lift h-full flex flex-col">
        {/* Image Container */}
        <div className="relative aspect-[4/3] overflow-hidden bg-muted border-b border-border/60">
          <img
            src={listing.images[0]}
            alt={listing.title}
            loading="lazy"
            className="w-full h-full object-cover hover-zoom-img"
          />

          {/* Top-left Status & Condition */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            {listing.isAvailable ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-card/95 backdrop-blur-md text-foreground border border-border/80 shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-success" />
                Available
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-foreground/90 text-background">
                Booked Out
              </span>
            )}
            <span className="hidden sm:inline-flex items-center px-2 py-1 rounded-md text-[10px] font-mono uppercase tracking-wider bg-foreground/75 text-white backdrop-blur-xs">
              {conditionLabel}
            </span>
          </div>

          {/* Wishlist Trigger */}
          <div
            className="absolute top-3 right-3 z-10"
            onClick={(e) => e.preventDefault()}
          >
            <WishlistButton listingId={listing.id} />
          </div>

          {/* Bottom-left Category Tag */}
          <div className="absolute bottom-2.5 left-3">
            <Badge
              variant="secondary"
              className="bg-card/92 backdrop-blur-md text-foreground border-border/80 text-[11px] font-medium px-2 py-0.5"
            >
              {listing.category}
            </Badge>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 flex flex-col flex-1">
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <h3 className="font-display font-bold text-foreground text-base leading-snug line-clamp-1 group-hover:text-primary transition-colors">
              {listing.title}
            </h3>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground mb-3">
            <div className="flex items-center gap-1 truncate">
              <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">{listing.location}</span>
              {listing.distance !== undefined && (
                <>
                  <span className="text-border">•</span>
                  <span className="font-mono text-[11px] tabular-nums shrink-0">
                    {getDistanceText(listing.distance)}
                  </span>
                </>
              )}
            </div>
            {listing.owner?.verificationStatus === "VERIFIED" && (
              <span
                className="inline-flex items-center gap-0.5 text-[11px] text-primary font-medium shrink-0"
                title="KYC Verified Owner"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Verified
              </span>
            )}
          </div>

          {/* Pricing & Rating Ledger Footer */}
          <div className="mt-auto pt-3 border-t border-border/70 flex items-end justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-1">
                <span className="text-lg font-bold font-display text-foreground tabular-nums">
                  {formatCurrency(listing.pricePerDay)}
                </span>
                <span className="text-xs text-muted-foreground font-medium">
                  / day
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {(listing.deposit ?? listing.securityDeposit ?? 0) > 0
                  ? `${formatCurrency(listing.deposit ?? listing.securityDeposit ?? 0)} refundable deposit`
                  : "No security deposit"}
              </p>
            </div>

            <div className="flex items-center gap-1 bg-muted/70 px-2 py-1 rounded-md border border-border/60">
              <Star className="w-3.5 h-3.5 fill-warning text-warning" />
              <span className="text-xs font-bold text-foreground tabular-nums">
                {listing.rating > 0 ? listing.rating.toFixed(1) : "New"}
              </span>
              {listing.totalReviews > 0 && (
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  ({listing.totalReviews})
                </span>
              )}
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
