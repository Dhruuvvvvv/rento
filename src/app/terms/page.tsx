export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-card rounded-2xl border border-border p-8 space-y-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold">
            Legal Agreement
          </p>
          <h1 className="text-3xl font-extrabold font-display text-foreground mt-1">
            Terms and Conditions
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Effective Date: November 2026 • Rento Marketplace Pvt. Ltd.
          </p>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-base font-bold font-display text-foreground">
            1. Peer-to-Peer Equipment Bailment
          </h2>
          <p>
            Rento provides an escrow-backed marketplace connecting verified equipment
            owners (&ldquo;Lenders&rdquo;) with verified borrowers (&ldquo;Renters&rdquo;).
            Renters agree to use rented hardware strictly for lawful purposes and return it
            in the same functional and cosmetic condition as received at pickup.
          </p>

          <h2 className="text-base font-bold font-display text-foreground">
            2. Server-Calculated Pricing &amp; Escrow Authorization
          </h2>
          <p>
            All rental charges, duration discounts, platform protection fees (5%), and
            refundable security deposits are computed on Rento&apos;s servers. Off-platform
            cash transactions forfeit all escrow and damage protection.
          </p>

          <h2 className="text-base font-bold font-display text-foreground">
            3. Late Returns &amp; Damage Deductibles
          </h2>
          <p>
            Late returns without prior owner approval incur a pro-rata daily charge. Verified
            physical or functional damage caused during the rental period may be deducted from
            the held security deposit following Trust &amp; Safety review.
          </p>
        </div>
      </div>
    </div>
  );
}

