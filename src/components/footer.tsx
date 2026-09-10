import Link from "next/link";
import { Package } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-card border-t border-border mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="col-span-1">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <Package className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold text-foreground">Rento</span>
            </Link>
            <p className="text-sm text-muted-foreground">
              Rent what you need. Share what you own. The peer-to-peer marketplace for local equipment rental.
            </p>
          </div>

          {/* For Renters */}
          <div>
            <h4 className="font-semibold text-foreground mb-4">For Renters</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/browse" className="hover:text-primary transition-colors">Browse Items</Link></li>
              <li><Link href="/browse" className="hover:text-primary transition-colors">How It Works</Link></li>
              <li><Link href="/rentals" className="hover:text-primary transition-colors">My Rentals</Link></li>
              <li><Link href="/wishlist" className="hover:text-primary transition-colors">Wishlist</Link></li>
            </ul>
          </div>

          {/* For Owners */}
          <div>
            <h4 className="font-semibold text-foreground mb-4">For Owners</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/owner/listings/new" className="hover:text-primary transition-colors">List an Item</Link></li>
              <li><Link href="/owner" className="hover:text-primary transition-colors">Owner Dashboard</Link></li>
              <li><Link href="/owner" className="hover:text-primary transition-colors">Earnings</Link></li>
              <li><Link href="/owner" className="hover:text-primary transition-colors">Guidelines</Link></li>
            </ul>
          </div>

          {/* Support */}
          <div>
            <h4 className="font-semibold text-foreground mb-4">Support</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><span className="cursor-pointer hover:text-primary transition-colors">Help Center</span></li>
              <li><span className="cursor-pointer hover:text-primary transition-colors">Safety</span></li>
              <li><span className="cursor-pointer hover:text-primary transition-colors">Terms of Service</span></li>
              <li><span className="cursor-pointer hover:text-primary transition-colors">Privacy Policy</span></li>
            </ul>
          </div>
        </div>

        {/* Bottom */}
        <div className="border-t border-border mt-8 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            © 2024 Rento. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground">
            A Software Engineering Project — Mid-Semester Build
          </p>
        </div>
      </div>
    </footer>
  );
}
