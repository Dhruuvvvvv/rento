"use client";

import Link from "next/link";
import { Star, MapPin, ShieldCheck, Gavel } from "lucide-react";
import { WishlistButton } from "@/components/wishlist-button";
import { CardTilt } from "@/components/animations/CardTilt";
import { formatCurrency, getDistanceText } from "@/lib/utils";
import type { Listing } from "@/lib/types";

interface ListingCardProps {
  listing: Listing;
}

export function ListingCard({ listing }: ListingCardProps) {
  return (
    <div className="relative h-full group">
      {/* Wishlist Trigger kept outside <Link> to avoid nested interactive elements */}
      <div className="absolute top-3 right-3 z-20">
        <WishlistButton listingId={listing.id} />
      </div>

      <Link href={`/listing/${listing.id}`} className="block h-full">
        <CardTilt maxTilt={4} liftPx={3} className="h-full">
          <article className="relative bg-card rounded-xl border border-border overflow-hidden transition-[border-color,box-shadow] duration-250 h-full flex flex-col">
            {/* Subtle Specular Cursor Glare */}
            <div
              aria-hidden="true"
              className="card-glare-overlay pointer-events-none absolute inset-0 z-10 rounded-xl"
            />

            {/* Clean Uncluttered Image Container */}
            <div className="relative aspect-[4/3] overflow-hidden bg-muted border-b border-border/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={listing.images[0]}
                alt={listing.title}
                loading="lazy"
                className="w-full h-full object-cover card-parallax-img"
              />

              {!listing.isAvailable && (
                <div className="absolute top-3 left-3">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold bg-foreground/90 text-background">
                    Booked Out
                  </span>
                </div>
              )}
            </div>

            {/* Content */}
            <div className="p-4 flex flex-col flex-1">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  {listing.category}
                </span>
                {listing.allowBidding !== false && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EFECE6] border border-border text-[10px] font-mono font-semibold text-primary">
                    <Gavel className="w-2.5 h-2.5 text-[#D95D39]" />
                    Negotiable
                  </span>
                )}
              </div>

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

                <div className="flex items-center gap-1 text-xs font-bold text-foreground tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-warning text-warning" />
                  <span>
                    {listing.rating > 0 ? listing.rating.toFixed(1) : "New"}
                  </span>
                  {listing.totalReviews > 0 && (
                    <span className="text-[11px] font-normal text-muted-foreground tabular-nums">
                      ({listing.totalReviews})
                    </span>
                  )}
                </div>
              </div>
            </div>
          </article>
        </CardTilt>
      </Link>
    </div>
  );
}
