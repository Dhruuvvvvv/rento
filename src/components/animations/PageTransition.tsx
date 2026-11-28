"use client";

import { motion, useReducedMotion } from "framer-motion";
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
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      key={transitionKey}
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
