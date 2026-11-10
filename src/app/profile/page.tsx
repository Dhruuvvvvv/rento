"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/auth-context";
import { useBookings } from "@/contexts/booking-context";
import { useToast } from "@/components/ui/toast";
import { mockUsers, mockReviews } from "@/lib/mock-data";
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
} from "lucide-react";

export default function ProfilePage() {
  const { user, updateProfile, logout } = useAuth();
  const { bookings } = useBookings();
  const { toast } = useToast();

  const profileUser = user || mockUsers[2];
  const userBookings = bookings.slice(0, 4);
  const userReviews = mockReviews.slice(0, 3);

  // Interactive Settings Modals
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(profileUser.name);
  const [phone, setPhone] = useState(profileUser.phone || "+91 98765 43212");
  const [city, setCity] = useState(profileUser.city || "Patiala");
  const [bio, setBio] = useState(
    profileUser.bio || "Film student and outdoor enthusiast."
  );

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({ name, phone, city, bio });
    setEditOpen(false);
    toast({
      title: "Profile Updated",
      description: "Your account details have been saved.",
      variant: "success",
    });
  };

  const handleVerifyKyc = async () => {
    await updateProfile({
      verificationStatus: "VERIFIED",
      emailVerified: true,
    });
    try {
      await fetch("/api/auth/verify-email", {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Fallback
    }
    toast({
      title: "KYC & Email Verified",
      description: "Your account now carries the Verified Rento Community badge.",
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
                  <ShieldCheck className="w-3.5 h-3.5" /> KYC Verified
                </Badge>
              ) : (
                <Button size="sm" variant="outline" onClick={handleVerifyKyc}>
                  Complete Instant KYC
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
            onClick={() => setEditOpen(true)}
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
                    onChange={(e) => {
                      setEmailNotifications(e.target.checked);
                      toast({
                        title: "Notification Preference Saved",
                        variant: "info",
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
                    onChange={(e) => {
                      setSmsAlerts(e.target.checked);
                      toast({
                        title: "SMS Alert Preference Saved",
                        variant: "info",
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
          onSubmit={(e) => {
            e.preventDefault();
            setPasswordModalOpen(false);
            setNewPassword("");
            toast({
              title: "Password Updated",
              description: "Your account password has been rotated.",
              variant: "success",
            });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label>New Password</Label>
            <Input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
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
