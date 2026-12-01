"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { Booking, BookingStatus } from "@/lib/types";
import { useAuth } from "@/contexts/auth-context";

interface BookingContextType {
  bookings: Booking[];
  isLoading: boolean;
  addBooking: (booking: Booking) => void;
  cancelBooking: (id: string, reason?: string) => Promise<{ refundAmount?: number }>;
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
    if (user?.id) {
      refreshBookings();
    } else {
      setBookings([]);
    }
  }, [user?.id, refreshBookings]);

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
      const statusMap: Record<string, BookingStatus> = {
        APPROVE: "APPROVED",
        REJECT: "REJECTED",
        START_ACTIVE: "ACTIVE",
        COMPLETE: "COMPLETED",
        CANCEL: "CANCELLED",
      };
      const nextStatus = statusMap[action] || "CONFIRMED";

      setBookings((prev) =>
        prev.map((b) => (b.id === id ? { ...b, status: nextStatus } : b))
      );

      try {
        const res = await fetch(`/api/bookings/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ action, reason }),
        });
        if (res.ok) {
          await refreshBookings();
        }
        return res.ok;
      } catch {
        return false;
      }
    },
    [refreshBookings]
  );

  const cancelBooking = useCallback(
    async (id: string, reason?: string): Promise<{ refundAmount?: number }> => {
      setBookings((prev) =>
        prev.map((b) =>
          b.id === id
            ? { ...b, status: "CANCELLED" as const, paymentStatus: "REFUNDED" as const }
            : b
        )
      );

      try {
        const res = await fetch(`/api/bookings/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ action: "CANCEL", reason }),
        });
        if (res.ok) {
          const data = await res.json();
          await refreshBookings();
          return { refundAmount: data.refundAmount };
        }
      } catch {
        // Ignore transient network error
      }
      return {};
    },
    [refreshBookings]
  );

  const getBooking = useCallback(
    (id: string) => bookings.find((b) => b.id === id || b.bookingCode === id),
    [bookings]
  );

  return (
    <BookingContext.Provider
      value={{
        bookings,
        isLoading,
        addBooking,
        cancelBooking,
        updateBookingStatus,
        getBooking,
        refreshBookings,
      }}
    >
      {children}
    </BookingContext.Provider>
  );
}

export function useBookings() {
  const context = useContext(BookingContext);
  if (!context) {
    throw new Error("useBookings must be used within a BookingProvider");
  }
  return context;
}
