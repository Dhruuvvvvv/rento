import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Lock, Users, MapPin, ArrowRight } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-12">
        <div className="space-y-4">
          <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold">
            About Rento Marketplace
          </p>
          <h1 className="text-3xl sm:text-5xl font-extrabold font-display text-foreground leading-tight">
            Built to unlock idle precision hardware across Indian cities.
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
            Millions of rupees worth of cinema cameras, rotary hammers, studio audio gear,
            and alpine trekking kits sit in closets 340 days a year. Rento bridges the gap
            between equipment owners and creators, engineers, and students who need reliable
            hardware for a weekend project—without the capital burden of buying retail.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-card rounded-2xl border border-border p-6 space-y-3">
            <ShieldCheck className="w-7 h-7 text-primary" />
            <h2 className="text-lg font-bold font-display">Verified Community</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Every lender and borrower on Rento completes phone and government ID KYC
              before handing over high-value equipment.
            </p>
          </div>
          <div className="bg-card rounded-2xl border border-border p-6 space-y-3">
            <Lock className="w-7 h-7 text-primary" />
            <h2 className="text-lg font-bold font-display">Escrow Deposit Ledger</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Security deposits are held in Razorpay escrow and automatically refunded upon
              timely, undamaged equipment return.
            </p>
          </div>
          <div className="bg-card rounded-2xl border border-border p-6 space-y-3">
            <MapPin className="w-7 h-7 text-primary" />
            <h2 className="text-lg font-bold font-display">Hyper-Local Dispatch</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Active across Patiala, Chandigarh, Mohali, Amritsar, and Delhi NCR with
              neighborhood-level distance discovery.
            </p>
          </div>
        </div>

        <div className="bg-primary text-primary-foreground rounded-2xl p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="text-2xl font-extrabold font-display">
              Ready to rent or lend equipment?
            </h3>
            <p className="text-sm text-primary-foreground/85 mt-1">
              Explore verified listings or list your first item in under 2 minutes.
            </p>
          </div>
          <Link href="/browse">
            <Button variant="secondary" className="gap-2 font-bold">
              Explore Marketplace <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

