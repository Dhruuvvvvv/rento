"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { Mail, Phone, MapPin, CheckCircle2, Loader2, AlertCircle } from "lucide-react";

export default function ContactPage() {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [bookingRef, setBookingRef] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, email, bookingRef, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error || "Unable to submit support request. Please check your inputs.";
        setErrorMsg(msg);
        toast({ title: "Submission Failed", description: msg, variant: "error" });
        return;
      }
      setTicketId(data.ticketId || "SUP-LOGGED");
      setMessage("");
      setBookingRef("");
      toast({
        title: `Support Ticket Logged (${data.ticketId})`,
        description: "Our Trust & Support team will reply within 2 hours.",
        variant: "success",
      });
    } catch {
      const msg = "Network error while submitting your request. Your message was preserved — please retry.";
      setErrorMsg(msg);
      toast({ title: "Network Error", description: msg, variant: "error" });
    } finally {
      setSubmitting(false);
    }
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
              <Mail className="w-5 h-5 text-primary" aria-hidden="true" />
              <div>
                <p className="font-bold">Support &amp; Escrow Desk</p>
                <p className="text-xs text-muted-foreground">support@rento.in</p>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
              <Phone className="w-5 h-5 text-primary" aria-hidden="true" />
              <div>
                <p className="font-bold">Emergency Handover Helpline</p>
                <p className="text-xs text-muted-foreground">+91 175 239 4000 (9 AM – 9 PM IST)</p>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
              <MapPin className="w-5 h-5 text-primary" aria-hidden="true" />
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
            {ticketId ? (
              <div className="text-center py-10 space-y-4" role="status" aria-live="polite">
                <CheckCircle2 className="w-12 h-12 text-success mx-auto" aria-hidden="true" />
                <h2 className="text-xl font-bold font-display">
                  Message Received (#{ticketId})
                </h2>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  We have logged your inquiry under ticket <span className="font-mono font-semibold text-foreground">{ticketId}</span> and our operations team will respond shortly.
                </p>
                <Button variant="outline" onClick={() => setTicketId(null)}>
                  Send Another Inquiry
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2 className="text-lg font-bold font-display">
                  Send a Support Message
                </h2>
                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 p-3 text-xs text-destructive"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-name">Your Name</Label>
                    <Input
                      id="contact-name"
                      required
                      minLength={2}
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Sneha Gupta"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-email">Email</Label>
                    <Input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="sneha@example.com"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-ref">Booking Reference (Optional)</Label>
                  <Input
                    id="contact-ref"
                    maxLength={40}
                    value={bookingRef}
                    onChange={(e) => setBookingRef(e.target.value)}
                    placeholder="RNT-A1B2C3"
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-msg">Message</Label>
                  <textarea
                    id="contact-msg"
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can our team assist you?"
                    className="w-full rounded-lg border border-border bg-background p-3 text-sm"
                  />
                </div>
                <Button type="submit" disabled={submitting} className="w-full h-11 font-bold gap-2">
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  {submitting ? "Submitting Request..." : "Submit Support Request"}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
