"use client";

import { useState, useMemo } from "react";
import {
  Gavel,
  ShieldCheck,
  Star,
  TrendingUp,
  CheckCircle2,
  XCircle,
  Sparkles,
  BellRing,
  ChevronDown,
  ChevronUp,
  Award,
  Loader2,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import {
  calculateNegotiatedEscrow,
  formatDeltaVsBase,
  rankAndBadgeBids,
  type BidSortMode,
} from "@/lib/bidding";
import { formatCurrency, formatDateShort } from "@/lib/utils";
import type { Bid, Listing } from "@/lib/types";

interface OwnerBidsPanelProps {
  bids: Bid[];
  listings: Listing[];
  onRefresh: () => Promise<void>;
}

export function OwnerBidsPanel({
  bids,
  listings,
  onRefresh,
}: OwnerBidsPanelProps) {
  const { toast } = useToast();
  const [sortBy, setSortBy] = useState<BidSortMode>("score");
  const [expandedScoreId, setExpandedScoreId] = useState<string | null>(null);
  const [busyBidId, setBusyBidId] = useState<string | null>(null);
  const [nudgingListingId, setNudgingListingId] = useState<string | null>(null);

  // Accept Confirmation Modal
  const [acceptModalBid, setAcceptModalBid] = useState<Bid | null>(null);

  // Nudge / Counter-Offer Modal
  const [nudgeModalBid, setNudgeModalBid] = useState<Bid | null>(null);
  const [nudgeTargetRate, setNudgeTargetRate] = useState("");
  const [nudgeMessage, setNudgeMessage] = useState("");

  // Group bids by listingId
  const grouped = useMemo(() => {
    const map = new Map<string, { listing: Listing | undefined; bids: Bid[] }>();
    for (const bid of bids) {
      const existing = map.get(bid.listingId);
      const listing =
        bid.listing || listings.find((l) => l.id === bid.listingId);
      if (existing) {
        existing.bids.push(bid);
      } else {
        map.set(bid.listingId, { listing, bids: [bid] });
      }
    }

    return Array.from(map.entries()).map(([listingId, entry]) => ({
      listingId,
      listing: entry.listing,
      bids: rankAndBadgeBids(entry.bids, sortBy),
    }));
  }, [bids, listings, sortBy]);

  const openNudgeModal = (bid: Bid, listingBids: Bid[]) => {
    const leadingRate = Math.max(
      bid.proposedDailyRate,
      ...listingBids
        .filter((b) => ["PENDING", "COUNTERED"].includes(b.status))
        .map((b) => b.proposedDailyRate)
    );
    const suggestedTarget = Math.max(
      leadingRate + 50,
      bid.proposedDailyRate + 50,
      Math.round(bid.listing?.pricePerDay || bid.proposedDailyRate + 50)
    );
    setNudgeModalBid(bid);
    setNudgeTargetRate(String(suggestedTarget));
    setNudgeMessage(
      leadingRate > bid.proposedDailyRate
        ? `Another verified renter bid ₹${leadingRate.toLocaleString("en-IN")}/day — can you match ₹${suggestedTarget.toLocaleString("en-IN")}/day?`
        : `Could you raise your offer to ₹${suggestedTarget.toLocaleString("en-IN")}/day to lock these dates?`
    );
  };

  const handleAcceptConfirm = async () => {
    if (!acceptModalBid) return;
    setBusyBidId(acceptModalBid.id);
    try {
      const res = await fetch(`/api/bids/${acceptModalBid.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action: "ACCEPT" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Could Not Accept Bid",
          description: data?.error || "Dates may have been booked already.",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Winning Bid Locked",
        description: `Agreed price ₹${acceptModalBid.proposedDailyRate.toLocaleString("en-IN")}/day sent to Razorpay escrow checkout.${
          data?.outbidCount > 0
            ? ` ${data.outbidCount} competing bidder(s) notified as outbid.`
            : ""
        }`,
        variant: "success",
      });
      setAcceptModalBid(null);
      await onRefresh();
    } catch {
      toast({
        title: "Network Error",
        description: "Failed to accept bid.",
        variant: "error",
      });
    } finally {
      setBusyBidId(null);
    }
  };

  const handleNudgeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nudgeModalBid) return;
    const target = Number(nudgeTargetRate);
    if (!Number.isFinite(target) || target <= nudgeModalBid.proposedDailyRate) {
      toast({
        title: "Invalid Target Rate",
        description: "Target rate must be higher than the renter's current bid.",
        variant: "error",
      });
      return;
    }

    setBusyBidId(nudgeModalBid.id);
    try {
      const res = await fetch(`/api/bids/${nudgeModalBid.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "NUDGE_INCREASE",
          ownerTargetRate: Math.round(target),
          ownerMessage: nudgeMessage.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Failed to Send Counter-Offer",
          description: data?.error || "Please try again.",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Higher Bid Requested",
        description: `${nudgeModalBid.renter?.name || "Renter"} was notified to raise their offer to ₹${Math.round(target).toLocaleString("en-IN")}/day.`,
        variant: "info",
      });
      setNudgeModalBid(null);
      await onRefresh();
    } catch {
      toast({
        title: "Network Error",
        description: "Could not notify renter.",
        variant: "error",
      });
    } finally {
      setBusyBidId(null);
    }
  };

  const handleDeclineBid = async (bid: Bid) => {
    setBusyBidId(bid.id);
    try {
      const res = await fetch(`/api/bids/${bid.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action: "REJECT" }),
      });
      if (res.ok) {
        toast({
          title: "Bid Declined",
          description: `${bid.renter?.name || "Renter"} has been notified.`,
          variant: "info",
        });
        await onRefresh();
      }
    } catch {
      // Ignore
    } finally {
      setBusyBidId(null);
    }
  };

  const handleNudgeAllForListing = async (listingId: string) => {
    setNudgingListingId(listingId);
    try {
      const res = await fetch(`/api/listings/${listingId}/bids`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action: "NUDGE_ALL" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Could Not Nudge Bidders",
          description: data?.error || "No lower competing bids found.",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Competing Bidders Notified",
        description:
          data.nudgedCount > 0
            ? `Sent counter-offer nudge (₹${data.targetRate?.toLocaleString("en-IN")}/day) to ${data.nudgedCount} competing bidder(s).`
            : "All active bidders are already at or above the leading target rate.",
        variant: "success",
      });
      await onRefresh();
    } catch {
      toast({
        title: "Network Error",
        description: "Could not send bulk nudge.",
        variant: "error",
      });
    } finally {
      setNudgingListingId(null);
    }
  };

  const acceptEscrowPreview = acceptModalBid
    ? calculateNegotiatedEscrow({
        agreedDailyRate: acceptModalBid.proposedDailyRate,
        securityDeposit: acceptModalBid.listing?.securityDeposit ?? 0,
        startDate: acceptModalBid.startDate,
        endDate: acceptModalBid.endDate,
        baseDailyRate: acceptModalBid.listing?.pricePerDay,
      })
    : null;

  if (grouped.length === 0) {
    return (
      <div className="bg-card rounded-2xl border border-border p-12 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
          <Gavel className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold font-display text-foreground">
          No Incoming Bids Yet
        </h3>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          When renters place competing offers on your negotiable equipment, they
          will appear here ranked by our Composite Trust &amp; Value Score.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sort Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card border border-border rounded-xl px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <Sparkles className="w-4 h-4 text-primary" />
          <span>Rank Bidders By:</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "score", label: "Best Score" },
            { id: "price", label: "Highest ₹ Bid" },
            { id: "rating", label: "Highest Rated Renter" },
            { id: "newest", label: "Newest" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortBy(opt.id as BidSortMode)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer active:scale-[0.97] ${
                sortBy === opt.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Listing Bid Stacks */}
      {grouped.map(({ listingId, listing, bids: listingBids }) => {
        const activeCount = listingBids.filter((b) =>
          ["PENDING", "COUNTERED"].includes(b.status)
        ).length;
        const basePrice = listing?.pricePerDay ?? 0;

        return (
          <section
            key={listingId}
            className="bg-card border border-border rounded-2xl overflow-hidden shadow-2xs"
          >
            {/* Listing Group Header */}
            <div className="px-5 py-4 bg-muted/40 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                {listing?.images?.[0] && (
                  <img
                    src={listing.images[0]}
                    alt={listing.title}
                    className="w-12 h-12 rounded-lg object-cover border border-border shrink-0"
                  />
                )}
                <div>
                  <h3 className="font-display font-bold text-base text-foreground">
                    {listing?.title || "Equipment Listing"}
                  </h3>
                  <p className="text-xs text-muted-foreground font-mono tabular-nums">
                    Base Price: {formatCurrency(basePrice)}/day • {activeCount}{" "}
                    active {activeCount === 1 ? "bid" : "bids"}
                  </p>
                </div>
              </div>

              {activeCount > 1 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={nudgingListingId === listingId}
                  onClick={() => handleNudgeAllForListing(listingId)}
                  className="gap-1.5 text-xs font-bold border-[#D95D39]/50 text-[#D95D39] hover:bg-[#D95D39]/10"
                >
                  {nudgingListingId === listingId ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <BellRing className="w-3.5 h-3.5" />
                  )}
                  Nudge All Competing Bidders
                </Button>
              )}
            </div>

            {/* Ranked Bid Cards */}
            <div className="divide-y divide-border/70">
              {listingBids.map((bid) => {
                const isActionable = ["PENDING", "COUNTERED"].includes(
                  bid.status
                );
                const breakdown = bid.scoreBreakdown;
                const badge = breakdown?.badge;
                const isExpanded = expandedScoreId === bid.id;

                return (
                  <div
                    key={bid.id}
                    className={`p-5 space-y-4 transition-colors ${
                      badge === "Best Overall" && isActionable
                        ? "bg-primary/[0.03]"
                        : ""
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      {/* Renter Identity & Trust Metadata */}
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display font-bold text-sm text-foreground">
                            {bid.renter?.name || "Verified Renter"}
                          </span>

                          {bid.renter?.verificationStatus === "VERIFIED" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#15803D]/12 text-[#15803D]">
                              <ShieldCheck className="w-3 h-3" />
                              KYC Verified
                            </span>
                          ) : (
                            <Badge variant="outline" className="text-[10px] py-0">
                              KYC {bid.renter?.verificationStatus || "PENDING"}
                            </Badge>
                          )}

                          {badge && isActionable && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                badge === "Best Overall"
                                  ? "bg-primary text-primary-foreground"
                                  : badge === "Highest Bid"
                                  ? "bg-[#D95D39] text-white"
                                  : "bg-[#15803D] text-white"
                              }`}
                            >
                              <Award className="w-3 h-3" />
                              {badge}
                            </span>
                          )}

                          <Badge
                            variant={
                              bid.status === "ACCEPTED"
                                ? "success"
                                : bid.status === "COUNTERED"
                                ? "warning"
                                : bid.status === "OUTBID" ||
                                  bid.status === "REJECTED"
                                ? "destructive"
                                : "outline"
                            }
                            className="font-mono text-[10px] py-0"
                          >
                            {bid.status}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1 font-semibold text-foreground tabular-nums">
                            <Star className="w-3.5 h-3.5 fill-warning text-warning" />
                            {(bid.renter?.totalReviews ?? 0) > 0
                              ? `${bid.renter?.rating?.toFixed(1)} (${bid.renter?.totalReviews} reviews)`
                              : "New Renter (3.5 baseline)"}
                          </span>
                          <span>•</span>
                          <span className="font-mono tabular-nums">
                            {bid.renter?.completedRentals ?? 0} completed rentals
                          </span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Calendar className="w-3 h-3 text-primary" />
                            {formatDateShort(bid.startDate)} –{" "}
                            {formatDateShort(bid.endDate)}
                          </span>
                        </div>

                        {bid.renterNote && (
                          <p className="text-xs text-muted-foreground italic pt-0.5">
                            &ldquo;{bid.renterNote}&rdquo;
                          </p>
                        )}

                        {bid.status === "COUNTERED" && bid.ownerTargetRate && (
                          <p className="text-xs font-medium text-[#D95D39]">
                            Counter sent: Requested{" "}
                            <span className="font-mono font-bold tabular-nums">
                              {formatCurrency(bid.ownerTargetRate)}/day
                            </span>
                          </p>
                        )}
                      </div>

                      {/* Bid Rate + Composite Score Meter */}
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-5 shrink-0">
                        <div className="text-left sm:text-right">
                          <div className="font-mono text-xl font-extrabold text-foreground tabular-nums">
                            {formatCurrency(bid.proposedDailyRate)}
                            <span className="text-xs font-normal text-muted-foreground">
                              /day
                            </span>
                          </div>
                          <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                            {formatDeltaVsBase(bid.proposedDailyRate, basePrice)}
                          </span>
                        </div>

                        {/* Composite Score Pill + Expandable Breakdown */}
                        <div className="min-w-[140px]">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedScoreId(isExpanded ? null : bid.id)
                            }
                            className="w-full text-left p-2.5 rounded-xl bg-muted/60 border border-border hover:border-primary/50 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                              <span className="text-muted-foreground font-semibold">
                                Bid Score
                              </span>
                              <span className="font-bold text-primary tabular-nums inline-flex items-center gap-0.5">
                                {bid.compositeScore.toFixed(1)}/100
                                {isExpanded ? (
                                  <ChevronUp className="w-3 h-3" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" />
                                )}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
                              <div
                                className="h-full rounded-full bg-primary transition-all"
                                style={{
                                  width: `${Math.min(100, Math.max(0, bid.compositeScore))}%`,
                                }}
                              />
                            </div>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expandable Score Breakdown */}
                    {isExpanded && breakdown && (
                      <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#EFECE6]/70 border border-border text-xs">
                        <div>
                          <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                            Price (50% wt)
                          </span>
                          <span className="font-mono font-bold text-foreground tabular-nums">
                            {breakdown.priceScore.toFixed(1)} / 50
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                            Renter Rating (30% wt)
                          </span>
                          <span className="font-mono font-bold text-foreground tabular-nums">
                            {breakdown.ratingScore.toFixed(1)} / 30
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                            KYC &amp; Trust (20% wt)
                          </span>
                          <span className="font-mono font-bold text-foreground tabular-nums">
                            {breakdown.trustScore.toFixed(1)} / 20
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Action Bar */}
                    {isActionable && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          disabled={busyBidId === bid.id}
                          onClick={() => setAcceptModalBid(bid)}
                          className="gap-1.5 text-xs font-bold bg-[#0B4F4A] hover:bg-[#083B37] text-white"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Accept &amp; Lock Price
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyBidId === bid.id}
                          onClick={() => openNudgeModal(bid, listingBids)}
                          className="gap-1.5 text-xs font-bold border-[#D95D39] text-[#D95D39] hover:bg-[#D95D39]/10"
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                          Request Higher Bid
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={busyBidId === bid.id}
                          onClick={() => handleDeclineBid(bid)}
                          className="gap-1 text-xs text-muted-foreground hover:text-destructive"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Decline
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Accept & Lock Price Confirmation Modal */}
      <Modal
        open={Boolean(acceptModalBid)}
        onClose={() => setAcceptModalBid(null)}
        title="Accept Bid & Lock Eventual Price"
        description={
          acceptModalBid
            ? `Confirm accepting ${acceptModalBid.renter?.name || "this renter"}'s offer of ${formatCurrency(
                acceptModalBid.proposedDailyRate
              )}/day.`
            : undefined
        }
      >
        {acceptModalBid && acceptEscrowPreview && (
          <div className="space-y-4">
            <div className="rounded-xl bg-muted/60 border border-border p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Locked Daily Rate × {acceptEscrowPreview.daysCount} days
                </span>
                <span className="font-mono font-bold tabular-nums">
                  {formatCurrency(acceptEscrowPreview.rentalAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Platform Commission (5%)
                </span>
                <span className="font-mono tabular-nums">
                  −{formatCurrency(acceptEscrowPreview.ownerCommission)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-border font-bold text-sm text-foreground">
                <span>Your Net Payout</span>
                <span className="font-mono text-[#15803D] tabular-nums">
                  {formatCurrency(acceptEscrowPreview.ownerNetPayout)}
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-muted-foreground pt-1">
                <span>Renter Escrow Total (incl. deposit)</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(acceptEscrowPreview.totalAmount)}
                </span>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              Accepting this bid locks these dates, generates a Razorpay escrow
              checkout link for the winning renter, and automatically notifies
              all competing bidders for overlapping dates that they were outbid.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAcceptModalBid(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={busyBidId === acceptModalBid.id}
                onClick={handleAcceptConfirm}
                className="bg-[#0B4F4A] hover:bg-[#083B37] text-white font-bold gap-1.5"
              >
                {busyBidId === acceptModalBid.id && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                Confirm &amp; Lock Price
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Request Higher Bid (Counter / Nudge) Modal */}
      <Modal
        open={Boolean(nudgeModalBid)}
        onClose={() => setNudgeModalBid(null)}
        title="Request a Higher Bid"
        description={
          nudgeModalBid
            ? `Notify ${nudgeModalBid.renter?.name || "renter"} (current bid ${formatCurrency(
                nudgeModalBid.proposedDailyRate
              )}/day) to increase their offer.`
            : undefined
        }
      >
        {nudgeModalBid && (
          <form onSubmit={handleNudgeSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="nudge-rate" className="text-xs font-semibold">
                Target Daily Rate (₹/day)
              </Label>
              <Input
                id="nudge-rate"
                type="number"
                required
                min={nudgeModalBid.proposedDailyRate + 1}
                value={nudgeTargetRate}
                onChange={(e) => setNudgeTargetRate(e.target.value)}
                className="font-mono font-bold tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nudge-msg" className="text-xs font-semibold">
                Message to Renter
              </Label>
              <textarea
                id="nudge-msg"
                rows={3}
                value={nudgeMessage}
                onChange={(e) => setNudgeMessage(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                maxLength={400}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setNudgeModalBid(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busyBidId === nudgeModalBid.id}
                className="bg-[#D95D39] hover:bg-[#b84c2c] text-white font-bold gap-1.5"
              >
                {busyBidId === nudgeModalBid.id && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                Send Counter-Offer Alert
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
