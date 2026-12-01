"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { getListingById } from "@/lib/mock-data";
import { computeBookingFinancials } from "@/lib/pricing";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useBookings } from "@/contexts/booking-context";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import type { Booking, Listing } from "@/lib/types";
import {
  CheckCircle2,
  ShieldCheck,
  Lock,
  CreditCard,
  Smartphone,
  Building2,
  AlertCircle,
  ArrowLeft,
  Receipt,
  MapPin,
  Calendar,
  Loader2,
} from "lucide-react";

function BookingPageContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();

  const routeId = params.id as string;
  const queryStart = searchParams.get("start");
  const queryEnd = searchParams.get("end");

  const [existingBooking, setExistingBooking] = useState<Booking | null>(null);
  const [listing, setListing] = useState<Listing | null>(() => getListingById(routeId) ?? null);
  const [loadingListing, setLoadingListing] = useState<boolean>(
    () => !getListingById(routeId) || !queryStart || !queryEnd
  );

  const { refreshBookings } = useBookings();
  const { user, isLoading: authLoading } = useAuth();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [notes, setNotes] = useState("");
  const [agreedRules, setAgreedRules] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "CARD" | "NETBANKING">("UPI");
  const [upiId, setUpiId] = useState("renter@okaxis");
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [bookingRef, setBookingRef] = useState("");
  const [createdBookingDbId, setCreatedBookingDbId] = useState("");
  const [razorpayPaymentId, setRazorpayPaymentId] = useState("");

  useEffect(() => {
    let active = true;

    async function loadTarget() {
      if (!queryStart || !queryEnd) {
        try {
          const bRes = await fetch(`/api/bookings/${routeId}`, { credentials: "include" });
          if (bRes.ok) {
            const bData = await bRes.json();
            if (active && bData?.booking) {
              setExistingBooking(bData.booking);
              if (bData.booking.listing) {
                setListing(bData.booking.listing);
              }
              if (bData.booking.renterNotes) {
                setNotes(bData.booking.renterNotes);
              }
              setLoadingListing(false);
              return;
            }
          }
        } catch {
          // Fall through to listing lookup
        }
      }

      try {
        const res = await fetch(`/api/listings/${routeId}`);
        if (res.ok) {
          const data = await res.json();
          if (active && data?.listing) {
            setListing(data.listing);
          }
        }
      } catch {
        // Fallback already populated
      } finally {
        if (active) setLoadingListing(false);
      }
    }

    loadTarget();
    return () => {
      active = false;
    };
  }, [routeId, queryStart, queryEnd]);

  const startDate = existingBooking?.startDate ?? queryStart;
  const endDate = existingBooking?.endDate ?? queryEnd;
  const negotiatedDailyRate = existingBooking?.negotiatedDailyRate ?? null;
  const effectiveDailyRate = negotiatedDailyRate ?? listing?.pricePerDay ?? 0;

  if (loadingListing) {
    return (
      <div className="max-w-3xl mx-auto p-16 text-center space-y-3 text-muted-foreground">
        <Loader2 className="w-7 h-7 animate-spin mx-auto text-primary" />
        <p className="text-sm">Loading equipment details from database...</p>
      </div>
    );
  }

  if (!listing || !startDate || !endDate) {
    return (
      <div className="max-w-2xl mx-auto p-12 text-center space-y-4">
        <h1 className="text-2xl font-bold font-display">Invalid Booking Request</h1>
        <p className="text-sm text-muted-foreground">
          Please select valid rental dates on the listing page before proceeding.
        </p>
        <Button onClick={() => router.back()}>Go Back</Button>
      </div>
    );
  }

  if (!authLoading && !user) {
    const returnUrl = existingBooking
      ? `/booking/${routeId}`
      : `/booking/${routeId}?start=${encodeURIComponent(startDate)}&end=${encodeURIComponent(endDate)}`;
    return (
      <div className="max-w-xl mx-auto py-20 px-4 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-extrabold font-display text-foreground">
          Sign in to Complete Your Booking
        </h1>
        <p className="text-sm text-muted-foreground">
          Sign in with your account or Google to reserve{" "}
          <span className="font-semibold text-foreground">{listing.title}</span>{" "}
          with Rento Escrow protection.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link href={`/login?next=${encodeURIComponent(returnUrl)}`}>
            <Button className="font-bold px-6">Sign In to Book</Button>
          </Link>
          <Link href="/register">
            <Button variant="outline" className="px-6">Create Account</Button>
          </Link>
        </div>
      </div>
    );
  }

  const financials = existingBooking
    ? {
        totalDays: existingBooking.daysCount || existingBooking.totalDays || 1,
        subtotal: Math.round(
          effectiveDailyRate *
            (existingBooking.daysCount || existingBooking.totalDays || 1)
        ),
        discountAmount: Math.max(
          0,
          Math.round(
            effectiveDailyRate *
              (existingBooking.daysCount || existingBooking.totalDays || 1)
          ) - existingBooking.rentalAmount
        ),
        rentalAmount: existingBooking.rentalAmount,
        serviceFee: existingBooking.serviceFee ?? 0,
        depositAmount: existingBooking.depositAmount,
        totalAmount: existingBooking.totalAmount,
      }
    : computeBookingFinancials({
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        pricePerDay: listing.pricePerDay,
        deposit: listing.deposit ?? listing.securityDeposit ?? 0,
        quantity: 1,
      });

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentError(null);
    setIsProcessing(true);

    try {
      let dbBookingId: string;
      let createdCode: string;

      if (existingBooking) {
        dbBookingId = existingBooking.id;
        createdCode = existingBooking.bookingCode || existingBooking.id;
      } else {
        // 1. Create booking on server (validates dates, availability, and computes server-side totals)
        const bookingRes = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            listingId: listing.id,
            startDate,
            endDate,
            renterNotes: notes,
          }),
        });

        const bData = await bookingRes.json().catch(() => ({}));
        if (!bookingRes.ok || !bData?.booking?.id) {
          const errMsg =
            bData?.error || "Could not create booking. Please check dates and try again.";
          setPaymentError(errMsg);
          toast({
            title: "Booking Failed",
            description: errMsg,
            variant: "error",
          });
          setIsProcessing(false);
          return;
        }

        dbBookingId = bData.booking.id;
        createdCode = bData.booking.bookingCode || dbBookingId;
      }

      // 2. Create Razorpay Order in database
      const orderRes = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ bookingId: dbBookingId }),
      });

      const oData = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok) {
        const errMsg = oData?.error || "Failed to initialize payment order.";
        setPaymentError(errMsg);
        toast({ title: "Payment Order Error", description: errMsg, variant: "error" });
        setIsProcessing(false);
        return;
      }

      // 3. Verify payment signature & capture escrow in database (fail closed if unverified)
      if (!oData.sandboxPayload) {
        setPaymentError(
          "Live Razorpay Checkout modal integration is required to capture live payments. Your booking has been saved as PENDING in My Rentals."
        );
        toast({
          title: "Payment Verification Required",
          description: "Complete checkout via Razorpay to confirm this reservation.",
          variant: "info",
        });
        setIsProcessing(false);
        return;
      }

      const verifyRes = await fetch("/api/payments/razorpay/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          bookingId: dbBookingId,
          ...oData.sandboxPayload,
          method: `${paymentMethod} / Razorpay Escrow`,
        }),
      });

      if (!verifyRes.ok) {
        const vData = await verifyRes.json().catch(() => ({}));
        const errMsg = vData?.error || "Payment verification failed.";
        setPaymentError(errMsg);
        toast({ title: "Verification Failed", description: errMsg, variant: "error" });
        setIsProcessing(false);
        return;
      }
      const paymentId: string = oData.sandboxPayload.razorpay_payment_id;

      await refreshBookings();
      setCreatedBookingDbId(dbBookingId);
      setBookingRef(createdCode);
      setRazorpayPaymentId(paymentId);
      setStep(3);

      toast({
        title: "Escrow Payment Captured",
        description: `Booking ${createdCode} is saved in database and owner has been notified.`,
        variant: "success",
      });
    } catch {
      const errMsg = "Network error while processing booking. Please try again.";
      setPaymentError(errMsg);
      toast({ title: "Network Error", description: errMsg, variant: "error" });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-background py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        {step < 3 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => (step === 2 ? setStep(1) : router.back())}
            className="mb-4 gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            {step === 2 ? "Back to Booking Summary" : "Back to Listing"}
          </Button>
        )}

        {/* Step Progress Ledger */}
        <div className="grid grid-cols-3 gap-3 mb-8">
          {[
            { num: 1, title: "01. Review & Rules" },
            { num: 2, title: "02. Razorpay Escrow" },
            { num: 3, title: "03. Confirmed Receipt" },
          ].map((s) => (
            <div
              key={s.num}
              className={`p-3 rounded-xl border text-xs font-mono font-bold transition-colors ${
                step === s.num
                  ? "bg-primary text-primary-foreground border-primary"
                  : step > s.num
                  ? "bg-success/10 text-success border-success/30"
                  : "bg-card text-muted-foreground border-border"
              }`}
            >
              {s.title}
            </div>
          ))}
        </div>

        <div className="bg-card border border-border shadow-md rounded-2xl overflow-hidden">
          {/* STEP 1: REVIEW ITINERARY & SERVER LEDGER */}
          {step === 1 && (
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-extrabold font-display text-foreground">
                    Review Your Rental Itinerary
                  </h1>
                  <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                    Verify dates, handover rules, and itemized escrow breakdown before checkout.
                  </p>
                </div>
                <Badge variant="success" className="gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Escrow Protected
                </Badge>
              </div>

              {/* Equipment Summary Card */}
              <div className="flex flex-col sm:flex-row gap-4 items-start p-4 rounded-xl bg-muted/50 border border-border">
                <div className="w-24 h-20 rounded-lg overflow-hidden bg-muted shrink-0 border border-border">
                  <img
                    src={listing.images[0]}
                    alt={listing.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-1 flex-1">
                  <h3 className="font-display font-bold text-base text-foreground">
                    {listing.title}
                  </h3>
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-primary" />
                    {listing.location} • Owner: {listing.owner?.name || "Verified Owner"}
                  </p>
                  <div className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-1 rounded-md bg-card border border-border text-xs font-mono font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-primary" />
                    {formatDate(startDate)} — {formatDate(endDate)} ({financials.totalDays}{" "}
                    {financials.totalDays === 1 ? "day" : "days"})
                  </div>
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold font-display uppercase tracking-wider text-foreground">
                    Server-Verified Financial Ledger
                  </h3>
                  {negotiatedDailyRate !== null && (
                    <Badge variant="success" className="font-mono text-[10px]">
                      Negotiated Rate (Accepted Bid)
                    </Badge>
                  )}
                </div>
                <div className="bg-background rounded-xl border border-border p-4 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      {negotiatedDailyRate !== null &&
                      negotiatedDailyRate !== listing.pricePerDay ? (
                        <>
                          <span className="line-through opacity-60 mr-1.5 font-mono tabular-nums">
                            {formatCurrency(listing.pricePerDay)}
                          </span>
                          <span className="font-mono font-bold text-[#15803D] tabular-nums">
                            {formatCurrency(negotiatedDailyRate)}
                          </span>
                          <span> × {financials.totalDays} days</span>
                        </>
                      ) : (
                        <>
                          {formatCurrency(effectiveDailyRate)} × {financials.totalDays} days
                        </>
                      )}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrency(financials.subtotal)}
                    </span>
                  </div>
                  {financials.discountAmount > 0 && (
                    <div className="flex justify-between text-success">
                      <span>Duration Discount</span>
                      <span className="font-mono tabular-nums">
                        −{formatCurrency(financials.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Platform Escrow &amp; Support Fee (5%)
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(financials.serviceFee)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Security Deposit (100% Refundable on Return)
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrency(financials.depositAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between font-extrabold text-base pt-3 border-t border-border">
                    <span>Total Amount</span>
                    <span className="font-display text-lg text-primary tabular-nums">
                      {formatCurrency(financials.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Handover Note & Agreement */}
              <div className="space-y-3">
                <Label htmlFor="handover-notes" className="text-xs font-semibold">
                  Pickup / Project Notes for {listing.owner?.name || "Owner"} (Optional)
                </Label>
                <Input
                  id="handover-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Planning to pick up at 9:30 AM near Model Town market"
                />
                <label className="flex items-start gap-2.5 text-xs text-muted-foreground cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={agreedRules}
                    onChange={(e) => setAgreedRules(e.target.checked)}
                    className="rounded border-border accent-primary mt-0.5"
                  />
                  <span>
                    I agree to present a valid government ID at pickup and return the
                    equipment in the same condition in accordance with Rento&apos;s{" "}
                    <span className="text-primary font-medium">
                      {listing.cancellationPolicy || "FLEXIBLE"} Cancellation Policy
                    </span>
                    .
                  </span>
                </label>
              </div>

              <Button
                className="w-full h-12 text-base font-bold"
                disabled={!agreedRules}
                onClick={() => setStep(2)}
              >
                Continue to Payment
              </Button>
            </div>
          )}

          {/* STEP 2: RAZORPAY CHECKOUT */}
          {step === 2 && (
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl font-extrabold font-display text-foreground">
                      Payment Details
                    </h1>
                    <Badge variant="default" className="font-mono text-[10px]">
                      RAZORPAY ESCROW
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    256-bit HMAC-SHA256 verified transaction • Test Mode Active
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-muted-foreground block">Payable Now</span>
                  <span className="text-xl font-extrabold font-display text-primary tabular-nums">
                    {formatCurrency(financials.totalAmount)}
                  </span>
                </div>
              </div>

              {paymentError && (
                <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 flex items-start gap-3 text-xs text-destructive">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Payment Authorization Failed</p>
                    <p className="mt-0.5">{paymentError}</p>
                  </div>
                </div>
              )}

              {/* Payment Method Selector */}
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("UPI")}
                  className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 cursor-pointer transition-all ${
                    paymentMethod === "UPI"
                      ? "border-primary bg-primary/8 text-primary"
                      : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  UPI / QR
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("CARD")}
                  className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 cursor-pointer transition-all ${
                    paymentMethod === "CARD"
                      ? "border-primary bg-primary/8 text-primary"
                      : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  Card
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("NETBANKING")}
                  className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 cursor-pointer transition-all ${
                    paymentMethod === "NETBANKING"
                      ? "border-primary bg-primary/8 text-primary"
                      : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  Netbanking
                </button>
              </div>

              <form onSubmit={handlePaymentSubmit} className="space-y-5">
                {paymentMethod === "UPI" && (
                  <div className="space-y-3 bg-muted/40 p-4 rounded-xl border border-border">
                    <Label htmlFor="upi-input" className="text-xs font-semibold">
                      Virtual Payment Address (UPI ID)
                    </Label>
                    <Input
                      id="upi-input"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@okicici"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Supports Google Pay, PhonePe, Paytm &amp; BHIM UPI instant mandate.
                    </p>
                  </div>
                )}

                {paymentMethod === "CARD" && (
                  <div className="space-y-4 bg-muted/40 p-4 rounded-xl border border-border">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Card Number</Label>
                      <Input
                        placeholder="0000 0000 0000 0000"
                        defaultValue="4111 1111 1111 1111"
                        className="font-mono"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">Expiry Date</Label>
                        <Input placeholder="MM/YY" defaultValue="12/28" className="font-mono" />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold">CVV</Label>
                        <Input
                          placeholder="123"
                          defaultValue="123"
                          type="password"
                          className="font-mono"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Name on Card</Label>
                      <Input defaultValue={user?.name || "Sneha Gupta"} />
                    </div>
                  </div>
                )}

                {paymentMethod === "NETBANKING" && (
                  <div className="space-y-3 bg-muted/40 p-4 rounded-xl border border-border">
                    <Label className="text-xs font-semibold">Select Bank</Label>
                    <select className="w-full h-10 px-3 rounded-lg border border-border bg-card text-sm">
                      <option>HDFC Bank Retail Netbanking</option>
                      <option>ICICI Bank Netbanking</option>
                      <option>State Bank of India (SBI)</option>
                      <option>Axis Bank</option>
                    </select>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(1)}
                    className="sm:w-32"
                  >
                    Back
                  </Button>
                  <Button
                    type="submit"
                    disabled={isProcessing}
                    className="flex-1 h-11 font-bold gap-2"
                  >
                    <Lock className="w-4 h-4" />
                    {isProcessing
                      ? "Verifying Signature..."
                      : `Pay ${formatCurrency(financials.totalAmount)}`}
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* STEP 3: CONFIRMED ESCROW RECEIPT */}
          {step === 3 && (
            <div className="p-8 sm:p-10 text-center space-y-6">
              <div className="w-16 h-16 bg-success/15 text-success rounded-full flex items-center justify-center mx-auto border border-success/30">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div className="space-y-1">
                <Badge variant="success" className="mb-2">
                  ESCROW AUTHORIZED &amp; LOCKED
                </Badge>
                <h1 className="text-3xl font-extrabold font-display text-foreground">
                  Booking Confirmed!
                </h1>
                <p className="text-sm text-muted-foreground">
                  Your booking reference is{" "}
                  <span className="font-mono font-bold text-foreground px-2 py-0.5 rounded bg-muted">
                    {bookingRef}
                  </span>
                </p>
              </div>

              {/* Official Ledger Receipt Card */}
              <div className="bg-muted/60 rounded-xl border border-border p-5 text-left max-w-md mx-auto space-y-3 text-xs">
                <div className="flex items-center justify-between pb-2.5 border-b border-border">
                  <span className="font-mono uppercase text-muted-foreground flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-primary" /> Escrow Receipt
                  </span>
                  <span className="font-mono text-foreground">{razorpayPaymentId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Equipment</span>
                  <span className="font-bold text-foreground truncate max-w-[220px]">
                    {listing.title}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Rental Dates</span>
                  <span className="font-mono text-foreground">
                    {formatDate(startDate)} – {formatDate(endDate)}
                  </span>
                </div>
                {negotiatedDailyRate !== null && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">
                      Negotiated Rate (Accepted Bid)
                    </span>
                    <span className="font-mono tabular-nums">
                      {negotiatedDailyRate !== listing.pricePerDay && (
                        <span className="line-through text-muted-foreground mr-1.5">
                          {formatCurrency(listing.pricePerDay)}
                        </span>
                      )}
                      <span className="font-bold text-[#15803D]">
                        {formatCurrency(negotiatedDailyRate)}/day
                      </span>
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Rental + Protection Fee</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(financials.rentalAmount + financials.serviceFee)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Refundable Deposit Held</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(financials.depositAmount)}
                  </span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-border font-bold text-sm text-foreground">
                  <span>Total Paid via {paymentMethod}</span>
                  <span className="font-mono text-primary tabular-nums">
                    {formatCurrency(financials.totalAmount)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Button
                  className="h-11 px-8 font-bold"
                  onClick={() => router.push("/rentals")}
                >
                  View My Rentals
                </Button>
                <Button
                  variant="outline"
                  className="h-11 px-6"
                  onClick={() =>
                    router.push(
                      `/messages?to=${encodeURIComponent(listing.ownerId)}&listingId=${encodeURIComponent(
                        listing.id
                      )}${createdBookingDbId ? `&bookingId=${encodeURIComponent(createdBookingDbId)}` : ""}`
                    )
                  }
                >
                  Coordinate Handover
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto p-12 text-center text-muted-foreground">
          Loading booking engine...
        </div>
      }
    >
      <BookingPageContent />
    </Suspense>
  );
}
