"use client";

import { useBookings } from "@/contexts/booking-context";
import { formatCurrency, formatDateShort } from "@/lib/utils";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Calendar } from "lucide-react";

export default function MyRentals() {
  const { bookings, cancelBooking } = useBookings();
  
  const upcoming = bookings.filter(b => ["PENDING", "CONFIRMED", "ACTIVE"].includes(b.status));
  const past = bookings.filter(b => ["COMPLETED", "CANCELLED"].includes(b.status));

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <h1 className="text-3xl font-bold mb-8">My Rentals</h1>

      <section className="mb-12">
        <h2 className="text-2xl font-semibold mb-4 border-b pb-2">Upcoming Rentals</h2>
        {upcoming.length === 0 ? (
          <div className="bg-muted rounded-xl p-8 text-center text-muted-foreground flex flex-col items-center">
            <Calendar className="w-12 h-12 mb-4 opacity-50" />
            <p className="mb-4">No upcoming rentals</p>
            <Link href="/">
              <Button>Browse Items</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {upcoming.map(booking => (
              <div key={booking.id} className="bg-card border rounded-lg p-4 flex items-center gap-4 shadow-sm">
                <img src={booking.listing?.images[0]} alt="" className="w-20 h-20 rounded object-cover" />
                <div className="flex-1">
                  <h3 className="font-semibold text-lg">{booking.listing?.title}</h3>
                  <p className="text-sm text-muted-foreground">{formatDateShort(booking.startDate)} - {formatDateShort(booking.endDate)}</p>
                  <div className="mt-2"><StatusBadge status={booking.status} /></div>
                </div>
                <div className="text-right flex flex-col items-end gap-2">
                  <span className="font-bold text-lg">{formatCurrency(booking.totalAmount)}</span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm">View Booking</Button>
                    <Button variant="destructive" size="sm" onClick={() => cancelBooking(booking.id)}>Cancel</Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-2xl font-semibold mb-4 border-b pb-2">Past Rentals</h2>
        {past.length === 0 ? (
          <div className="bg-muted rounded-xl p-8 text-center text-muted-foreground">
            <p>No past rentals</p>
          </div>
        ) : (
          <div className="space-y-4">
            {past.map(booking => (
              <div key={booking.id} className="bg-card border rounded-lg p-4 flex items-center gap-4 shadow-sm opacity-75 hover:opacity-100 transition-opacity">
                <img src={booking.listing?.images[0]} alt="" className="w-16 h-16 rounded object-cover grayscale" />
                <div className="flex-1">
                  <h3 className="font-semibold">{booking.listing?.title}</h3>
                  <p className="text-sm text-muted-foreground">{formatDateShort(booking.startDate)} - {formatDateShort(booking.endDate)}</p>
                  <div className="mt-1"><StatusBadge status={booking.status} /></div>
                </div>
                <div className="text-right flex flex-col items-end gap-2">
                  <span className="font-bold">{formatCurrency(booking.totalAmount)}</span>
                  <Button variant="outline" size="sm">View Details</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
