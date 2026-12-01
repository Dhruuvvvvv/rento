"use client";

import React, { Component, type ReactNode } from "react";
import { useProgress } from "@react-three/drei";

export function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    if (!gl) return false;
    if ("getExtension" in gl) {
      const loseCtx = (gl as WebGLRenderingContext).getExtension("WEBGL_lose_context");
      loseCtx?.loseContext();
    }
    return true;
  } catch {
    return false;
  }
}

interface ErrorBoundaryProps {
  fallback: ReactNode;
  onError?: () => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class CanvasErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface ModelLoaderProps {
  label?: string;
}

export function ModelLoader({ label = "Loading 3D model" }: ModelLoaderProps) {
  const { active, progress } = useProgress();

  if (!active) return null;

  return (
    <div
      role="status"
      aria-label={label}
      className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#F2F0EA]/72 backdrop-blur-[2px] transition-opacity duration-200"
    >
      <div
        className="relative w-14 h-14 flex items-center justify-center mb-2"
        style={{ perspective: "240px" }}
      >
        <div
          className="absolute inset-0 rounded-full border-2 border-primary/25 border-t-primary animate-spin"
          style={{ transform: "rotateX(55deg)" }}
        />
        <div
          className="absolute inset-2 rounded-full border-2 border-secondary/30 border-b-secondary animate-spin"
          style={{ animationDirection: "reverse", animationDuration: "1.1s" }}
        />
        <span className="font-mono text-[10px] font-bold text-foreground tabular-nums">
          {Math.round(progress)}%
        </span>
      </div>
    </div>
  );
}
