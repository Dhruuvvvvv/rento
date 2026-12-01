"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/auth-context";
import { useBookings } from "@/contexts/booking-context";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDateShort, formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import { PageTransition } from "@/components/animations/PageTransition";
import { EmptyState3D } from "@/components/3d/EmptyState3D";
import { RenterBidsPanel } from "@/components/bidding/renter-bids-panel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import type { Bid, Booking } from "@/lib/types";
import {
  Calendar,
  Receipt,
  ShieldCheck,
  AlertTriangle,
  MessageSquare,
  CheckCircle2,
  IndianRupee,
  Lock,
} from "lucide-react";

export default function MyRentals() {
  const { user, isLoggedIn, isLoading: authLoading } = useAuth();
  const { bookings, cancelBooking, updateBookingStatus, refreshBookings } = useBookings();
  const { toast } = useToast();

  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [bookingToCancel, setBookingToCancel] = useState<Booking | null>(null);
  const [disputeBooking, setDisputeBooking] = useState<Booking | null>(null);
  const [disputeReason, setDisputeReason] = useState("");
  const [activeTab, setActiveTab] = useState<"bookings" | "bids" | "payments">(
    () => {
      if (typeof window !== "undefined") {
        const tabParam = new URLSearchParams(window.location.search).get("tab");
        if (
          tabParam === "bids" ||
          tabParam === "payments" ||
          tabParam === "bookings"
        ) {
          return tabParam;
        }
      }
      return "bookings";
    }
  );
  const [myBids, setMyBids] = useState<Bid[]>([]);
  const [loadingBids, setLoadingBids] = useState(false);

  const loadMyBids = async () => {
    setLoadingBids(true);
    try {
      const res = await fetch("/api/bids/mine", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setMyBids(Array.isArray(data?.bids) ? data.bids : []);
      }
    } catch {
      // Ignore
    } finally {
      setLoadingBids(false);
    }
  };

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    fetch("/api/bids/mine", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.bids)) {
          setMyBids(data.bids);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

  const actionableBidsCount = myBids.filter((b) =>
    ["COUNTERED", "ACCEPTED"].includes(b.status)
  ).length;

  const upcoming = bookings.filter((b) =>
    ["PENDING", "APPROVED", "CONFIRMED", "ACTIVE"].includes(b.status)
  );
  const past = bookings.filter((b) =>
    ["COMPLETED", "CANCELLED", "REJECTED", "DISPUTED"].includes(b.status)
  );

  const handleConfirmCancel = async () => {
    if (!bookingToCancel) return;
    const target = bookingToCancel;
    const res = await cancelBooking(target.id, "Cancelled by customer from My Rentals");
    setBookingToCancel(null);
    if (!res.ok) {
      toast({
        title: "Cancellation Failed",
        description: res.error || "Could not cancel this booking.",
        variant: "error",
      });
      return;
    }
    toast({
      title: "Booking Cancelled & Refund Initiated",
      description: `Escrow refund for ${target.listing?.title || target.id} has been queued.`,
      variant: "info",
    });
  };

  const handleCompleteHandover = async (booking: Booking) => {
    const ok = await updateBookingStatus(booking.id, "COMPLETE");
    if (!ok) {
      toast({
        title: "Action Not Permitted",
        description: "Only the equipment owner can finalize equipment return.",
        variant: "error",
      });
      return;
    }
    toast({
      title: "Equipment Return Confirmed",
      description: `Your ${formatCurrency(
        booking.depositAmount || booking.deposit || 0
      )} security deposit has been released.`,
      variant: "success",
    });
  };

  const handleFileDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeBooking) return;
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          type: "DISPUTE",
          bookingId: disputeBooking.id,
          reason: "BOOKING_DISPUTE",
          details: disputeReason.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          title: "Dispute Submission Failed",
          description: data.error || "Please provide at least 10 characters of detail.",
          variant: "error",
        });
        return;
      }
      await refreshBookings();
      setDisputeBooking(null);
      setDisputeReason("");
      toast({
        title: "Escrow Dispute Logged",
        description: "Deposit release is frozen while Rento Trust & Safety reviews your case.",
        variant: "info",
      });
    } catch {
      toast({
        title: "Network Error",
        description: "Could not submit dispute. Please try again.",
        variant: "error",
      });
    }
  };

  if (!authLoading && !isLoggedIn) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-4 text-center space-y-4">
        <Lock className="w-10 h-10 text-muted-foreground" aria-hidden="true" />
        <h1 className="text-2xl font-extrabold font-display">Sign in to view your rentals</h1>
        <p className="text-sm text-muted-foreground max-w-md">
          Track active equipment bookings, escrow deposits, and handover receipts once signed in.
        </p>
        <Button asChild>
          <Link href="/login?next=/rentals">Sign In</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold mb-1">
              Customer Ledger
            </p>
            <h1 className="text-3xl font-extrabold font-display text-foreground">
              My Rentals
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-card p-1 rounded-xl border border-border">
            <button
              type="button"
              onClick={() => setActiveTab("bookings")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "bookings"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Equipment Bookings ({bookings.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("bids")}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "bids"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>My Bids &amp; Offers ({myBids.length})</span>
              {actionableBidsCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full font-mono text-[10px] tabular-nums ${
                    activeTab === "bids"
                      ? "bg-white/20 text-white"
                      : "bg-[#D95D39] text-white"
                  }`}
                >
                  {actionableBidsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("payments")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "payments"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Payments &amp; Escrow Refunds
            </button>
          </div>
        </div>

        {activeTab === "bids" ? (
          <PageTransition transitionKey="rentals-bids" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold font-display text-foreground">
                My Bids &amp; Offers ({myBids.length})
              </h2>
              <Link
                href="/browse"
                className="text-xs font-semibold text-primary hover:underline"
              >
                + Explore Negotiable Gear
              </Link>
            </div>
            <RenterBidsPanel
              bids={myBids}
              loading={loadingBids}
              onRefresh={loadMyBids}
            />
          </PageTransition>
        ) : activeTab === "bookings" ? (
          <PageTransition transitionKey="rentals-bookings" className="space-y-8">
            {/* Upcoming & Active Rentals */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold font-display text-foreground">
                  Upcoming Rentals ({upcoming.length})
                </h2>
                <Link
                  href="/browse"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  + Book More Gear
                </Link>
              </div>

              {upcoming.length === 0 ? (
                <div className="bg-card rounded-2xl border border-border p-10 text-center text-muted-foreground flex flex-col items-center">
                  <EmptyState3D
                    categoryKey="cameras"
                    FallbackIcon={Calendar}
                    label="No upcoming equipment rentals"
                  />
                  <p className="font-semibold text-foreground mb-1">No upcoming rentals</p>
                  <p className="text-xs mb-5">
                    Explore verified cameras, tools, and outdoor gear near you.
                  </p>
                  <Link href="/browse">
                    <Button>Browse Items</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {upcoming.map((booking) => (
                    <div
                      key={booking.id}
                      className="bg-card border border-border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-5 shadow-2xs hover-lift"
                    >
                      <img
                        src={
                          booking.listing?.images?.[0] ||
                          "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=400"
                        }
                        alt={booking.listing?.title || "Equipment"}
                        className="w-full sm:w-28 h-24 rounded-lg object-cover bg-muted border border-border shrink-0"
                      />
                      <div className="flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-primary">
                            {booking.bookingCode || booking.id}
                          </span>
                          <StatusBadge status={booking.status} />
                          <Badge variant="outline" className="text-[10px] font-mono">
                            Deposit:{" "}
                            {formatCurrency(
                              booking.depositAmount || booking.deposit || 0
                            )}{" "}
                            ({booking.depositStatus || "HELD"})
                          </Badge>
                        </div>
                        <h3 className="font-display font-bold text-lg text-foreground">
                          {booking.listing?.title || "Verified Rental Gear"}
                        </h3>
                        <p className="text-xs text-muted-foreground font-mono">
                          {formatDateShort(booking.startDate)} –{" "}
                          {formatDateShort(booking.endDate)} •{" "}
                          {booking.listing?.location || "Local Handover"}
                        </p>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-border">
                        <span className="font-display font-extrabold text-lg text-foreground tabular-nums">
                          {formatCurrency(booking.totalAmount)}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedBooking(booking)}
                          >
                            View Booking
                          </Button>
                          {booking.status === "ACTIVE" && (
                            <Button
                              size="sm"
                              onClick={() => handleCompleteHandover(booking)}
                            >
                              Mark Returned
                            </Button>
                          )}
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setBookingToCancel(booking)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Past Rentals */}
            <section className="space-y-4 pt-6 border-t border-border">
              <h2 className="text-xl font-bold font-display text-foreground">
                Past Rentals ({past.length})
              </h2>
              {past.length === 0 ? (
                <div className="bg-card rounded-xl border border-border p-8 text-center text-muted-foreground text-sm">
                  <EmptyState3D
                    categoryKey="electronics"
                    FallbackIcon={Receipt}
                    label="No completed rentals yet"
                  />
                  No past rentals yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {past.map((booking) => (
                    <div
                      key={booking.id}
                      className="bg-card border border-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-4 hover-lift"
                    >
                      <img
                        src={
                          booking.listing?.images?.[0] ||
                          "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=400"
                        }
                        alt={booking.listing?.title || "Equipment"}
                        className="w-16 h-16 rounded-lg object-cover border border-border shrink-0"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-mono text-xs text-muted-foreground">
                            {booking.bookingCode || booking.id}
                          </span>
                          <StatusBadge status={booking.status} />
                        </div>
                        <h3 className="font-display font-bold text-base text-foreground">
                          {booking.listing?.title}
                        </h3>
                        <p className="text-xs text-muted-foreground font-mono">
                          {formatDateShort(booking.startDate)} –{" "}
                          {formatDateShort(booking.endDate)}
                        </p>
                      </div>
                      <div className="flex items-center sm:flex-col sm:items-end justify-between gap-2">
                        <span className="font-bold font-mono text-sm tabular-nums">
                          {formatCurrency(booking.totalAmount)}
                        </span>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedBooking(booking)}
                          >
                            View Details
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDisputeBooking(booking)}
                            className="text-xs text-muted-foreground"
                          >
                            Report Issue
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </PageTransition>
        ) : (
          /* Payments & Escrow Refund Ledger */
          <PageTransition
            transitionKey="rentals-payments"
            className="bg-card rounded-2xl border border-border overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-border bg-muted/40 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold font-display text-foreground">
                  Razorpay Escrow &amp; Deposit Settlement Ledger
                </h2>
                <p className="text-xs text-muted-foreground">
                  Complete audit trail of rental charges, service fees, and security deposit releases
                </p>
              </div>
              <Badge variant="success" className="gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified Ledger
              </Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/60 text-muted-foreground font-mono uppercase">
                  <tr>
                    <th className="p-4">Booking ID</th>
                    <th className="p-4">Equipment</th>
                    <th className="p-4">Rental Fee</th>
                    <th className="p-4">Escrow Deposit</th>
                    <th className="p-4">Total Paid</th>
                    <th className="p-4">Payment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {bookings.map((b) => (
                    <tr key={`pay-${b.id}`} className="hover:bg-muted/30">
                      <td className="p-4 font-mono font-bold text-primary">
                        {b.bookingCode || b.id}
                      </td>
                      <td className="p-4 font-medium text-foreground">
                        {b.listing?.title}
                      </td>
                      <td className="p-4 font-mono tabular-nums">
                        {formatCurrency(b.rentalAmount)}
                      </td>
                      <td className="p-4 font-mono tabular-nums">
                        {formatCurrency(b.depositAmount || b.deposit || 0)}
                      </td>
                      <td className="p-4 font-mono font-bold tabular-nums">
                        {formatCurrency(b.totalAmount)}
                      </td>
                      <td className="p-4">
                        <Badge
                          variant={
                            b.status === "CANCELLED" || b.status === "REJECTED"
                              ? "warning"
                              : b.status === "DISPUTED"
                              ? "destructive"
                              : b.status === "PENDING"
                              ? "secondary"
                              : "success"
                          }
                        >
                          {b.status === "CANCELLED" || b.status === "REJECTED"
                            ? "REFUNDED"
                            : b.status === "COMPLETED"
                            ? "DEPOSIT RELEASED"
                            : b.status === "DISPUTED"
                            ? "DISPUTE FROZEN"
                            : b.status === "PENDING"
                            ? "PAYMENT PENDING"
                            : "ESCROW LOCKED"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PageTransition>
        )}
      </div>

      {/* Booking Receipt Details Modal */}
      <Modal
        open={!!selectedBooking}
        onClose={() => setSelectedBooking(null)}
        title={`Booking Ledger • ${
          selectedBooking?.bookingCode || selectedBooking?.id
        }`}
        description="Official Rento Escrow Receipt & Handover Summary"
      >
        {selectedBooking && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/60 border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedBooking.listing?.images?.[0]}
                alt={selectedBooking.listing?.title || "Booked equipment"}
                className="w-14 h-14 rounded-lg object-cover"
              />
              <div>
                <h4 className="font-bold text-sm text-foreground">
                  {selectedBooking.listing?.title}
                </h4>
                <p className="text-muted-foreground">
                  {formatDate(selectedBooking.startDate)} –{" "}
                  {formatDate(selectedBooking.endDate)}
                </p>
              </div>
            </div>

            <div className="space-y-2 p-4 rounded-xl border border-border bg-background">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Booking Status</span>
                <span className="font-bold">{selectedBooking.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Rental Charges</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(selectedBooking.rentalAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Security Deposit</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(
                    selectedBooking.depositAmount || selectedBooking.deposit || 0
                  )}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-border font-bold text-sm">
                <span>Total Amount</span>
                <span className="font-mono text-primary tabular-nums">
                  {formatCurrency(selectedBooking.totalAmount)}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Link
                href={
                  selectedBooking.listing?.ownerId
                    ? `/messages?to=${encodeURIComponent(
                        selectedBooking.listing.ownerId
                      )}&listingId=${encodeURIComponent(
                        selectedBooking.listingId
                      )}&bookingId=${encodeURIComponent(selectedBooking.id)}`
                    : "/messages"
                }
              >
                <Button variant="outline" size="sm" className="gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Message Owner
                </Button>
              </Link>
              <Button size="sm" onClick={() => setSelectedBooking(null)}>
                Close Receipt
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Dispute Filing Modal */}
      <Modal
        open={!!disputeBooking}
        onClose={() => setDisputeBooking(null)}
        title="Open Escrow Dispute"
        description="Report equipment damage, missing accessories, or deposit deduction issues."
      >
        <form onSubmit={handleFileDispute} className="space-y-4">
          <textarea
            required
            minLength={10}
            aria-label="Dispute details"
            rows={4}
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
            placeholder="Describe what happened during pickup or return (minimum 10 characters)..."
            className="w-full rounded-lg border border-border bg-background p-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDisputeBooking(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="destructive">
              Freeze Deposit &amp; Submit Dispute
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Cancellation Modal */}
      <Modal
        open={!!bookingToCancel}
        onClose={() => setBookingToCancel(null)}
        title="Cancel Booking?"
        description="Your refundable security deposit will be returned per the listing's cancellation policy."
      >
        <div className="space-y-4">
          <p className="text-sm text-foreground">
            Are you sure you want to cancel your reservation for{" "}
            <strong>{bookingToCancel?.listing?.title || bookingToCancel?.bookingCode}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBookingToCancel(null)}>
              Keep Booking
            </Button>
            <Button variant="destructive" onClick={handleConfirmCancel}>
              Confirm Cancellation
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
