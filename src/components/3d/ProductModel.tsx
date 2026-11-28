"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";

interface ProductModelProps {
  url: string;
  scale?: number;
  rotation?: [number, number, number];
  position?: [number, number, number];
}

export function ProductModel({
  url,
  scale = 1,
  rotation = [0, 0, 0],
  position = [0, 0, 0],
}: ProductModelProps) {
  const { scene } = useGLTF(url);

  const clonedScene = useMemo(() => {
    const root = scene.clone(true);
    const upgradedMaterials: THREE.Material[] = [];

    root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (!mat) return;

        if (mat.name === "OpticalGlass") {
          const glassMat = new THREE.MeshPhysicalMaterial({
            name: "OpticalGlassEnhanced",
            color: new THREE.Color("#0D2E2C"),
            roughness: 0.04,
            metalness: 0.08,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            ior: 1.54,
            reflectivity: 1.0,
            transparent: true,
            opacity: 0.93,
          });
          mesh.material = glassMat;
          upgradedMaterials.push(glassMat);
        } else {
          const clonedMat = mat.clone();
          if (mat.name === "BrushedMetal" || mat.name === "MidnightAluminum") {
            clonedMat.envMapIntensity = 1.25;
          } else if (mat.name === "VermilionCopper") {
            clonedMat.envMapIntensity = 1.15;
          }
          mesh.material = clonedMat;
          upgradedMaterials.push(clonedMat);
        }
      }
    });

    root.userData.__upgradedMaterials = upgradedMaterials;
    return root;
  }, [scene]);

  useEffect(() => {
    return () => {
      const mats = clonedScene.userData.__upgradedMaterials as
        | THREE.Material[]
        | undefined;
      mats?.forEach((m) => m.dispose());
    };
  }, [clonedScene]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={clonedScene} dispose={null} />
    </group>
  );
}
