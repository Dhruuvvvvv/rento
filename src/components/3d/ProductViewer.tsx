"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  Box,
  Image as ImageIcon,
  Maximize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Play,
  Pause,
} from "lucide-react";
import { SceneCanvas } from "./SceneCanvas";
import { ProductLighting } from "./ProductLighting";
import { ProductModel } from "./ProductModel";
import type { ModelAssetConfig } from "@/lib/model-registry";

interface CameraRigControllerProps {
  defaultCameraPos: [number, number, number];
  zoomTargetRef: React.MutableRefObject<number | null>;
  resetSignal: number;
  autoRotate: boolean;
}

function CameraRigController({
  defaultCameraPos,
  zoomTargetRef,
  resetSignal,
  autoRotate,
}: CameraRigControllerProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    if (resetSignal === 0) return;
    camera.position.set(...defaultCameraPos);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
    zoomTargetRef.current = null;
    invalidate();
  }, [resetSignal, camera, defaultCameraPos, zoomTargetRef, invalidate]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const targetDist = zoomTargetRef.current;
    if (targetDist !== null && controlsRef.current) {
      const currentOffset = camera.position
        .clone()
        .sub(controlsRef.current.target);
      const currentDist = currentOffset.length();
      const nextDist = THREE.MathUtils.damp(currentDist, targetDist, 8, delta);
      if (Math.abs(nextDist - targetDist) < 0.015) {
        currentOffset.setLength(targetDist);
        zoomTargetRef.current = null;
      } else {
        currentOffset.setLength(nextDist);
      }
      camera.position.copy(controlsRef.current.target).add(currentOffset);
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      enablePan={false}
      minDistance={2.2}
      maxDistance={5.8}
      minPolarAngle={Math.PI * 0.14}
      maxPolarAngle={Math.PI * 0.68}
      autoRotate={autoRotate}
      autoRotateSpeed={0.9}
      regress
    />
  );
}

interface ProductViewerProps {
  title: string;
  images: string[];
  activeImage: string;
  onSelectImage: (img: string) => void;
  onOpenLightbox: () => void;
  modelConfig: ModelAssetConfig | null;
}

export function ProductViewer({
  title,
  images,
  activeImage,
  onSelectImage,
  onOpenLightbox,
  modelConfig,
}: ProductViewerProps) {
  const modelUrl = modelConfig?.url ?? null;
  const [mode, setMode] = useState<"3d" | "photos">(
    modelConfig ? "3d" : "photos"
  );
  const [autoRotate, setAutoRotate] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const zoomTargetRef = useRef<number | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setMode(modelUrl ? "3d" : "photos");
      setResetSignal((n) => n + 1);
    }, 0);
    return () => window.clearTimeout(t);
  }, [modelUrl]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = window.setTimeout(() => setAutoRotate(false), 0);
      return () => window.clearTimeout(t);
    }
  }, []);

  const handleZoom = (deltaFactor: number) => {
    const baseDist =
      zoomTargetRef.current ??
      Math.hypot(...(modelConfig?.cameraPosition ?? [0, 0.25, 3.8]));
    zoomTargetRef.current = THREE.MathUtils.clamp(
      baseDist * deltaFactor,
      2.3,
      5.6
    );
  };

  const photoFallback = (
    <div className="relative w-full h-full">
      <img
        src={activeImage || images[0]}
        alt={title}
        className="w-full h-full object-cover transition-opacity duration-200"
      />
      <button
        type="button"
        onClick={onOpenLightbox}
        className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-foreground/82 backdrop-blur-md text-white text-xs font-semibold hover:bg-foreground transition-colors cursor-pointer"
      >
        <Maximize2 className="w-3.5 h-3.5" />
        Inspect Full Resolution
      </button>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Main Viewer Stage */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#EFECE5] border border-border group">
        {/* Top Mode Switcher Pill (only shown when a 3D model exists for this listing) */}
        {modelConfig && (
          <div className="absolute top-3 left-3 z-20 inline-flex items-center rounded-xl bg-card/94 backdrop-blur-md border border-border p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setMode("3d")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === "3d"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              3D Studio
            </button>
            <button
              type="button"
              onClick={() => setMode("photos")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === "photos"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Photos ({images.length})
            </button>
          </div>
        )}

        {mode === "3d" && modelConfig ? (
          <div
            className="relative w-full h-full touch-none"
            style={{
              background:
                "radial-gradient(circle at 50% 42%, #FCFBF8 0%, #EFECE4 64%, #E3DFD4 100%)",
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-55"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(17, 22, 21, 0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(17, 22, 21, 0.035) 1px, transparent 1px)",
                backgroundSize: "24px 24px",
              }}
            />
            <SceneCanvas
              cameraPosition={modelConfig.cameraPosition}
              fov={38}
              frameloop="always"
              loaderLabel="Loading 3D Unit"
              ariaLabel={`${title} interactive 3D studio viewer`}
              fallback={photoFallback}
            >
              <ProductLighting
                shadowY={-0.78}
                shadowOpacity={0.36}
                shadowScale={5.2}
              />
              <ProductModel
                url={modelConfig.url}
                scale={modelConfig.scale * 0.84}
                position={[0, 0.08, 0]}
                rotation={modelConfig.defaultRotation}
              />
              <CameraRigController
                defaultCameraPos={modelConfig.cameraPosition}
                zoomTargetRef={zoomTargetRef}
                resetSignal={resetSignal}
                autoRotate={autoRotate}
              />
            </SceneCanvas>

            {/* Bottom-Right Interactive Camera Controls */}
            <div className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1 rounded-xl bg-card/94 backdrop-blur-md border border-border p-1 shadow-xs">
              <button
                type="button"
                onClick={() => handleZoom(0.84)}
                aria-label="Zoom in 3D model"
                title="Zoom In"
                className="p-1.5 rounded-lg text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleZoom(1.18)}
                aria-label="Zoom out 3D model"
                title="Zoom Out"
                className="p-1.5 rounded-lg text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                aria-label={autoRotate ? "Pause rotation" : "Resume rotation"}
                title={autoRotate ? "Pause Auto-Rotate" : "Resume Auto-Rotate"}
                className="p-1.5 rounded-lg text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                {autoRotate ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setResetSignal((n) => n + 1)}
                aria-label="Reset 3D camera view"
                title="Reset Camera"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-mono font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            </div>
          </div>
        ) : (
          photoFallback
        )}
      </div>

      {/* Thumbnail Strip (always available; clicking a photo switches cleanly to Photos view) */}
      {(images.length > 1 || modelConfig) && (
        <div className="flex items-center gap-3 overflow-x-auto pb-1">
          {modelConfig && (
            <button
              type="button"
              onClick={() => setMode("3d")}
              className={`relative h-[4.5rem] px-3.5 rounded-xl border-2 shrink-0 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer bg-[#EFECE5] ${
                mode === "3d"
                  ? "border-primary ring-2 ring-primary/20 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              <Box className="w-4 h-4" />
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                3D View
              </span>
            </button>
          )}
          {images.map((img, idx) => {
            const isSelected = mode === "photos" && activeImage === img;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  onSelectImage(img);
                  setMode("photos");
                }}
                className={`relative w-24 h-[4.5rem] rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                  isSelected
                    ? "border-primary ring-2 ring-primary/20"
                    : "border-border opacity-75 hover:opacity-100"
                }`}
              >
                <img
                  src={img}
                  alt={`${title} view ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
