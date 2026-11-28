import type { Listing } from "@/lib/types";

export interface ModelAssetConfig {
  url: string;
  label: string;
  defaultRotation: [number, number, number];
  cameraPosition: [number, number, number];
  scale: number;
}

export const HERO_CAMERA_MODEL: ModelAssetConfig = {
  url: "/models/camera/studio-camera.glb",
  label: "Full-Frame Mirrorless Body + 28–70mm OSS",
  defaultRotation: [0.14, -0.52, 0.03],
  cameraPosition: [0, 0.25, 3.85],
  scale: 1.05,
};

export const CATEGORY_3D_MODELS: Record<string, ModelAssetConfig> = {
  cameras: {
    url: "/models/camera/studio-camera.glb",
    label: "Cameras & Optics",
    defaultRotation: [0.18, -0.55, 0.04],
    cameraPosition: [0, 0.25, 3.6],
    scale: 1.05,
  },
  electronics: {
    url: "/models/electronics/creator-laptop.glb",
    label: "Creator Electronics",
    defaultRotation: [0.22, -0.48, 0.02],
    cameraPosition: [0, 0.35, 3.7],
    scale: 1.05,
  },
  tools: {
    url: "/models/tools/cordless-drill.glb",
    label: "Precision Power Tools",
    defaultRotation: [0.12, -1.12, 0.06],
    cameraPosition: [0, 0.15, 3.6],
    scale: 1.05,
  },
  camping: {
    url: "/models/camping/alpine-tent.glb",
    label: "Alpine & Expedition",
    defaultRotation: [0.24, -0.52, 0],
    cameraPosition: [0, 0.45, 3.7],
    scale: 1.08,
  },
  "camping-gear": {
    url: "/models/camping/alpine-tent.glb",
    label: "Alpine & Expedition",
    defaultRotation: [0.24, -0.52, 0],
    cameraPosition: [0, 0.45, 3.7],
    scale: 1.08,
  },
  "event-equipment": {
    url: "/models/event/stage-speaker.glb",
    label: "Pro Event Audio",
    defaultRotation: [0.12, -0.46, 0.02],
    cameraPosition: [0, 0.15, 3.75],
    scale: 1.02,
  },
  gaming: {
    url: "/models/gaming/dualsense-controller.glb",
    label: "Console & VR Gaming",
    defaultRotation: [0.38, -0.38, 0.05],
    cameraPosition: [0, 0.4, 3.55],
    scale: 1.08,
  },
  "musical-instruments": {
    url: "/models/instruments/electric-guitar.glb",
    label: "Stage Instruments",
    defaultRotation: [0.08, -0.38, -0.42],
    cameraPosition: [0, 0.1, 3.75],
    scale: 1.06,
  },
};

/**
 * Resolves a real 3D GLB studio model for a listing based on its equipment type.
 * Returns `null` when no matching 3D asset exists so the detail page naturally
 * displays the listing's real photography gallery without misrepresentation.
 */
export function resolveListingModel(
  listing: Pick<Listing, "id" | "title" | "category">
): ModelAssetConfig | null {
  const text = `${listing.title} ${listing.category}`.toLowerCase();

  if (/\b(drone|mavic|dji|quadcopter)\b/.test(text)) {
    return {
      url: "/models/camera/cinema-drone.glb",
      label: "3D Interactive Aircraft Model",
      defaultRotation: [0.26, -0.58, 0.04],
      cameraPosition: [0, 0.55, 3.8],
      scale: 1.05,
    };
  }

  if (/\b(eos|dslr|mirrorless|alpha|a6400|a7|camera|gopro)\b/.test(text)) {
    return {
      url: "/models/camera/studio-camera.glb",
      label: "3D Interactive Camera Inspection",
      defaultRotation: [0.14, -0.52, 0.02],
      cameraPosition: [0, 0.25, 3.8],
      scale: 1.05,
    };
  }

  if (/\b(macbook|laptop|notebook)\b/.test(text)) {
    return {
      url: "/models/electronics/creator-laptop.glb",
      label: "3D Interactive Chassis Inspection",
      defaultRotation: [0.22, -0.45, 0],
      cameraPosition: [0, 0.35, 3.85],
      scale: 1.05,
    };
  }

  if (/\b(projector|epson|3lcd)\b/.test(text)) {
    return {
      url: "/models/electronics/laser-projector.glb",
      label: "3D Interactive Projector Inspection",
      defaultRotation: [0.2, -0.5, 0],
      cameraPosition: [0, 0.35, 3.8],
      scale: 1.05,
    };
  }

  if (/\b(drill|rotary hammer|impact power)\b/.test(text)) {
    return {
      url: "/models/tools/cordless-drill.glb",
      label: "3D Interactive Power Tool Inspection",
      defaultRotation: [0.1, -1.1, 0.04],
      cameraPosition: [0, 0.15, 3.8],
      scale: 1.05,
    };
  }

  if (/\b(tent|sundome|dome)\b/.test(text)) {
    return {
      url: "/models/camping/alpine-tent.glb",
      label: "3D Interactive Shelter Inspection",
      defaultRotation: [0.24, -0.5, 0],
      cameraPosition: [0, 0.45, 3.85],
      scale: 1.06,
    };
  }

  if (/\b(speaker|partybox|jbl|dj controller|pioneer|pa system)\b/.test(text)) {
    return {
      url: "/models/event/stage-speaker.glb",
      label: "3D Interactive Audio Enclosure",
      defaultRotation: [0.12, -0.46, 0],
      cameraPosition: [0, 0.15, 3.9],
      scale: 1.02,
    };
  }

  if (/\b(playstation|ps5|dualsense|nintendo|switch|controller)\b/.test(text)) {
    return {
      url: "/models/gaming/dualsense-controller.glb",
      label: "3D Interactive Controller Inspection",
      defaultRotation: [0.36, -0.36, 0.04],
      cameraPosition: [0, 0.4, 3.7],
      scale: 1.08,
    };
  }

  if (/\b(guitar|stratocaster|fender)\b/.test(text)) {
    return {
      url: "/models/instruments/electric-guitar.glb",
      label: "3D Interactive Instrument Inspection",
      defaultRotation: [0.08, -0.36, -0.35],
      cameraPosition: [0, 0.1, 3.95],
      scale: 1.04,
    };
  }

  return null;
}
