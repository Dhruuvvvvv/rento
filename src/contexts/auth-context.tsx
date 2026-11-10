"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { User } from "@/lib/types";
import { mockUsers } from "@/lib/mock-data";

interface AuthContextType {
  user: User | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => boolean;
  loginWithServer: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; user?: User }>;
  register: (
    name: string,
    email: string,
    phone: string,
    role: "RENTER" | "OWNER",
    password?: string,
    city?: string
  ) => boolean;
  registerWithServer: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: "RENTER" | "OWNER";
    city?: string;
  }) => Promise<{ ok: boolean; error?: string; user?: User }>;
  updateProfile: (updates: Partial<User> & { city?: string; bio?: string }) => Promise<boolean>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const stored = typeof window !== "undefined" ? localStorage.getItem("rento_user") : null;
    if (stored) {
      try {
        setUser(JSON.parse(stored));
      } catch {
        localStorage.removeItem("rento_user");
      }
    }

    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!mounted) return;
        if (data?.user) {
          setUser(data.user);
          localStorage.setItem("rento_user", JSON.stringify(data.user));
        }
      })
      .catch(() => {})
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
        if (data?.user) {
          setUser(data.user);
          localStorage.setItem("rento_user", JSON.stringify(data.user));
        }
      }
    } catch {
      // Ignore network error during refresh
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
        localStorage.setItem("rento_user", JSON.stringify(data.user));
        return { ok: true, user: data.user };
      } catch {
        const found = mockUsers.find(
          (u) => u.email.toLowerCase() === email.toLowerCase()
        );
        if (found) {
          setUser(found);
          localStorage.setItem("rento_user", JSON.stringify(found));
          return { ok: true, user: found };
        }
        return { ok: false, error: "Unable to sign in right now." };
      }
    },
    []
  );

  const login = useCallback((email: string, password: string): boolean => {
    const found = mockUsers.find(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    );
    const optimisticUser: User = found || {
      id: "user-1",
      name: email.split("@")[0],
      email,
      role: email.includes("admin") ? "ADMIN" : "RENTER",
      rating: 4.8,
      totalReviews: 12,
      verificationStatus: "VERIFIED",
      emailVerified: true,
      city: "Patiala",
      createdAt: new Date().toISOString(),
    };
    setUser(optimisticUser);
    if (typeof window !== "undefined") {
      localStorage.setItem("rento_user", JSON.stringify(optimisticUser));
    }

    // Sync session cookie with backend asynchronously
    fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password: password || "password123" }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          localStorage.setItem("rento_user", JSON.stringify(data.user));
        }
      })
      .catch(() => {});

    return true;
  }, []);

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
        localStorage.setItem("rento_user", JSON.stringify(data.user));
        return { ok: true, user: data.user };
      } catch {
        return { ok: false, error: "Network error during registration" };
      }
    },
    []
  );

  const register = useCallback(
    (
      name: string,
      email: string,
      phone: string,
      role: "RENTER" | "OWNER",
      password = "password123",
      city = "Patiala"
    ): boolean => {
      const newUser: User = {
        id: `user-${Date.now()}`,
        name,
        email,
        phone,
        role,
        city,
        rating: 0,
        totalReviews: 0,
        verificationStatus: "UNVERIFIED",
        emailVerified: false,
        createdAt: new Date().toISOString(),
      };
      setUser(newUser);
      if (typeof window !== "undefined") {
        localStorage.setItem("rento_user", JSON.stringify(newUser));
      }

      fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, email, phone, password, role, city }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.user) {
            setUser(data.user);
            localStorage.setItem("rento_user", JSON.stringify(data.user));
          }
        })
        .catch(() => {});

      return true;
    },
    []
  );

  const updateProfile = useCallback(
    async (updates: Partial<User> & { city?: string; bio?: string }): Promise<boolean> => {
      setUser((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...updates };
        if (typeof window !== "undefined") {
          localStorage.setItem("rento_user", JSON.stringify(next));
        }
        return next;
      });

      try {
        const res = await fetch("/api/auth/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(updates),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.user) {
            setUser(data.user);
            localStorage.setItem("rento_user", JSON.stringify(data.user));
          }
        }
        return true;
      } catch {
        return true;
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

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn: !!user,
        isLoading,
        login,
        loginWithServer,
        register,
        registerWithServer,
        updateProfile,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
