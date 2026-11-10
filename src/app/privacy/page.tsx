export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-background py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-card rounded-2xl border border-border p-8 space-y-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold">
            Data Protection &amp; Security
          </p>
          <h1 className="text-3xl font-extrabold font-display text-foreground mt-1">
            Privacy Policy
          </h1>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-base font-bold font-display text-foreground">
            1. Information We Collect
          </h2>
          <p>
            We collect your name, email address, phone number, city, and KYC verification
            status to facilitate safe peer-to-peer equipment handovers. Passwords are hashed
            using bcrypt (cost factor 12).
          </p>

          <h2 className="text-base font-bold font-display text-foreground">
            2. Zero Card Storage Policy
          </h2>
          <p>
            Rento never stores credit card numbers, CVV codes, or UPI PINs on its servers.
            All payment authorizations and refunds are processed via Razorpay with
            HMAC-SHA256 signature verification.
          </p>

          <h2 className="text-base font-bold font-display text-foreground">
            3. Neighborhood Privacy
          </h2>
          <p>
            Public listings display only general neighborhood landmarks (e.g., Model Town,
            Patiala). Exact pickup coordinates are shared only after a booking is confirmed.
          </p>
        </div>
      </div>
    </div>
  );
}

