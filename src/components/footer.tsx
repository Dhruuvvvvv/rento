import Link from "next/link";
import { Package, ShieldCheck, Lock, IndianRupee, MapPin } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-[#111615] text-[#F4F3EF] border-t border-[#27312F] mt-auto">
      {/* Trust & Escrow Strip */}
      <div className="border-b border-[#232C2A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#0B4F4A] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-[#2DD4BF]" />
              </div>
              <div>
                <p className="font-semibold text-white">100% KYC-Verified Community</p>
                <p className="text-[#9BA5A2]">Government ID & phone verification on owners & renters</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#0B4F4A] flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4 text-[#2DD4BF]" />
              </div>
              <div>
                <p className="font-semibold text-white">Razorpay Escrow Protection</p>
                <p className="text-[#9BA5A2]">Payouts released after handover; deposits held safely</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#0B4F4A] flex items-center justify-center shrink-0">
                <IndianRupee className="w-4 h-4 text-[#2DD4BF]" />
              </div>
              <div>
                <p className="font-semibold text-white">Zero Hidden Charges</p>
                <p className="text-[#9BA5A2]">Itemized daily rates, multi-day discounts & instant receipts</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Column 1: Brand */}
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="w-9 h-9 bg-[#0B4F4A] rounded-lg flex items-center justify-center">
                <Package className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-extrabold font-display tracking-tight text-white">
                Rento
              </span>
            </Link>
            <p className="text-sm text-[#9BA5A2] max-w-sm leading-relaxed">
              India&apos;s peer-to-peer equipment rental marketplace. Access cinema cameras,
              power tools, studio audio, and outdoor expedition gear from verified neighbors
              across Punjab, Chandigarh, and Delhi NCR.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[#9BA5A2]">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1A2120] border border-[#27312F]">
                <MapPin className="w-3 h-3 text-[#2DD4BF]" /> Patiala
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1A2120] border border-[#27312F]">
                <MapPin className="w-3 h-3 text-[#2DD4BF]" /> Chandigarh
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1A2120] border border-[#27312F]">
                <MapPin className="w-3 h-3 text-[#2DD4BF]" /> Mohali
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1A2120] border border-[#27312F]">
                <MapPin className="w-3 h-3 text-[#2DD4BF]" /> Delhi NCR
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1A2120] border border-[#27312F]">
                <MapPin className="w-3 h-3 text-[#2DD4BF]" /> Amritsar
              </span>
            </div>
          </div>

          {/* Column 2: Marketplace */}
          <div>
            <h4 className="font-display font-bold text-sm uppercase tracking-wider text-white mb-4">
              Marketplace
            </h4>
            <ul className="space-y-2.5 text-sm text-[#9BA5A2]">
              <li>
                <Link href="/browse" className="hover:text-white transition-colors">
                  Explore All Gear
                </Link>
              </li>
              <li>
                <Link href="/browse?category=Cameras" className="hover:text-white transition-colors">
                  Cameras & Lenses
                </Link>
              </li>
              <li>
                <Link href="/browse?category=Tools" className="hover:text-white transition-colors">
                  Power Tools
                </Link>
              </li>
              <li>
                <Link href="/browse?category=Electronics" className="hover:text-white transition-colors">
                  Electronics & Drones
                </Link>
              </li>
              <li>
                <Link href="/browse?category=Camping+Gear" className="hover:text-white transition-colors">
                  Camping & Trek Gear
                </Link>
              </li>
              <li>
                <Link href="/wishlist" className="hover:text-white transition-colors">
                  Saved Wishlist
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Owners & Platform */}
          <div>
            <h4 className="font-display font-bold text-sm uppercase tracking-wider text-white mb-4">
              For Owners
            </h4>
            <ul className="space-y-2.5 text-sm text-[#9BA5A2]">
              <li>
                <Link href="/owner/listings/new" className="hover:text-white transition-colors">
                  List Your Equipment
                </Link>
              </li>
              <li>
                <Link href="/owner" className="hover:text-white transition-colors">
                  Owner Studio & Analytics
                </Link>
              </li>
              <li>
                <Link href="/rentals" className="hover:text-white transition-colors">
                  My Rentals & Escrow
                </Link>
              </li>
              <li>
                <Link href="/messages" className="hover:text-white transition-colors">
                  Messages & Handover
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  About Rento
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  Contact Support
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Trust, Help & Legal */}
          <div>
            <h4 className="font-display font-bold text-sm uppercase tracking-wider text-white mb-4">
              Trust & Policies
            </h4>
            <ul className="space-y-2.5 text-sm text-[#9BA5A2]">
              <li>
                <Link href="/help" className="hover:text-white transition-colors">
                  Help Centre
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-white transition-colors">
                  Frequently Asked Questions
                </Link>
              </li>
              <li>
                <Link href="/cancellation-policy" className="hover:text-white transition-colors">
                  Cancellation & Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-white transition-colors">
                  Trust & Moderation Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-[#232C2A] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9BA5A2]">
          <p>© {new Date().getFullYear()} Rento Marketplace Pvt. Ltd. Built for verified local equipment sharing.</p>
          <div className="flex items-center gap-6 font-mono">
            <span>INR (₹)</span>
            <span>ESCROW PROTECTED</span>
            <span>ISO/IEC 27001 READY</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
