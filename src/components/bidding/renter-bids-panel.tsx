"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Gavel,
  TrendingUp,
  CheckCircle2,
  ArrowUpRight,
  Calendar,
  Loader2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { calculateNegotiatedEscrow, formatDeltaVsBase } from "@/lib/bidding";
import { formatCurrency, formatDateShort } from "@/lib/utils";
import type { Bid } from "@/lib/types";

interface RenterBidsPanelProps {
  bids: Bid[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

export function RenterBidsPanel({
  bids,
  loading,
  onRefresh,
}: RenterBidsPanelProps) {
  const { toast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [increaseModalBid, setIncreaseModalBid] = useState<Bid | null>(null);
  const [customRate, setCustomRate] = useState("");

  const handleIncreaseBid = async (bid: Bid, newRate: number) => {
    setBusyId(bid.id);
    try {
      const res = await fetch(`/api/bids/${bid.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "INCREASE_BID",
          proposedDailyRate: Math.round(newRate),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Could Not Raise Bid",
          description: data?.error || "Enter a strictly higher ₹/day amount.",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Bid Increased",
        description: `Your offer is now ₹${Math.round(newRate).toLocaleString("en-IN")}/day. The owner has been notified.`,
        variant: "success",
      });
      setIncreaseModalBid(null);
      await onRefresh();
    } catch {
      toast({
        title: "Network Error",
        description: "Could not update your bid.",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleWithdraw = async (bid: Bid) => {
    setBusyId(bid.id);
    try {
      const res = await fetch(`/api/bids/${bid.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action: "WITHDRAW" }),
      });
      if (res.ok) {
        toast({
          title: "Bid Withdrawn",
          description: `Offer on ${bid.listing?.title || "equipment"} withdrawn.`,
          variant: "info",
        });
        await onRefresh();
      }
    } catch {
      // Ignore
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-card rounded-2xl border border-border p-12 text-center text-muted-foreground text-sm flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-primary" />
        Loading your bids &amp; offers...
      </div>
    );
  }

  if (bids.length === 0) {
    return (
      <div className="bg-card rounded-2xl border border-border p-12 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
          <Gavel className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold font-display text-foreground">
          No Active Offers Yet
        </h3>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          Look for the &ldquo;Negotiable&rdquo; badge on equipment listings to
          submit a custom daily offer and negotiate directly with verified
          owners.
        </p>
        <div className="pt-2">
          <Link href="/browse">
            <Button>Explore Negotiable Gear</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {bids.map((bid) => {
        const agreedOrProposed = bid.eventualDailyRate ?? bid.proposedDailyRate;
        const escrow = calculateNegotiatedEscrow({
          agreedDailyRate: agreedOrProposed,
          securityDeposit: bid.listing?.securityDeposit ?? 0,
          startDate: bid.startDate,
          endDate: bid.endDate,
          baseDailyRate: bid.listing?.pricePerDay,
        });

        return (
          <div
            key={bid.id}
            className={`bg-card border rounded-2xl p-5 space-y-4 shadow-2xs ${
              bid.status === "COUNTERED"
                ? "border-[#D95D39]/60"
                : bid.status === "ACCEPTED"
                ? "border-[#15803D]/60"
                : "border-border"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                {bid.listing?.images?.[0] && (
                  <img
                    src={bid.listing.images[0]}
                    alt={bid.listing.title}
                    className="w-20 h-16 rounded-lg object-cover border border-border shrink-0"
                  />
                )}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        bid.status === "ACCEPTED"
                          ? "success"
                          : bid.status === "COUNTERED"
                          ? "warning"
                          : bid.status === "OUTBID" || bid.status === "REJECTED"
                          ? "destructive"
                          : "default"
                      }
                      className="font-mono text-[10px]"
                    >
                      {bid.status}
                    </Badge>
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      Score {bid.compositeScore.toFixed(1)}/100
                    </span>
                  </div>
                  <Link
                    href={`/listing/${bid.listingId}`}
                    className="font-display font-bold text-base text-foreground hover:text-primary transition-colors block"
                  >
                    {bid.listing?.title || "Equipment Listing"}
                  </Link>
                  <p className="text-xs text-muted-foreground font-mono flex items-center gap-1.5 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-primary" />
                    {formatDateShort(bid.startDate)} –{" "}
                    {formatDateShort(bid.endDate)} ({escrow.daysCount}{" "}
                    {escrow.daysCount === 1 ? "day" : "days"})
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right shrink-0">
                <div className="font-mono text-xl font-extrabold text-foreground tabular-nums">
                  {formatCurrency(agreedOrProposed)}
                  <span className="text-xs font-normal text-muted-foreground">
                    /day
                  </span>
                </div>
                {bid.listing?.pricePerDay && (
                  <p className="text-[11px] font-mono text-muted-foreground tabular-nums">
                    Base {formatCurrency(bid.listing.pricePerDay)}/day ·{" "}
                    {formatDeltaVsBase(agreedOrProposed, bid.listing.pricePerDay)}
                  </p>
                )}
              </div>
            </div>

            {/* Eventual Price Breakdown Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-muted/50 border border-border text-xs">
              <div>
                <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                  Rental Subtotal
                </span>
                <span className="font-mono font-bold text-foreground tabular-nums">
                  {formatCurrency(escrow.rentalAmount)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                  Protection Fee (5%)
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {formatCurrency(escrow.serviceFee)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                  Refundable Deposit
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {formatCurrency(escrow.depositAmount)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                  Eventual Total
                </span>
                <span className="font-mono font-extrabold text-primary tabular-nums">
                  {formatCurrency(escrow.totalAmount)}
                </span>
              </div>
            </div>

            {/* COUNTERED Callout (Vermilion Copper) */}
            {bid.status === "COUNTERED" && (
              <div className="rounded-xl bg-[#D95D39]/10 border border-[#D95D39]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 text-xs">
                  <p className="font-bold text-[#D95D39] flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4" />
                    Owner Requested{" "}
                    {bid.ownerTargetRate
                      ? `${formatCurrency(bid.ownerTargetRate)}/day`
                      : "a Higher Bid"}
                  </p>
                  {bid.ownerMessage && (
                    <p className="text-foreground/90">
                      &ldquo;{bid.ownerMessage}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {bid.ownerTargetRate && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyId === bid.id}
                      onClick={() =>
                        handleIncreaseBid(bid, bid.ownerTargetRate!)
                      }
                      className="bg-[#D95D39] hover:bg-[#b84c2c] text-white text-xs font-bold gap-1.5"
                    >
                      {busyId === bid.id && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      Match {formatCurrency(bid.ownerTargetRate)}/day
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setIncreaseModalBid(bid);
                      setCustomRate(
                        String(
                          bid.ownerTargetRate || bid.proposedDailyRate + 50
                        )
                      );
                    }}
                    className="text-xs font-bold border-[#D95D39]/50 text-[#D95D39]"
                  >
                    Increase Bid
                  </Button>
                </div>
              </div>
            )}

            {/* ACCEPTED Checkout CTA (Verified Emerald) */}
            {bid.status === "ACCEPTED" && bid.bookingId && (
              <div className="rounded-xl bg-[#15803D]/10 border border-[#15803D]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-[#15803D] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Bid Accepted — Rate Locked at{" "}
                    {formatCurrency(agreedOrProposed)}/day
                  </p>
                  <p className="text-muted-foreground">
                    Complete Razorpay escrow payment to confirm pickup &amp;
                    handover.
                  </p>
                </div>
                <Link href={`/booking/${bid.bookingId}`} className="shrink-0">
                  <Button className="bg-[#15803D] hover:bg-[#166534] text-white font-bold text-xs gap-1.5">
                    Complete Escrow Checkout ({formatCurrency(escrow.totalAmount)})
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            )}

            {/* PENDING secondary actions */}
            {bid.status === "PENDING" && (
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setIncreaseModalBid(bid);
                    setCustomRate(String(bid.proposedDailyRate + 50));
                  }}
                  className="text-xs font-semibold gap-1"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Increase Bid
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busyId === bid.id}
                  onClick={() => handleWithdraw(bid)}
                  className="text-xs text-muted-foreground hover:text-destructive gap-1"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Withdraw
                </Button>
              </div>
            )}
          </div>
        );
      })}

      {/* Custom Increase Bid Modal */}
      <Modal
        open={Boolean(increaseModalBid)}
        onClose={() => setIncreaseModalBid(null)}
        title="Increase Your Offer"
        description={
          increaseModalBid
            ? `Raise your daily bid on ${increaseModalBid.listing?.title || "this listing"} above ${formatCurrency(
                increaseModalBid.proposedDailyRate
              )}/day.`
            : undefined
        }
      >
        {increaseModalBid && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleIncreaseBid(increaseModalBid, Number(customRate));
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="custom-bid-rate" className="text-xs font-semibold">
                New Daily Rate (₹/day)
              </Label>
              <Input
                id="custom-bid-rate"
                type="number"
                required
                min={increaseModalBid.proposedDailyRate + 1}
                value={customRate}
                onChange={(e) => setCustomRate(e.target.value)}
                className="font-mono font-bold tabular-nums"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIncreaseModalBid(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  busyId === increaseModalBid.id ||
                  Number(customRate) <= increaseModalBid.proposedDailyRate
                }
                className="bg-[#D95D39] hover:bg-[#b84c2c] text-white font-bold"
              >
                Update Bid
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
