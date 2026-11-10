import Link from "next/link";
import { ShieldCheck, CreditCard, Calendar, Wrench } from "lucide-react";

export default function HelpCentrePage() {
  const guides = [
    {
      icon: Calendar,
      title: "Booking & Availability",
      body: "Select your start and end dates on any listing page. Multi-day discounts (5% for 3+ days, 10% for 7+ days, 15% for 14+ days) are applied automatically by our server.",
    },
    {
      icon: CreditCard,
      title: "Escrow Payments & Security Deposits",
      body: "Your rental fee and refundable security deposit are authorized via Razorpay. Deposits are held in escrow and automatically returned once the owner confirms undamaged return.",
    },
    {
      icon: ShieldCheck,
      title: "Handover Inspection Protocol",
      body: "Always inspect the equipment together at pickup, verify battery charge and accessories against the listing checklist, and present your government ID.",
    },
    {
      icon: Wrench,
      title: "Damage & Dispute Resolution",
      body: "If equipment is returned with damage or late, either party can file a dispute from My Rentals within 24 hours to pause deposit settlement for admin review.",
    },
  ];

  return (
    <div className="min-h-screen bg-background py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-10">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold mb-1">
            Support Documentation
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold font-display text-foreground">
            Rento Help Centre
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            Step-by-step guides for renters and equipment owners.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {guides.map((g) => {
            const Icon = g.icon;
            return (
              <div
                key={g.title}
                className="bg-card rounded-2xl border border-border p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold font-display text-foreground">
                  {g.title}
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {g.body}
                </p>
              </div>
            );
          })}
        </div>

        <div className="bg-muted/60 rounded-xl border border-border p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <span>Looking for specific questions or cancellation rules?</span>
          <div className="flex gap-4 font-semibold text-primary">
            <Link href="/faq" className="hover:underline">
              Read FAQs →
            </Link>
            <Link href="/cancellation-policy" className="hover:underline">
              Cancellation Policy →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

