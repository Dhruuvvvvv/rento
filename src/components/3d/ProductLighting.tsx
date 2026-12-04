"use client";

import { useEffect } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

interface ProductLightingProps {
  shadowY?: number;
  shadowOpacity?: number;
  shadowScale?: number;
  staticShadows?: boolean;
  environmentIntensity?: number;
}

export function ProductLighting({
  shadowY = -1.02,
  shadowOpacity = 0.36,
  shadowScale = 6.2,
  staticShadows = true,
  environmentIntensity = 0.85,
}: ProductLightingProps) {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);

  useEffect(() => {
    const targetScene = get().scene;
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const renderTarget = pmrem.fromScene(room, 0.04);

    targetScene.environment = renderTarget.texture;
    targetScene.environmentIntensity = environmentIntensity;

    room.dispose();
    pmrem.dispose();

    return () => {
      if (targetScene.environment === renderTarget.texture) {
        targetScene.environment = null;
      }
      renderTarget.dispose();
    };
  }, [gl, get, environmentIntensity]);

  return (
    <>
      <ambientLight intensity={0.35} color="#FAF8F3" />
      {/* Key Studio Softbox */}
      <directionalLight position={[4.2, 6.0, 4.8]} intensity={2.05} color="#FFFDF8" />
      {/* Warm Fill Card */}
      <directionalLight position={[-4.5, 2.6, 3.2]} intensity={0.78} color="#F2EFE8" />
      {/* Subtle Spruce-Tinted Studio Rim */}
      <directionalLight position={[-2.6, 4.2, -5.0]} intensity={1.15} color="#DCECE9" />
      {/* Grounding Soft Contact Shadow */}
      <ContactShadows
        position={[0, shadowY, 0]}
        opacity={shadowOpacity}
        scale={shadowScale}
        blur={2.35}
        far={3.4}
        resolution={256}
        frames={staticShadows ? 1 : Infinity}
        color="#111615"
      />
    </>
  );
}
