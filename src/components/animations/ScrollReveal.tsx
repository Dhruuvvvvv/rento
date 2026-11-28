"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  staggerSelector?: string;
}

export function ScrollReveal({
  children,
  className = "",
  delay = 0,
  y = 18,
  staggerSelector,
}: ScrollRevealProps) {
  const scopeRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = scopeRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (staggerSelector) {
          const items = el.querySelectorAll(staggerSelector);
          if (items.length === 0) return;
          gsap.fromTo(
            items,
            { opacity: 0, y },
            {
              opacity: 1,
              y: 0,
              duration: 0.52,
              stagger: 0.055,
              delay,
              ease: "power3.out",
              clearProps: "transform",
              scrollTrigger: {
                trigger: el,
                start: "clamp(top 88%)",
                once: true,
              },
            }
          );
        } else {
          gsap.fromTo(
            el,
            { opacity: 0, y },
            {
              opacity: 1,
              y: 0,
              duration: 0.55,
              delay,
              ease: "power3.out",
              clearProps: "transform",
              scrollTrigger: {
                trigger: el,
                start: "clamp(top 88%)",
                once: true,
              },
            }
          );
        }
      });

      return () => mm.revert();
    },
    { scope: scopeRef }
  );

  return (
    <div ref={scopeRef} className={className}>
      {children}
    </div>
  );
}
