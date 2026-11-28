"use client";

import { useRef, type MutableRefObject, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

interface FloatingProductProps {
  children: ReactNode;
  pointerRef?: MutableRefObject<{ x: number; y: number }>;
  scrollProgressRef?: MutableRefObject<number>;
  reducedMotion?: boolean;
  continuousSpin?: boolean;
  floatAmplitude?: number;
  baseRotation?: [number, number, number];
}

export function FloatingProduct({
  children,
  pointerRef,
  scrollProgressRef,
  reducedMotion = false,
  continuousSpin = true,
  floatAmplitude = 0.045,
  baseRotation = [0.14, -0.52, 0.03],
}: FloatingProductProps) {
  const outerRef = useRef<THREE.Group>(null);
  const spinAngleRef = useRef(0);

  useFrame((state, rawDelta) => {
    const group = outerRef.current;
    if (!group) return;

    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const scrollP = scrollProgressRef?.current ?? 0;
    const px = pointerRef?.current?.x ?? 0;
    const py = pointerRef?.current?.y ?? 0;

    if (!reducedMotion && continuousSpin) {
      spinAngleRef.current += delta * 0.16;
    }

    const gentleSway = reducedMotion ? 0 : Math.sin(t * 0.55) * 0.12;
    const targetRotX =
      baseRotation[0] - py * 0.22 + scrollP * 0.24;
    const targetRotY =
      baseRotation[1] +
      px * 0.36 +
      gentleSway +
      (continuousSpin && !reducedMotion ? Math.sin(spinAngleRef.current) * 0.22 : 0) -
      scrollP * 0.55;
    const targetRotZ = baseRotation[2] - px * 0.05 + scrollP * 0.06;

    const targetY =
      (reducedMotion ? 0 : Math.sin(t * 1.25) * floatAmplitude) +
      py * 0.04 -
      scrollP * 0.12;

    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, targetRotX, 4.5, delta);
    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, targetRotY, 4.5, delta);
    group.rotation.z = THREE.MathUtils.damp(group.rotation.z, targetRotZ, 4.5, delta);
    group.position.y = THREE.MathUtils.damp(group.position.y, targetY, 4.5, delta);
  });

  return <group ref={outerRef}>{children}</group>;
}
