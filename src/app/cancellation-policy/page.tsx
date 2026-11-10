export default function CancellationPolicyPage() {
  return (
    <div className="min-h-screen bg-background py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-card rounded-2xl border border-border p-8 space-y-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold">
            Escrow Refund Rules
          </p>
          <h1 className="text-3xl font-extrabold font-display text-foreground mt-1">
            Cancellation &amp; Refund Policy
          </h1>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <div className="p-4 rounded-xl bg-muted/60 border border-border">
            <h2 className="text-sm font-bold text-foreground">
              Security Deposit Is Always 100% Refunded on Any Cancellation
            </h2>
            <p className="mt-1 text-xs">
              If a booking is cancelled before equipment handover, 100% of your security
              deposit is always refunded regardless of timing.
            </p>
          </div>

          <h3 className="text-base font-bold font-display text-foreground">
            Tier 1: More than 48 Hours Before Pickup
          </h3>
          <p>
            100% refund of rental charges, platform fee, and security deposit.
          </p>

          <h3 className="text-base font-bold font-display text-foreground">
            Tier 2: 24 to 48 Hours Before Pickup
          </h3>
          <p>
            100% refund of security deposit + 50% refund of rental charges (under Moderate /
            Strict policies) or 100% under Flexible policy.
          </p>

          <h3 className="text-base font-bold font-display text-foreground">
            Tier 3: Owner Rejection or No-Show
          </h3>
          <p>
            Immediate 100% full refund of all charges to the renter.
          </p>
        </div>
      </div>
    </div>
  );
}

