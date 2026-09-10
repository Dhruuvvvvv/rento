"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { User } from "@/lib/types";
import { mockUsers } from "@/lib/mock-data";

interface AuthContextType {
  user: User | null;
  isLoggedIn: boolean;
  login: (email: string, password: string) => boolean;
  register: (name: string, email: string, phone: string, role: "RENTER" | "OWNER") => boolean;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    // Auto-login as demo renter for prototype
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("rento_user");
      if (stored) return JSON.parse(stored);
    }
    return null;
  });

  const login = useCallback((email: string, _password: string): boolean => {
    // Demo login: match email against mock users, any password works
    const found = mockUsers.find(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    );
    if (found) {
      setUser(found);
      localStorage.setItem("rento_user", JSON.stringify(found));
      return true;
    }
    // If email not found in mock data, create a demo user
    const demoUser: User = {
      id: "user-demo",
      name: email.split("@")[0],
      email,
      role: "RENTER",
      rating: 0,
      totalReviews: 0,
      verificationStatus: "UNVERIFIED",
      createdAt: new Date().toISOString(),
    };
    setUser(demoUser);
    localStorage.setItem("rento_user", JSON.stringify(demoUser));
    return true;
  }, []);

  const register = useCallback(
    (name: string, email: string, phone: string, role: "RENTER" | "OWNER"): boolean => {
      const newUser: User = {
        id: `user-${Date.now()}`,
        name,
        email,
        phone,
        role,
        rating: 0,
        totalReviews: 0,
        verificationStatus: "UNVERIFIED",
        createdAt: new Date().toISOString(),
      };
      setUser(newUser);
      localStorage.setItem("rento_user", JSON.stringify(newUser));
      return true;
    },
    []
  );

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem("rento_user");
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoggedIn: !!user, login, register, logout }}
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
