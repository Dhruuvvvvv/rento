"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface CardTiltProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  liftPx?: number;
}

/**
 * Pure GPU-composited CSS 3D perspective card tilt + cursor parallax variables.
 * Uses rAF without React state updates to guarantee 0 re-renders on pointer move,
 * caches media queries on mount, and cleans up pending animation frames on unmount.
 */
export function CardTilt({
  children,
  className = "",
  maxTilt = 4.5,
  liftPx = 3,
}: CardTiltProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const canTiltRef = useRef(false);

  useEffect(() => {
    const mqHover = window.matchMedia("(hover: hover) and (pointer: fine)");
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      canTiltRef.current = mqHover.matches && !mqReduced.matches;
    };
    update();
    mqHover.addEventListener("change", update);
    mqReduced.addEventListener("change", update);
    return () => {
      mqHover.removeEventListener("change", update);
      mqReduced.removeEventListener("change", update);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canTiltRef.current) return;
    const el = cardRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (!cardRef.current) return;
      const rotX = (-ny * maxTilt * 2).toFixed(2);
      const rotY = (nx * maxTilt * 2).toFixed(2);
      const px = (-nx * 9).toFixed(2);
      const py = (-ny * 9).toFixed(2);
      const gx = ((nx + 0.5) * 100).toFixed(1);
      const gy = ((ny + 0.5) * 100).toFixed(1);

      cardRef.current.style.transform = `perspective(960px) translate3d(0, -${liftPx}px, 0) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
      cardRef.current.style.setProperty("--parallax-x", `${px}px`);
      cardRef.current.style.setProperty("--parallax-y", `${py}px`);
      cardRef.current.style.setProperty("--glare-x", `${gx}%`);
      cardRef.current.style.setProperty("--glare-y", `${gy}%`);
      cardRef.current.style.setProperty("--glare-opacity", "1");
    });
  };

  const handlePointerLeave = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const el = cardRef.current;
    if (!el) return;
    el.style.transform =
      "perspective(960px) translate3d(0, 0px, 0) rotateX(0deg) rotateY(0deg)";
    el.style.setProperty("--parallax-x", "0px");
    el.style.setProperty("--parallax-y", "0px");
    el.style.setProperty("--glare-opacity", "0");
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        transition:
          "transform 260ms var(--ease-out), box-shadow 260ms var(--ease-out)",
        transformStyle: "preserve-3d",
      }}
      className={`card-tilt-surface ${className}`}
    >
      {children}
    </div>
  );
}
