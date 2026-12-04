"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/auth-context";
import { useBookings } from "@/contexts/booking-context";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { formatDateShort, formatCurrency } from "@/lib/utils";
import {
  Star,
  ShieldCheck,
  Mail,
  Phone,
  Calendar,
  MapPin,
  UserCheck,
  KeyRound,
  Bell,
  Edit3,
  Lock,
} from "lucide-react";

export default function ProfilePage() {
  const { user, isLoggedIn, isLoading, updateProfile, logout } = useAuth();
  const { bookings } = useBookings();
  const { toast } = useToast();

  // Interactive Settings Modals
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [bio, setBio] = useState("");

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-muted-foreground">
        Loading profile...
      </div>
    );
  }

  if (!isLoggedIn || !user) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-4 text-center space-y-4">
        <Lock className="w-10 h-10 text-muted-foreground" aria-hidden="true" />
        <h1 className="text-2xl font-extrabold font-display">Sign in to view your profile</h1>
        <p className="text-sm text-muted-foreground max-w-md">
          Manage your KYC status, notification settings, and account security.
        </p>
        <Button asChild>
          <Link href="/login?next=/profile">Sign In</Link>
        </Button>
      </div>
    );
  }

  const profileUser = user;
  const userBookings = bookings.slice(0, 4);
  const userReviews: { id: string; userName: string; rating: number; comment: string; createdAt: string }[] = [];

  const openEditModal = () => {
    setName(profileUser.name || "");
    setPhone(profileUser.phone || "");
    setCity(profileUser.city || "");
    setBio(profileUser.bio || "");
    setEditOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateProfile({ name, phone, city, bio });
    if (!res.ok) {
      toast({
        title: "Update Failed",
        description: res.error || "Could not update profile.",
        variant: "error",
      });
      return;
    }
    setEditOpen(false);
    toast({
      title: "Profile Updated",
      description: "Your account details have been saved.",
      variant: "success",
    });
  };

  const handleVerifyKyc = async () => {
    const res = await updateProfile({ requestVerification: true });
    if (!res.ok) {
      toast({
        title: "Verification Request Failed",
        description: res.error || "Could not submit KYC request.",
        variant: "error",
      });
      return;
    }
    toast({
      title: "KYC Verification Requested",
      description: "Your verification request has been queued for Trust & Safety review.",
      variant: "success",
    });
  };

  return (
    <div className="min-h-screen bg-background py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Profile Header Card */}
        <div className="bg-card rounded-2xl border border-border p-6 sm:p-8 flex flex-col md:flex-row items-center md:items-start gap-6 shadow-xs">
          <div className="w-24 h-24 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-display font-extrabold text-3xl shrink-0">
            {profileUser.name
              .split(" ")
              .map((n) => n[0])
              .join("")}
          </div>

          <div className="flex-1 text-center md:text-left space-y-3">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-foreground">
                {profileUser.name}
              </h1>
              <Badge variant="secondary" className="font-mono">
                {profileUser.role}
              </Badge>
              {profileUser.verificationStatus === "VERIFIED" ? (
                <Badge variant="success" className="gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> KYC Verified
                </Badge>
              ) : profileUser.verificationStatus === "PENDING" ? (
                <Badge variant="warning" className="gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> KYC Under Review
                </Badge>
              ) : (
                <Button size="sm" variant="outline" onClick={handleVerifyKyc}>
                  Request KYC Verification
                </Button>
              )}
            </div>

            <p className="text-sm text-muted-foreground max-w-2xl">
              {profileUser.bio ||
                "Verified member of the Rento peer-to-peer equipment exchange."}
            </p>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-xs text-muted-foreground pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-primary" /> {profileUser.email}
              </span>
              {profileUser.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-primary" /> {profileUser.phone}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-primary" />{" "}
                {profileUser.city || "Patiala"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-primary" /> Member since{" "}
                {new Date(profileUser.createdAt).getFullYear()}
              </span>
            </div>

            <div className="flex items-center justify-center md:justify-start gap-1.5 pt-1">
              <Star className="w-4 h-4 fill-warning text-warning" />
              <span className="font-bold text-sm tabular-nums">
                {profileUser.rating.toFixed(1)}
              </span>
              <span className="text-xs text-muted-foreground">
                ({profileUser.totalReviews} community reviews)
              </span>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={openEditModal}
            className="gap-1.5 shrink-0"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit Profile
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left 2 Columns: Recent Rentals & Reviews */}
          <div className="lg:col-span-2 space-y-8">
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold font-display text-foreground">
                  Recent Rentals
                </h2>
                <Link
                  href="/rentals"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Open Full Ledger →
                </Link>
              </div>
              <div className="space-y-3">
                {userBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="bg-card border border-border rounded-xl p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-mono text-xs font-bold text-primary">
                        {booking.bookingCode || booking.id}
                      </p>
                      <p className="font-bold text-sm text-foreground mt-0.5">
                        {booking.listing?.title || "Equipment Rental"}
                      </p>
                      <p className="text-xs text-muted-foreground font-mono mt-0.5">
                        {formatDateShort(booking.startDate)} –{" "}
                        {formatDateShort(booking.endDate)} •{" "}
                        {formatCurrency(booking.totalAmount)}
                      </p>
                    </div>
                    <Badge
                      variant={
                        booking.status === "COMPLETED" ? "success" : "default"
                      }
                    >
                      {booking.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-bold font-display text-foreground">
                My Reviews
              </h2>
              <div className="space-y-3">
                {userReviews.map((review) => (
                  <div
                    key={review.id}
                    className="bg-card border border-border rounded-xl p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < review.rating
                                ? "fill-warning text-warning"
                                : "text-muted"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-muted-foreground font-mono">
                        {formatDateShort(review.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-foreground">
                      &ldquo;{review.comment}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Column: Working Account Settings */}
          <div className="space-y-4">
            <h2 className="text-xl font-bold font-display text-foreground">
              Settings &amp; Security
            </h2>
            <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Edit Profile &amp; Bio
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Name, phone, city &amp; handover bio
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditOpen(true)}
                >
                  Edit
                </Button>
              </div>

              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Password &amp; Security
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Rotate account password
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPasswordModalOpen(true)}
                >
                  Update
                </Button>
              </div>

              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    KYC Verification
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Government ID &amp; phone status
                  </p>
                </div>
                {profileUser.verificationStatus === "VERIFIED" ? (
                  <Badge variant="success">Verified</Badge>
                ) : (
                  <Button size="sm" onClick={handleVerifyKyc}>
                    Verify Now
                  </Button>
                )}
              </div>

              <div className="space-y-2.5 pt-1">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Notification Preferences
                </p>
                <label className="flex items-center justify-between text-xs font-medium cursor-pointer">
                  <span>Email Booking &amp; Escrow Receipts</span>
                  <input
                    type="checkbox"
                    checked={emailNotifications}
                    onChange={async (e) => {
                      const next = e.target.checked;
                      setEmailNotifications(next);
                      const res = await updateProfile({ emailNotifications: next });
                      toast({
                        title: res.ok
                          ? "Notification Preference Saved"
                          : "Could Not Save Preference",
                        variant: res.ok ? "info" : "error",
                      });
                    }}
                    className="accent-primary w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between text-xs font-medium cursor-pointer">
                  <span>SMS Handover Reminders</span>
                  <input
                    type="checkbox"
                    checked={smsAlerts}
                    onChange={async (e) => {
                      const next = e.target.checked;
                      setSmsAlerts(next);
                      const res = await updateProfile({ smsNotifications: next });
                      toast({
                        title: res.ok
                          ? "SMS Alert Preference Saved"
                          : "Could Not Save Preference",
                        variant: res.ok ? "info" : "error",
                      });
                    }}
                    className="accent-primary w-4 h-4"
                  />
                </label>
              </div>

              <Button
                variant="outline"
                onClick={logout}
                className="w-full mt-2 text-destructive border-destructive/30 hover:bg-destructive/10"
              >
                Sign Out of This Device
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Account Profile"
        description="Keep your contact details accurate for smooth local equipment handovers."
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="prof-name">Full Name</Label>
            <Input
              id="prof-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="prof-phone">Phone Number</Label>
              <Input
                id="prof-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prof-city">City</Label>
              <Input
                id="prof-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prof-bio">Bio</Label>
            <textarea
              id="prof-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </Modal>

      {/* Change Password Modal */}
      <Modal
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Update Account Password"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await updateProfile({ currentPassword, newPassword });
            if (!res.ok) {
              toast({
                title: "Password Update Failed",
                description: res.error || "Please verify your current password.",
                variant: "error",
              });
              return;
            }
            setPasswordModalOpen(false);
            setCurrentPassword("");
            setNewPassword("");
            toast({
              title: "Password Updated",
              description: "Your account password has been updated.",
              variant: "success",
            });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="prof-current-pw">Current Password</Label>
            <Input
              id="prof-current-pw"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prof-new-pw">New Password</Label>
            <Input
              id="prof-new-pw"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPasswordModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Update Password</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
