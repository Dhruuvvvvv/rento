import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PackageSearch } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[75vh] flex items-center justify-center p-4 bg-ledger-grid">
      <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 text-center space-y-5 shadow-md">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
          <PackageSearch className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-mono uppercase tracking-widest text-secondary font-bold">
            ERROR 404 • ROUTE NOT IN LEDGER
          </p>
          <h1 className="text-2xl font-extrabold font-display text-foreground">
            Page or Equipment Not Found
          </h1>
          <p className="text-xs text-muted-foreground leading-relaxed">
            The page you requested does not exist or the equipment listing has moved.
          </p>
        </div>
        <div className="flex gap-3 justify-center pt-2">
          <Link href="/">
            <Button variant="outline">Return Home</Button>
          </Link>
          <Link href="/browse">
            <Button>Explore Marketplace</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

