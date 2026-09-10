"use client";

import Link from "next/link";
import { Star, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { WishlistButton } from "@/components/wishlist-button";
import { formatCurrency, getDistanceText } from "@/lib/utils";
import type { Listing } from "@/lib/types";

interface ListingCardProps {
  listing: Listing;
}

export function ListingCard({ listing }: ListingCardProps) {
  return (
    <Link href={`/listing/${listing.id}`}>
      <div className="group bg-card rounded-xl border border-border overflow-hidden shadow-sm hover:shadow-md transition-all duration-200 h-full flex flex-col">
        {/* Image */}
        <div className="relative aspect-[4/3] overflow-hidden bg-muted">
          <img
            src={listing.images[0]}
            alt={listing.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          {listing.isAvailable && (
            <Badge className="absolute top-3 left-3 bg-success text-white border-0">
              Available
            </Badge>
          )}
          <div className="absolute top-3 right-3" onClick={(e) => e.preventDefault()}>
            <WishlistButton listingId={listing.id} />
          </div>
        </div>

        {/* Content */}
        <div className="p-4 flex flex-col flex-1">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="font-semibold text-foreground text-sm line-clamp-1 group-hover:text-primary transition-colors">
              {listing.title}
            </h3>
          </div>

          <div className="flex items-center gap-2 mb-2">
            <Badge variant="secondary" className="text-xs">
              {listing.category}
            </Badge>
          </div>

          <div className="flex items-center gap-1 text-xs text-muted-foreground mb-3">
            <MapPin className="w-3 h-3" />
            <span>{listing.location}</span>
            {listing.distance && (
              <>
                <span>•</span>
                <span>{getDistanceText(listing.distance)}</span>
              </>
            )}
          </div>

          <div className="mt-auto flex items-center justify-between">
            <div>
              <span className="text-lg font-bold text-primary">
                {formatCurrency(listing.pricePerDay)}
              </span>
              <span className="text-xs text-muted-foreground"> / day</span>
            </div>
            <div className="flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-warning text-warning" />
              <span className="text-sm font-medium">{listing.rating}</span>
              <span className="text-xs text-muted-foreground">
                ({listing.totalReviews})
              </span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
