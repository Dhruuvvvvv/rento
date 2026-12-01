"use client";

import type { ReactNode } from "react";

interface PageTransitionProps {
  children: ReactNode;
  transitionKey?: string;
  className?: string;
}

export function PageTransition({
  children,
  transitionKey,
  className = "",
}: PageTransitionProps) {
  return (
    <div
      key={transitionKey}
      className={`animate-fade-in ${className}`.trim()}
    >
      {children}
    </div>
  );
}
