"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import Link from "next/link";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { Rotate3d, Image as ImageIcon } from "lucide-react";
import { SceneCanvas } from "./SceneCanvas";
import { ProductLighting } from "./ProductLighting";
import { ProductModel } from "./ProductModel";
import { HERO_CAMERA_MODEL } from "@/lib/model-registry";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
  useGLTF.preload(HERO_CAMERA_MODEL.url);
}

interface HeroRigProps {
  pointerRef: MutableRefObject<{ x: number; y: number }>;
  scrollProgressRef: MutableRefObject<number>;
  dragYawRef: MutableRefObject<number>;
  isDraggingRef: MutableRefObject<boolean>;
  reducedMotion: boolean;
}

function HeroCameraScene({
  pointerRef,
  scrollProgressRef,
  dragYawRef,
  isDraggingRef,
  reducedMotion,
}: HeroRigProps) {
  const groupRef = useRef<THREE.Group>(null);
  const autoYawRef = useRef(0);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const p = pointerRef.current;
    const scrollP = scrollProgressRef.current;

    if (!reducedMotion && !isDraggingRef.current) {
      autoYawRef.current += delta * 0.22;
    }

    // Scroll-linked + pointer-responsive studio camera movement
    const targetCamX = p.x * 0.28 + scrollP * 0.24;
    const targetCamY = 0.26 - p.y * 0.16 + scrollP * 0.36;
    const targetCamZ = 4.18 - scrollP * 0.36;

    const cam = state.camera;
    cam.position.set(
      THREE.MathUtils.damp(cam.position.x, targetCamX, 4.2, delta),
      THREE.MathUtils.damp(cam.position.y, targetCamY, 4.2, delta),
      THREE.MathUtils.damp(cam.position.z, targetCamZ, 4.2, delta)
    );
    cam.lookAt(0, 0.04, 0);

    const g = groupRef.current;
    if (!g) return;

    const floatY = reducedMotion ? 0 : Math.sin(t * 1.35) * 0.045;
    const idleOscillation = reducedMotion
      ? 0
      : Math.sin(autoYawRef.current) * 0.28 + autoYawRef.current * 0.06;

    const targetRotX =
      HERO_CAMERA_MODEL.defaultRotation[0] - p.y * 0.16 + scrollP * 0.18;
    const targetRotY =
      HERO_CAMERA_MODEL.defaultRotation[1] +
      idleOscillation +
      dragYawRef.current +
      p.x * 0.28 -
      scrollP * 0.62;
    const targetRotZ =
      HERO_CAMERA_MODEL.defaultRotation[2] -
      p.x * 0.04 +
      Math.sin(t * 0.8) * (reducedMotion ? 0 : 0.015);

    g.position.y = THREE.MathUtils.damp(g.position.y, floatY + 0.13, 5, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, targetRotX, 5, delta);
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, targetRotY, 5.5, delta);
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, targetRotZ, 5, delta);
  });

  return (
    <>
      <ProductLighting
        shadowY={-0.72}
        shadowOpacity={0.35}
        shadowScale={4.8}
        staticShadows={reducedMotion}
        environmentIntensity={0.92}
      />
      <group ref={groupRef}>
        <ProductModel url={HERO_CAMERA_MODEL.url} scale={0.82} />
      </group>
    </>
  );
}

export function HeroCameraStaticFallback() {
  return (
    <div className="relative aspect-[16/11] rounded-xl overflow-hidden bg-muted mb-4 border border-border/60">
      <img
        src="https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=900"
        alt="Sony Alpha A7 III Full Frame Camera Kit"
        className="w-full h-full object-cover"
      />
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between bg-foreground/85 backdrop-blur-md text-white px-3.5 py-2 rounded-lg text-xs">
        <span className="font-medium truncate">
          Sony Alpha A7 III + 28-70mm OSS Lens
        </span>
        <span className="font-mono font-bold text-[#2DD4BF] shrink-0 ml-2 tabular-nums">
          ₹1,500/day
        </span>
      </div>
    </div>
  );
}

export function HeroCameraShowcase() {
  const stageRef = useRef<HTMLDivElement>(null);

  const pointerRef = useRef({ x: 0, y: 0 });
  const scrollProgressRef = useRef(0);
  const dragYawRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastClientXRef = useRef(0);

  const [showPhoto, setShowPhoto] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(mq.matches);
    const syncTimer = window.setTimeout(onChange, 0);
    mq.addEventListener("change", onChange);
    return () => {
      window.clearTimeout(syncTimer);
      mq.removeEventListener("change", onChange);
    };
  }, []);

  useGSAP(
    () => {
      const el = stageRef.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        ScrollTrigger.create({
          trigger: el,
          start: "clamp(top 85%)",
          end: "bottom top",
          scrub: 0.5,
          onUpdate: (self) => {
            scrollProgressRef.current = self.progress;
          },
        });
      });

      return () => mm.revert();
    },
    { scope: stageRef }
  );

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerRef.current = { x: nx, y: ny };

    if (isDraggingRef.current) {
      const dx = e.clientX - lastClientXRef.current;
      lastClientXRef.current = e.clientX;
      dragYawRef.current += dx * 0.011;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    lastClientXRef.current = e.clientX;
  };

  const handlePointerUpOrLeave = () => {
    isDraggingRef.current = false;
    pointerRef.current = { x: 0, y: 0 };
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUpOrLeave}
      onPointerLeave={handlePointerUpOrLeave}
      className="relative aspect-[16/11] rounded-xl overflow-hidden mb-4 border border-border/80 select-none touch-pan-y cursor-grab active:cursor-grabbing"
      style={{
        background:
          "radial-gradient(circle at 50% 42%, #FCFBF8 0%, #EFECE4 62%, #E3DFD4 100%)",
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(17, 22, 21, 0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(17, 22, 21, 0.035) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      {showPhoto ? (
        <img
          src="https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=900"
          alt="Sony Alpha A7 III Full Frame Camera Kit"
          className="w-full h-full object-cover"
        />
      ) : (
        <SceneCanvas
          cameraPosition={[0, 0.26, 4.18]}
          fov={35}
          frameloop="always"
          loaderLabel="Loading Studio Camera"
          ariaLabel="Interactive 3D Sony Alpha A7 III Full-Frame Camera Showcase"
          fallback={
            <img
              src="https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=900"
              alt="Sony Alpha A7 III Full Frame Camera Kit"
              className="w-full h-full object-cover"
            />
          }
        >
          <HeroCameraScene
            pointerRef={pointerRef}
            scrollProgressRef={scrollProgressRef}
            dragYawRef={dragYawRef}
            isDraggingRef={isDraggingRef}
            reducedMotion={reducedMotion}
          />
        </SceneCanvas>
      )}

      {/* Quiet Icon-Only View Toggle */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setShowPhoto((prev) => !prev);
        }}
        title={showPhoto ? "Switch to 3D interactive model" : "Switch to studio photograph"}
        aria-label={showPhoto ? "Switch to 3D interactive model" : "Switch to studio photograph"}
        className="absolute top-2.5 right-2.5 z-20 p-1.5 rounded-lg bg-card/88 backdrop-blur-md border border-border/80 text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors cursor-pointer"
      >
        {showPhoto ? (
          <Rotate3d className="w-3.5 h-3.5" />
        ) : (
          <ImageIcon className="w-3.5 h-3.5" />
        )}
      </button>

      {/* Bottom Product Title & Daily Rate Bar */}
      <Link
        href="/listing/listing-1"
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between bg-foreground/88 hover:bg-foreground backdrop-blur-md text-white px-3.5 py-2 rounded-lg text-xs transition-colors"
      >
        <span className="font-medium truncate">
          Sony Alpha A7 III + 28-70mm OSS Lens
        </span>
        <span className="font-mono font-bold text-[#2DD4BF] shrink-0 ml-2 tabular-nums">
          ₹1,500/day
        </span>
      </Link>
    </div>
  );
}
