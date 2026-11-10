"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Laptop,
  Wrench,
  Tent,
  Music,
  Gamepad2,
  Bike,
  Volume2,
  Search,
  Calendar,
  MapPin,
  ShieldCheck,
  ArrowRight,
  Star,
  CheckCircle2,
  Lock,
  Sparkles,
  IndianRupee,
  Clock,
  Award,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ListingCard } from "@/components/listing-card";
import { mockListings, mockUsers, categories } from "@/lib/mock-data";
import { formatCurrency } from "@/lib/utils";
import type { Listing } from "@/lib/types";

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  cameras: Camera,
  electronics: Laptop,
  tools: Wrench,
  "camping-gear": Tent,
  "event-equipment": Music,
  "sports-fitness": Bike,
  gaming: Gamepad2,
  "musical-instruments": Volume2,
};

const RENT_VS_BUY_ITEMS = [
  {
    name: "Sony Alpha A7 III Full-Frame Kit",
    retailPrice: 168000,
    dailyRent: 1500,
    deposit: 5000,
    typicalUseDays: 4,
    useCase: "Wedding shoot or weekend documentary",
  },
  {
    name: "DJI Mavic Air 2 Fly More Combo",
    retailPrice: 92000,
    dailyRent: 2000,
    deposit: 8000,
    typicalUseDays: 3,
    useCase: "Property aerials or travel reel",
  },
  {
    name: "Bosch Professional Rotary Hammer Kit",
    retailPrice: 18500,
    dailyRent: 350,
    deposit: 1000,
    typicalUseDays: 2,
    useCase: "Home renovation & wall mounting",
  },
  {
    name: "JBL EON715 1300W Powered PA System",
    retailPrice: 84000,
    dailyRent: 1200,
    deposit: 3000,
    typicalUseDays: 2,
    useCase: "College fest, house party or acoustic gig",
  },
];

const TESTIMONIALS = [
  {
    quote:
      "Booked Arjun's Sony A7 III in Patiala for a 3-day short film shoot. Handover took 5 minutes, the sensor was spotless, and my ₹5,000 escrow deposit refunded automatically within an hour of return.",
    author: "Sneha Gupta",
    role: "Independent Filmmaker • Patiala",
    item: "Sony Alpha A7 III Mirrorless Camera",
    rating: 5,
  },
  {
    quote:
      "Instead of buying a ₹90,000 drone for a single architectural walkthrough in Chandigarh, I rented the Mavic Air 2 with three flight batteries for ₹4,000 total. Zero maintenance headaches.",
    author: "Vikram Malhotra",
    role: "Architect & Studio Lead • Chandigarh",
    item: "DJI Mavic Air 2 Drone",
    rating: 5,
  },
  {
    quote:
      "My Bosch drill kit and BenQ projector used to gather dust 25 days a month. On Rento, they generate ₹14,000+ monthly with verified KYC renters and upfront security deposits.",
    author: "Priya Kaur",
    role: "Verified Gear Owner • Chandigarh",
    item: "19 Completed Rentals",
    rating: 5,
  },
];

export default function HomePage() {
  const router = useRouter();
  const [listings, setListings] = useState<Listing[]>(mockListings);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchCity, setSearchCity] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [activeCityTab, setActiveCityTab] = useState("All");
  const [selectedCalcIdx, setSelectedCalcIdx] = useState(0);

  useEffect(() => {
    fetch("/api/listings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.listings) && data.listings.length > 0) {
          setListings(data.listings);
        }
      })
      .catch(() => {});
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchKeyword.trim()) params.set("q", searchKeyword.trim());
    if (searchCity) params.set("city", searchCity);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    router.push(`/browse${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const cityTabs = ["All", "Patiala", "Chandigarh", "Mohali", "Delhi", "Amritsar"];

  const filteredNearListings = useMemo(() => {
    if (activeCityTab === "All") return listings.slice(0, 6);
    return listings
      .filter(
        (l) =>
          l.city?.toLowerCase() === activeCityTab.toLowerCase() ||
          l.location.toLowerCase().includes(activeCityTab.toLowerCase())
      )
      .slice(0, 6);
  }, [listings, activeCityTab]);

  const trendingListings = useMemo(() => {
    return [...listings].sort((a, b) => b.totalReviews - a.totalReviews).slice(0, 4);
  }, [listings]);

  const featuredOwners = useMemo(() => {
    return mockUsers.filter((u) => u.role === "OWNER");
  }, []);

  const calcItem = RENT_VS_BUY_ITEMS[selectedCalcIdx];
  const calcRentalCost = calcItem.dailyRent * calcItem.typicalUseDays;
  const calcSavings = calcItem.retailPrice - calcRentalCost;
  const calcSavingsPct = Math.round((calcSavings / calcItem.retailPrice) * 100);

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* 1. EDITORIAL ASYMMETRIC HERO SECTION */}
      <section className="relative border-b border-border bg-ledger-grid overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column: Editorial Headline & Search Ledger */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-card border border-border shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-success" />
                <span className="text-xs font-mono uppercase tracking-wider text-foreground font-semibold">
                  Escrow-Protected Peer Equipment Exchange
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold font-display text-foreground tracking-tight leading-[1.06]">
                Access studio-grade gear{" "}
                <span className="text-primary underline decoration-secondary/60 decoration-2 underline-offset-8">
                  without owning it.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground max-w-2xl leading-relaxed">
                Rent cinema cameras, precision power tools, drones, and expedition kits from
                KYC-verified neighbors across Patiala, Chandigarh, Mohali &amp; Delhi NCR.
                Every booking is backed by refundable security deposit escrow.
              </p>

              {/* Search Bar Ledger */}
              <form
                onSubmit={handleHeroSearch}
                className="bg-card rounded-xl border border-border p-3 shadow-lg space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-5 relative">
                    <label htmlFor="hero-search-input" className="sr-only">
                      Equipment or keyword
                    </label>
                    <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-3.5" />
                    <input
                      id="hero-search-input"
                      type="text"
                      value={searchKeyword}
                      onChange={(e) => setSearchKeyword(e.target.value)}
                      placeholder="Sony A7III, Bosch drill, DJI drone..."
                      className="w-full h-11 pl-10 pr-3 rounded-lg border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>

                  <div className="sm:col-span-3 relative">
                    <label htmlFor="hero-city-select" className="sr-only">
                      City
                    </label>
                    <MapPin className="w-4 h-4 text-primary absolute left-3 top-3.5 pointer-events-none" />
                    <select
                      id="hero-city-select"
                      value={searchCity}
                      onChange={(e) => setSearchCity(e.target.value)}
                      className="w-full h-11 pl-9 pr-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="">All Cities</option>
                      <option value="Patiala">Patiala</option>
                      <option value="Chandigarh">Chandigarh</option>
                      <option value="Mohali">Mohali</option>
                      <option value="Delhi">Delhi NCR</option>
                      <option value="Amritsar">Amritsar</option>
                    </select>
                  </div>

                  <div className="sm:col-span-4 grid grid-cols-2 gap-2">
                    <div className="relative">
                      <input
                        type="date"
                        aria-label="Pickup date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full h-11 px-2.5 rounded-lg border border-border bg-background text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                    <div className="relative">
                      <input
                        type="date"
                        aria-label="Return date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full h-11 px-2.5 rounded-lg border border-border bg-background text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="font-mono uppercase text-[10px] tracking-wider text-foreground font-semibold">
                      Popular:
                    </span>
                    {["Sony A7 III", "DJI Mavic", "Projector", "Trek Tent", "PS5"].map(
                      (tag) => (
                        <Link
                          key={tag}
                          href={`/browse?q=${encodeURIComponent(tag)}`}
                          className="px-2 py-0.5 rounded-md bg-muted hover:bg-primary/10 hover:text-primary transition-colors text-[11px] font-medium"
                        >
                          {tag}
                        </Link>
                      )
                    )}
                  </div>

                  <Button type="submit" size="default" className="sm:w-auto w-full gap-2 px-6">
                    Search Inventory
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </form>

              {/* Live Marketplace Ledger Metrics */}
              <div className="grid grid-cols-3 gap-4 pt-2 border-t border-border/80">
                <div>
                  <p className="text-2xl font-extrabold font-display text-foreground tabular-nums">
                    ₹2.4Cr+
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Equipment value protected
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold font-display text-foreground tabular-nums">
                    99.4%
                  </p>
                  <p className="text-xs text-muted-foreground">
                    On-time undamaged return rate
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold font-display text-foreground tabular-nums">
                    &lt; 2 hrs
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Median owner approval speed
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Editorial Featured Gear Specimen Card */}
            <div className="lg:col-span-5">
              <div className="relative bg-card rounded-2xl border border-border p-4 shadow-xl">
                <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-border">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-primary text-primary-foreground font-mono text-[10px] uppercase tracking-wider font-semibold">
                      Featured Kit #01
                    </span>
                    <span className="text-xs text-muted-foreground font-mono">
                      PATIALA • 1.2 KM
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                    <ShieldCheck className="w-4 h-4" /> Insured Escrow
                  </span>
                </div>

                <Link href="/listing/listing-1" className="block group">
                  <div className="relative aspect-[16/11] rounded-xl overflow-hidden bg-muted mb-4 border border-border/60">
                    <img
                      src="https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=900"
                      alt="Sony Alpha A7 III Full Frame Camera Kit"
                      className="w-full h-full object-cover hover-zoom-img"
                    />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between bg-foreground/85 backdrop-blur-md text-white px-3.5 py-2 rounded-lg text-xs">
                      <span className="font-medium truncate">
                        Sony Alpha A7 III + 28-70mm OSS Lens
                      </span>
                      <span className="font-mono font-bold text-[#2DD4BF] shrink-0 ml-2 tabular-nums">
                        ₹1,500/day
                      </span>
                    </div>
                  </div>
                </Link>

                {/* Specimen Technical Breakdown */}
                <div className="grid grid-cols-3 gap-2 bg-muted/60 p-3 rounded-xl border border-border/70 text-xs mb-3">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                      Daily Rate
                    </span>
                    <span className="font-bold text-foreground tabular-nums">₹1,500</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                      7-Day Discount
                    </span>
                    <span className="font-bold text-success tabular-nums">10% OFF</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                      Escrow Deposit
                    </span>
                    <span className="font-bold text-foreground tabular-nums">₹5,000</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs">
                      AS
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">
                        Arjun Sharma • 4.8 ★
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Model Town, Patiala • Responds in 15 mins
                      </p>
                    </div>
                  </div>
                  <Link href="/listing/listing-1">
                    <Button size="sm" variant="outline">
                      Inspect Kit
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CURATED EQUIPMENT CATEGORIES */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold mb-1">
              01 / Equipment Taxonomy
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-foreground">
              Browse by Department
            </h2>
          </div>
          <Link
            href="/browse"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            Explore complete catalog ({listings.length} items)
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {categories.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.slug] || Camera;
            return (
              <Link
                key={cat.slug}
                href={`/browse?category=${encodeURIComponent(cat.name)}`}
                className="group bg-card rounded-xl border border-border p-4 flex flex-col justify-between hover-lift"
              >
                <div className="w-10 h-10 rounded-lg bg-muted group-hover:bg-primary group-hover:text-primary-foreground text-primary flex items-center justify-center transition-colors mb-3">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm text-foreground group-hover:text-primary transition-colors">
                    {cat.name}
                  </h3>
                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5 tabular-nums">
                    {cat.count} listings
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. POPULAR RENTALS NEAR THE USER (WITH LIVE CITY TABS) */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full border-t border-border">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold mb-1">
              02 / Local Dispatch
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-foreground">
              Available Near You Right Now
            </h2>
          </div>

          {/* City Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 bg-card p-1.5 rounded-xl border border-border">
            {cityTabs.map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => setActiveCityTab(city)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeCityTab === city
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                {city}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredNearListings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>

        <div className="mt-8 text-center sm:hidden">
          <Link href="/browse">
            <Button variant="outline" className="w-full">
              View All Marketplace Listings
            </Button>
          </Link>
        </div>
      </section>

      {/* 4. TRENDING HIGH-DEMAND GEAR */}
      <section className="py-16 bg-muted/50 border-y border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-secondary font-semibold mb-1">
                03 / Most Requested This Week
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-foreground">
                Top-Rated Field &amp; Studio Gear
              </h2>
            </div>
            <Link
              href="/browse?sort=rating"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              See highest-rated gear
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {trendingListings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        </div>
      </section>

      {/* 5. INTERACTIVE RENT VS. BUY SAVINGS LEDGER */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold">
              04 / Smart Capital Allocation
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold font-display text-foreground leading-tight">
              Why lock ₹1.5 Lakh in depreciating hardware?
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
              Most specialized cameras, rotary hammers, PA speakers, and alpine tents are used
              fewer than 10 days a year. Compare the math between buying retail vs. renting
              on Rento when a project demands it.
            </p>

            <div className="space-y-3 pt-2">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-foreground">
                    Multi-Day Automatic Discounts
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Save 5% on 3+ days, 10% on 7+ days, and 15% on 14+ day bookings automatically.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-foreground">
                    100% Refundable Security Deposit
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Held in Razorpay escrow and returned immediately upon equipment handover completion.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="bg-card rounded-2xl border border-border p-6 sm:p-8 shadow-md">
              <div className="flex flex-wrap gap-2 mb-6">
                {RENT_VS_BUY_ITEMS.map((item, idx) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => setSelectedCalcIdx(idx)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                      selectedCalcIdx === idx
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-foreground border-border hover:bg-muted"
                    }`}
                  >
                    {item.name.split(" ").slice(0, 3).join(" ")}
                  </button>
                ))}
              </div>

              <div className="p-5 rounded-xl bg-muted/60 border border-border mb-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="font-display font-bold text-lg text-foreground">
                      {calcItem.name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Typical scenario: {calcItem.useCase} ({calcItem.typicalUseDays} days)
                    </p>
                  </div>
                  <Badge variant="success" className="self-start sm:self-center text-xs px-3 py-1">
                    Save {calcSavingsPct}% Capital
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-border">
                  <div className="bg-card p-3.5 rounded-lg border border-border">
                    <span className="text-[11px] font-mono uppercase text-muted-foreground block">
                      Retail Purchase Price
                    </span>
                    <span className="text-xl font-bold font-display text-muted-foreground line-through tabular-nums">
                      {formatCurrency(calcItem.retailPrice)}
                    </span>
                  </div>

                  <div className="bg-card p-3.5 rounded-lg border-2 border-primary">
                    <span className="text-[11px] font-mono uppercase text-primary font-semibold block">
                      {calcItem.typicalUseDays}-Day Rento Total
                    </span>
                    <span className="text-xl font-extrabold font-display text-primary tabular-nums">
                      {formatCurrency(calcRentalCost)}
                    </span>
                  </div>

                  <div className="bg-primary text-primary-foreground p-3.5 rounded-lg">
                    <span className="text-[11px] font-mono uppercase text-primary-foreground/80 block">
                      Cash Retained in Pocket
                    </span>
                    <span className="text-xl font-extrabold font-display tabular-nums">
                      {formatCurrency(calcSavings)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
                <span>
                  Includes refundable security deposit of{" "}
                  <strong className="text-foreground tabular-nums">
                    {formatCurrency(calcItem.deposit)}
                  </strong>{" "}
                  released on return.
                </span>
                <Link href="/browse">
                  <Button size="sm" className="gap-1.5">
                    Browse Available Units
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. HOW RENTO ESCROW WORKS (3-STAGE WORKFLOW) */}
      <section className="py-20 bg-[#111615] text-[#F4F3EF] border-y border-[#232C2A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-mono uppercase tracking-widest text-[#2DD4BF] font-semibold mb-2">
              05 / End-to-End Escrow Protocol
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold font-display text-white">
              How Rento Protects Every Handover
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-[#1A2120] border border-[#27312F] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-[#2DD4BF] px-2.5 py-1 rounded bg-[#0B4F4A]/50 border border-[#2DD4BF]/30">
                  STAGE 01
                </span>
                <Calendar className="w-5 h-5 text-[#2DD4BF]" />
              </div>
              <h3 className="text-xl font-bold font-display text-white">
                Select Dates &amp; Lock Escrow
              </h3>
              <p className="text-sm text-[#9BA5A2] leading-relaxed">
                Pick your rental window on the live availability calendar. Our server calculates
                multi-day discounts, a 5% escrow fee, and the refundable deposit via Razorpay.
              </p>
            </div>

            <div className="bg-[#1A2120] border border-[#27312F] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-[#2DD4BF] px-2.5 py-1 rounded bg-[#0B4F4A]/50 border border-[#2DD4BF]/30">
                  STAGE 02
                </span>
                <Lock className="w-5 h-5 text-[#2DD4BF]" />
              </div>
              <h3 className="text-xl font-bold font-display text-white">
                Owner Approval &amp; Verified Pickup
              </h3>
              <p className="text-sm text-[#9BA5A2] leading-relaxed">
                The verified owner approves your request. Inspect the accessories checklist at
                pickup and mark the booking active inside your Rento dashboard.
              </p>
            </div>

            <div className="bg-[#1A2120] border border-[#27312F] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-[#2DD4BF] px-2.5 py-1 rounded bg-[#0B4F4A]/50 border border-[#2DD4BF]/30">
                  STAGE 03
                </span>
                <Award className="w-5 h-5 text-[#2DD4BF]" />
              </div>
              <h3 className="text-xl font-bold font-display text-white">
                Return Gear &amp; Instant Settlement
              </h3>
              <p className="text-sm text-[#9BA5A2] leading-relaxed">
                Once returned in good working order, your security deposit is automatically
                released back to your bank/UPI and the owner receives their net payout.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. VERIFIED OWNERS & TESTIMONIALS */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Verified Local Owners */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold mb-1">
                06 / Trusted Lenders
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-foreground">
                Meet Verified Local Owners
              </h2>
              <p className="text-sm text-muted-foreground mt-2">
                Every owner undergoes government ID verification and equipment inspection.
              </p>
            </div>

            <div className="space-y-3">
              {featuredOwners.map((owner) => (
                <div
                  key={owner.id}
                  className="bg-card rounded-xl border border-border p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-display font-bold text-sm shrink-0">
                      {owner.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-bold text-foreground">{owner.name}</h3>
                        <ShieldCheck className="w-4 h-4 text-primary" />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {owner.city} • {owner.bio?.slice(0, 48)}...
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="inline-flex items-center gap-1 text-xs font-bold text-foreground tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-warning text-warning" />
                      {owner.rating}
                    </div>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {owner.totalReviews} reviews
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Community Testimonials */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-secondary font-semibold mb-1">
                07 / Field Dispatches
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-foreground">
                Trusted by Creators, Engineers &amp; Students
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {TESTIMONIALS.map((t) => (
                <div
                  key={t.author}
                  className="bg-card rounded-xl border border-border p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-primary font-semibold">
                      Rented: {t.item}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: t.rating }).map((_, idx) => (
                        <Star
                          key={idx}
                          className="w-3.5 h-3.5 fill-warning text-warning"
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-foreground leading-relaxed">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                  <div className="pt-1 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-bold text-foreground">{t.author}</span>
                    <span>{t.role}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. OWNER CONVERSION CTA */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full mb-8">
        <div className="bg-primary text-primary-foreground rounded-2xl p-8 sm:p-12 border border-[#083B37] shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/12 text-xs font-mono uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-[#2DD4BF]" /> Earn ₹12,000–₹35,000 / month
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold font-display tracking-tight">
              Put your idle cameras, tools &amp; gear to work.
            </h2>
            <p className="text-primary-foreground/85 text-sm sm:text-base leading-relaxed">
              You control who rents your gear, set your own daily price and refundable security
              deposit, and block personal-use dates anytime.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto shrink-0">
            <Link href="/owner/listings/new">
              <Button
                size="lg"
                variant="secondary"
                className="w-full sm:w-auto gap-2 px-7 font-bold"
              >
                List an Item Now
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link href="/owner">
              <Button
                size="lg"
                variant="outline"
                className="w-full sm:w-auto bg-transparent text-white border-white/30 hover:bg-white/10"
              >
                Open Owner Studio
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
