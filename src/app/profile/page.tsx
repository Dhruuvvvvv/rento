"use client";

import { useAuth } from "@/contexts/auth-context";
import { mockUsers, mockBookings, mockReviews } from "@/lib/mock-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateShort } from "@/lib/utils";
import { Star, ShieldCheck, Mail, Phone, Calendar } from "lucide-react";

export default function ProfilePage() {
  const { user } = useAuth();
  
  // Use current user or fallback to mock user-3
  const profileUser = user || mockUsers[2];
  
  const userBookings = mockBookings.filter(b => b.renterId === profileUser.id).slice(0, 2);
  const userReviews = mockReviews.filter(r => r.reviewerId === profileUser.id).slice(0, 2);

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      {/* Profile Header */}
      <div className="bg-card rounded-xl border p-8 flex flex-col md:flex-row items-center md:items-start gap-8 mb-8 shadow-sm">
        <img 
          src={profileUser.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profileUser.name}`} 
          alt={profileUser.name} 
          className="w-32 h-32 rounded-full border-4 border-muted bg-muted"
        />
        <div className="flex-1 text-center md:text-left">
          <div className="flex flex-col md:flex-row items-center gap-3 mb-2 justify-center md:justify-start">
            <h1 className="text-3xl font-bold">{profileUser.name}</h1>
            <Badge variant="secondary">{profileUser.role}</Badge>
            {profileUser.verificationStatus === "VERIFIED" && (
              <Badge variant="default" className="bg-blue-100 text-blue-700 hover:bg-blue-100">
                <ShieldCheck className="w-3 h-3 mr-1" /> Verified
              </Badge>
            )}
          </div>
          
          <div className="flex flex-col gap-2 text-muted-foreground mb-4">
            <div className="flex items-center justify-center md:justify-start gap-2">
              <Mail className="w-4 h-4" /> <span>{profileUser.email}</span>
            </div>
            {profileUser.phone && (
              <div className="flex items-center justify-center md:justify-start gap-2">
                <Phone className="w-4 h-4" /> <span>{profileUser.phone}</span>
              </div>
            )}
            <div className="flex items-center justify-center md:justify-start gap-2">
              <Calendar className="w-4 h-4" /> <span>Member since {new Date(profileUser.createdAt).getFullYear()}</span>
            </div>
          </div>
          
          <div className="flex items-center justify-center md:justify-start gap-1">
            <Star className="w-5 h-5 fill-warning text-warning" />
            <span className="font-bold text-lg">{profileUser.rating.toFixed(1)}</span>
            <span className="text-muted-foreground">({profileUser.totalReviews} reviews)</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-8">
          {/* Rental History */}
          <section>
            <h2 className="text-2xl font-bold mb-4">Recent Rentals</h2>
            <div className="space-y-4">
              {userBookings.map(booking => (
                <div key={booking.id} className="bg-card border rounded-lg p-4 flex gap-4">
                  <div className="flex-1">
                    <p className="font-semibold text-sm text-muted-foreground">Booking #{booking.id.split("-")[1]}</p>
                    <p className="mt-1">{formatDateShort(booking.startDate)} - {formatDateShort(booking.endDate)}</p>
                  </div>
                  <Badge variant={booking.status === "COMPLETED" ? "secondary" : "default"}>
                    {booking.status}
                  </Badge>
                </div>
              ))}
            </div>
          </section>

          {/* Reviews */}
          <section>
            <h2 className="text-2xl font-bold mb-4">My Reviews</h2>
            <div className="space-y-4">
              {userReviews.map(review => (
                <div key={review.id} className="bg-card border rounded-lg p-4">
                  <div className="flex items-center gap-1 mb-2">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={`w-4 h-4 ${i < review.rating ? "fill-warning text-warning" : "text-muted"}`} />
                    ))}
                  </div>
                  <p className="text-sm italic">"{review.comment}"</p>
                  <p className="text-xs text-muted-foreground mt-2">{formatDateShort(review.createdAt)}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Settings */}
        <div>
          <h2 className="text-2xl font-bold mb-4">Settings</h2>
          <div className="bg-card border rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-medium">Edit Profile</span>
              <Badge variant="outline">Coming Soon</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium">Change Password</span>
              <Badge variant="outline">Coming Soon</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium">Notifications</span>
              <Badge variant="outline">Coming Soon</Badge>
            </div>
            <Button variant="outline" className="w-full mt-4 text-destructive border-destructive hover:bg-destructive/10">
              Delete Account
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
