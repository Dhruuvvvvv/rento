"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { Mail, Phone, MapPin, CheckCircle2 } from "lucide-react";

export default function ContactPage() {
  const { toast } = useToast();
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    toast({
      title: "Support Ticket Logged",
      description: "Our Trust & Support team will reply within 2 hours.",
      variant: "success",
    });
  };

  return (
    <div className="min-h-screen bg-background py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-primary font-semibold mb-1">
              24/7 Escrow &amp; Handover Support
            </p>
            <h1 className="text-3xl font-extrabold font-display text-foreground">
              Contact Rento Operations
            </h1>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              Need help with a live equipment handover, security deposit refund, or owner
              verification? Reach our operations desk directly.
            </p>
          </div>

          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
              <Mail className="w-5 h-5 text-primary" />
              <div>
                <p className="font-bold">Support &amp; Escrow Desk</p>
                <p className="text-xs text-muted-foreground">support@rento.in</p>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
              <Phone className="w-5 h-5 text-primary" />
              <div>
                <p className="font-bold">Emergency Handover Helpline</p>
                <p className="text-xs text-muted-foreground">+91 175 239 4000 (9 AM – 9 PM IST)</p>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
              <MapPin className="w-5 h-5 text-primary" />
              <div>
                <p className="font-bold">Headquarters</p>
                <p className="text-xs text-muted-foreground">
                  Model Town Phase 2, Patiala, Punjab 147001
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="bg-card rounded-2xl border border-border p-6 sm:p-8 shadow-xs">
            {submitted ? (
              <div className="text-center py-10 space-y-4">
                <CheckCircle2 className="w-12 h-12 text-success mx-auto" />
                <h2 className="text-xl font-bold font-display">
                  Message Received (#SUP-8492)
                </h2>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  We have logged your inquiry and sent a confirmation to your email.
                </p>
                <Button variant="outline" onClick={() => setSubmitted(false)}>
                  Send Another Inquiry
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2 className="text-lg font-bold font-display">
                  Send a Support Message
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-name">Your Name</Label>
                    <Input id="contact-name" required placeholder="Sneha Gupta" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-email">Email</Label>
                    <Input
                      id="contact-email"
                      type="email"
                      required
                      placeholder="sneha@example.com"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-ref">Booking Reference (Optional)</Label>
                  <Input id="contact-ref" placeholder="RNT-A1B2C3" className="font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-msg">Message</Label>
                  <textarea
                    id="contact-msg"
                    required
                    rows={4}
                    placeholder="How can our team assist you?"
                    className="w-full rounded-lg border border-border bg-background p-3 text-sm"
                  />
                </div>
                <Button type="submit" className="w-full h-11 font-bold">
                  Submit Support Request
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

