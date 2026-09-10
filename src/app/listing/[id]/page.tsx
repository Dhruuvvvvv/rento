"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getListingById, getReviewsByListing } from "@/lib/mock-data";
import { calculateDays, formatCurrency } from "@/lib/utils";
import { OwnerCard } from "@/components/owner-card";
import { Rating } from "@/components/rating";
import { MapPin, Info, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export default function ListingPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const listing = getListingById(id);
  const reviews = getReviewsByListing(id);

  const [activeImage, setActiveImage] = useState(listing?.images?.[0] || "");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  if (!listing) {
    return (
      <div className="container mx-auto p-8 text-center">
        <h1 className="text-2xl font-bold mb-4">Listing not found</h1>
        <Button onClick={() => router.push("/browse")}>Back to Browse</Button>
      </div>
    );
  }

  const days =
    startDate && endDate
      ? calculateDays(new Date(startDate), new Date(endDate))
      : 0;
  const rentalAmount = days * listing.pricePerDay;
  const totalAmount = rentalAmount + listing.securityDeposit;

  const handleRequestBook = () => {
    if (!startDate || !endDate) return;
    router.push(`/booking/${listing.id}?start=${startDate}&end=${endDate}`);
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <Button variant="ghost" onClick={() => router.back()} className="mb-4">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back
      </Button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-8">
          {/* Gallery */}
          <div className="space-y-4">
            <div className="aspect-video w-full overflow-hidden rounded-2xl bg-muted">
              <img
                src={activeImage}
                alt={listing.title}
                className="w-full h-full object-cover"
              />
            </div>
            {listing.images.length > 1 && (
              <div className="flex gap-4 overflow-x-auto pb-2">
                {listing.images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImage(img)}
                    className={`relative w-24 h-24 rounded-xl overflow-hidden border-2 flex-shrink-0 transition-all ${
                      activeImage === img ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Header */}
          <div>
            <div className="flex items-start justify-between mb-2">
              <h1 className="text-3xl font-bold text-foreground">{listing.title}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-muted-foreground mt-2">
              <Rating value={listing.rating} count={listing.totalReviews} size="md" />
              <span className="flex items-center gap-1">
                <MapPin className="w-4 h-4" /> {listing.location}
              </span>
              <Badge variant="secondary" className="uppercase">{listing.condition.replace("_", " ")}</Badge>
            </div>
          </div>

          {/* Description */}
          <div>
            <h3 className="text-xl font-semibold mb-3">About this item</h3>
            <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
              {listing.description}
            </p>
          </div>

          {/* Owner */}
          {listing.owner && (
            <div>
              <h3 className="text-xl font-semibold mb-3">Owner</h3>
              <OwnerCard owner={listing.owner} />
            </div>
          )}

          {/* Reviews */}
          <div>
            <h3 className="text-xl font-semibold mb-4">Reviews</h3>
            {reviews.length > 0 ? (
              <div className="space-y-4">
                {reviews.map((review) => (
                  <div key={review.id} className="border-b pb-4 last:border-0">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="font-medium">{review.reviewer?.name || "User"}</div>
                      <span className="text-sm text-muted-foreground">• {new Date(review.createdAt).toLocaleDateString()}</span>
                    </div>
                    <Rating value={review.rating} showCount={false} size="sm" />
                    <p className="mt-2 text-muted-foreground">{review.comment}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">No reviews yet.</p>
            )}
          </div>
        </div>

        {/* Sidebar Pricing & Booking */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 border rounded-2xl p-6 bg-card shadow-sm space-y-6">
            <div className="flex items-end gap-2">
              <span className="text-3xl font-bold text-primary">{formatCurrency(listing.pricePerDay)}</span>
              <span className="text-muted-foreground mb-1">/ day</span>
            </div>

            <div className="p-4 bg-muted/50 rounded-xl flex items-start gap-3">
              <Info className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-foreground mb-1">Security Deposit</p>
                <p className="text-muted-foreground">A refundable deposit of {formatCurrency(listing.securityDeposit)} is required.</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start">Start Date</Label>
                  <Input
                    id="start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    min={new Date().toISOString().split("T")[0]}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end">End Date</Label>
                  <Input
                    id="end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    min={startDate || new Date().toISOString().split("T")[0]}
                  />
                </div>
              </div>

              {days > 0 && (
                <div className="pt-4 border-t space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span>{formatCurrency(listing.pricePerDay)} × {days} days</span>
                    <span>{formatCurrency(rentalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Security Deposit (refundable)</span>
                    <span>{formatCurrency(listing.securityDeposit)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-base pt-3 border-t">
                    <span>Total due now</span>
                    <span>{formatCurrency(totalAmount)}</span>
                  </div>
                </div>
              )}

              <Button
                className="w-full text-lg h-12"
                onClick={handleRequestBook}
                disabled={!startDate || !endDate}
              >
                Request to Book
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
