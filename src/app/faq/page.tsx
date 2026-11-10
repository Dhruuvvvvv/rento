export default function FaqPage() {
  const faqs = [
    {
      q: "How does the refundable security deposit work?",
      a: "When you book an item, the refundable security deposit is held in Razorpay escrow. Neither the owner nor Rento can spend it. Once you return the equipment in good condition, the deposit is automatically released back to your original payment method.",
    },
    {
      q: "What happens if an owner rejects my booking request?",
      a: "If an owner declines or does not approve your booking request before pickup, 100% of your rental fee, service fee, and security deposit is refunded immediately.",
    },
    {
      q: "How are multi-day rental discounts calculated?",
      a: "Bookings of 3–6 days receive an automatic 5% discount on the base rental charge. Bookings of 7–13 days receive 10% off, and bookings of 14+ days receive 15% off.",
    },
    {
      q: "What verification is required to rent high-value cameras or drones?",
      a: "All renters complete phone and email verification, and present a valid Government ID (Aadhaar, Passport, or Driving Licence) during in-person equipment pickup.",
    },
    {
      q: "When do equipment owners receive their payout?",
      a: "Owner payouts (daily rental total minus Rento's 5% platform commission) are settled via UPI or IMPS within 24 hours of booking completion.",
    },
  ];

  return (
    <div className="min-h-screen bg-background py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold mb-1">
            Knowledge Base
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold font-display text-foreground">
            Frequently Asked Questions
          </h1>
        </div>

        <div className="space-y-4">
          {faqs.map((item) => (
            <div
              key={item.q}
              className="bg-card rounded-xl border border-border p-6 space-y-2"
            >
              <h2 className="text-base font-bold font-display text-foreground">
                {item.q}
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

