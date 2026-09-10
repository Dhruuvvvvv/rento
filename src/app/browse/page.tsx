"use client";

import { useState, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Search, MapPin, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ListingCard } from "@/components/listing-card";
import { mockListings, categories } from "@/lib/mock-data";

function BrowsePageContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") || "";

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [sortBy, setSortBy] = useState("recommended");

  const filteredListings = useMemo(() => {
    let result = mockListings;

    if (selectedCategory) {
      result = result.filter(
        (listing) => listing.category.toLowerCase() === selectedCategory.toLowerCase() || 
                     listing.category.toLowerCase().replace(/\s+/g, '-') === selectedCategory.toLowerCase()
      );
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (listing) =>
          listing.title.toLowerCase().includes(query) ||
          listing.description.toLowerCase().includes(query)
      );
    }

    // Sort
    switch (sortBy) {
      case "price-asc":
        result = [...result].sort((a, b) => a.pricePerDay - b.pricePerDay);
        break;
      case "price-desc":
        result = [...result].sort((a, b) => b.pricePerDay - a.pricePerDay);
        break;
      case "rating":
        result = [...result].sort((a, b) => b.rating - a.rating);
        break;
      case "distance":
        result = [...result].sort((a, b) => (a.distance || 0) - (b.distance || 0));
        break;
      default: // recommended
        break;
    }

    return result;
  }, [selectedCategory, searchQuery, sortBy]);

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Search Header */}
        <div className="mb-8 space-y-4">
          <div className="relative">
            <Search className="absolute left-4 top-3.5 h-5 w-5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search for anything..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-card border border-border rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary text-foreground text-lg"
            />
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-card border border-border text-foreground text-sm rounded-lg focus:ring-primary focus:border-primary block px-3 py-2.5 outline-none h-10"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>

            <Button variant="outline" className="bg-card text-foreground h-10">
              <MapPin className="w-4 h-4 mr-2" />
              Location
            </Button>
            
            <Button variant="outline" className="bg-card text-foreground h-10">
              Price Range
            </Button>
            
            <Button variant="outline" className="bg-card text-foreground h-10">
              <Star className="w-4 h-4 mr-2" />
              Rating
            </Button>

            {(selectedCategory || searchQuery) && (
              <Button 
                variant="ghost" 
                onClick={() => {
                  setSelectedCategory("");
                  setSearchQuery("");
                }}
                className="text-muted-foreground h-10"
              >
                Clear Filters
              </Button>
            )}
          </div>
        </div>

        {/* Sort Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
          <h1 className="text-lg font-medium text-foreground">
            Showing {filteredListings.length} {filteredListings.length === 1 ? 'item' : 'items'}
          </h1>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-background border-none text-foreground text-sm font-medium focus:ring-0 outline-none cursor-pointer"
            >
              <option value="recommended">Recommended</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Rating</option>
              <option value="distance">Distance</option>
            </select>
          </div>
        </div>

        {/* Listing Grid */}
        {filteredListings.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredListings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-card rounded-xl border border-border">
            <Search className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">No items found</h3>
            <p className="text-muted-foreground mb-6">Try adjusting your filters or search terms</p>
            <Button 
              onClick={() => {
                setSelectedCategory("");
                setSearchQuery("");
              }}
              className="bg-primary text-primary-foreground"
            >
              Clear all filters
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BrowsePage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto p-8 text-center text-muted-foreground">Loading listings...</div>}>
      <BrowsePageContent />
    </Suspense>
  );
}
