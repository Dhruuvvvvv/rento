"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { User, Listing, Booking, ReportItem, Review } from "@/lib/types";
import {
  Users,
  Store,
  Package,
  ShoppingBag,
  IndianRupee,
  CheckCircle2,
  Lock,
} from "lucide-react";

type AdminUser = User & { isSuspended?: boolean };

export default function AdminDashboardPage() {
  const { user, isLoading } = useAuth();
  const { toast } = useToast();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [serverMetrics, setServerMetrics] = useState<{
    totalOwners: number;
    activeListings: number;
    grossBookingVolume: number;
    platformRevenue: number;
  } | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [reviewToRemove, setReviewToRemove] = useState<Review | null>(null);

  const [activeTab, setActiveTab] = useState<
    "overview" | "users" | "listings" | "bookings" | "reports" | "reviews"
  >("overview");

  useEffect(() => {
    if (user?.role !== "ADMIN") return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) setLoadingData(true);
    });
    fetch("/api/admin", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.users)) setUsers(data.users);
        if (Array.isArray(data.listings)) setListings(data.listings);
        if (Array.isArray(data.bookings)) setBookings(data.bookings);
        if (Array.isArray(data.reports)) setReports(data.reports);
        if (Array.isArray(data.reviews)) setReviews(data.reviews);
        if (data.metrics) {
          setServerMetrics({
            totalOwners: Number(data.metrics.totalOwners || 0),
            activeListings: Number(data.metrics.activeListings || 0),
            grossBookingVolume: Number(data.metrics.grossBookingVolume || 0),
            platformRevenue: Number(data.metrics.platformRevenue || 0),
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, [user?.role]);

  if (isLoading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4 text-sm text-muted-foreground">
        Verifying administrative session...
      </div>
    );
  }

  // Strict RBAC Gate — no demo bypass
  if (user?.role !== "ADMIN") {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4 bg-ledger-grid">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 text-center space-y-5 shadow-lg">
          <div className="w-14 h-14 rounded-2xl bg-secondary/15 text-secondary flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <Badge variant="destructive">RBAC PROTECTED • ADMIN ONLY</Badge>
            <h1 className="text-2xl font-extrabold font-display text-foreground">
              Administrative Access Required
            </h1>
            <p className="text-xs text-muted-foreground leading-relaxed">
              This console is restricted to authorized Rento Trust, Moderation &amp;
              Escrow Operations personnel with an authenticated ADMIN account.
            </p>
          </div>
          <Button asChild className="w-full h-11 font-bold">
            <Link href="/login?next=/admin">Sign In with Admin Credentials</Link>
          </Button>
        </div>
      </div>
    );
  }

  const totalOwners =
    serverMetrics?.totalOwners ?? users.filter((u) => u.role === "OWNER").length;
  const activeListingsCount =
    serverMetrics?.activeListings ?? listings.filter((l) => l.isAvailable).length;
  const grossVolume =
    serverMetrics?.grossBookingVolume ??
    bookings.reduce((sum, b) => sum + b.totalAmount, 0);
  const platformRevenue =
    serverMetrics?.platformRevenue ?? Math.round(grossVolume * 0.05);

  const handleVerifyUser = async (targetUser: AdminUser) => {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ action: "VERIFY_USER", targetId: targetUser.id }),
    }).catch(() => null);

    if (!res?.ok) {
      toast({ title: "Action Failed", description: "Could not verify user KYC.", variant: "error" });
      return;
    }

    setUsers((prev) =>
      prev.map((u) =>
        u.id === targetUser.id ? { ...u, verificationStatus: "VERIFIED" } : u
      )
    );
    toast({
      title: "User KYC Verified",
      description: `${targetUser.name} is now marked KYC Verified.`,
      variant: "success",
    });
  };

  const handleToggleSuspend = async (targetUser: AdminUser) => {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ action: "TOGGLE_SUSPEND_USER", targetId: targetUser.id }),
    }).catch(() => null);

    if (!res?.ok) {
      toast({ title: "Action Failed", description: "Could not update user status.", variant: "error" });
      return;
    }

    const nextSuspended = !targetUser.isSuspended;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === targetUser.id ? { ...u, isSuspended: nextSuspended } : u
      )
    );
    toast({
      title: nextSuspended ? "User Suspended" : "User Reinstated",
      description: `${targetUser.name}'s account status has been updated.`,
      variant: "info",
    });
  };

  const handleModerateListing = async (
    targetListing: Listing,
    nextAvailable: boolean
  ) => {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        action: "MODERATE_LISTING",
        targetId: targetListing.id,
        status: nextAvailable ? "ACTIVE" : "PAUSED",
      }),
    }).catch(() => null);

    if (!res?.ok) {
      toast({ title: "Moderation Failed", description: "Could not update listing status.", variant: "error" });
      return;
    }

    setListings((prev) =>
      prev.map((l) =>
        l.id === targetListing.id ? { ...l, isAvailable: nextAvailable } : l
      )
    );
    toast({
      title: nextAvailable ? "Listing Approved" : "Listing Paused",
      description: `${targetListing.title} updated by moderation.`,
      variant: "info",
    });
  };

  const handleResolveReport = async (rep: ReportItem) => {
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        action: "RESOLVE_REPORT",
        targetId: rep.id,
        resolution: "Resolved by Trust & Safety Admin",
      }),
    }).catch(() => null);

    if (!res?.ok) {
      toast({ title: "Action Failed", description: "Could not resolve report.", variant: "error" });
      return;
    }

    setReports((prev) =>
      prev.map((r) => (r.id === rep.id ? { ...r, status: "RESOLVED" } : r))
    );
    toast({
      title: "Report Resolved",
      description: `Case ${rep.id} closed and logged in audit trail.`,
      variant: "success",
    });
  };

  const handleConfirmRemoveReview = async () => {
    if (!reviewToRemove) return;
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        action: "MODERATE_REVIEW",
        targetId: reviewToRemove.id,
        payload: { isApproved: false, isFlagged: true, targetType: "REVIEW" },
      }),
    }).catch(() => null);

    if (!res?.ok) {
      toast({ title: "Moderation Failed", description: "Could not remove review.", variant: "error" });
      return;
    }

    setReviews((prev) => prev.filter((r) => r.id !== reviewToRemove.id));
    setReviewToRemove(null);
    toast({ title: "Review Hidden & Flagged", variant: "info" });
  };

  return (
    <div className="min-h-screen bg-background py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="secondary" className="font-mono text-[10px]">
                ADMIN CONTROL ROOM
              </Badge>
              <span className="text-xs font-mono text-success font-semibold">
                • RBAC SESSION VERIFIED
              </span>
            </div>
            <h1 className="text-3xl font-extrabold font-display text-foreground">
              Platform Administration &amp; Escrow Telemetry
            </h1>
          </div>
          {loadingData && (
            <span className="text-xs font-mono text-muted-foreground">
              Syncing telemetry...
            </span>
          )}
        </div>

        {/* 5 KPI Telemetry Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-mono uppercase text-muted-foreground">
                Total Users
              </CardTitle>
              <Users className="w-4 h-4 text-primary" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-extrabold font-display tabular-nums">
                {users.length}
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {users.filter((u) => u.verificationStatus === "VERIFIED").length}{" "}
                KYC verified
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-mono uppercase text-muted-foreground">
                Total Owners
              </CardTitle>
              <Store className="w-4 h-4 text-primary" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-extrabold font-display tabular-nums">
                {totalOwners}
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Verified equipment lenders
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-mono uppercase text-muted-foreground">
                Active Listings
              </CardTitle>
              <Package className="w-4 h-4 text-primary" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-extrabold font-display tabular-nums">
                {activeListingsCount} / {listings.length}
              </div>
              <p className="text-[11px] text-success font-medium mt-0.5">
                Live catalog status
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-mono uppercase text-muted-foreground">
                Total Bookings
              </CardTitle>
              <ShoppingBag className="w-4 h-4 text-primary" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-extrabold font-display tabular-nums">
                {bookings.length}
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                GMV: {formatCurrency(grossVolume)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-mono uppercase text-muted-foreground">
                Platform Revenue
              </CardTitle>
              <IndianRupee className="w-4 h-4 text-primary" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-extrabold font-display text-primary tabular-nums">
                {formatCurrency(platformRevenue)}
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                5% net escrow commission
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Admin sections"
          className="flex flex-wrap gap-1.5 bg-card p-1.5 rounded-xl border border-border"
        >
          {[
            { id: "overview", label: "Overview" },
            { id: "users", label: `User Management (${users.length})` },
            { id: "listings", label: `Listing Moderation (${listings.length})` },
            { id: "bookings", label: `Bookings (${bookings.length})` },
            { id: "reports", label: `Reports & Disputes (${reports.length})` },
            { id: "reviews", label: `Reviews (${reviews.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === t.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-card rounded-2xl border border-border p-6 space-y-4">
              <h2 className="text-lg font-bold font-display">
                Recent Moderation &amp; Disputes Queue
              </h2>
              <div className="space-y-3">
                {reports.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No open reports.</p>
                ) : (
                  reports.slice(0, 6).map((rep) => (
                    <div
                      key={rep.id}
                      className="p-4 rounded-xl border border-border bg-background flex items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={rep.status === "RESOLVED" ? "success" : "warning"}
                          >
                            {rep.status}
                          </Badge>
                          <span className="font-mono text-xs font-bold">
                            {rep.reason}
                          </span>
                        </div>
                        <p className="text-xs text-foreground">{rep.details}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Reported by {rep.reporterName || rep.reporter?.name || "User"} •{" "}
                          {formatDate(rep.createdAt)}
                        </p>
                      </div>
                      {rep.status !== "RESOLVED" && (
                        <Button size="sm" onClick={() => handleResolveReport(rep)}>
                          Resolve
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-card rounded-2xl border border-border p-6 space-y-4">
              <h2 className="text-lg font-bold font-display">
                Recent Escrow Bookings
              </h2>
              <div className="space-y-3">
                {bookings.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No bookings recorded.</p>
                ) : (
                  bookings.slice(0, 5).map((b) => (
                    <div
                      key={b.id}
                      className="p-4 rounded-xl border border-border bg-background flex items-center justify-between"
                    >
                      <div>
                        <span className="font-mono text-xs font-bold text-primary">
                          {b.bookingCode || b.id}
                        </span>
                        <p className="text-xs font-bold text-foreground">
                          {b.listing?.title || `Listing ${b.listingId}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="font-mono text-xs font-bold block tabular-nums">
                          {formatCurrency(b.totalAmount)}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {b.status}
                        </Badge>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* USER MANAGEMENT TAB */}
        {activeTab === "users" && (
          <div className="bg-card rounded-2xl border border-border overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-muted/60 text-muted-foreground font-mono uppercase">
                <tr>
                  <th className="p-4">Name</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">City</th>
                  <th className="p-4">KYC Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="p-4 font-bold text-foreground">{u.name}</td>
                    <td className="p-4 text-muted-foreground">{u.email}</td>
                    <td className="p-4 font-mono">{u.role}</td>
                    <td className="p-4">{u.city || "—"}</td>
                    <td className="p-4">
                      <Badge
                        variant={
                          u.verificationStatus === "VERIFIED" ? "success" : "warning"
                        }
                      >
                        {u.verificationStatus}
                      </Badge>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      {u.verificationStatus !== "VERIFIED" ? (
                        <Button size="sm" onClick={() => handleVerifyUser(u)}>
                          Approve KYC
                        </Button>
                      ) : (
                        <span className="text-success font-semibold inline-flex items-center gap-1 mr-2">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Verified
                        </span>
                      )}
                      {u.role !== "ADMIN" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleToggleSuspend(u)}
                        >
                          {u.isSuspended ? "Reinstate" : "Suspend"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* LISTING MODERATION TAB */}
        {activeTab === "listings" && (
          <div className="bg-card rounded-2xl border border-border overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead className="bg-muted/60 text-muted-foreground font-mono uppercase">
                <tr>
                  <th className="p-4">Listing</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Daily Rate</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {listings.map((l) => (
                  <tr key={l.id}>
                    <td className="p-4 font-bold text-foreground">{l.title}</td>
                    <td className="p-4">{l.category}</td>
                    <td className="p-4 font-mono tabular-nums">
                      {formatCurrency(l.pricePerDay)}
                    </td>
                    <td className="p-4">
                      <Badge variant={l.isAvailable ? "success" : "secondary"}>
                        {l.isAvailable ? "ACTIVE" : "PAUSED"}
                      </Badge>
                    </td>
                    <td className="p-4 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleModerateListing(l, !l.isAvailable)}
                      >
                        {l.isAvailable ? "Pause Listing" : "Approve Listing"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* BOOKINGS TAB */}
        {activeTab === "bookings" && (
          <div className="bg-card rounded-2xl border border-border overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-muted/60 text-muted-foreground font-mono uppercase">
                <tr>
                  <th className="p-4">Reference</th>
                  <th className="p-4">Dates</th>
                  <th className="p-4">Rental</th>
                  <th className="p-4">Deposit</th>
                  <th className="p-4">Total</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="p-4 font-mono font-bold text-primary">
                      {b.bookingCode || b.id}
                    </td>
                    <td className="p-4 font-mono">
                      {formatDate(b.startDate)} – {formatDate(b.endDate)}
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
                      <Badge variant="outline">{b.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* REPORTS & DISPUTES TAB */}
        {activeTab === "reports" && (
          <div className="space-y-3">
            {reports.length === 0 ? (
              <div className="bg-card rounded-xl border border-border p-8 text-center text-xs text-muted-foreground">
                No reports or disputes to review.
              </div>
            ) : (
              reports.map((rep) => (
                <div
                  key={rep.id}
                  className="bg-card rounded-xl border border-border p-5 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={rep.status === "RESOLVED" ? "success" : "warning"}
                      >
                        {rep.status}
                      </Badge>
                      <span className="font-mono text-xs font-bold">
                        {rep.reason}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-foreground">
                      {rep.details}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Reporter: {rep.reporterName || rep.reporter?.name || "User"} •{" "}
                      {formatDate(rep.createdAt)}
                    </p>
                  </div>
                  {rep.status !== "RESOLVED" && (
                    <Button size="sm" onClick={() => handleResolveReport(rep)}>
                      Mark Resolved
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* REVIEWS MODERATION TAB */}
        {activeTab === "reviews" && (
          <div className="space-y-3">
            {reviews.length === 0 ? (
              <div className="bg-card rounded-xl border border-border p-8 text-center text-xs text-muted-foreground">
                No reviews to moderate.
              </div>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-card rounded-xl border border-border p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">
                        {rev.userName || rev.reviewer?.name || "Verified Renter"}
                      </span>
                      <span className="text-xs text-warning font-bold">
                        {rev.rating} ★
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {rev.comment}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => setReviewToRemove(rev)}
                  >
                    Remove
                  </Button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Confirm Review Removal Modal */}
      <Modal
        open={Boolean(reviewToRemove)}
        onClose={() => setReviewToRemove(null)}
        title="Remove Review?"
        description="This review will be hidden from public listings and flagged in the moderation log."
      >
        <div className="space-y-4">
          <p className="text-sm text-foreground">
            &ldquo;{reviewToRemove?.comment}&rdquo;
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReviewToRemove(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmRemoveReview}>
              Confirm Remove
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
