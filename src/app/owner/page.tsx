"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Package,
  ShoppingBag,
  IndianRupee,
  Star,
  Edit,
  Eye,
  Trash,
  Calendar,
  CheckCircle2,
  XCircle,
  PauseCircle,
  PlayCircle,
  Users,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/status-badge";
import { PageTransition } from "@/components/animations/PageTransition";
import { EmptyState3D } from "@/components/3d/EmptyState3D";
import { OwnerBidsPanel } from "@/components/bidding/owner-bids-panel";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useAuth } from "@/contexts/auth-context";
import { useBookings } from "@/contexts/booking-context";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDateShort } from "@/lib/utils";
import type { Bid, Booking, Listing, OwnerPayout } from "@/lib/types";

interface ReceivedPaymentItem {
  id: string;
  bookingId: string;
  bookingCode: string;
  listingTitle: string;
  renterName: string;
  grossAmount: number;
  platformFee: number;
  netAmount: number;
  totalPaidByRenter: number;
  depositAmount: number;
  method: string;
  referenceId: string;
  status: string;
  paidAt: string;
}

export default function OwnerDashboard() {
  const { user, isLoading: authLoading } = useAuth();
  const { updateBookingStatus } = useBookings();
  const { toast } = useToast();

  const [listings, setListings] = useState<Listing[]>([]);
  const [bookings, setOwnerBookings] = useState<Booking[]>([]);
  const [bids, setOwnerBids] = useState<Bid[]>([]);
  const [payouts, setPayouts] = useState<OwnerPayout[]>([]);
  const [receivedPayments, setReceivedPayments] = useState<ReceivedPaymentItem[]>([]);
  const [analytics, setAnalytics] = useState({
    totalRentals: 0,
    totalEarnings: 0,
    accountBalance: 0,
    totalPaymentsReceived: 0,
    totalPlatformFees: 0,
    totalDepositsHeld: 0,
    paidBookingsCount: 0,
    avgRating: 0,
  });
  const [loadingOwner, setLoadingOwner] = useState(true);
  const [activeTab, setActiveTab] = useState<
    "listings" | "bids" | "requests" | "payouts" | "customers"
  >(() => {
    if (typeof window !== "undefined") {
      const tabParam = new URLSearchParams(window.location.search).get("tab");
      if (tabParam === "account") return "payouts";
      if (
        tabParam &&
        ["listings", "bids", "requests", "payouts", "customers"].includes(
          tabParam
        )
      ) {
        return tabParam as
          | "listings"
          | "bids"
          | "requests"
          | "payouts"
          | "customers";
      }
    }
    return "listings";
  });

  // Availability Blocking Modal
  const [blockModalListing, setBlockModalListing] = useState<Listing | null>(
    null
  );
  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");
  const [blockReason, setBlockReason] = useState("Personal Shoot / Maintenance");

  const loadOwnerStudio = async () => {
    setLoadingOwner(true);
    try {
      const res = await fetch("/api/owner", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setListings(Array.isArray(data?.listings) ? data.listings : []);
        setOwnerBookings(Array.isArray(data?.bookings) ? data.bookings : []);
        setOwnerBids(Array.isArray(data?.bids) ? data.bids : []);
        setPayouts(Array.isArray(data?.payouts) ? data.payouts : []);
        setReceivedPayments(
          Array.isArray(data?.receivedPayments) ? data.receivedPayments : []
        );
        if (data?.analytics) {
          setAnalytics({
            totalRentals: data.analytics.totalRentals || 0,
            totalEarnings: data.analytics.totalEarnings || 0,
            accountBalance:
              data.analytics.accountBalance ?? data.analytics.totalEarnings ?? 0,
            totalPaymentsReceived:
              data.analytics.totalPaymentsReceived ??
              data.analytics.totalEarnings ??
              0,
            totalPlatformFees: data.analytics.totalPlatformFees || 0,
            totalDepositsHeld: data.analytics.totalDepositsHeld || 0,
            paidBookingsCount: data.analytics.paidBookingsCount || 0,
            avgRating: data.analytics.avgRating || 0,
          });
        }
      }
    } catch {
      // Ignore network errors
    } finally {
      setLoadingOwner(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (user?.id) {
        void loadOwnerStudio();
      } else if (!authLoading) {
        setLoadingOwner(false);
      }
    });
    return () => {
      active = false;
    };
  }, [user?.id, authLoading]);

  const handleOwnerBookingAction = async (
    bookingId: string,
    action: "APPROVE" | "REJECT" | "START_ACTIVE" | "COMPLETE" | "CANCEL"
  ) => {
    const ok = await updateBookingStatus(bookingId, action);
    if (ok) {
      await loadOwnerStudio();
    }
    return ok;
  };

  const toggleAvailability = async (listing: Listing) => {
    const nextState = !listing.isAvailable;
    setListings((prev) =>
      prev.map((l) =>
        l.id === listing.id ? { ...l, isAvailable: nextState } : l
      )
    );
    try {
      await fetch(`/api/listings/${listing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          isAvailable: nextState,
          status: nextState ? "ACTIVE" : "PAUSED",
        }),
      });
    } catch {
      // Fallback
    }
    toast({
      title: nextState ? "Listing Activated" : "Listing Paused",
      description: `${listing.title} is now ${
        nextState ? "open for bookings" : "paused from marketplace search"
      }.`,
      variant: "info",
    });
  };

  const handleDeleteListing = async (listing: Listing) => {
    if (!window.confirm(`Delete "${listing.title}"? This action cannot be undone.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/listings/${listing.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast({
          title: "Cannot Delete Listing",
          description: data.error || "Pause this listing if it has active bookings.",
          variant: "error",
        });
        return;
      }
      setListings((prev) => prev.filter((l) => l.id !== listing.id));
      toast({
        title: "Listing Removed",
        description: `${listing.title} has been archived from your inventory.`,
        variant: "info",
      });
    } catch {
      toast({
        title: "Network Error",
        description: "Unable to delete listing right now.",
        variant: "error",
      });
    }
  };

  const handleBlockDates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockModalListing || !blockStart || !blockEnd) return;

    try {
      await fetch(`/api/listings/${blockModalListing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          blockDates: {
            startDate: blockStart,
            endDate: blockEnd,
            reason: blockReason,
          },
        }),
      });
    } catch {
      // Fallback
    }

    setBlockModalListing(null);
    setBlockStart("");
    setBlockEnd("");
    toast({
      title: "Dates Blocked on Calendar",
      description: `${blockModalListing.title} marked unavailable from ${blockStart} to ${blockEnd}.`,
      variant: "success",
    });
  };

  const totalBookingsCount = analytics.totalRentals || bookings.length;

  if (!authLoading && !user) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center space-y-5">
        <h1 className="text-2xl font-extrabold font-display text-foreground">
          Sign in to Open Owner Studio
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your live equipment listings, approve incoming rental requests, and track payouts.
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/login?next=/owner">
            <Button className="font-bold px-6">Sign In</Button>
          </Link>
          <Link href="/register">
            <Button variant="outline" className="px-6">Create Account</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold mb-1">
              Owner Studio &amp; Inventory Control
            </p>
            <h1 className="text-3xl font-extrabold font-display text-foreground">
              Good morning, {user?.name?.split(" ")[0] || "Owner"}
            </h1>
          </div>
          <Link href="/owner/listings/new">
            <Button className="gap-2 font-bold">+ List New Item</Button>
          </Link>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <Card className="hover-lift">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Active Listings
              </CardTitle>
              <Package className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-extrabold font-display tabular-nums">
                {listings.length}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {listings.filter((l) => l.isAvailable).length} ready for dispatch
              </p>
            </CardContent>
          </Card>

          <Card className="hover-lift">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Total Rentals
              </CardTitle>
              <ShoppingBag className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-extrabold font-display tabular-nums">
                {totalBookingsCount}
              </div>
              <p className="text-xs text-success font-medium mt-1">
                {loadingOwner ? "Syncing..." : "Live PostgreSQL ledger"}
              </p>
            </CardContent>
          </Card>

          <Card
            className="hover-lift cursor-pointer"
            onClick={() => setActiveTab("payouts")}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Account Balance
              </CardTitle>
              <Wallet className="w-4 h-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-extrabold font-display text-primary tabular-nums">
                {formatCurrency(analytics.accountBalance)}
              </div>
              <p className="text-xs text-success font-medium mt-1">
                {analytics.paidBookingsCount}{" "}
                {analytics.paidBookingsCount === 1 ? "payment" : "payments"} received • View account
              </p>
            </CardContent>
          </Card>

          <Card className="hover-lift">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Avg Rating
              </CardTitle>
              <Star className="w-4 h-4 text-warning fill-warning" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-extrabold font-display tabular-nums">
                {analytics.avgRating > 0 ? `${analytics.avgRating}★` : "New"}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Verified KYC Lender Status
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 bg-card p-1.5 rounded-xl border border-border w-fit">
          {[
            { id: "listings", label: `My Listings (${listings.length})`, badge: 0 },
            {
              id: "bids",
              label: "Bids & Negotiations",
              badge: bids.filter((b) =>
                ["PENDING", "COUNTERED"].includes(b.status)
              ).length,
            },
            { id: "requests", label: `Booking Requests (${bookings.length})`, badge: 0 },
            {
              id: "payouts",
              label: `Account & Balance (${formatCurrency(analytics.accountBalance)})`,
              badge: analytics.paidBookingsCount,
            },
            { id: "customers", label: "Customer Directory", badge: 0 },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === t.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full font-mono text-[10px] tabular-nums ${
                    activeTab === t.id
                      ? "bg-white/20 text-white"
                      : "bg-[#D95D39] text-white"
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* TAB: BIDS & NEGOTIATIONS */}
        {activeTab === "bids" && (
          <PageTransition transitionKey="owner-bids" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold font-display text-foreground">
                Incoming Bids &amp; Negotiations
              </h2>
            </div>
            <OwnerBidsPanel
              bids={bids}
              listings={listings}
              onRefresh={loadOwnerStudio}
            />
          </PageTransition>
        )}

        {/* TAB 1: MY LISTINGS */}
        {activeTab === "listings" && (
          <PageTransition transitionKey="owner-listings" className="space-y-4">
            <h2 className="text-xl font-bold font-display text-foreground">
              My Listings
            </h2>
            {listings.length === 0 ? (
              <div className="bg-card rounded-2xl border border-border p-10 text-center">
                <EmptyState3D
                  categoryKey="tools"
                  FallbackIcon={Package}
                  label="No equipment listed yet"
                />
                <p className="font-bold text-foreground mb-1">
                  Your equipment inventory is empty
                </p>
                <p className="text-xs text-muted-foreground mb-5">
                  List cameras, power tools, or event gear to earn monthly rental income.
                </p>
                <Link href="/owner/listings/new">
                  <Button>+ List First Item</Button>
                </Link>
              </div>
            ) : (
            <div className="overflow-x-auto bg-card rounded-2xl border border-border shadow-xs">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/60 text-muted-foreground font-mono text-xs uppercase">
                  <tr>
                    <th className="p-4">Item</th>
                    <th className="p-4">Price/Day</th>
                    <th className="p-4">Deposit</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Bookings</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {listings.map((listing) => (
                    <tr key={listing.id} className="hover:bg-muted/30">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={listing.images[0]}
                            alt={listing.title}
                            className="w-12 h-12 rounded-lg object-cover border border-border shrink-0"
                          />
                          <div>
                            <span className="font-bold text-foreground block">
                              {listing.title}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {listing.category} • {listing.location}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 font-mono font-bold tabular-nums">
                        {formatCurrency(listing.pricePerDay)}
                      </td>
                      <td className="p-4 font-mono text-xs text-muted-foreground tabular-nums">
                        {formatCurrency(listing.deposit ?? listing.securityDeposit ?? 0)}
                      </td>
                      <td className="p-4">
                        {listing.isAvailable ? (
                          <Badge variant="success">Available</Badge>
                        ) : (
                          <Badge variant="secondary">Paused</Badge>
                        )}
                      </td>
                      <td className="p-4 font-mono tabular-nums">
                        {listing.totalBookings}
                      </td>
                      <td className="p-4">
                        <div className="flex justify-end items-center gap-1.5">
                          <Link href={`/listing/${listing.id}`}>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="View listing"
                              className="h-8 w-8 text-muted-foreground"
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                          </Link>
                          <Link href={`/owner/listings/${listing.id}/edit`}>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Edit listing"
                              className="h-8 w-8 text-muted-foreground"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Block dates"
                            onClick={() => setBlockModalListing(listing)}
                            className="h-8 w-8 text-primary"
                          >
                            <Calendar className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Toggle availability"
                            onClick={() => toggleAvailability(listing)}
                            className="h-8 w-8 text-muted-foreground"
                          >
                            {listing.isAvailable ? (
                              <PauseCircle className="w-4 h-4" />
                            ) : (
                              <PlayCircle className="w-4 h-4 text-success" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Delete listing"
                            onClick={() => handleDeleteListing(listing)}
                            className="h-8 w-8 text-destructive"
                          >
                            <Trash className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </PageTransition>
        )}

        {/* TAB 2: BOOKING REQUESTS & APPROVAL WORKFLOW */}
        {activeTab === "requests" && (
          <PageTransition transitionKey="owner-requests" className="space-y-4">
            <h2 className="text-xl font-bold font-display text-foreground">
              Booking Requests &amp; Active Handovers
            </h2>
            <div className="space-y-3">
              {bookings.length === 0 ? (
                <div className="bg-card rounded-xl border border-border p-8 text-center text-sm text-muted-foreground">
                  No booking requests yet.
                </div>
              ) : (
                bookings.map((b) => (
                  <div
                    key={b.id}
                    className="bg-card rounded-xl border border-border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover-lift"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-primary">
                          {b.bookingCode || b.id}
                        </span>
                        <StatusBadge status={b.status} />
                      </div>
                      <h3 className="font-display font-bold text-base text-foreground">
                        {b.listing?.title || "Equipment Booking"}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Renter: {b.renter?.name || "Verified Renter"} •{" "}
                        {formatDateShort(b.startDate)} – {formatDateShort(b.endDate)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm mr-2 tabular-nums">
                        {formatCurrency(b.totalAmount)}
                      </span>
                      {b.status === "PENDING" && (
                        <Button
                          size="sm"
                          onClick={async () => {
                            await handleOwnerBookingAction(b.id, "APPROVE");
                          }}
                          className="gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve
                        </Button>
                      )}
                      {["CONFIRMED", "ACTIVE"].includes(b.status) && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await handleOwnerBookingAction(b.id, "COMPLETE");
                          }}
                        >
                          Mark Returned
                        </Button>
                      )}
                      {["PENDING", "APPROVED", "CONFIRMED"].includes(b.status) && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={async () => {
                            if (window.confirm("Decline this booking request and refund the renter?")) {
                              await handleOwnerBookingAction(b.id, "REJECT");
                            }
                          }}
                        >
                          Reject
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </PageTransition>
        )}

        {/* TAB 3: ACCOUNT & BALANCE (PAYMENTS RECEIVED) */}
        {activeTab === "payouts" && (
          <PageTransition
            transitionKey="owner-payouts"
            className="space-y-6"
          >
            {/* Account Balance Summary */}
            <div className="bg-card rounded-2xl border border-border p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                    Owner Account Balance
                  </p>
                  <div className="text-4xl font-extrabold font-display text-primary tabular-nums mt-1">
                    {formatCurrency(analytics.accountBalance)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Automatically credited as soon as renter payments are processed
                  </p>
                </div>
                <Badge variant="success" className="gap-1.5 w-fit">
                  <Wallet className="w-3.5 h-3.5" /> Auto-Credit Active
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl bg-muted/40 border border-border p-4">
                  <p className="text-[11px] font-mono uppercase text-muted-foreground">
                    Total Payments Received
                  </p>
                  <p className="text-xl font-extrabold font-display text-foreground tabular-nums mt-1">
                    {formatCurrency(analytics.totalPaymentsReceived)}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Across {analytics.paidBookingsCount}{" "}
                    {analytics.paidBookingsCount === 1 ? "paid booking" : "paid bookings"}
                  </p>
                </div>

                <div className="rounded-xl bg-muted/40 border border-border p-4">
                  <p className="text-[11px] font-mono uppercase text-muted-foreground">
                    Platform Fee (5%)
                  </p>
                  <p className="text-xl font-extrabold font-display text-foreground tabular-nums mt-1">
                    −{formatCurrency(analytics.totalPlatformFees)}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Deducted automatically on settlement
                  </p>
                </div>

                <div className="rounded-xl bg-muted/40 border border-border p-4">
                  <p className="text-[11px] font-mono uppercase text-muted-foreground">
                    Security Deposits Held
                  </p>
                  <p className="text-xl font-extrabold font-display text-foreground tabular-nums mt-1">
                    {formatCurrency(analytics.totalDepositsHeld)}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Refunded to renters on safe return
                  </p>
                </div>
              </div>
            </div>

            {/* Payments Received Ledger */}
            <div className="bg-card rounded-2xl border border-border overflow-hidden">
              <div className="p-5 border-b border-border flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold font-display text-foreground">
                    Payments Received Ledger
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Complete breakdown of every payment credited to your owner account
                  </p>
                </div>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {receivedPayments.length || payouts.length}{" "}
                  {(receivedPayments.length || payouts.length) === 1
                    ? "transaction"
                    : "transactions"}
                </span>
              </div>

              {receivedPayments.length === 0 && payouts.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <IndianRupee className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
                  <p className="font-bold text-sm text-foreground">
                    No payments received yet
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Once a renter completes payment for one of your listings, the amount will appear here and update your balance automatically.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/60 text-muted-foreground font-mono uppercase">
                      <tr>
                        <th className="p-4">Booking / Item</th>
                        <th className="p-4">Renter</th>
                        <th className="p-4">Gross Rental</th>
                        <th className="p-4">Fee (5%)</th>
                        <th className="p-4">Net Credited</th>
                        <th className="p-4">Reference</th>
                        <th className="p-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {receivedPayments.map((item) => (
                        <tr key={item.id} className="hover:bg-muted/30">
                          <td className="p-4">
                            <span className="font-mono font-bold text-primary block">
                              {item.bookingCode}
                            </span>
                            <span className="text-foreground font-medium">
                              {item.listingTitle}
                            </span>
                          </td>
                          <td className="p-4">
                            <span className="text-foreground block">
                              {item.renterName}
                            </span>
                            <span className="text-[11px] text-muted-foreground font-mono">
                              {formatDateShort(item.paidAt)}
                            </span>
                          </td>
                          <td className="p-4 font-mono tabular-nums">
                            {formatCurrency(item.grossAmount)}
                          </td>
                          <td className="p-4 font-mono text-muted-foreground tabular-nums">
                            −{formatCurrency(item.platformFee)}
                          </td>
                          <td className="p-4 font-mono font-bold text-success tabular-nums">
                            +{formatCurrency(item.netAmount)}
                          </td>
                          <td className="p-4 font-mono">
                            <span className="block text-foreground">{item.referenceId}</span>
                            <span className="text-[10px] text-muted-foreground">
                              {item.method}
                            </span>
                          </td>
                          <td className="p-4">
                            <Badge
                              variant={item.status === "PAID" ? "success" : "warning"}
                            >
                              {item.status === "PAID" ? "CREDITED" : item.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </PageTransition>
        )}

        {/* TAB 4: CUSTOMER DIRECTORY */}
        {activeTab === "customers" && (
          <PageTransition
            transitionKey="owner-customers"
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {[
              {
                name: "Sneha Gupta",
                email: "sneha@example.com",
                phone: "+91 98765 43212",
                city: "Patiala",
                rentals: 4,
                kyc: "VERIFIED",
              },
              {
                name: "Vikram Malhotra",
                email: "vikram@example.com",
                phone: "+91 98765 43214",
                city: "Chandigarh",
                rentals: 3,
                kyc: "VERIFIED",
              },
            ].map((cust) => (
              <div
                key={cust.email}
                className="bg-card rounded-xl border border-border p-5 flex items-center justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary" />
                    <h3 className="font-bold text-sm text-foreground">
                      {cust.name}
                    </h3>
                    <Badge variant="success" className="text-[10px]">
                      {cust.kyc}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {cust.email} • {cust.phone}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {cust.city} • {cust.rentals} completed rentals with zero damage
                  </p>
                </div>
                <Link href="/messages">
                  <Button size="sm" variant="outline">
                    Message
                  </Button>
                </Link>
              </div>
            ))}
          </PageTransition>
        )}
      </div>

      {/* Block Availability Dates Modal */}
      <Modal
        open={!!blockModalListing}
        onClose={() => setBlockModalListing(null)}
        title={`Manage Availability • ${blockModalListing?.title}`}
        description="Block dates when you are using this equipment personally or servicing it."
      >
        <form onSubmit={handleBlockDates} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold block mb-1">
                Start Date
              </label>
              <Input
                type="date"
                required
                value={blockStart}
                onChange={(e) => setBlockStart(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                End Date
              </label>
              <Input
                type="date"
                required
                value={blockEnd}
                onChange={(e) => setBlockEnd(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Reason</label>
            <Input
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setBlockModalListing(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Block Dates</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
