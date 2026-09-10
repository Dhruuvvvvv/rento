"use client";

import { mockUsers, mockListings, mockBookings } from "@/lib/mock-data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users, Package, ShoppingCart, AlertCircle } from "lucide-react";
import { formatCurrency, formatDateShort } from "@/lib/utils";

export default function AdminDashboard() {
  const handleAction = () => {
    alert("Coming Soon \u2014 This feature will be implemented in the next phase.");
  };

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="flex items-center gap-4 mb-8">
        <h1 className="text-3xl font-bold text-foreground">Admin Dashboard</h1>
        <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300">Demo Mode</Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Users</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">6</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Listings</CardTitle>
            <Package className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">15</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Rentals</CardTitle>
            <ShoppingCart className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">3</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending Reports</CardTitle>
            <AlertCircle className="w-4 h-4 text-destructive" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-destructive">2</div></CardContent>
        </Card>
      </div>

      <div className="space-y-12">
        {/* Users Table */}
        <section>
          <h2 className="text-xl font-semibold mb-4">Users</h2>
          <div className="overflow-x-auto bg-card rounded-lg border shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="p-4 font-medium">Name</th>
                  <th className="p-4 font-medium">Email</th>
                  <th className="p-4 font-medium">Role</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {mockUsers.map(user => (
                  <tr key={user.id} className="border-t hover:bg-muted/50">
                    <td className="p-4 font-medium">{user.name}</td>
                    <td className="p-4 text-muted-foreground">{user.email}</td>
                    <td className="p-4"><Badge variant="outline">{user.role}</Badge></td>
                    <td className="p-4">
                      <Badge variant={user.verificationStatus === "VERIFIED" ? "default" : "secondary"} className={user.verificationStatus === "VERIFIED" ? "bg-green-100 text-green-800 hover:bg-green-100" : ""}>
                        {user.verificationStatus}
                      </Badge>
                    </td>
                    <td className="p-4 text-right">
                      <Button variant="ghost" size="sm" onClick={handleAction}>View</Button>
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={handleAction}>Suspend</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Listings Table */}
        <section>
          <h2 className="text-xl font-semibold mb-4">Recent Listings</h2>
          <div className="overflow-x-auto bg-card rounded-lg border shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="p-4 font-medium">Title</th>
                  <th className="p-4 font-medium">Owner</th>
                  <th className="p-4 font-medium">Price</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {mockListings.slice(0, 5).map(listing => (
                  <tr key={listing.id} className="border-t hover:bg-muted/50">
                    <td className="p-4 font-medium max-w-[200px] truncate">{listing.title}</td>
                    <td className="p-4 text-muted-foreground">{listing.ownerId}</td>
                    <td className="p-4">{formatCurrency(listing.pricePerDay)}/d</td>
                    <td className="p-4">
                      {listing.isAvailable ? <span className="text-green-600 font-medium text-xs">Available</span> : <span className="text-muted-foreground text-xs">Rented</span>}
                    </td>
                    <td className="p-4 text-right">
                      <Button variant="ghost" size="sm" onClick={handleAction}>View</Button>
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={handleAction}>Remove</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Bookings Table */}
        <section>
          <h2 className="text-xl font-semibold mb-4">All Bookings</h2>
          <div className="overflow-x-auto bg-card rounded-lg border shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="p-4 font-medium">ID</th>
                  <th className="p-4 font-medium">Item ID</th>
                  <th className="p-4 font-medium">Renter ID</th>
                  <th className="p-4 font-medium">Dates</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {mockBookings.map(booking => (
                  <tr key={booking.id} className="border-t hover:bg-muted/50">
                    <td className="p-4 font-medium">{booking.id}</td>
                    <td className="p-4 text-muted-foreground">{booking.listingId}</td>
                    <td className="p-4 text-muted-foreground">{booking.renterId}</td>
                    <td className="p-4">{formatDateShort(booking.startDate)} - {formatDateShort(booking.endDate)}</td>
                    <td className="p-4"><Badge variant="outline">{booking.status}</Badge></td>
                    <td className="p-4 text-right">
                      <Button variant="ghost" size="sm" onClick={handleAction}>Manage</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
