"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  MapPin,
  Star,
  SlidersHorizontal,
  LayoutGrid,
  List as ListIcon,
  Map as MapIcon,
  X,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ListingCard } from "@/components/listing-card";
import { CardTilt } from "@/components/animations/CardTilt";
import { PageTransition } from "@/components/animations/PageTransition";
import { EmptyState3D } from "@/components/3d/EmptyState3D";
import { ListingCardSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { mockListings, categories } from "@/lib/mock-data";
import { formatCurrency, getDistanceText } from "@/lib/utils";
import type { Listing } from "@/lib/types";

function BrowsePageContent() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const initialCategory = searchParams.get("category") || "";
  const initialQuery = searchParams.get("q") || "";
  const initialCity = searchParams.get("city") || "";
  const initialStartDate = searchParams.get("startDate") || "";
  const initialEndDate = searchParams.get("endDate") || "";
  const initialSort = searchParams.get("sort") || "recommended";

  const [listings, setListings] = useState<Listing[]>(mockListings);
  const [isLoading, setIsLoading] = useState(true);

  // Filter States
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedCity, setSelectedCity] = useState(initialCity);
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [maxDistance, setMaxDistance] = useState<number>(25);
  const [minRating, setMinRating] = useState<number>(0);
  const [selectedCondition, setSelectedCondition] = useState<string>("");
  const [startDate, setStartDate] = useState<string>(initialStartDate);
  const [endDate, setEndDate] = useState<string>(initialEndDate);
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const [onlyNegotiable, setOnlyNegotiable] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<string>(initialSort);

  // View Mode: grid | list | map
  const [viewMode, setViewMode] = useState<"grid" | "list" | "map">("grid");
  const [selectedMapListing, setSelectedMapListing] = useState<Listing | null>(null);
  const [showFiltersPanel, setShowFiltersPanel] = useState<boolean>(false);

  // Request Missing Gear Modal
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [reqTitle, setReqTitle] = useState("");
  const [reqCity, setReqCity] = useState("Patiala");
  const [reqBudget, setReqBudget] = useState("1000");

  useEffect(() => {
    let active = true;
    fetch("/api/listings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.listings) && data.listings.length > 0) {
          setListings(data.listings);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredListings = useMemo(() => {
    let result = [...listings];

    if (selectedCategory) {
      const catLower = selectedCategory.toLowerCase();
      result = result.filter(
        (l) =>
          l.category.toLowerCase() === catLower ||
          l.category.toLowerCase().replace(/\s+/g, "-") === catLower ||
          l.categorySlug?.toLowerCase() === catLower
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (l) =>
          l.title.toLowerCase().includes(q) ||
          l.description.toLowerCase().includes(q) ||
          l.category.toLowerCase().includes(q) ||
          l.location.toLowerCase().includes(q)
      );
    }

    if (selectedCity) {
      const cityLower = selectedCity.toLowerCase();
      result = result.filter(
        (l) =>
          l.city?.toLowerCase() === cityLower ||
          l.location.toLowerCase().includes(cityLower)
      );
    }

    if (minPrice !== "" && !Number.isNaN(Number(minPrice))) {
      result = result.filter((l) => l.pricePerDay >= Number(minPrice));
    }

    if (maxPrice !== "" && !Number.isNaN(Number(maxPrice))) {
      result = result.filter((l) => l.pricePerDay <= Number(maxPrice));
    }

    if (maxDistance < 25) {
      result = result.filter((l) => (l.distance ?? 2) <= maxDistance);
    }

    if (minRating > 0) {
      result = result.filter((l) => l.rating >= minRating);
    }

    if (selectedCondition) {
      result = result.filter((l) => l.condition === selectedCondition);
    }

    if (onlyAvailable) {
      result = result.filter((l) => l.isAvailable);
    }

    if (onlyNegotiable) {
      result = result.filter((l) => l.allowBidding !== false);
    }

    if (startDate && endDate) {
      const s = new Date(startDate);
      const e = new Date(endDate);
      result = result.filter((l) => {
        if (!l.blockedDates || l.blockedDates.length === 0) return true;
        return !l.blockedDates.some((b) => {
          const bs = new Date(b.startDate);
          const be = new Date(b.endDate);
          return s <= be && e >= bs;
        });
      });
    }

    switch (sortBy) {
      case "price-asc":
        result.sort((a, b) => a.pricePerDay - b.pricePerDay);
        break;
      case "price-desc":
        result.sort((a, b) => b.pricePerDay - a.pricePerDay);
        break;
      case "rating":
        result.sort((a, b) => b.rating - a.rating);
        break;
      case "distance":
        result.sort((a, b) => (a.distance || 0) - (b.distance || 0));
        break;
      case "newest":
        result.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        break;
      default:
        result.sort(
          (a, b) =>
            Number(b.featured || false) - Number(a.featured || false) ||
            b.rating - a.rating
        );
        break;
    }

    return result;
  }, [
    listings,
    selectedCategory,
    searchQuery,
    selectedCity,
    minPrice,
    maxPrice,
    maxDistance,
    minRating,
    selectedCondition,
    onlyAvailable,
    onlyNegotiable,
    startDate,
    endDate,
    sortBy,
  ]);

  const clearAllFilters = () => {
    setSearchQuery("");
    setSelectedCategory("");
    setSelectedCity("");
    setMinPrice("");
    setMaxPrice("");
    setMaxDistance(25);
    setMinRating(0);
    setSelectedCondition("");
    setStartDate("");
    setEndDate("");
    setOnlyAvailable(false);
    setSortBy("recommended");
  };

  const hasActiveFilters = Boolean(
    searchQuery ||
      selectedCategory ||
      selectedCity ||
      minPrice ||
      maxPrice ||
      maxDistance < 25 ||
      minRating > 0 ||
      selectedCondition ||
      onlyAvailable ||
      startDate ||
      endDate
  );

  const recommendedListings = useMemo(() => {
    return listings.filter((l) => l.featured || l.rating >= 4.8).slice(0, 3);
  }, [listings]);

  return (
    <div className="min-h-screen bg-background">
      {/* Top Header Strip */}
      <div className="border-b border-border bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold mb-1">
                Verified Equipment Catalog
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-foreground">
                Explore Marketplace
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRequestModalOpen(true)}
                className="gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-secondary" />
                Request Unlisted Gear
              </Button>
              <div className="inline-flex rounded-lg border border-border bg-background p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid View"
                  className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                    viewMode === "grid"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="List View"
                  className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                    viewMode === "list"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <ListIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode("map");
                    if (!selectedMapListing && filteredListings.length > 0) {
                      setSelectedMapListing(filteredListings[0]);
                    }
                  }}
                  aria-label="Map View"
                  className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                    viewMode === "map"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <MapIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Primary Search & Filter Bar */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search cameras, drills, projectors, tents, PS5..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 h-10"
              />
            </div>

            <div className="md:col-span-3">
              <select
                aria-label="Filter by category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-border bg-card text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.name}>
                    {c.name} ({c.count})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by city"
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-border bg-card text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">All Cities</option>
                <option value="Patiala">Patiala</option>
                <option value="Chandigarh">Chandigarh</option>
                <option value="Mohali">Mohali</option>
                <option value="Delhi">Delhi NCR</option>
                <option value="Amritsar">Amritsar</option>
              </select>
            </div>

            <div className="md:col-span-2 flex gap-2">
              <Button
                type="button"
                variant={showFiltersPanel ? "default" : "outline"}
                onClick={() => setShowFiltersPanel((prev) => !prev)}
                className="w-full gap-1.5"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Filters
              </Button>
            </div>
          </div>

          {/* Category Quick Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pt-4 pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategory("")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                selectedCategory === ""
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              All Gear
            </button>
            {categories.map((c) => {
              const active =
                selectedCategory.toLowerCase() === c.name.toLowerCase() ||
                selectedCategory.toLowerCase() === c.slug.toLowerCase();
              return (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => setSelectedCategory(active ? "" : c.name)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>

          {/* Expandable Precision Filter Drawer */}
          {showFiltersPanel && (
            <div className="mt-4 pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 animate-in fade-in">
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  Daily Price Range (₹)
                </label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    placeholder="Min ₹"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className="h-9 text-xs"
                  />
                  <span className="text-muted-foreground">–</span>
                  <Input
                    type="number"
                    placeholder="Max ₹"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  Availability Dates
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-9 text-xs px-2"
                  />
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="h-9 text-xs px-2"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  Condition &amp; Rating
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={selectedCondition}
                    onChange={(e) => setSelectedCondition(e.target.value)}
                    className="h-9 px-2 rounded-lg border border-border bg-card text-xs text-foreground"
                  >
                    <option value="">Any Condition</option>
                    <option value="LIKE_NEW">Like New</option>
                    <option value="EXCELLENT">Excellent</option>
                    <option value="GOOD">Field Tested</option>
                  </select>
                  <select
                    value={minRating}
                    onChange={(e) => setMinRating(Number(e.target.value))}
                    className="h-9 px-2 rounded-lg border border-border bg-card text-xs text-foreground"
                  >
                    <option value={0}>Any Rating</option>
                    <option value={4.5}>4.5 ★ &amp; up</option>
                    <option value={4.8}>4.8 ★ &amp; up</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  Max Distance: <span className="font-mono">{maxDistance} km</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={25}
                  value={maxDistance}
                  onChange={(e) => setMaxDistance(Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer mt-2"
                />
              </div>

              <div className="flex flex-col justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer mt-1">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                    className="rounded border-border accent-primary w-4 h-4"
                  />
                  Instant Available Only
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyNegotiable}
                    onChange={(e) => setOnlyNegotiable(e.target.checked)}
                    className="rounded border-border accent-primary w-4 h-4"
                  />
                  Negotiable / Accepts Bids
                </label>
                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={clearAllFilters}
                    className="justify-start text-destructive hover:text-destructive px-0"
                  >
                    <X className="w-3.5 h-3.5 mr-1" /> Reset All Filters
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Results Count & Sort Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-foreground tabular-nums">
              Showing {filteredListings.length}{" "}
              {filteredListings.length === 1 ? "item" : "items"}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Sort By:
            </span>
            <select
              aria-label="Sort listings"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="h-9 px-3 rounded-lg border border-border bg-card text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
            >
              <option value="recommended">Recommended</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
              <option value="distance">Nearest First</option>
              <option value="newest">Recently Added</option>
            </select>
          </div>
        </div>

        {/* Listings Display */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <ListingCardSkeleton key={i} />
            ))}
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="text-center py-16 px-4 bg-card rounded-2xl border border-border space-y-4">
            <EmptyState3D
              categoryKey="cameras"
              FallbackIcon={Search}
              label="No matching equipment 3D illustration"
            />
            <div className="max-w-md mx-auto">
              <h3 className="text-lg font-bold font-display text-foreground">
                No matching equipment found
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                Try broadening your price range, clearing date filters, or post a custom
                equipment request to alert local owners.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button onClick={clearAllFilters}>Clear All Filters</Button>
              <Button variant="outline" onClick={() => setRequestModalOpen(true)}>
                Request This Item
              </Button>
            </div>
          </div>
        ) : viewMode === "grid" ? (
          <PageTransition
            transitionKey={`grid-${selectedCategory}-${selectedCity}-${sortBy}`}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {filteredListings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </PageTransition>
        ) : viewMode === "list" ? (
          <PageTransition
            transitionKey={`list-${selectedCategory}-${selectedCity}-${sortBy}`}
            className="space-y-4"
          >
            {filteredListings.map((listing) => (
              <Link
                key={listing.id}
                href={`/listing/${listing.id}`}
                className="block group"
              >
                <CardTilt maxTilt={1.8} liftPx={2}>
                  <div className="tilt-elevate bg-card rounded-xl border border-border p-4 flex flex-col sm:flex-row gap-5 transition-[border-color,box-shadow] duration-250">
                    <div className="sm:w-60 aspect-[16/10] sm:aspect-[4/3] rounded-lg overflow-hidden bg-muted shrink-0">
                      <img
                        src={listing.images[0]}
                        alt={listing.title}
                        className="w-full h-full object-cover card-parallax-img"
                      />
                    </div>
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">{listing.category}</Badge>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-primary" />
                            {listing.location} • {getDistanceText(listing.distance)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-xs font-bold">
                          <Star className="w-3.5 h-3.5 fill-warning text-warning" />
                          <span>{listing.rating}</span>
                          <span className="text-muted-foreground">
                            ({listing.totalReviews})
                          </span>
                        </div>
                      </div>
                      <h3 className="text-lg font-bold font-display text-foreground group-hover:text-primary transition-colors">
                        {listing.title}
                      </h3>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                        {listing.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-3 mt-3 border-t border-border/70">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <ShieldCheck className="w-4 h-4 text-primary" />
                        <span>Owner: {listing.owner?.name || "Verified Owner"}</span>
                        <span>•</span>
                        <span className="tabular-nums">
                          {formatCurrency(listing.deposit ?? listing.securityDeposit ?? 0)} refundable deposit
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-xl font-extrabold font-display text-foreground tabular-nums">
                          {formatCurrency(listing.pricePerDay)}
                        </span>
                        <span className="text-xs text-muted-foreground">/ day</span>
                      </div>
                      </div>
                    </div>
                  </div>
                </CardTilt>
              </Link>
            ))}
          </PageTransition>
        ) : (
          /* Interactive Map Discovery View */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-card rounded-2xl border border-border p-4 shadow-sm">
            <div className="lg:col-span-7 relative min-h-[420px] rounded-xl bg-[#E8ECE9] border border-border overflow-hidden p-6 flex flex-col justify-between bg-ledger-grid">
              <div className="flex items-center justify-between z-10">
                <span className="px-3 py-1 rounded-md bg-card/95 border border-border text-xs font-mono font-semibold text-foreground shadow-xs">
                  North India Equipment Radar • {filteredListings.length} Active Pins
                </span>
              </div>

              {/* Plotted Coordinate Pins */}
              <div className="relative flex-1 my-4">
                {filteredListings.map((item, index) => {
                  const topPct = 15 + ((index * 19) % 68);
                  const leftPct = 12 + ((index * 23) % 74);
                  const isSelected = selectedMapListing?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedMapListing(item)}
                      style={{ top: `${topPct}%`, left: `${leftPct}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full font-mono text-xs font-bold shadow-md transition-transform cursor-pointer ${
                        isSelected
                          ? "bg-secondary text-white scale-115 z-20 ring-4 ring-secondary/30"
                          : "bg-primary text-white hover:scale-108 z-10"
                      }`}
                    >
                      {formatCurrency(item.pricePerDay)}
                    </button>
                  );
                })}
              </div>

              <div className="text-[11px] font-mono text-muted-foreground flex items-center justify-between z-10 bg-card/90 px-3 py-2 rounded-lg border border-border">
                <span>Click any price pin to inspect equipment details</span>
                <span>Patiala • Chandigarh • Mohali • Delhi</span>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between">
              {selectedMapListing ? (
                <div className="space-y-4">
                  <ListingCard listing={selectedMapListing} />
                </div>
              ) : (
                <div className="p-8 text-center text-muted-foreground text-sm">
                  Select a pin on the map to preview the listing.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Featured Recommendations Strip */}
        {recommendedListings.length > 0 && (
          <section className="mt-16 pt-12 border-t border-border">
            <div className="flex items-center justify-between mb-6">
              <div>
                <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold">
                  Curated Picks
                </p>
                <h2 className="text-xl font-extrabold font-display text-foreground">
                  Featured &amp; Highly Rated Gear
                </h2>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {recommendedListings.map((item) => (
                <ListingCard key={`rec-${item.id}`} listing={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Request Unlisted Item Modal */}
      <Modal
        open={requestModalOpen}
        onClose={() => setRequestModalOpen(false)}
        title="Request Equipment from Local Owners"
        description="Can't find a specific lens, tool, or kit? Broadcast a request to verified owners in your city."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await fetch("/api/item-requests", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                  title: reqTitle,
                  category: selectedCategory || "General",
                  location: reqCity,
                }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) {
                toast({
                  title: "Request Failed",
                  description: data.error || "Please sign in to submit an equipment request.",
                  variant: "error",
                });
                return;
              }
              setRequestModalOpen(false);
              toast({
                title: "Equipment Request Recorded",
                description: `Verified owners in ${reqCity} can now respond to "${reqTitle}".`,
                variant: "success",
              });
              setReqTitle("");
            } catch {
              toast({
                title: "Network Error",
                description: "Could not submit request. Please try again.",
                variant: "error",
              });
            }
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="req-title" className="text-xs font-semibold text-foreground block mb-1">
              What equipment do you need?
            </label>
            <Input
              id="req-title"
              required
              placeholder="e.g., Canon 70-200mm f/2.8 Lens or Sennheiser Wireless Mic"
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="req-city" className="text-xs font-semibold text-foreground block mb-1">
                City
              </label>
              <Input
                id="req-city"
                required
                value={reqCity}
                onChange={(e) => setReqCity(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="req-budget" className="text-xs font-semibold text-foreground block mb-1">
                Target Daily Budget (₹)
              </label>
              <Input
                id="req-budget"
                type="number"
                required
                value={reqBudget}
                onChange={(e) => setReqBudget(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRequestModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Broadcast Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function BrowsePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto p-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <ListingCardSkeleton />
          <ListingCardSkeleton />
          <ListingCardSkeleton />
        </div>
      }
    >
      <BrowsePageContent />
    </Suspense>
  );
}
