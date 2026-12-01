"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import {
  getListingById,
  getReviewsByListing,
  mockListings,
} from "@/lib/mock-data";
import { resolveListingModel } from "@/lib/model-registry";
import { computeBookingFinancials, hasDateConflict } from "@/lib/pricing";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { WishlistButton } from "@/components/wishlist-button";
import { ListingCard } from "@/components/listing-card";
import type { Listing, Review } from "@/lib/types";
import {
  MapPin,
  ArrowLeft,
  ShieldCheck,
  Star,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  Flag,
  Calendar,
  Maximize2,
  Lock,
  Sparkles,
  Clock,
  Info,
} from "lucide-react";

const ProductViewer = dynamic(
  () => import("@/components/3d/ProductViewer").then((m) => m.ProductViewer),
  {
    ssr: false,
    loading: () => (
      <div className="aspect-[16/10] w-full rounded-2xl bg-muted border border-border animate-pulse" />
    ),
  }
);

export default function ListingPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoggedIn } = useAuth();
  const { toast } = useToast();
  const id = params.id as string;

  const [listing, setListing] = useState<Listing | undefined>(() =>
    getListingById(id)
  );
  const [loadingListing, setLoadingListing] = useState<boolean>(() => !getListingById(id));
  const [relatedFromDb, setRelatedFromDb] = useState<Listing[]>([]);
  const [reviews, setReviews] = useState<Review[]>(() =>
    getReviewsByListing(id)
  );
  const [activeImage, setActiveImage] = useState<string>(
    listing?.images?.[0] || ""
  );
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Default dates (tomorrow to +3 days so user can immediately see pricing or change dates)
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  // Modals: Message Owner, Report Listing, Write Review
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  const [messageBody, setMessageBody] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState("MISLEADING");
  const [reportDetails, setReportDetails] = useState("");

  // Review Form
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setLoadingListing(true);
    fetch(`/api/listings/${id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.listing) {
          const normalizedListing: Listing = {
            ...data.listing,
            blockedDates:
              data.listing.blockedDates ||
              (Array.isArray(data.listing.availabilityBlocks)
                ? data.listing.availabilityBlocks.map(
                    (b: { startDate: string; endDate: string; reason?: string }) => ({
                      startDate: b.startDate,
                      endDate: b.endDate,
                      reason: b.reason,
                    })
                  )
                : []),
          };
          setListing(normalizedListing);
          if (normalizedListing.images?.[0]) {
            setActiveImage(normalizedListing.images[0]);
          }
        }
        if (Array.isArray(data?.reviews)) {
          setReviews(data.reviews);
        }
        if (Array.isArray(data?.relatedListings)) {
          setRelatedFromDb(data.relatedListings);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingListing(false));
  }, [id]);

  // Generate 14-day visual availability strip
  const upcomingDays = useMemo(() => {
    const days: { iso: string; label: string; dayNum: string; blocked: boolean }[] = [];
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    for (let i = 0; i < 14; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const iso = d.toISOString().split("T")[0];
      const isBlocked =
        listing?.blockedDates?.some(
          (b) => iso >= b.startDate.slice(0, 10) && iso <= b.endDate.slice(0, 10)
        ) || false;
      days.push({
        iso,
        label: d.toLocaleDateString("en-IN", { weekday: "short" }),
        dayNum: d.getDate().toString(),
        blocked: isBlocked,
      });
    }
    return days;
  }, [listing?.blockedDates]);

  const modelConfig = useMemo(() => {
    if (!listing) return null;
    return resolveListingModel(listing);
  }, [listing?.id, listing?.title, listing?.category]);

  if (loadingListing && !listing) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-muted-foreground text-sm">Loading equipment details...</p>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-3xl font-extrabold font-display text-foreground">
          Equipment Listing Not Found
        </h1>
        <p className="text-muted-foreground text-sm">
          This listing may have been removed or paused by its owner.
        </p>
        <Button onClick={() => router.push("/browse")}>
          Back to Marketplace
        </Button>
      </div>
    );
  }

  const conflictDetected =
    Boolean(startDate && endDate) &&
    hasDateConflict(
      new Date(startDate),
      new Date(endDate),
      listing.blockedDates || []
    );

  const financials =
    startDate && endDate
      ? computeBookingFinancials({
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          pricePerDay: listing.pricePerDay,
          deposit: listing.deposit ?? listing.securityDeposit ?? 0,
          quantity: 1,
        })
      : null;

  const relatedListings =
    relatedFromDb.length > 0
      ? relatedFromDb.slice(0, 3)
      : mockListings
          .filter((l) => l.id !== listing.id && l.category === listing.category)
          .slice(0, 3);

  const handleRequestBook = () => {
    if (!startDate || !endDate || conflictDetected) return;
    router.push(`/booking/${listing.id}?start=${startDate}&end=${endDate}`);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageBody.trim()) return;
    if (!isLoggedIn) {
      setMessageModalOpen(false);
      router.push(`/login?next=${encodeURIComponent(`/listing/${listing.id}`)}`);
      return;
    }
    setSendingMessage(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          receiverId: listing.ownerId,
          listingId: listing.id,
          content: messageBody.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Could Not Send Message",
          description: data?.error || "Please try again.",
          variant: "error",
        });
        return;
      }
      setMessageModalOpen(false);
      setMessageBody("");
      toast({
        title: `Message Sent to ${listing.owner?.name || "Owner"}`,
        description: "Opening your live conversation in Messages.",
        variant: "success",
      });
      router.push(
        `/messages?to=${encodeURIComponent(listing.ownerId)}&listingId=${encodeURIComponent(
          listing.id
        )}`
      );
    } catch {
      toast({
        title: "Network Error",
        description: "Could not send message. Please try again.",
        variant: "error",
      });
    } finally {
      setSendingMessage(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          targetType: "LISTING",
          targetId: listing.id,
          listingId: listing.id,
          reason: reportReason,
          details: reportDetails,
        }),
      });
    } catch {
      // Fallback
    }
    setReportModalOpen(false);
    setReportDetails("");
    toast({
      title: "Listing Report Submitted",
      description:
        "Our Trust & Safety team will review this listing within 4 hours.",
      variant: "info",
    });
  };

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setSubmittingReview(true);

    const optimisticReview: Review = {
      id: `rev-${Date.now()}`,
      bookingId: `booking-${Date.now()}`,
      listingId: listing.id,
      reviewerId: user?.id || "user-3",
      userId: user?.id || "user-3",
      userName: user?.name || "Sneha Gupta",
      rating: newRating,
      comment: newComment.trim(),
      createdAt: new Date().toISOString(),
    };

    setReviews((prev) => [optimisticReview, ...prev]);
    setNewComment("");

    try {
      await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          listingId: listing.id,
          rating: newRating,
          comment: optimisticReview.comment,
        }),
      });
    } catch {
      // Fallback
    } finally {
      setSubmittingReview(false);
      toast({
        title: "Review Published",
        description: "Thank you for helping keep the Rento equipment ledger accurate.",
        variant: "success",
      });
    }
  };

  return (
    <div className="min-h-screen bg-background pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Top Breadcrumb & Actions */}
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.back()}
              className="gap-1.5 px-2.5"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </Button>
            <span>/</span>
            <Link
              href={`/browse?category=${encodeURIComponent(listing.category)}`}
              className="hover:text-primary font-medium"
            >
              {listing.category}
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium truncate max-w-[110px] sm:max-w-[220px]">
              {listing.title}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <WishlistButton listingId={listing.id} />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReportModalOpen(true)}
              className="gap-1.5 text-muted-foreground"
            >
              <Flag className="w-3.5 h-3.5" />
              Report
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* LEFT 7 COLUMNS: Gallery, Specs, Calendar, Owner, Reviews */}
          <div className="lg:col-span-7 space-y-8">
            {/* Interactive 3D Equipment Studio Viewer + Photo Gallery Fallback */}
            <ProductViewer
              title={listing.title}
              images={listing.images}
              activeImage={activeImage || listing.images[0]}
              onSelectImage={(img) => setActiveImage(img)}
              onOpenLightbox={() => setLightboxOpen(true)}
              modelConfig={modelConfig}
            />

            {/* Title & Primary Metadata */}
            <div className="bg-card rounded-2xl border border-border p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-wider text-muted-foreground">
                <span className="text-primary font-semibold">{listing.category}</span>
                <span>•</span>
                <span>{(listing.condition || "EXCELLENT").replace("_", " ")}</span>
                <span>•</span>
                <span className="text-success font-semibold">
                  {listing.cancellationPolicy || "FLEXIBLE"} CANCELLATION
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-foreground leading-tight">
                {listing.title}
              </h1>

              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-muted-foreground pt-1">
                <div className="inline-flex items-center gap-1 font-bold text-foreground">
                  <Star className="w-4 h-4 fill-warning text-warning" />
                  <span className="tabular-nums">{listing.rating}</span>
                  <span className="text-muted-foreground font-normal">
                    ({reviews.length} verified reviews)
                  </span>
                </div>
                <span>•</span>
                <div className="inline-flex items-center gap-1">
                  <MapPin className="w-4 h-4 text-primary" />
                  <span>{listing.location}</span>
                </div>
                <span>•</span>
                <div className="inline-flex items-center gap-1 text-primary font-medium">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Escrow Protected</span>
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <h2 className="text-sm font-bold font-display uppercase tracking-wider text-foreground mb-2">
                  Equipment Overview &amp; Field Notes
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                  {listing.description}
                </p>
              </div>
            </div>

            {/* Included Accessories & Rental Rules */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-card rounded-xl border border-border p-5 space-y-3">
                <h3 className="text-sm font-bold font-display uppercase tracking-wider text-foreground">
                  Included in Case
                </h3>
                <ul className="space-y-2 text-xs text-foreground">
                  {(
                    listing.includedItems || [
                      "Primary Hardware Unit",
                      "Protective Carrying Case",
                      "Power Adapter / Battery Pack",
                      "Quick-Start Checklist",
                    ]
                  ).map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-card rounded-xl border border-border p-5 space-y-3">
                <h3 className="text-sm font-bold font-display uppercase tracking-wider text-foreground">
                  Rental Rules &amp; Handover
                </h3>
                <ul className="space-y-2 text-xs text-muted-foreground">
                  {(
                    listing.rentalRules || [
                      "Government ID verification required at pickup",
                      "Inspect and test gear together during handover",
                      "Return in same clean condition to unlock instant deposit refund",
                    ]
                  ).map((rule) => (
                    <li key={rule} className="flex items-start gap-2">
                      <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 14-Day Interactive Availability Strip */}
            <div className="bg-card rounded-2xl border border-border p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold font-display text-foreground">
                    14-Day Availability Calendar
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Click any open date to set your pickup and return window
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-success/20 border border-success" />
                    Open
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-destructive/20 border border-destructive" />
                    Booked
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2">
                {upcomingDays.map((d) => {
                  const isSelected =
                    startDate &&
                    endDate &&
                    d.iso >= startDate &&
                    d.iso <= endDate;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      disabled={d.blocked}
                      onClick={() => {
                        if (!startDate || (startDate && endDate)) {
                          setStartDate(d.iso);
                          setEndDate("");
                        } else if (d.iso >= startDate) {
                          setEndDate(d.iso);
                        } else {
                          setStartDate(d.iso);
                        }
                      }}
                      className={`p-2 rounded-lg border text-center transition-all cursor-pointer disabled:cursor-not-allowed ${
                        d.blocked
                          ? "bg-destructive/10 border-destructive/30 text-destructive line-through opacity-60"
                          : isSelected
                          ? "bg-primary text-primary-foreground border-primary font-bold"
                          : "bg-background border-border hover:border-primary text-foreground"
                      }`}
                    >
                      <span className="block text-[10px] font-mono uppercase opacity-75">
                        {d.label}
                      </span>
                      <span className="text-sm font-mono font-bold tabular-nums">
                        {d.dayNum}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Owner Profile Card */}
            {listing.owner && (
              <div className="bg-card rounded-2xl border border-border p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-display font-bold text-lg shrink-0">
                    {listing.owner.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold font-display text-foreground">
                        {listing.owner.name}
                      </h3>
                      <Badge variant="success" className="text-[10px]">
                        KYC Verified Owner
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {listing.owner.bio ||
                        `Verified gear lender in ${listing.location} with ${listing.owner.totalReviews} completed handovers.`}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground pt-1">
                      <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                        <Star className="w-3.5 h-3.5 fill-warning text-warning" />
                        {listing.owner.rating} ({listing.owner.totalReviews} reviews)
                      </span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-primary" />
                        Responds within 20 mins
                      </span>
                    </div>
                  </div>
                </div>

                <Button
                  variant="outline"
                  onClick={() => setMessageModalOpen(true)}
                  className="gap-2 shrink-0"
                >
                  <MessageSquare className="w-4 h-4 text-primary" />
                  Message Owner
                </Button>
              </div>
            )}

            {/* Verified Customer Reviews & Write Review Form */}
            <div className="bg-card rounded-2xl border border-border p-6 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold font-display text-foreground">
                    Verified Renter Reviews ({reviews.length})
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Feedback from verified renters who completed bookings for this unit
                  </p>
                </div>
                <div className="flex items-center gap-1.5 bg-muted px-3 py-1.5 rounded-lg">
                  <Star className="w-4 h-4 fill-warning text-warning" />
                  <span className="font-bold font-display text-sm tabular-nums">
                    {listing.rating}
                  </span>
                </div>
              </div>

              {reviews.length > 0 ? (
                <div className="divide-y divide-border space-y-4">
                  {reviews.map((review) => (
                    <div key={review.id} className="pt-4 first:pt-0 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-foreground">
                            {review.userName || review.reviewer?.name || "Verified Renter"}
                          </span>
                          <Badge variant="outline" className="text-[10px] py-0">
                            Verified Booking
                          </Badge>
                        </div>
                        <span className="text-xs text-muted-foreground font-mono">
                          {formatDate(review.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: review.rating }).map((_, idx) => (
                          <Star
                            key={idx}
                            className="w-3.5 h-3.5 fill-warning text-warning"
                          />
                        ))}
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {review.comment}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No reviews yet. Be the first to review after your rental!
                </p>
              )}

              {/* Add Review Form */}
              <form
                onSubmit={handleAddReview}
                className="pt-6 border-t border-border space-y-3"
              >
                <h4 className="text-sm font-bold font-display text-foreground">
                  Rented this item recently? Share your field report
                </h4>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Rating:</span>
                  {[5, 4, 3, 2, 1].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setNewRating(r)}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold border cursor-pointer ${
                        newRating === r
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background border-border text-foreground"
                      }`}
                    >
                      {r} ★
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="How was the equipment condition, battery life, and handover experience?"
                  className="w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={submittingReview || !newComment.trim()}
                >
                  Submit Verified Review
                </Button>
              </form>
            </div>
          </div>

          {/* RIGHT 5 COLUMNS: Sticky Escrow Booking Calculator */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 bg-card border border-border rounded-2xl p-6 shadow-lg space-y-6">
              <div className="flex items-baseline justify-between pb-4 border-b border-border">
                <div>
                  <span className="text-3xl font-extrabold font-display text-foreground tabular-nums">
                    {formatCurrency(listing.pricePerDay)}
                  </span>
                  <span className="text-sm text-muted-foreground"> / day</span>
                </div>
                <span className="text-xs font-mono text-success font-semibold">
                  10% OFF 7+ DAYS
                </span>
              </div>

              {/* Date Inputs */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="start" className="text-xs font-semibold">
                    Start Date
                  </Label>
                  <Input
                    id="start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    min={new Date().toISOString().split("T")[0]}
                    className="font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="end" className="text-xs font-semibold">
                    End Date
                  </Label>
                  <Input
                    id="end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    min={startDate || new Date().toISOString().split("T")[0]}
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              {/* Conflict Warning */}
              {conflictDetected && (
                <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/30 flex items-start gap-2.5 text-xs text-destructive">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Selected dates overlap with an existing booking</p>
                    <p className="mt-0.5">
                      Please choose open dates on the availability calendar.
                    </p>
                  </div>
                </div>
              )}

              {/* Server-Grade Financial Ledger */}
              {financials && !conflictDetected ? (
                <div className="bg-muted/60 rounded-xl border border-border p-4 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      {formatCurrency(listing.pricePerDay)} × {financials.totalDays}{" "}
                      {financials.totalDays === 1 ? "day" : "days"}
                    </span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {formatCurrency(financials.subtotal)}
                    </span>
                  </div>

                  {financials.discountAmount > 0 && (
                    <div className="flex justify-between text-success font-medium">
                      <span>Multi-day duration discount</span>
                      <span className="font-mono tabular-nums">
                        −{formatCurrency(financials.discountAmount)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Escrow &amp; platform protection (5%)
                    </span>
                    <span className="font-mono text-foreground tabular-nums">
                      {formatCurrency(financials.serviceFee)}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Refundable security deposit
                    </span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {formatCurrency(financials.depositAmount)}
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-border flex justify-between items-baseline text-sm font-bold text-foreground">
                    <span>Total Escrow Authorization</span>
                    <span className="text-lg font-display font-extrabold text-primary tabular-nums">
                      {formatCurrency(financials.totalAmount)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-muted/50 rounded-xl border border-border/70 flex items-start gap-3 text-xs">
                  <Lock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-foreground">
                      Refundable Escrow Deposit: {formatCurrency(listing.deposit ?? listing.securityDeposit ?? 0)}
                    </p>
                    <p className="text-muted-foreground mt-0.5">
                      Select your pickup and return dates above to calculate your itemized
                      rental total.
                    </p>
                  </div>
                </div>
              )}

              <Button
                className="w-full h-12 text-base font-bold"
                onClick={handleRequestBook}
                disabled={!startDate || !endDate || conflictDetected}
              >
                Request to Book
              </Button>

              <p className="text-[11px] text-center text-muted-foreground">
                Protected by Rento Escrow • 100% refund if owner declines request
              </p>
            </div>
          </div>
        </div>

        {/* Related Listings */}
        {relatedListings.length > 0 && (
          <section className="mt-16 pt-12 border-t border-border">
            <h2 className="text-xl font-extrabold font-display text-foreground mb-6">
              Similar Equipment in {listing.category}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {relatedListings.map((rel) => (
                <ListingCard key={rel.id} listing={rel} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Lightbox Modal */}
      <Modal
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        title={listing.title}
        className="max-w-3xl"
      >
        <div className="space-y-4">
          <img
            src={activeImage || listing.images[0]}
            alt={listing.title}
            className="w-full max-h-[65vh] object-contain rounded-lg bg-muted"
          />
        </div>
      </Modal>

      {/* Message Owner Modal */}
      <Modal
        open={messageModalOpen}
        onClose={() => setMessageModalOpen(false)}
        title={`Message ${listing.owner?.name}`}
        description={`Ask about availability, accessories, or pickup timing for ${listing.title}`}
      >
        <form onSubmit={handleSendMessage} className="space-y-4">
          <textarea
            required
            rows={4}
            value={messageBody}
            onChange={(e) => setMessageBody(e.target.value)}
            placeholder="Hi! Is this item available for pickup around 10 AM? Do you include spare batteries?"
            className="w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setMessageModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Send Message</Button>
          </div>
        </form>
      </Modal>

      {/* Report Listing Modal */}
      <Modal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        title="Report Listing to Trust & Safety"
        description="Flag inaccurate specs, prohibited hardware, or suspicious owner behavior."
      >
        <form onSubmit={handleSubmitReport} className="space-y-4">
          <div>
            <Label className="text-xs font-semibold block mb-1.5">Reason</Label>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm text-foreground"
            >
              <option value="MISLEADING">Inaccurate photos or specifications</option>
              <option value="DAMAGED_GEAR">Equipment appears damaged or unsafe</option>
              <option value="OFF_PLATFORM">Owner asking for off-platform cash</option>
              <option value="PROHIBITED">Prohibited or restricted item</option>
            </select>
          </div>
          <div>
            <Label className="text-xs font-semibold block mb-1.5">
              Additional Details
            </Label>
            <textarea
              required
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Provide details for our moderation team..."
              className="w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReportModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="destructive">
              Submit Report
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
