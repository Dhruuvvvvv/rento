"use client";

import Link from "next/link";
import { Package, ShoppingBag, IndianRupee, Star, Edit, Eye, Trash } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getListingsByOwner } from "@/lib/mock-data";
import { formatCurrency } from "@/lib/utils";

export default function OwnerDashboard() {
  const listings = getListingsByOwner("user-1");

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-foreground">Good morning, Owner</h1>
        <Link href="/owner/listings/new">
          <Button className="bg-primary hover:bg-primary/90 text-white">
            + List New Item
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Listings</CardTitle>
            <Package className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Rentals</CardTitle>
            <ShoppingBag className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">45</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Earnings</CardTitle>
            <IndianRupee className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹24,800</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Avg Rating</CardTitle>
            <Star className="w-4 h-4 text-warning fill-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">4.7★</div>
          </CardContent>
        </Card>
      </div>

      <h2 className="text-xl font-semibold mb-4">My Listings</h2>
      <div className="overflow-x-auto bg-card rounded-lg border shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-4 font-medium">Item</th>
              <th className="p-4 font-medium">Price/Day</th>
              <th className="p-4 font-medium">Status</th>
              <th className="p-4 font-medium">Bookings</th>
              <th className="p-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {listings.map((listing) => (
              <tr key={listing.id} className="border-t hover:bg-muted/50">
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    <img src={listing.images[0]} alt={listing.title} className="w-12 h-12 rounded object-cover" />
                    <span className="font-medium text-foreground">{listing.title}</span>
                  </div>
                </td>
                <td className="p-4">{formatCurrency(listing.pricePerDay)}</td>
                <td className="p-4">
                  {listing.isAvailable ? (
                    <span className="px-2 py-1 bg-success/10 text-success text-xs rounded-full">Available</span>
                  ) : (
                    <span className="px-2 py-1 bg-secondary text-secondary-foreground text-xs rounded-full">Unavailable</span>
                  )}
                </td>
                <td className="p-4">{listing.totalBookings}</td>
                <td className="p-4">
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground"><Eye className="w-4 h-4" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground"><Edit className="w-4 h-4" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive"><Trash className="w-4 h-4" /></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
