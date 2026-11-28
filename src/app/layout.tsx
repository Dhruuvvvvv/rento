import type { Metadata } from "next";
import {
  Bricolage_Grotesque,
  Public_Sans,

} from "next/font/google";
import localFont from "next/font/local";

const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-Regular.woff2",
  variable: "--font-jetbrains-mono",
  display: "swap",
});
import "./globals.css";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { StudioLoadingScreen } from "@/components/3d/StudioLoadingScreen";
import { AuthProvider } from "@/contexts/auth-context";
import { BookingProvider } from "@/contexts/booking-context";
import { ToastProvider } from "@/components/ui/toast";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  weight: ["600", "700", "800"],
});

const publicSans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-public-sans",
  weight: ["400", "500", "600", "700"],
});


export const metadata: Metadata = {
  title: "Rento — Verified Equipment & Gear Rental Marketplace",
  description:
    "Rent cinema cameras, precision power tools, pro audio, and expedition gear from verified owners near you with escrow deposit protection.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${publicSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased min-h-screen flex flex-col bg-background text-foreground">
        <StudioLoadingScreen />
        <ToastProvider>
          <AuthProvider>
            <BookingProvider>
              <Navbar />
              <main className="flex-1">{children}</main>
              <Footer />
            </BookingProvider>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
