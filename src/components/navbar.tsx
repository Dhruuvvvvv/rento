"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getWishlist } from "@/lib/wishlist";
import type { NotificationItem } from "@/lib/types";
import {
  Package,
  Search,
  Heart,
  ShoppingBag,
  Menu,
  X,
  User,
  LogOut,
  Plus,
  LayoutDashboard,
  Bell,
  MessageSquare,
  ShieldAlert,
  CheckCheck,
  ChevronDown,
} from "lucide-react";

function subscribeWishlist(cb: () => void) {
  window.addEventListener("wishlist-change", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("wishlist-change", cb);
    window.removeEventListener("storage", cb);
  };
}

export function Navbar() {
  const pathname = usePathname();
  const { user, isLoggedIn, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const wishlistCount = useSyncExternalStore(
    subscribeWishlist,
    () => getWishlist().length,
    () => 0
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    if (!isLoggedIn) {
      Promise.resolve().then(() => {
        if (active) setNotifications([]);
      });
      return () => {
        active = false;
      };
    }

    fetch("/api/notifications", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.notifications)) {
          setNotifications(data.notifications);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isLoggedIn, user?.id]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNotifOpen(false);
        setAccountMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ markAllRead: true }),
    }).catch(() => {});
  };

  const markSingleRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    fetch(`/api/notifications/${id}/read`, {
      method: "PATCH",
      credentials: "include",
    }).catch(() => {});
  };

  const navLinks = [
    { href: "/browse", label: "Explore Gear", icon: Search },
    { href: "/owner/listings/new", label: "List Equipment", icon: Plus },
    { href: "/rentals", label: "My Rentals", icon: ShoppingBag },
    { href: "/messages", label: "Messages", icon: MessageSquare },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname?.startsWith(href);

  return (
    <header className="sticky top-0 z-50 bg-background/92 backdrop-blur-md border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center shadow-xs group-hover:bg-[#083B37] transition-colors">
              <Package className="w-5 h-5 text-primary-foreground" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-extrabold font-display tracking-tight text-foreground leading-none">
                  Rento
                </span>
                <span className="hidden sm:inline-block text-[10px] font-mono uppercase tracking-widest px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold">
                  2.0
                </span>
              </div>
              <span className="text-[10px] text-muted-foreground tracking-wider uppercase font-mono hidden sm:block">
                Field &amp; Studio Ledger
              </span>
            </div>
          </Link>

          {/* Desktop Center Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1 bg-card/80 p-1 rounded-xl border border-border/80"
          >
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/70"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Right Utilities */}
          <div className="hidden lg:flex items-center gap-2">
            <Link
              href="/wishlist"
              aria-label={`Saved wishlist (${wishlistCount} items)`}
              aria-current={isActive("/wishlist") ? "page" : undefined}
              className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                isActive("/wishlist")
                  ? "border-primary bg-primary/8 text-primary"
                  : "border-border bg-card text-foreground hover:bg-muted/70"
              }`}
            >
              <Heart
                aria-hidden="true"
                className={`w-3.5 h-3.5 ${
                  wishlistCount > 0 ? "fill-[#D95D39] text-[#D95D39]" : ""
                }`}
              />
              <span>Saved</span>
              {wishlistCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-secondary text-secondary-foreground font-mono text-[10px] tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </Link>

            {isLoggedIn && user ? (
              <>
                {/* Notifications Popover */}
                <div className="relative" ref={notifRef}>
                  <button
                    type="button"
                    onClick={() => setNotifOpen((prev) => !prev)}
                    aria-label="Notifications"
                    aria-expanded={notifOpen}
                    aria-haspopup="menu"
                    className="relative p-2 rounded-lg border border-border bg-card text-foreground hover:bg-muted/70 transition-colors cursor-pointer"
                  >
                    <Bell className="w-4 h-4" aria-hidden="true" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-secondary text-white font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-border bg-card shadow-xl overflow-hidden z-50 animate-fade-in origin-top-right"
                    >
                      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/40">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold font-display uppercase tracking-wider text-foreground">
                            Activity Ledger
                          </span>
                          {unreadCount > 0 && (
                            <Badge variant="default" className="text-[10px] px-1.5 py-0">
                              {unreadCount} new
                            </Badge>
                          )}
                        </div>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllRead}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                          >
                            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
                        {notifications.length === 0 ? (
                          <p className="px-4 py-6 text-xs text-muted-foreground text-center">
                            You&apos;re all caught up — no notifications yet.
                          </p>
                        ) : (
                          notifications.map((n) => (
                            <Link
                              key={n.id}
                              href={n.link || "/rentals"}
                              onClick={() => {
                                if (!n.isRead) markSingleRead(n.id);
                                setNotifOpen(false);
                              }}
                              className={`block px-4 py-3 hover:bg-muted/50 transition-colors ${
                                !n.isRead
                                  ? n.type === "BID_NUDGE_INCREASE"
                                    ? "bg-[#D95D39]/10"
                                    : n.type === "BID_ACCEPTED"
                                    ? "bg-[#15803D]/10"
                                    : "bg-primary/5"
                                  : ""
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs font-semibold text-foreground">
                                  {n.title}
                                </p>
                                {!n.isRead && (
                                  <span className="w-2 h-2 rounded-full bg-secondary shrink-0 mt-1" />
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                                {n.body || n.message}
                              </p>
                            </Link>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <Button
                  asChild
                  variant={isActive("/owner") ? "default" : "outline"}
                  size="sm"
                  className="gap-1.5"
                >
                  <Link href="/owner">
                    <LayoutDashboard className="w-3.5 h-3.5" aria-hidden="true" />
                    Owner Studio
                  </Link>
                </Button>

                {user.role === "ADMIN" && (
                  <Button
                    asChild
                    variant={isActive("/admin") ? "secondary" : "outline"}
                    size="sm"
                    className="gap-1.5 border-secondary/40"
                  >
                    <Link href="/admin">
                      <ShieldAlert className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                      Admin
                    </Link>
                  </Button>
                )}

                {/* User Account Dropdown */}
                <div className="relative" ref={accountRef}>
                  <button
                    type="button"
                    aria-label={`Account menu for ${user.name}`}
                    aria-expanded={accountMenuOpen}
                    aria-haspopup="menu"
                    onClick={() => setAccountMenuOpen((prev) => !prev)}
                    className="inline-flex items-center gap-2 pl-2.5 pr-2 py-1.5 rounded-lg border border-border bg-card hover:bg-muted/70 text-xs font-semibold text-foreground transition-colors cursor-pointer"
                  >
                    <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[11px] font-bold">
                      {user.name?.charAt(0).toUpperCase() || "U"}
                    </div>
                    <span className="max-w-[96px] truncate">
                      {user.name?.split(" ")[0]}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
                  </button>

                  {accountMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-64 rounded-xl border border-border bg-card shadow-xl overflow-hidden z-50 animate-fade-in origin-top-right"
                    >
                      <div className="px-4 py-3 border-b border-border bg-muted/40">
                        <p className="text-xs font-bold text-foreground truncate">
                          {user.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {user.email}
                        </p>
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px] py-0 font-mono">
                            {user.role}
                          </Badge>
                          {user.verificationStatus === "VERIFIED" && (
                            <Badge variant="success" className="text-[10px] py-0">
                              KYC Verified
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="p-1.5 space-y-0.5">
                        <Link
                          href="/profile"
                          role="menuitem"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-foreground hover:bg-muted transition-colors"
                        >
                          <User className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
                          Account &amp; KYC Settings
                        </Link>
                        <Link
                          href="/rentals"
                          role="menuitem"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-foreground hover:bg-muted transition-colors"
                        >
                          <ShoppingBag className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
                          Bookings &amp; Escrow Ledger
                        </Link>
                        <Link
                          href="/owner"
                          role="menuitem"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-foreground hover:bg-muted transition-colors"
                        >
                          <LayoutDashboard className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
                          Owner Dashboard
                        </Link>
                        {user.role === "ADMIN" && (
                          <Link
                            href="/admin"
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-foreground hover:bg-muted transition-colors"
                          >
                            <ShieldAlert className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                            Admin Control Room
                          </Link>
                        )}
                      </div>

                      <div className="p-1.5 border-t border-border">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            logout();
                            setAccountMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                          Sign Out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Button asChild variant="ghost" size="sm">
                  <Link href="/login">Login</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/register">Sign Up</Link>
                </Button>
              </div>
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <div className="flex lg:hidden items-center gap-2">
            <Link
              href="/wishlist"
              aria-label={`Wishlist (${wishlistCount} items)`}
              className="relative p-2.5 rounded-lg border border-border bg-card"
            >
              <Heart
                aria-hidden="true"
                className={`w-4 h-4 ${
                  wishlistCount > 0 ? "fill-[#D95D39] text-[#D95D39]" : ""
                }`}
              />
            </Link>
            <button
              type="button"
              aria-label="Toggle Menu"
              aria-expanded={mobileMenuOpen}
              className="p-2.5 rounded-lg border border-border bg-card hover:bg-muted transition-colors cursor-pointer"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden py-4 border-t border-border space-y-2 animate-fade-in">
            <div className="grid grid-cols-1 gap-1">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Button
                    key={item.href}
                    asChild
                    variant="ghost"
                    className="w-full justify-start gap-2.5"
                  >
                    <Link href={item.href} onClick={() => setMobileMenuOpen(false)}>
                      <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                      {item.label}
                    </Link>
                  </Button>
                );
              })}
              <Button asChild variant="ghost" className="w-full justify-start gap-2.5">
                <Link href="/wishlist" onClick={() => setMobileMenuOpen(false)}>
                  <Heart className="w-4 h-4 text-secondary" aria-hidden="true" />
                  Wishlist ({wishlistCount})
                </Link>
              </Button>
              {isLoggedIn && (
                <Button asChild variant="ghost" className="w-full justify-start gap-2.5">
                  <Link href="/owner" onClick={() => setMobileMenuOpen(false)}>
                    <LayoutDashboard className="w-4 h-4 text-primary" aria-hidden="true" />
                    Owner Studio
                  </Link>
                </Button>
              )}
              {isLoggedIn && user?.role === "ADMIN" && (
                <Button asChild variant="ghost" className="w-full justify-start gap-2.5">
                  <Link href="/admin" onClick={() => setMobileMenuOpen(false)}>
                    <ShieldAlert className="w-4 h-4 text-secondary" aria-hidden="true" />
                    Admin Console
                  </Link>
                </Button>
              )}
            </div>

            <div className="pt-3 border-t border-border">
              {isLoggedIn ? (
                <div className="space-y-2">
                  <Button asChild variant="outline" className="w-full justify-start gap-2">
                    <Link href="/profile" onClick={() => setMobileMenuOpen(false)}>
                      <User className="w-4 h-4" aria-hidden="true" />
                      {user?.name} ({user?.role})
                    </Link>
                  </Button>
                  <Button
                    variant="destructive"
                    className="w-full justify-start gap-2"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    Logout
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                      Login
                    </Link>
                  </Button>
                  <Button asChild className="w-full">
                    <Link href="/register" onClick={() => setMobileMenuOpen(false)}>
                      Sign Up
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
