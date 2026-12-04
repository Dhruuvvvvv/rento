"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { detectWebGLSupport } from "./ModelLoader";

/**
 * Full-screen 3D Studio Loading Screen rendered on initial application entry.
 * Animates a precision 3D optical lens barrel + counter-rotating gimbal rings
 * locking into focus while assets warm up, then dissolves and disposes its
 * WebGL context completely so zero GPU overhead remains afterward.
 */
export function StudioLoadingScreen() {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);
  const [progress, setProgress] = useState(0);
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Warm the hero 3D camera asset in parallel
    fetch("/models/camera/studio-camera.glb").catch(() => {});

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReduced) {
      const t1 = window.setTimeout(() => {
        setProgress(100);
        setExiting(true);
      }, 0);
      const t2 = window.setTimeout(() => setVisible(false), 240);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    const durationMs = 1150;
    const startTime = performance.now();

    let rafId = 0;
    let exitTimer = 0;
    const safetyTimer = window.setTimeout(() => {
      setExiting(true);
      exitTimer = window.setTimeout(() => setVisible(false), 280);
    }, durationMs + 400);
    let renderer: THREE.WebGLRenderer | null = null;
    let envTarget: THREE.WebGLRenderTarget | null = null;
    const disposables: { dispose: () => void }[] = [];

    const container = canvasWrapRef.current;
    const canWebGL = Boolean(container) && detectWebGLSupport();

    let cameraGroup: THREE.Group | null = null;
    let lensBarrelGroup: THREE.Group | null = null;
    let outerRing: THREE.Mesh | null = null;
    let innerRing: THREE.Mesh | null = null;
    let copperRing: THREE.Mesh | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;

    if (canWebGL && container) {
      try {
        const size = 220;
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(size, size);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        container.innerHTML = "";
        container.appendChild(renderer.domElement);

        scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        const room = new RoomEnvironment();
        envTarget = pmrem.fromScene(room, 0.04);
        scene.environment = envTarget.texture;
        scene.environmentIntensity = 0.9;
        room.dispose();
        pmrem.dispose();

        camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
        camera.position.set(0, 0.25, 4.3);
        camera.lookAt(0, 0, 0);

        scene.add(new THREE.AmbientLight(0xfaf8f3, 0.45));
        const key = new THREE.DirectionalLight(0xfffdf8, 2.2);
        key.position.set(4, 6, 5);
        scene.add(key);

        const rim = new THREE.DirectionalLight(0xd8ece9, 1.3);
        rim.position.set(-3, 4, -4);
        scene.add(rim);

        const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
          disposables.push(g);
          return g;
        };
        const trackMat = <T extends THREE.Material>(m: T): T => {
          disposables.push(m);
          return m;
        };

        const obsidianMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: "#1A2120",
            metalness: 0.45,
            roughness: 0.36,
          })
        );
        const gripMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: "#111615",
            metalness: 0.12,
            roughness: 0.72,
          })
        );
        const spruceMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: "#0B4F4A",
            metalness: 0.55,
            roughness: 0.28,
          })
        );
        const copperMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: "#D95D39",
            metalness: 0.78,
            roughness: 0.24,
          })
        );
        const metalMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: "#D6D4CC",
            metalness: 0.9,
            roughness: 0.2,
          })
        );
        const glassMat = trackMat(
          new THREE.MeshPhysicalMaterial({
            color: "#0E3835",
            roughness: 0.04,
            metalness: 0.1,
            clearcoat: 1,
            ior: 1.54,
            reflectivity: 1,
            transparent: true,
            opacity: 0.94,
          })
        );

        cameraGroup = new THREE.Group();
        scene.add(cameraGroup);

        // Compact studio camera chassis
        const body = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.08, 0.72, 0.42)),
          obsidianMat
        );
        body.position.z = -0.18;
        cameraGroup.add(body);

        const prism = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.38, 0.18, 0.36)),
          obsidianMat
        );
        prism.position.set(0, 0.43, -0.18);
        cameraGroup.add(prism);

        const shutter = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.075, 0.08, 0.06, 24)),
          copperMat
        );
        shutter.position.set(-0.38, 0.39, -0.12);
        cameraGroup.add(shutter);

        // Telescoping optical lens barrel group (slides into bayonet lock)
        lensBarrelGroup = new THREE.Group();
        cameraGroup.add(lensBarrelGroup);

        const barrel = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.32, 0.34, 0.52, 40)),
          gripMat
        );
        barrel.rotation.x = Math.PI / 2;
        barrel.position.z = 0.24;
        lensBarrelGroup.add(barrel);

        copperRing = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.335, 0.018, 14, 48)),
          copperMat
        );
        copperRing.position.z = 0.04;
        lensBarrelGroup.add(copperRing);

        const frontRim = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.315, 0.016, 14, 48)),
          metalMat
        );
        frontRim.position.z = 0.5;
        lensBarrelGroup.add(frontRim);

        const glass = new THREE.Mesh(
          trackGeo(
            new THREE.SphereGeometry(0.36, 36, 20, 0, Math.PI * 2, 0, 0.65)
          ),
          glassMat
        );
        glass.rotation.x = Math.PI / 2;
        glass.position.z = 0.22;
        lensBarrelGroup.add(glass);

        // Precision 3D Orbital Gimbal Calibration Rings
        outerRing = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(1.18, 0.016, 14, 72)),
          spruceMat
        );
        scene.add(outerRing);

        innerRing = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.98, 0.012, 12, 64)),
          metalMat
        );
        scene.add(innerRing);
      } catch {
        // Graceful CSS fallback if WebGL creation fails
      }
    }

    const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const rawP = Math.min(1, elapsed / durationMs);
      const eased = easeOutCubic(rawP);

      setProgress(Math.round(eased * 100));

      if (renderer && scene && camera && cameraGroup && lensBarrelGroup && outerRing && innerRing) {
        // Smooth 3D assembly & rotation into studio hero stance
        cameraGroup.rotation.y = -1.35 + eased * 0.92;
        cameraGroup.rotation.x = 0.34 - eased * 0.18;
        cameraGroup.position.y = Math.sin(rawP * Math.PI) * 0.06;

        // Lens barrel locks smoothly onto camera bayonet mount
        lensBarrelGroup.position.z = (1 - eased) * 0.38;
        if (copperRing) {
          copperRing.rotation.z = rawP * Math.PI * 2;
        }

        // Counter-rotating gimbal rings align & settle
        outerRing.rotation.x = (1 - eased) * 1.25 + 0.35;
        outerRing.rotation.y = (1 - eased) * 1.8 - 0.42;
        innerRing.rotation.x = -(1 - eased) * 1.6 - 0.25;
        innerRing.rotation.z = (1 - eased) * 1.4;

        renderer.render(scene, camera);
      }

      if (rawP < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setExiting(true);
        exitTimer = window.setTimeout(() => {
          setVisible(false);
        }, 320);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(exitTimer);
      window.clearTimeout(safetyTimer);
      disposables.forEach((d) => d.dispose());
      envTarget?.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
      }
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        transition: "opacity 320ms cubic-bezier(0.23, 1, 0.32, 1), transform 320ms cubic-bezier(0.23, 1, 0.32, 1)",
      }}
      className={`pointer-events-none fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background bg-ledger-grid ${
        exiting ? "opacity-0 scale-[1.015]" : "opacity-100 scale-100"
      }`}
    >
      {/* 3D WebGL Camera & Gimbal Stage */}
      <div
        ref={canvasWrapRef}
        className="w-[220px] h-[220px] flex items-center justify-center mb-2"
      >
        {/* Instant CSS 3D fallback ring for first paint before WebGL attaches */}
        <div className="w-16 h-16 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
      </div>

      {/* Minimal Studio Brand & Progress Track */}
      <div className="flex flex-col items-center gap-2.5">
        <span className="font-display text-lg font-extrabold tracking-tight text-foreground">
          Rento
        </span>
        <div className="w-40 h-1 rounded-full bg-border overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-[width] duration-75 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
          {String(progress).padStart(2, "0")}%
        </span>
      </div>
    </div>
  );
}
