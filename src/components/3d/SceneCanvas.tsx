"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { CanvasErrorBoundary, ModelLoader, detectWebGLSupport } from "./ModelLoader";

interface SceneCanvasProps {
  children: ReactNode;
  fallback: ReactNode;
  cameraPosition?: [number, number, number];
  fov?: number;
  className?: string;
  frameloop?: "always" | "demand";
  loaderLabel?: string;
  ariaLabel?: string;
}

export function SceneCanvas({
  children,
  fallback,
  cameraPosition = [0, 0.25, 3.85],
  fov = 38,
  className = "",
  frameloop = "always",
  loaderLabel,
  ariaLabel = "Interactive 3D product view",
}: SceneCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [webglOk, setWebglOk] = useState(true);
  const [inView, setInView] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [dpr, setDpr] = useState<[number, number]>([1, 2]);

  useEffect(() => {
    const mqMobile = window.matchMedia("(max-width: 767px)");
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    const syncMedia = () => {
      const mobile = mqMobile.matches;
      setIsMobile(mobile);
      setReducedMotion(mqReduced.matches);
      setDpr(mobile ? [1, 1.35] : [1, 2]);
    };

    const rafId = window.requestAnimationFrame(() => {
      setMounted(true);
      setWebglOk(detectWebGLSupport());
      syncMedia();
    });

    mqMobile.addEventListener("change", syncMedia);
    mqReduced.addEventListener("change", syncMedia);

    const el = containerRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        ([entry]) => {
          setInView(entry.isIntersecting);
        },
        { rootMargin: "120px", threshold: 0.02 }
      );
      observer.observe(el);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      mqMobile.removeEventListener("change", syncMedia);
      mqReduced.removeEventListener("change", syncMedia);
      observer?.disconnect();
    };
  }, []);

  const activeLoop: "always" | "demand" | "never" = !inView
    ? "never"
    : reducedMotion
    ? "demand"
    : frameloop;

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      className={`relative w-full h-full select-none ${className}`}
    >
      {!mounted || !webglOk ? (
        fallback
      ) : (
        <CanvasErrorBoundary fallback={fallback} onError={() => setWebglOk(false)}>
          <ModelLoader label={loaderLabel} />
          <Canvas
            dpr={dpr}
            frameloop={activeLoop}
            camera={{ position: cameraPosition, fov, near: 0.1, far: 40 }}
            gl={{
              antialias: !isMobile,
              alpha: true,
              powerPreference: isMobile ? "default" : "high-performance",
            }}
            style={{ width: "100%", height: "100%", display: "block" }}
          >
            <PerformanceMonitor
              onDecline={() => setDpr([1, 1])}
              onIncline={() => setDpr(isMobile ? [1, 1.35] : [1, 2])}
              flipflops={2}
              onFallback={() => setDpr([1, 1])}
            />
            <Suspense fallback={null}>{children}</Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      )}
    </div>
  );
}
