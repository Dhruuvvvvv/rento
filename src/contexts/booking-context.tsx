"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
} from "react";
import { Booking } from "@/lib/types";
import { useAuth } from "@/contexts/auth-context";

interface BookingContextType {
  bookings: Booking[];
  isLoading: boolean;
  addBooking: (booking: Booking) => void;
  cancelBooking: (
    id: string,
    reason?: string
  ) => Promise<{ ok: boolean; refundAmount?: number; error?: string }>;
  updateBookingStatus: (
    id: string,
    action: "APPROVE" | "REJECT" | "START_ACTIVE" | "COMPLETE" | "CANCEL",
    reason?: string
  ) => Promise<boolean>;
  getBooking: (id: string) => Booking | undefined;
  refreshBookings: () => Promise<void>;
}

const BookingContext = createContext<BookingContextType | undefined>(undefined);

export function BookingProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const refreshBookings = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/bookings", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setBookings(Array.isArray(data?.bookings) ? data.bookings : []);
      }
    } catch {
      // Keep current bookings on transient network error
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (!user?.id) {
      Promise.resolve().then(() => {
        if (active) setBookings([]);
      });
      return () => {
        active = false;
      };
    }

    fetch("/api/bookings", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.bookings)) {
          setBookings(data.bookings);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user?.id]);

  const addBooking = useCallback((booking: Booking) => {
    setBookings((prev) => {
      const filtered = prev.filter((b) => b.id !== booking.id);
      return [booking, ...filtered];
    });
  }, []);

  const updateBookingStatus = useCallback(
    async (
      id: string,
      action: "APPROVE" | "REJECT" | "START_ACTIVE" | "COMPLETE" | "CANCEL",
      reason?: string
    ): Promise<boolean> => {
      try {
        const res = await fetch(`/api/bookings/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ action, reason }),
        });
        if (res.ok) {
          await refreshBookings();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    },
    [refreshBookings]
  );

  const cancelBooking = useCallback(
    async (
      id: string,
      reason?: string
    ): Promise<{ ok: boolean; refundAmount?: number; error?: string }> => {
      try {
        const res = await fetch(`/api/bookings/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ action: "CANCEL", reason }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          await refreshBookings();
          return { ok: true, refundAmount: data.refund?.amount ?? data.refundAmount };
        }
        return { ok: false, error: data.error || "Unable to cancel booking." };
      } catch {
        return { ok: false, error: "Network error while cancelling booking." };
      }
    },
    [refreshBookings]
  );

  const getBooking = useCallback(
    (id: string) => bookings.find((b) => b.id === id || b.bookingCode === id),
    [bookings]
  );

  const value = useMemo(
    () => ({
      bookings,
      isLoading,
      addBooking,
      cancelBooking,
      updateBookingStatus,
      getBooking,
      refreshBookings,
    }),
    [
      bookings,
      isLoading,
      addBooking,
      cancelBooking,
      updateBookingStatus,
      getBooking,
      refreshBookings,
    ]
  );

  return (
    <BookingContext.Provider value={value}>{children}</BookingContext.Provider>
  );
}

export function useBookings() {
  const context = useContext(BookingContext);
  if (!context) {
    throw new Error("useBookings must be used within a BookingProvider");
  }
  return context;
}
