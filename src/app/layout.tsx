import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { StudioLoadingScreen } from "@/components/3d/StudioLoadingScreen";
import { AuthProvider } from "@/contexts/auth-context";
import { BookingProvider } from "@/contexts/booking-context";
import { ToastProvider } from "@/components/ui/toast";

const bricolage = localFont({
  src: "./fonts/BricolageGrotesque-Variable.woff2",
  variable: "--font-bricolage",
  weight: "200 800",
  display: "swap",
});

const publicSans = localFont({
  src: "./fonts/PublicSans-Variable.woff2",
  variable: "--font-public-sans",
  weight: "100 900",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-Regular.woff2",
  variable: "--font-jetbrains-mono",
  display: "swap",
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
