"use client";

import Link from "next/link";
import { Camera, Laptop, Wrench, Tent, Music, Gamepad2, Search, Calendar, Package, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ListingCard } from "@/components/listing-card";
import { mockListings } from "@/lib/mock-data";

export default function HomePage() {
  const popularListings = mockListings.slice(0, 6);

  const categories = [
    { name: "Cameras", slug: "cameras", icon: Camera },
    { name: "Electronics", slug: "electronics", icon: Laptop },
    { name: "Tools", slug: "tools", icon: Wrench },
    { name: "Camping", slug: "camping", icon: Tent },
    { name: "Event Equipment", slug: "event-equipment", icon: Music },
    { name: "Gaming", slug: "gaming", icon: Gamepad2 },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-primary/10 to-primary/5 py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto text-center">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-foreground tracking-tight mb-6">
            Rent what you need. <br className="hidden sm:block" /> Share what you own.
          </h1>
          <p className="text-lg sm:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto">
            Find cameras, tools, electronics, camping gear and more from people near you.
          </p>

          <div className="bg-card rounded-2xl shadow-xl p-4 max-w-4xl mx-auto flex flex-col md:flex-row gap-4 items-center border border-border">
            <div className="flex-1 w-full relative">
              <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
              <input 
                type="text" 
                placeholder="What are you looking for?" 
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary text-foreground"
              />
            </div>
            <div className="flex-1 w-full relative">
              <MapPin className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
              <input 
                type="text" 
                placeholder="Location" 
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary text-foreground"
              />
            </div>
            <div className="flex-1 w-full relative">
              <Calendar className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
              <input 
                type="date" 
                placeholder="Start date" 
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary text-muted-foreground"
              />
            </div>
            <div className="flex-1 w-full relative">
              <Calendar className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
              <input 
                type="date" 
                placeholder="End date" 
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary text-muted-foreground"
              />
            </div>
            <Link href="/browse" className="w-full md:w-auto">
              <Button size="lg" className="w-full md:w-auto h-12 px-8 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90">
                Search
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Popular Categories */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <h2 className="text-2xl font-bold text-foreground mb-8">Popular Categories</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {categories.map((cat) => (
            <Link key={cat.slug} href={`/browse?category=${cat.slug}`}>
              <div className="bg-card hover:bg-muted border border-border rounded-xl p-6 flex flex-col items-center justify-center gap-3 transition-colors text-center cursor-pointer h-full">
                <cat.icon className="w-8 h-8 text-primary" />
                <span className="font-medium text-sm text-foreground">{cat.name}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Popular Near You */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-bold text-foreground">Popular near you</h2>
          <Link href="/browse" className="text-primary hover:underline font-medium text-sm">
            View all
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {popularListings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      </section>

      {/* How Rento Works */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <h2 className="text-3xl font-bold text-foreground text-center mb-12">How Rento Works</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          <div className="flex flex-col items-center text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-6">
              <Search className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-3 text-foreground">Discover</h3>
            <p className="text-muted-foreground">Find the perfect items for your needs from our wide range of trusted local owners.</p>
          </div>
          <div className="flex flex-col items-center text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-6">
              <Calendar className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-3 text-foreground">Book</h3>
            <p className="text-muted-foreground">Choose your dates and book instantly or send a request. Your payment is secure.</p>
          </div>
          <div className="flex flex-col items-center text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-6">
              <Package className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-3 text-foreground">Rent</h3>
            <p className="text-muted-foreground">Pick up the item, enjoy using it, and return it when you're done. It's that simple.</p>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-primary text-primary-foreground">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold mb-6">Have equipment sitting unused?</h2>
          <p className="text-xl mb-10 text-primary-foreground/90">List it on Rento and start earning</p>
          <Link href="/owner/listings/new">
            <Button size="lg" variant="secondary" className="bg-background text-primary hover:bg-background/90 h-12 px-8 rounded-xl font-semibold text-lg">
              List an Item
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
