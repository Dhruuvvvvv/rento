"use client";

import { useState, Suspense } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { getListingById } from "@/lib/mock-data";
import { calculateDays, formatCurrency, generateBookingId } from "@/lib/utils";
import { useBookings } from "@/contexts/booking-context";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import type { Booking } from "@/lib/types";

function BookingPageContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const listingId = params.id as string;
  const startDate = searchParams.get("start");
  const endDate = searchParams.get("end");
  
  const listing = getListingById(listingId);
  const { addBooking } = useBookings();
  const { user } = useAuth();
  
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [bookingRef, setBookingRef] = useState("");

  if (!listing || !startDate || !endDate) {
    return (
      <div className="container mx-auto p-8 text-center">
        <h1 className="text-2xl font-bold mb-4">Invalid Booking Request</h1>
        <Button onClick={() => router.back()}>Go Back</Button>
      </div>
    );
  }

  const days = calculateDays(new Date(startDate), new Date(endDate));
  const rentalAmount = days * listing.pricePerDay;
  const deposit = listing.securityDeposit;
  const totalAmount = rentalAmount + deposit;

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const newBooking: Booking = {
      id: generateBookingId(),
      listingId: listing.id,
      renterId: user?.id || "user-demo",
      startDate,
      endDate,
      rentalAmount,
      depositAmount: deposit,
      totalAmount,
      status: "CONFIRMED",
      createdAt: new Date().toISOString(),
      listing,
      renter: user || undefined
    };
    
    addBooking(newBooking);
    setBookingRef(newBooking.id);
    setStep(3);
  };

  return (
    <div className="container max-w-3xl mx-auto px-4 py-12">
      {/* Progress Bar */}
      <div className="flex items-center justify-between mb-8 relative">
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-muted -z-10 rounded"></div>
        <div 
          className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-primary -z-10 rounded transition-all duration-300"
          style={{ width: step === 1 ? "0%" : step === 2 ? "50%" : "100%" }}
        ></div>
        
        {[1, 2, 3].map((i) => (
          <div 
            key={i} 
            className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border-4 transition-colors ${
              step >= i ? "bg-primary border-primary text-primary-foreground" : "bg-card border-muted text-muted-foreground"
            }`}
          >
            {i}
          </div>
        ))}
      </div>

      <div className="bg-card border shadow-sm rounded-2xl overflow-hidden">
        {step === 1 && (
          <div className="p-6 md:p-8 space-y-8">
            <div>
              <h1 className="text-2xl font-bold mb-2">Review your booking</h1>
              <p className="text-muted-foreground">Please check the details below before proceeding to payment.</p>
            </div>
            
            <div className="flex gap-4 items-start pb-6 border-b">
              <div className="w-24 h-24 rounded-xl overflow-hidden bg-muted shrink-0">
                <img src={listing.images[0]} alt="" className="w-full h-full object-cover" />
              </div>
              <div>
                <h3 className="font-semibold text-lg">{listing.title}</h3>
                <p className="text-muted-foreground">{listing.location}</p>
                <div className="mt-2 text-sm bg-muted inline-block px-3 py-1 rounded-md">
                  {new Date(startDate).toLocaleDateString()} — {new Date(endDate).toLocaleDateString()}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Price Breakdown</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span>{formatCurrency(listing.pricePerDay)} × {days} days</span>
                  <span>{formatCurrency(rentalAmount)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Security Deposit (Refundable)</span>
                  <span>{formatCurrency(deposit)}</span>
                </div>
                <div className="flex justify-between font-bold text-lg pt-4 border-t">
                  <span>Total Amount</span>
                  <span>{formatCurrency(totalAmount)}</span>
                </div>
              </div>
            </div>

            <Button className="w-full h-12 text-lg" onClick={() => setStep(2)}>
              Continue to Payment
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="p-6 md:p-8 space-y-6">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold">Payment Details</h1>
              <Badge variant="warning" className="gap-1"><ShieldAlert className="w-3 h-3" /> Demo Mode</Badge>
            </div>
            
            <div className="bg-primary/5 border border-primary/20 p-4 rounded-xl text-primary text-sm">
              This is a prototype. No real payment will be processed. You can enter any details or just click pay.
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Card Number</Label>
                  <Input placeholder="0000 0000 0000 0000" defaultValue="4111 1111 1111 1111" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Expiry Date</Label>
                    <Input placeholder="MM/YY" defaultValue="12/25" />
                  </div>
                  <div className="space-y-2">
                    <Label>CVV</Label>
                    <Input placeholder="123" defaultValue="123" type="password" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Name on Card</Label>
                  <Input placeholder="John Doe" defaultValue={user?.name || "John Doe"} />
                </div>
              </div>

              <div className="flex gap-4 pt-4 border-t">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setStep(1)}>Back</Button>
                <Button type="submit" className="flex-1">Pay {formatCurrency(totalAmount)}</Button>
              </div>
            </form>
          </div>
        )}

        {step === 3 && (
          <div className="p-8 md:p-12 text-center space-y-6">
            <div className="flex justify-center mb-6">
              <div className="w-20 h-20 bg-success/20 text-success rounded-full flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10" />
              </div>
            </div>
            
            <div>
              <h1 className="text-3xl font-bold mb-2">Booking Confirmed!</h1>
              <p className="text-muted-foreground">Your booking reference is <span className="font-mono font-medium text-foreground">{bookingRef}</span></p>
            </div>

            <div className="bg-muted rounded-xl p-6 text-left max-w-sm mx-auto space-y-4">
              <div>
                <p className="text-sm text-muted-foreground">Item</p>
                <p className="font-medium">{listing.title}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Dates</p>
                <p className="font-medium">{new Date(startDate).toLocaleDateString()} to {new Date(endDate).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Amount Paid</p>
                <p className="font-medium">{formatCurrency(totalAmount)}</p>
              </div>
            </div>

            <Button className="h-12 px-8" onClick={() => router.push("/rentals")}>
              View My Rentals
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BookingPage() {
  return (
    <Suspense fallback={<div className="container mx-auto p-8 text-center text-muted-foreground">Loading booking...</div>}>
      <BookingPageContent />
    </Suspense>
  );
}
