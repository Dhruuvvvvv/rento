"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
} from "react";
import { User } from "@/lib/types";

interface AuthContextType {
  user: User | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  loginWithServer: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; user?: User }>;
  registerWithServer: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: "RENTER" | "OWNER";
    city?: string;
  }) => Promise<{ ok: boolean; error?: string; user?: User }>;
  updateProfile: (
    updates: Partial<User> & {
      city?: string;
      bio?: string;
      upiId?: string;
      govIdType?: string;
      govIdLast4?: string;
      emailNotifications?: boolean;
      smsNotifications?: boolean;
      currentPassword?: string;
      newPassword?: string;
      requestVerification?: boolean;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!mounted) return;
        if (data?.user) {
          setUser(data.user);
        } else {
          setUser(null);
        }
      })
      .catch(() => {
        if (mounted) setUser(null);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setUser(data?.user ?? null);
      }
    } catch {
      // Keep current state on transient network error
    }
  }, []);

  const loginWithServer = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; error?: string; user?: User }> => {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || "Invalid email or password" };
        }
        setUser(data.user);
        return { ok: true, user: data.user };
      } catch {
        return {
          ok: false,
          error: "Unable to sign in right now. Please try again.",
        };
      }
    },
    []
  );

  const registerWithServer = useCallback(
    async (payload: {
      name: string;
      email: string;
      phone: string;
      password: string;
      role: "RENTER" | "OWNER";
      city?: string;
    }): Promise<{ ok: boolean; error?: string; user?: User }> => {
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || "Registration failed" };
        }
        setUser(data.user);
        return { ok: true, user: data.user };
      } catch {
        return { ok: false, error: "Network error during registration" };
      }
    },
    []
  );

  const updateProfile = useCallback(
    async (
      updates: Partial<User> & {
        city?: string;
        bio?: string;
        upiId?: string;
        govIdType?: string;
        govIdLast4?: string;
        emailNotifications?: boolean;
        smsNotifications?: boolean;
        currentPassword?: string;
        newPassword?: string;
        requestVerification?: boolean;
      }
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch("/api/auth/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(updates),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, error: data.error || "Failed to update profile." };
        }
        if (data?.user) {
          setUser(data.user);
        }
        return { ok: true };
      } catch {
        return { ok: false, error: "Network error while updating profile." };
      }
    },
    []
  );

  const logout = useCallback(() => {
    setUser(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("rento_user");
    }
    fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => {});
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoggedIn: !!user,
      isLoading,
      loginWithServer,
      registerWithServer,
      updateProfile,
      logout,
      refreshUser,
    }),
    [
      user,
      isLoading,
      loginWithServer,
      registerWithServer,
      updateProfile,
      logout,
      refreshUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
