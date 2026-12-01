"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Gavel,
  Zap,
  Lock,
  AlertTriangle,
  ArrowUpRight,
  TrendingUp,
  CheckCircle2,
  Loader2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/components/ui/toast";
import { computeBookingFinancials, hasDateConflict } from "@/lib/pricing";
import {
  calculateNegotiatedEscrow,
  formatDeltaVsBase,
  getEffectiveMinBidRate,
} from "@/lib/bidding";
import { formatCurrency } from "@/lib/utils";
import type { Bid, Listing } from "@/lib/types";

interface ListingBidPanelProps {
  listing: Listing;
  startDate: string;
  endDate: string;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onInstantBook: () => void;
}

interface BidTelemetry {
  activeBidCount: number;
  highestBidRate: number | null;
  basePrice: number;
  minBidDailyRate: number;
}

export function ListingBidPanel({
  listing,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onInstantBook,
}: ListingBidPanelProps) {
  const router = useRouter();
  const { user, isLoggedIn, isLoading: authLoading } = useAuth();
  const { toast } = useToast();

  const allowBidding = listing.allowBidding !== false;
  const basePrice = listing.pricePerDay;
  const effectiveMinBid = getEffectiveMinBidRate(
    basePrice,
    listing.minBidDailyRate
  );

  const [mode, setMode] = useState<"instant" | "bid">("instant");
  const [bidRate, setBidRate] = useState<string>(
    String(Math.max(effectiveMinBid, Math.round(basePrice * 0.95)))
  );
  const [renterNote, setRenterNote] = useState("");
  const [submittingBid, setSubmittingBid] = useState(false);

  const [telemetry, setTelemetry] = useState<BidTelemetry>({
    activeBidCount: 0,
    highestBidRate: null,
    basePrice,
    minBidDailyRate: effectiveMinBid,
  });
  const [myBids, setMyBids] = useState<Bid[]>([]);
  const [increaseRateInput, setIncreaseRateInput] = useState<string | null>(null);
  const [increasingId, setIncreasingId] = useState<string | null>(null);

  const loadBids = async () => {
    try {
      const res = await fetch(`/api/listings/${listing.id}/bids`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.telemetry) {
        setTelemetry(data.telemetry);
      }
      if (Array.isArray(data?.bids) && user?.id) {
        const mine = data.bids.filter((b: Bid) => b.renterId === user.id);
        setMyBids(mine);
      } else {
        setMyBids([]);
      }
    } catch {
      // Ignore network errors
    }
  };

  useEffect(() => {
    let active = true;
    fetch(`/api/listings/${listing.id}/bids`, {
      credentials: "include",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data?.telemetry) {
          setTelemetry(data.telemetry);
        }
        if (Array.isArray(data?.bids) && user?.id) {
          setMyBids(data.bids.filter((b: Bid) => b.renterId === user.id));
        } else {
          setMyBids([]);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [listing.id, user?.id]);

  const activeMyBid = useMemo(
    () =>
      myBids.find((b) =>
        ["COUNTERED", "ACCEPTED", "PENDING"].includes(b.status)
      ) || null,
    [myBids]
  );

  const suggestedIncreaseRate = activeMyBid
    ? String(
        activeMyBid.ownerTargetRate ||
          Math.max(activeMyBid.proposedDailyRate + 50, Math.round(basePrice))
      )
    : "";
  const increaseRate = increaseRateInput ?? suggestedIncreaseRate;

  const conflictDetected =
    Boolean(startDate && endDate) &&
    hasDateConflict(
      new Date(startDate),
      new Date(endDate),
      listing.blockedDates || []
    );

  const instantFinancials =
    startDate && endDate
      ? computeBookingFinancials({
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          pricePerDay: basePrice,
          deposit: listing.deposit ?? listing.securityDeposit ?? 0,
          quantity: 1,
        })
      : null;

  const numericBidRate = Number(bidRate);
  const validBidRate =
    Number.isFinite(numericBidRate) && numericBidRate >= telemetry.minBidDailyRate;

  const projectedBidEscrow =
    startDate && endDate && validBidRate
      ? calculateNegotiatedEscrow({
          agreedDailyRate: numericBidRate,
          securityDeposit: listing.deposit ?? listing.securityDeposit ?? 0,
          startDate,
          endDate,
          baseDailyRate: basePrice,
        })
      : null;

  const presets = [
    { label: "-10%", value: Math.max(telemetry.minBidDailyRate, Math.round(basePrice * 0.9)) },
    { label: "-5%", value: Math.max(telemetry.minBidDailyRate, Math.round(basePrice * 0.95)) },
    { label: "Base", value: Math.round(basePrice) },
    { label: "+5%", value: Math.round(basePrice * 1.05) },
  ];

  const isOwnListing = Boolean(user?.id && user.id === listing.ownerId);
  const requiresLogin = !authLoading && !isLoggedIn;
  const loginHref = `/login?next=${encodeURIComponent(`/listing/${listing.id}`)}`;

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authLoading && !isLoggedIn) {
      router.push(`/login?next=${encodeURIComponent(`/listing/${listing.id}`)}`);
      return;
    }
    if (!startDate || !endDate || conflictDetected || !validBidRate) return;

    setSubmittingBid(true);
    try {
      const res = await fetch(`/api/listings/${listing.id}/bids`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          startDate,
          endDate,
          proposedDailyRate: Math.round(numericBidRate),
          renterNote: renterNote.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Bid Could Not Be Placed",
          description: data?.error || "Please check your rate and dates.",
          variant: "error",
        });
        return;
      }
      setRenterNote("");
      toast({
        title: "Offer Submitted to Owner",
        description: `Your ₹${Math.round(numericBidRate).toLocaleString("en-IN")}/day bid is ranked in the owner's studio.`,
        variant: "success",
      });
      await loadBids();
    } catch {
      toast({
        title: "Network Error",
        description: "Could not submit your bid. Please try again.",
        variant: "error",
      });
    } finally {
      setSubmittingBid(false);
    }
  };

  const handleIncreaseBid = async (bid: Bid, newRate: number) => {
    setIncreasingId(bid.id);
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
          title: "Could Not Update Bid",
          description: data?.error || "Enter a rate strictly higher than your current bid.",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Bid Increased",
        description: `Your offer is now ₹${Math.round(newRate).toLocaleString("en-IN")}/day and the owner has been notified.`,
        variant: "success",
      });
      await loadBids();
    } catch {
      toast({
        title: "Network Error",
        description: "Failed to update bid.",
        variant: "error",
      });
    } finally {
      setIncreasingId(null);
    }
  };

  return (
    <div className="sticky top-20 bg-card border border-border rounded-2xl p-5 shadow-lg space-y-4 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto overscroll-contain">
      {/* Header Price Row */}
      <div className="flex items-baseline justify-between pb-3 border-b border-border">
        <div>
          <span className="text-3xl font-extrabold font-display text-foreground tabular-nums">
            {formatCurrency(basePrice)}
          </span>
          <span className="text-sm text-muted-foreground"> / day base</span>
        </div>
        <span className="text-xs font-mono text-success font-semibold">
          10% OFF 7+ DAYS
        </span>
      </div>

      {/* Segmented Control: Instant Book vs Make an Offer / Bid */}
      {allowBidding && (
        <div
          role="tablist"
          aria-label="Booking mode"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-muted/70 border border-border"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "instant"}
            onClick={() => setMode("instant")}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-[0.97] ${
              mode === "instant"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Instant Book ({formatCurrency(basePrice)}/day)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "bid"}
            onClick={() => setMode("bid")}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-[0.97] ${
              mode === "bid"
                ? "bg-[#D95D39] text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Gavel className="w-3.5 h-3.5" />
            Make an Offer / Bid
          </button>
        </div>
      )}

      {/* Login Gate Banner for Guests */}
      {requiresLogin && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-3.5 flex items-start gap-2.5 text-xs">
          <Lock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-foreground">
              Sign in required to book or place a bid
            </p>
            <p className="text-muted-foreground">
              Only verified signed-in members can place orders or negotiate
              offers through Rento Escrow.
            </p>
          </div>
        </div>
      )}

      {/* Active/Countered/Accepted Bid Status Callout for current renter */}
      {activeMyBid && (
        <div
          className={`rounded-xl border p-4 space-y-2.5 text-xs ${
            activeMyBid.status === "COUNTERED"
              ? "bg-[#D95D39]/8 border-[#D95D39]/40"
              : activeMyBid.status === "ACCEPTED"
              ? "bg-[#15803D]/10 border-[#15803D]/40"
              : "bg-primary/5 border-primary/30"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold font-display text-foreground flex items-center gap-1.5">
              {activeMyBid.status === "COUNTERED" && (
                <TrendingUp className="w-3.5 h-3.5 text-[#D95D39]" />
              )}
              {activeMyBid.status === "ACCEPTED" && (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
              )}
              {activeMyBid.status === "PENDING" && (
                <Gavel className="w-3.5 h-3.5 text-primary" />
              )}
              {activeMyBid.status === "COUNTERED"
                ? "Owner Requested a Higher Bid"
                : activeMyBid.status === "ACCEPTED"
                ? "Your Bid Was Accepted!"
                : "Your Active Offer"}
            </span>
            <Badge
              variant={
                activeMyBid.status === "ACCEPTED"
                  ? "success"
                  : activeMyBid.status === "COUNTERED"
                  ? "warning"
                  : "default"
              }
              className="font-mono text-[10px]"
            >
              {formatCurrency(activeMyBid.proposedDailyRate)}/day
            </Badge>
          </div>

          {activeMyBid.ownerMessage && (
            <p className="text-muted-foreground leading-relaxed">
              &ldquo;{activeMyBid.ownerMessage}&rdquo;
            </p>
          )}

          {activeMyBid.status === "ACCEPTED" && activeMyBid.bookingId && (
            <Link href={`/booking/${activeMyBid.bookingId}`} className="block">
              <Button className="w-full h-9 text-xs font-bold gap-1.5 bg-[#15803D] hover:bg-[#166534]">
                Complete Escrow Checkout
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          )}

          {(activeMyBid.status === "COUNTERED" ||
            activeMyBid.status === "PENDING") && (
            <div className="flex items-center gap-2 pt-1">
              <Input
                type="number"
                aria-label="New higher daily bid rate"
                value={increaseRate}
                onChange={(e) => setIncreaseRateInput(e.target.value)}
                min={activeMyBid.proposedDailyRate + 1}
                className="h-8 font-mono text-xs tabular-nums"
              />
              <Button
                type="button"
                size="sm"
                disabled={
                  increasingId === activeMyBid.id ||
                  Number(increaseRate) <= activeMyBid.proposedDailyRate
                }
                onClick={() =>
                  handleIncreaseBid(activeMyBid, Number(increaseRate))
                }
                className="h-8 px-3 text-xs font-bold shrink-0 bg-[#D95D39] hover:bg-[#b84c2c] text-white"
              >
                {increasingId === activeMyBid.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  "Increase Bid"
                )}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Date Inputs (shared across Instant Book & Bid Mode) */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="start" className="text-xs font-semibold">
            Start Date
          </Label>
          <Input
            id="start"
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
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
            onChange={(e) => onEndDateChange(e.target.value)}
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
            <p className="font-bold">
              Selected dates overlap with an existing booking
            </p>
            <p className="mt-0.5">
              Please choose open dates on the availability calendar.
            </p>
          </div>
        </div>
      )}

      {/* INSTANT BOOK MODE */}
      {mode === "instant" && (
        <>
          {instantFinancials && !conflictDetected ? (
            <div className="bg-muted/60 rounded-xl border border-border p-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {formatCurrency(basePrice)} × {instantFinancials.totalDays}{" "}
                  {instantFinancials.totalDays === 1 ? "day" : "days"}
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {formatCurrency(instantFinancials.subtotal)}
                </span>
              </div>

              {instantFinancials.discountAmount > 0 && (
                <div className="flex justify-between text-success font-medium">
                  <span>Multi-day duration discount</span>
                  <span className="font-mono tabular-nums">
                    −{formatCurrency(instantFinancials.discountAmount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Escrow &amp; platform protection (5%)
                </span>
                <span className="font-mono text-foreground tabular-nums">
                  {formatCurrency(instantFinancials.serviceFee)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Refundable security deposit
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {formatCurrency(instantFinancials.depositAmount)}
                </span>
              </div>

              <div className="pt-2.5 border-t border-border flex justify-between items-baseline text-sm font-bold text-foreground">
                <span>Total Escrow Authorization</span>
                <span className="text-lg font-display font-extrabold text-primary tabular-nums">
                  {formatCurrency(instantFinancials.totalAmount)}
                </span>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-muted/50 rounded-xl border border-border/70 flex items-start gap-3 text-xs">
              <Lock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-foreground">
                  Refundable Escrow Deposit:{" "}
                  {formatCurrency(listing.deposit ?? listing.securityDeposit ?? 0)}
                </p>
                <p className="text-muted-foreground mt-0.5">
                  Select your pickup and return dates above to calculate your
                  itemized rental total.
                </p>
              </div>
            </div>
          )}

          {requiresLogin ? (
            <div className="space-y-2">
              <Button asChild className="w-full h-11 text-sm font-bold gap-2">
                <Link href={loginHref}>
                  <Lock className="w-4 h-4" />
                  Sign In to Book Equipment
                </Link>
              </Button>
              <p className="text-[11px] text-center text-muted-foreground">
                New to Rento?{" "}
                <Link
                  href="/register"
                  className="text-primary font-semibold hover:underline"
                >
                  Create a free account
                </Link>
              </p>
            </div>
          ) : (
            <Button
              className="w-full h-11 text-sm font-bold"
              onClick={onInstantBook}
              disabled={!startDate || !endDate || conflictDetected || isOwnListing}
            >
              {isOwnListing ? "Cannot Book Own Listing" : "Request to Book"}
            </Button>
          )}
        </>
      )}

      {/* BID / NEGOTIATION MODE */}
      {mode === "bid" && allowBidding && (
        <form onSubmit={handleSubmitBid} className="space-y-4">
          {/* Anonymized Market Telemetry */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#EFECE6] border border-border text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Users className="w-3.5 h-3.5 text-[#D95D39]" />
              {telemetry.activeBidCount > 0
                ? `${telemetry.activeBidCount} active ${
                    telemetry.activeBidCount === 1 ? "bid" : "bids"
                  } for similar dates`
                : "Be the first to place a competitive offer"}
            </span>
            <span className="font-mono text-muted-foreground tabular-nums">
              Floor: {formatCurrency(telemetry.minBidDailyRate)}/day
            </span>
          </div>

          {/* Proposed Daily Rate Input + Quick Presets */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="bid-rate" className="text-xs font-semibold">
                Your Offer (₹ / day)
              </Label>
              {validBidRate && (
                <span className="font-mono text-[11px] font-semibold text-primary tabular-nums">
                  {formatDeltaVsBase(numericBidRate, basePrice)}
                </span>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-muted-foreground">
                ₹
              </span>
              <Input
                id="bid-rate"
                type="number"
                required
                min={telemetry.minBidDailyRate}
                step={10}
                value={bidRate}
                onChange={(e) => setBidRate(e.target.value)}
                className="pl-7 font-mono text-base font-bold tabular-nums"
              />
            </div>
            {!validBidRate && bidRate !== "" && (
              <p className="text-[11px] text-destructive font-medium">
                Minimum accepted bid floor is{" "}
                {formatCurrency(telemetry.minBidDailyRate)}/day.
              </p>
            )}

            <div className="grid grid-cols-4 gap-1.5 pt-0.5">
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setBidRate(String(p.value))}
                  className={`py-1.5 px-2 rounded-lg border text-[11px] font-mono font-semibold transition-colors cursor-pointer active:scale-[0.97] tabular-nums ${
                    Number(bidRate) === p.value
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background border-border text-foreground hover:border-primary/60"
                  }`}
                >
                  <span className="block">{p.label}</span>
                  <span className="text-[10px] opacity-80">
                    ₹{p.value.toLocaleString("en-IN")}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Optional Note to Owner */}
          <div className="space-y-1.5">
            <Label htmlFor="bid-note" className="text-xs font-semibold">
              Note to Owner (Optional)
            </Label>
            <Input
              id="bid-note"
              value={renterNote}
              onChange={(e) => setRenterNote(e.target.value)}
              placeholder="e.g., Documentary shoot in Patiala, flexible pickup timing"
              className="text-xs"
              maxLength={400}
            />
          </div>

          {/* Projected Eventual Price Ledger */}
          {projectedBidEscrow && !conflictDetected ? (
            <div className="bg-muted/60 rounded-xl border border-border p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between pb-1.5 border-b border-border/70">
                <span className="font-mono uppercase tracking-wider text-[10px] font-bold text-primary">
                  Projected Eventual Price Ledger
                </span>
                {projectedBidEscrow.savingsVsBase !== undefined &&
                  projectedBidEscrow.savingsVsBase > 0 && (
                    <Badge variant="success" className="font-mono text-[10px] py-0">
                      Save {formatCurrency(projectedBidEscrow.savingsVsBase)}
                    </Badge>
                  )}
              </div>

              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {formatCurrency(projectedBidEscrow.agreedDailyRate)} ×{" "}
                  {projectedBidEscrow.daysCount}{" "}
                  {projectedBidEscrow.daysCount === 1 ? "day" : "days"}
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {formatCurrency(projectedBidEscrow.baseRentalAmount)}
                </span>
              </div>

              {projectedBidEscrow.discountAmount > 0 && (
                <div className="flex justify-between text-success font-medium">
                  <span>
                    Multi-day discount ({projectedBidEscrow.discountPercent}%)
                  </span>
                  <span className="font-mono tabular-nums">
                    −{formatCurrency(projectedBidEscrow.discountAmount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Escrow protection fee (5%)
                </span>
                <span className="font-mono text-foreground tabular-nums">
                  {formatCurrency(projectedBidEscrow.serviceFee)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Refundable security deposit
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {formatCurrency(projectedBidEscrow.depositAmount)}
                </span>
              </div>

              <div className="pt-2 border-t border-border flex justify-between items-baseline text-sm font-bold text-foreground">
                <span>Total Payable if Accepted</span>
                <span className="text-lg font-display font-extrabold text-primary tabular-nums">
                  {formatCurrency(projectedBidEscrow.totalAmount)}
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3.5 bg-muted/40 rounded-xl border border-border/70 text-xs text-muted-foreground">
              Choose pickup &amp; return dates above to preview your eventual
              escrow ledger if the owner accepts your bid.
            </div>
          )}

          {requiresLogin ? (
            <div className="space-y-2">
              <Button
                asChild
                className="w-full h-11 text-sm font-bold gap-2 bg-[#D95D39] hover:bg-[#b84c2c] text-white"
              >
                <Link href={loginHref}>
                  <Lock className="w-4 h-4" />
                  Sign In to Place a Bid
                </Link>
              </Button>
              <p className="text-[11px] text-center text-muted-foreground">
                New to Rento?{" "}
                <Link
                  href="/register"
                  className="text-primary font-semibold hover:underline"
                >
                  Create a free account
                </Link>
              </p>
            </div>
          ) : (
            <Button
              type="submit"
              disabled={
                submittingBid ||
                isOwnListing ||
                !startDate ||
                !endDate ||
                conflictDetected ||
                !validBidRate
              }
              className="w-full h-11 text-sm font-bold gap-2 bg-[#D95D39] hover:bg-[#b84c2c] text-white"
            >
              {submittingBid ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Gavel className="w-4 h-4" />
              )}
              {isOwnListing
                ? "Cannot Bid on Own Listing"
                : submittingBid
                ? "Submitting Offer..."
                : `Submit Offer (${
                    validBidRate
                      ? `${formatCurrency(numericBidRate)}/day`
                      : "Enter Rate"
                  })`}
            </Button>
          )}
        </form>
      )}

      <p className="text-[11px] text-center text-muted-foreground">
        Protected by Rento Escrow • No charge until your bid is accepted &amp;
        checkout is completed
      </p>
    </div>
  );
}
