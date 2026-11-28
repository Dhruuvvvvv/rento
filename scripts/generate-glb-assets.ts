import * as fs from "node:fs";
import * as path from "node:path";
import * as THREE from "three";

interface MaterialDef {
  name: string;
  hex: string;
  metallic: number;
  roughness: number;
  alpha?: number;
  emissiveHex?: string;
}

const MATERIALS: Record<string, MaterialDef> = {
  ObsidianBody: { name: "ObsidianBody", hex: "#1B2120", metallic: 0.35, roughness: 0.42 },
  ElastomerGrip: { name: "ElastomerGrip", hex: "#111615", metallic: 0.06, roughness: 0.78 },
  BrushedMetal: { name: "BrushedMetal", hex: "#D4D2CA", metallic: 0.88, roughness: 0.22 },
  DarkTitanium: { name: "DarkTitanium", hex: "#2D3534", metallic: 0.78, roughness: 0.28 },
  SpruceTeal: { name: "SpruceTeal", hex: "#0B4F4A", metallic: 0.25, roughness: 0.38 },
  VermilionCopper: { name: "VermilionCopper", hex: "#D95D39", metallic: 0.72, roughness: 0.26 },
  WarmCeramic: { name: "WarmCeramic", hex: "#EDEBE4", metallic: 0.08, roughness: 0.34 },
  WarmSandstone: { name: "WarmSandstone", hex: "#DCD9CE", metallic: 0.1, roughness: 0.55 },
  OpticalGlass: { name: "OpticalGlass", hex: "#0D2E2C", metallic: 0.1, roughness: 0.05, alpha: 0.92 },
  ScreenDark: { name: "ScreenDark", hex: "#0A1012", metallic: 0.2, roughness: 0.12 },
  MidnightAluminum: { name: "MidnightAluminum", hex: "#232C33", metallic: 0.82, roughness: 0.26 },
  Rosewood: { name: "Rosewood", hex: "#3D261C", metallic: 0.05, roughness: 0.58 },
  MapleWood: { name: "MapleWood", hex: "#D8B589", metallic: 0.05, roughness: 0.48 },
  TealGlow: { name: "TealGlow", hex: "#148F84", metallic: 0.1, roughness: 0.2, emissiveHex: "#0E6B63" },
};

interface PartEntry {
  geometry: THREE.BufferGeometry;
  materialKey: keyof typeof MATERIALS;
}

class ModelBuilder {
  parts: PartEntry[] = [];

  add(
    geometry: THREE.BufferGeometry,
    materialKey: keyof typeof MATERIALS,
    opts?: {
      pos?: [number, number, number];
      rot?: [number, number, number];
      scale?: [number, number, number];
    }
  ) {
    const g = geometry.clone();
    const m = new THREE.Matrix4();
    const pos = new THREE.Vector3(...(opts?.pos ?? [0, 0, 0]));
    const euler = new THREE.Euler(...(opts?.rot ?? [0, 0, 0]));
    const quat = new THREE.Quaternion().setFromEuler(euler);
    const scl = new THREE.Vector3(...(opts?.scale ?? [1, 1, 1]));
    m.compose(pos, quat, scl);
    g.applyMatrix4(m);
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    this.parts.push({ geometry: g, materialKey });
    return this;
  }

  centerAndNormalize(targetSize = 2.2) {
    const box = new THREE.Box3();
    for (const p of this.parts) {
      p.geometry.computeBoundingBox();
      if (p.geometry.boundingBox) box.union(p.geometry.boundingBox);
    }
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const factor = targetSize / maxDim;

    const translate = new THREE.Matrix4().makeTranslation(-center.x, -center.y, -center.z);
    const scaleMat = new THREE.Matrix4().makeScale(factor, factor, factor);
    const combined = new THREE.Matrix4().multiplyMatrices(scaleMat, translate);

    for (const p of this.parts) {
      p.geometry.applyMatrix4(combined);
      p.geometry.computeVertexNormals();
    }
    return this;
  }
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const rad = Math.min(r, w / 2, h / 2);
  s.moveTo(x + rad, y);
  s.lineTo(x + w - rad, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rad);
  s.lineTo(x + w, y + h - rad);
  s.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  s.lineTo(x + rad, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rad);
  s.lineTo(x, y + rad);
  s.quadraticCurveTo(x, y, x + rad, y);
  return s;
}

function createRoundedBox(w: number, h: number, d: number, r = 0.06, bevel = 0.025): THREE.BufferGeometry {
  const shape = roundedRectShape(w - bevel * 2, h - bevel * 2, Math.max(0.01, r - bevel));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.center();
  return geo;
}

/**
 * Pure Khronos glTF 2.0 Binary (.glb) Serializer
 * Merges primitives sharing a material to minimize GPU draw calls.
 */
function exportToGLB(builder: ModelBuilder): Buffer {
  const grouped = new Map<keyof typeof MATERIALS, THREE.BufferGeometry[]>();
  for (const part of builder.parts) {
    const list = grouped.get(part.materialKey) ?? [];
    list.push(part.geometry);
    grouped.set(part.materialKey, list);
  }

  const gltfMaterials: unknown[] = [];
  const gltfPrimitives: unknown[] = [];
  const bufferViews: unknown[] = [];
  const accessors: unknown[] = [];
  const binChunks: Buffer[] = [];
  let byteOffset = 0;

  const pushChunk = (buf: Buffer, target?: number): number => {
    const pad = (4 - (buf.length % 4)) % 4;
    const padded = pad > 0 ? Buffer.concat([buf, Buffer.alloc(pad, 0)]) : buf;
    const viewIndex = bufferViews.length;
    const view: Record<string, number> = {
      buffer: 0,
      byteOffset,
      byteLength: buf.length,
    };
    if (target) view.target = target;
    bufferViews.push(view);
    binChunks.push(padded);
    byteOffset += padded.length;
    return viewIndex;
  };

  for (const [matKey, geos] of grouped.entries()) {
    const matDef = MATERIALS[matKey];
    const c = new THREE.Color(matDef.hex);
    const matIndex = gltfMaterials.length;
    const matObj: Record<string, unknown> = {
      name: matDef.name,
      pbrMetallicRoughness: {
        baseColorFactor: [
          Number(c.r.toFixed(5)),
          Number(c.g.toFixed(5)),
          Number(c.b.toFixed(5)),
          matDef.alpha ?? 1.0,
        ],
        metallicFactor: matDef.metallic,
        roughnessFactor: matDef.roughness,
      },
      doubleSided: false,
    };
    if (matDef.alpha !== undefined && matDef.alpha < 1) {
      matObj.alphaMode = "BLEND";
    }
    if (matDef.emissiveHex) {
      const ec = new THREE.Color(matDef.emissiveHex);
      matObj.emissiveFactor = [
        Number(ec.r.toFixed(5)),
        Number(ec.g.toFixed(5)),
        Number(ec.b.toFixed(5)),
      ];
    }
    gltfMaterials.push(matObj);

    // Merge geometries for this material into single indexed triangle stream
    let totalVerts = 0;
    let totalIndices = 0;
    const prepped = geos.map((g) => {
      const cloned = g.clone();
      if (!cloned.attributes.normal) cloned.computeVertexNormals();
      const vCount = cloned.attributes.position.count;
      const iCount = cloned.index ? cloned.index.count : vCount;
      totalVerts += vCount;
      totalIndices += iCount;
      return { geo: cloned, vCount, iCount };
    });

    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const useUint32 = totalVerts > 65535;
    const indices = useUint32 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];

    let vCursor = 0;
    let iCursor = 0;
    for (const { geo, vCount, iCount } of prepped) {
      const posAttr = geo.attributes.position;
      const normAttr = geo.attributes.normal;
      for (let i = 0; i < vCount; i++) {
        const px = posAttr.getX(i);
        const py = posAttr.getY(i);
        const pz = posAttr.getZ(i);
        positions[(vCursor + i) * 3 + 0] = px;
        positions[(vCursor + i) * 3 + 1] = py;
        positions[(vCursor + i) * 3 + 2] = pz;

        if (px < min[0]) min[0] = px;
        if (py < min[1]) min[1] = py;
        if (pz < min[2]) min[2] = pz;
        if (px > max[0]) max[0] = px;
        if (py > max[1]) max[1] = py;
        if (pz > max[2]) max[2] = pz;

        const nx = normAttr.getX(i);
        const ny = normAttr.getY(i);
        const nz = normAttr.getZ(i);
        const len = Math.hypot(nx, ny, nz) || 1;
        normals[(vCursor + i) * 3 + 0] = nx / len;
        normals[(vCursor + i) * 3 + 1] = ny / len;
        normals[(vCursor + i) * 3 + 2] = nz / len;
      }

      if (geo.index) {
        for (let k = 0; k < iCount; k++) {
          indices[iCursor + k] = geo.index.getX(k) + vCursor;
        }
      } else {
        for (let k = 0; k < iCount; k++) {
          indices[iCursor + k] = k + vCursor;
        }
      }

      vCursor += vCount;
      iCursor += iCount;
    }

    const posBuf = Buffer.from(positions.buffer, positions.byteOffset, positions.byteLength);
    const normBuf = Buffer.from(normals.buffer, normals.byteOffset, normals.byteLength);
    const idxBuf = Buffer.from(indices.buffer, indices.byteOffset, indices.byteLength);

    const posView = pushChunk(posBuf, 34962);
    const normView = pushChunk(normBuf, 34962);
    const idxView = pushChunk(idxBuf, 34963); // ELEMENT_ARRAY_BUFFER

    const posAcc = accessors.length;
    accessors.push({
      bufferView: posView,
      componentType: 5126, // FLOAT
      count: totalVerts,
      type: "VEC3",
      min: min.map((v) => Number(v.toFixed(6))),
      max: max.map((v) => Number(v.toFixed(6))),
    });

    const normAcc = accessors.length;
    accessors.push({
      bufferView: normView,
      componentType: 5126, // FLOAT
      count: totalVerts,
      type: "VEC3",
    });

    const idxAcc = accessors.length;
    accessors.push({
      bufferView: idxView,
      componentType: useUint32 ? 5125 : 5123, // UNSIGNED_INT : UNSIGNED_SHORT
      count: totalIndices,
      type: "SCALAR",
    });

    gltfPrimitives.push({
      attributes: {
        POSITION: posAcc,
        NORMAL: normAcc,
      },
      indices: idxAcc,
      material: matIndex,
      mode: 4, // TRIANGLES
    });
  }

  const binBuffer = Buffer.concat(binChunks);

  const gltfJson = {
    asset: {
      version: "2.0",
      generator: "Rento Studio 3D Pipeline",
    },
    scene: 0,
    scenes: [{ name: "StudioProductScene", nodes: [0] }],
    nodes: [{ name: "ProductRoot", mesh: 0 }],
    meshes: [{ name: "StudioEquipmentMesh", primitives: gltfPrimitives }],
    materials: gltfMaterials,
    buffers: [{ byteLength: binBuffer.length }],
    bufferViews,
    accessors,
  };

  const jsonStr = JSON.stringify(gltfJson);
  const jsonRaw = Buffer.from(jsonStr, "utf8");
  const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
  const jsonChunkData =
    jsonPad > 0 ? Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]) : jsonRaw;

  const totalLength = 12 + 8 + jsonChunkData.length + 8 + binBuffer.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4); // version 2
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunkData.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuffer.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  return Buffer.concat([header, jsonHeader, jsonChunkData, binHeader, binBuffer]);
}

// ─── 1. Full-Frame Mirrorless Camera + 28-70mm OSS Lens ──────────────────────
function buildStudioCamera(): ModelBuilder {
  const b = new ModelBuilder();

  // Main magnesium-alloy body
  b.add(createRoundedBox(1.52, 0.98, 0.52, 0.08, 0.03), "ObsidianBody", { pos: [0, 0, -0.15] });
  // Top deck plate subtle step
  b.add(createRoundedBox(1.46, 0.12, 0.48, 0.04, 0.02), "DarkTitanium", { pos: [0, 0.48, -0.15] });
  // Ergonomic right-hand grip (viewer's left when looking at front +Z, camera's right side = -X)
  b.add(createRoundedBox(0.36, 0.94, 0.34, 0.12, 0.04), "ElastomerGrip", { pos: [-0.58, -0.02, 0.06] });
  b.add(new THREE.CylinderGeometry(0.16, 0.17, 0.9, 28), "ElastomerGrip", { pos: [-0.66, -0.02, 0.12] });

  // EVF Pentaprism hump
  b.add(createRoundedBox(0.52, 0.28, 0.48, 0.06, 0.025), "ObsidianBody", { pos: [0.06, 0.62, -0.14] });
  // Rear EVF eyecup & optical glass
  b.add(createRoundedBox(0.32, 0.2, 0.12, 0.04, 0.015), "ElastomerGrip", { pos: [0.06, 0.6, -0.41] });
  b.add(createRoundedBox(0.22, 0.13, 0.04, 0.02, 0.005), "OpticalGlass", { pos: [0.06, 0.6, -0.46] });

  // Brushed metal hot-shoe mount on top of EVF
  b.add(createRoundedBox(0.24, 0.035, 0.24, 0.015, 0.005), "BrushedMetal", { pos: [0.06, 0.77, -0.14] });

  // Top mode dial, exposure dial & Copper shutter button collar
  b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 32), "DarkTitanium", { pos: [-0.34, 0.57, -0.16] });
  b.add(new THREE.CylinderGeometry(0.085, 0.085, 0.09, 28), "DarkTitanium", { pos: [-0.62, 0.56, -0.24] });
  // Angled shutter collar + Vermilion Copper accent ring
  b.add(new THREE.CylinderGeometry(0.095, 0.105, 0.06, 32), "VermilionCopper", {
    pos: [-0.61, 0.53, 0.08],
    rot: [0.22, 0, 0],
  });
  b.add(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 28), "BrushedMetal", {
    pos: [-0.61, 0.555, 0.085],
    rot: [0.22, 0, 0],
  });
  // Left strap lug & right strap lug
  b.add(new THREE.TorusGeometry(0.055, 0.016, 12, 24), "BrushedMetal", {
    pos: [0.79, 0.34, -0.15],
    rot: [0, Math.PI / 2, 0],
  });
  b.add(new THREE.TorusGeometry(0.055, 0.016, 12, 24), "BrushedMetal", {
    pos: [-0.79, 0.34, -0.15],
    rot: [0, Math.PI / 2, 0],
  });

  // Rear articulating 3-inch LCD monitor + bezel
  b.add(createRoundedBox(0.96, 0.66, 0.05, 0.03, 0.01), "DarkTitanium", { pos: [0.14, -0.05, -0.43] });
  b.add(createRoundedBox(0.86, 0.56, 0.02, 0.015, 0.004), "ScreenDark", { pos: [0.14, -0.05, -0.455] });

  // Bayonet Mount Flange + Signature Copper Mount Ring (Sony Alpha / Rento nod)
  const lensX = 0.06;
  const lensY = -0.02;
  b.add(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 48), "BrushedMetal", {
    pos: [lensX, lensY, 0.13],
    rot: [Math.PI / 2, 0, 0],
  });
  b.add(new THREE.TorusGeometry(0.455, 0.022, 16, 48), "VermilionCopper", {
    pos: [lensX, lensY, 0.16],
  });

  // 28-70mm f/3.5-5.6 OSS Multi-Stepped Barrel
  b.add(new THREE.CylinderGeometry(0.43, 0.44, 0.24, 48), "DarkTitanium", {
    pos: [lensX, lensY, 0.28],
    rot: [Math.PI / 2, 0, 0],
  });
  // Wide rubber zoom ring with tactile ribs
  b.add(new THREE.CylinderGeometry(0.448, 0.448, 0.34, 56), "ElastomerGrip", {
    pos: [lensX, lensY, 0.56],
    rot: [Math.PI / 2, 0, 0],
  });
  // Spruce Teal anodized optical spec ring
  b.add(new THREE.TorusGeometry(0.438, 0.016, 16, 48), "SpruceTeal", {
    pos: [lensX, lensY, 0.75],
  });
  // Mid barrel section + AF/MF switch boss
  b.add(new THREE.CylinderGeometry(0.425, 0.435, 0.18, 48), "ObsidianBody", {
    pos: [lensX, lensY, 0.82],
    rot: [Math.PI / 2, 0, 0],
  });
  b.add(createRoundedBox(0.06, 0.14, 0.12, 0.02, 0.008), "DarkTitanium", {
    pos: [lensX + 0.43, lensY + 0.04, 0.32],
  });
  // Front focus ring
  b.add(new THREE.CylinderGeometry(0.432, 0.432, 0.16, 56), "ElastomerGrip", {
    pos: [lensX, lensY, 0.98],
    rot: [Math.PI / 2, 0, 0],
  });
  // Front filter bezel & recessed hood rim (open tube via LatheGeometry)
  const rimPts = [
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.425, 0.14),
    new THREE.Vector2(0.39, 0.14),
    new THREE.Vector2(0.36, 0.04),
    new THREE.Vector2(0.32, 0.02),
  ];
  b.add(new THREE.LatheGeometry(rimPts, 48), "ObsidianBody", {
    pos: [lensX, lensY, 1.05],
    rot: [Math.PI / 2, 0, 0],
  });
  // Brushed silver filter accent thread
  b.add(new THREE.TorusGeometry(0.405, 0.01, 12, 48), "BrushedMetal", {
    pos: [lensX, lensY, 1.18],
  });
  // Inner dark aperture iris backing
  b.add(new THREE.CylinderGeometry(0.33, 0.33, 0.02, 36), "ElastomerGrip", {
    pos: [lensX, lensY, 1.05],
    rot: [Math.PI / 2, 0, 0],
  });
  // Multi-coated convex front optical lens element!
  const lensSphere = new THREE.SphereGeometry(0.52, 48, 24, 0, Math.PI * 2, 0, 0.68);
  b.add(lensSphere, "OpticalGlass", {
    pos: [lensX, lensY, 0.65],
    rot: [Math.PI / 2, 0, 0],
  });

  return b.centerAndNormalize(2.35);
}

// ─── 2. Foldable Cinema Drone (DJI Mini 3 Pro) ───────────────────────────────
function buildCinemaDrone(): ModelBuilder {
  const b = new ModelBuilder();

  // Sculpted fuselage
  b.add(createRoundedBox(0.58, 0.28, 1.18, 0.1, 0.04), "WarmSandstone", { pos: [0, 0.04, 0] });
  b.add(createRoundedBox(0.46, 0.12, 0.75, 0.05, 0.02), "ObsidianBody", { pos: [0, 0.16, -0.05] });
  // Front obstacle sensor eyes
  b.add(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 24), "OpticalGlass", {
    pos: [-0.14, 0.1, 0.58],
    rot: [Math.PI / 2, 0, 0],
  });
  b.add(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 24), "OpticalGlass", {
    pos: [0.14, 0.1, 0.58],
    rot: [Math.PI / 2, 0, 0],
  });

  // 3-Axis Front Gimbal + 4K Camera Pod
  b.add(createRoundedBox(0.26, 0.22, 0.24, 0.06, 0.02), "DarkTitanium", { pos: [0, -0.08, 0.58] });
  b.add(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 32), "BrushedMetal", {
    pos: [0, -0.08, 0.7],
    rot: [Math.PI / 2, 0, 0],
  });
  b.add(new THREE.CylinderGeometry(0.078, 0.078, 0.03, 32), "OpticalGlass", {
    pos: [0, -0.08, 0.725],
    rot: [Math.PI / 2, 0, 0],
  });

  // 4 Carbon Arms + Brushless Motors + Rotors
  const armConfigs: { x: number; z: number; angle: number }[] = [
    { x: -0.68, z: 0.55, angle: 0.58 },
    { x: 0.68, z: 0.55, angle: -0.58 },
    { x: -0.68, z: -0.55, angle: -0.58 },
    { x: 0.68, z: -0.55, angle: 0.58 },
  ];

  for (const cfg of armConfigs) {
    const midX = cfg.x * 0.58;
    const midZ = cfg.z * 0.62;
    b.add(createRoundedBox(0.75, 0.075, 0.095, 0.03, 0.012), "ObsidianBody", {
      pos: [midX, 0.02, midZ],
      rot: [0, cfg.angle, 0],
    });
    // Motor pod + landing leg
    b.add(new THREE.CylinderGeometry(0.11, 0.1, 0.16, 28), "DarkTitanium", {
      pos: [cfg.x, 0.05, cfg.z],
    });
    b.add(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 28), "BrushedMetal", {
      pos: [cfg.x, 0.14, cfg.z],
    });
    // Copper ring accent on motor
    b.add(new THREE.TorusGeometry(0.098, 0.012, 10, 28), "VermilionCopper", {
      pos: [cfg.x, 0.12, cfg.z],
      rot: [Math.PI / 2, 0, 0],
    });
    // Rotor hub + twin blades
    b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 18), "ObsidianBody", {
      pos: [cfg.x, 0.185, cfg.z],
    });
    b.add(createRoundedBox(0.82, 0.012, 0.075, 0.02, 0.003), "ElastomerGrip", {
      pos: [cfg.x, 0.19, cfg.z],
      rot: [0, cfg.angle * 0.7 + 0.4, 0],
    });
  }

  return b.centerAndNormalize(2.4);
}

// ─── 3. Unibody Creator Laptop (MacBook Air M2) ──────────────────────────────
function buildCreatorLaptop(): ModelBuilder {
  const b = new ModelBuilder();

  // Base unibody chassis
  b.add(createRoundedBox(1.86, 0.065, 1.28, 0.08, 0.015), "MidnightAluminum", { pos: [0, 0, 0.12] });
  // Recessed keyboard well + dark keycaps block + trackpad
  b.add(createRoundedBox(1.58, 0.018, 0.58, 0.03, 0.004), "ElastomerGrip", { pos: [0, 0.033, -0.06] });
  b.add(createRoundedBox(0.62, 0.012, 0.38, 0.025, 0.003), "DarkTitanium", { pos: [0, 0.032, 0.47] });
  // Hinge barrel
  b.add(new THREE.CylinderGeometry(0.028, 0.028, 1.48, 24), "ObsidianBody", {
    pos: [0, 0.03, -0.49],
    rot: [0, 0, Math.PI / 2],
  });

  // Open Retina display lid tilted back ~108 deg (-0.32 rad from vertical)
  const lidAngle = -0.28;
  const lidH = 1.22;
  const lidY = 0.03 + Math.cos(-lidAngle) * (lidH / 2);
  const lidZ = -0.49 - Math.sin(-lidAngle) * (lidH / 2);

  b.add(createRoundedBox(1.86, lidH, 0.042, 0.08, 0.01), "MidnightAluminum", {
    pos: [0, lidY, lidZ],
    rot: [lidAngle, 0, 0],
  });
  // Glossy Liquid Retina glass panel
  b.add(createRoundedBox(1.76, lidH - 0.1, 0.015, 0.04, 0.003), "OpticalGlass", {
    pos: [0, lidY, lidZ + 0.018],
    rot: [lidAngle, 0, 0],
  });
  // Subtle Spruce Teal ambient wallpaper bar
  b.add(createRoundedBox(1.4, 0.55, 0.008, 0.03, 0.002), "SpruceTeal", {
    pos: [0, lidY, lidZ + 0.022],
    rot: [lidAngle, 0, 0],
  });

  return b.centerAndNormalize(2.35);
}

// ─── 4. Studio 3LCD Cinema Projector (Epson EB-X51) ──────────────────────────
function buildLaserProjector(): ModelBuilder {
  const b = new ModelBuilder();

  b.add(createRoundedBox(1.68, 0.52, 1.28, 0.12, 0.035), "WarmCeramic", { pos: [0, 0, 0] });
  // Front dark intake grille
  b.add(createRoundedBox(0.68, 0.32, 0.06, 0.04, 0.01), "ElastomerGrip", { pos: [-0.36, -0.02, 0.63] });
  // Offset Recessed Projection Lens + Copper Focus Collar
  b.add(new THREE.CylinderGeometry(0.24, 0.25, 0.18, 42), "ObsidianBody", {
    pos: [0.42, 0.02, 0.64],
    rot: [Math.PI / 2, 0, 0],
  });
  b.add(new THREE.TorusGeometry(0.235, 0.018, 14, 42), "VermilionCopper", {
    pos: [0.42, 0.02, 0.72],
  });
  b.add(new THREE.SphereGeometry(0.26, 36, 20, 0, Math.PI * 2, 0, 0.65), "OpticalGlass", {
    pos: [0.42, 0.02, 0.53],
    rot: [Math.PI / 2, 0, 0],
  });
  // Top zoom lever & keypad
  b.add(createRoundedBox(0.42, 0.03, 0.28, 0.03, 0.006), "DarkTitanium", { pos: [-0.25, 0.265, -0.15] });
  b.add(createRoundedBox(0.22, 0.04, 0.09, 0.02, 0.006), "SpruceTeal", { pos: [0.42, 0.265, 0.35] });

  return b.centerAndNormalize(2.25);
}

// ─── 5. Cordless Industrial Impact Drill (Bosch GSB) ─────────────────────────
function buildCordlessDrill(): ModelBuilder {
  const b = new ModelBuilder();

  // Brushless motor barrel (along +Z)
  b.add(new THREE.CylinderGeometry(0.27, 0.29, 0.96, 36), "SpruceTeal", {
    pos: [0, 0.44, -0.06],
    rot: [Math.PI / 2, 0, 0],
  });
  // Rear motor cap
  b.add(new THREE.CylinderGeometry(0.24, 0.27, 0.16, 36), "ElastomerGrip", {
    pos: [0, 0.44, -0.58],
    rot: [Math.PI / 2, 0, 0],
  });
  // Torque clutch collar + metal gearbox nose
  b.add(new THREE.CylinderGeometry(0.23, 0.26, 0.2, 36), "ElastomerGrip", {
    pos: [0, 0.44, 0.5],
    rot: [Math.PI / 2, 0, 0],
  });
  b.add(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 36), "BrushedMetal", {
    pos: [0, 0.44, 0.68],
    rot: [Math.PI / 2, 0, 0],
  });
  // Keyless chuck + copper accent ring + fluted steel drill bit
  b.add(new THREE.CylinderGeometry(0.13, 0.175, 0.24, 32), "ObsidianBody", {
    pos: [0, 0.44, 0.87],
    rot: [Math.PI / 2, 0, 0],
  });
  b.add(new THREE.TorusGeometry(0.165, 0.014, 12, 32), "VermilionCopper", {
    pos: [0, 0.44, 0.77],
  });
  b.add(new THREE.CylinderGeometry(0.022, 0.028, 0.56, 20), "BrushedMetal", {
    pos: [0, 0.44, 1.24],
    rot: [Math.PI / 2, 0, 0],
  });

  // Angled Ergonomic Pistol Grip
  b.add(createRoundedBox(0.26, 0.88, 0.34, 0.09, 0.03), "ElastomerGrip", {
    pos: [0, -0.08, -0.16],
    rot: [0.18, 0, 0],
  });
  // Vermilion Copper Trigger
  b.add(createRoundedBox(0.1, 0.18, 0.12, 0.03, 0.01), "VermilionCopper", {
    pos: [0, 0.15, 0.06],
  });

  // 18V Slide-on Lithium Battery Pack Base
  b.add(createRoundedBox(0.56, 0.3, 0.76, 0.07, 0.025), "ObsidianBody", {
    pos: [0, -0.58, -0.14],
  });
  b.add(createRoundedBox(0.58, 0.07, 0.78, 0.03, 0.01), "VermilionCopper", {
    pos: [0, -0.43, -0.14],
  });

  return b.centerAndNormalize(2.3);
}

// ─── 6. Geodesic Alpine Dome Tent (Coleman WeatherTec) ───────────────────────
function buildAlpineTent(): ModelBuilder {
  const b = new ModelBuilder();

  // Expedition Ground Footprint Pad
  b.add(createRoundedBox(2.05, 0.06, 1.85, 0.12, 0.02), "ObsidianBody", { pos: [0, -0.46, 0] });

  // Sculpted Geodesic Dome Canopy (upper hemisphere scaled into taut alpine profile)
  const dome = new THREE.SphereGeometry(0.95, 42, 24, 0, Math.PI * 2, 0, Math.PI * 0.5);
  b.add(dome, "SpruceTeal", { pos: [0, -0.44, 0], scale: [1.02, 0.88, 0.92] });

  // Warm Sandstone Rainfly Upper Cap
  const fly = new THREE.SphereGeometry(0.97, 42, 20, 0, Math.PI * 2, 0, Math.PI * 0.34);
  b.add(fly, "WarmSandstone", { pos: [0, -0.41, 0], scale: [1.04, 0.88, 0.94] });

  // Crossing Copper-Anodized Shock-Corded Arch Poles
  b.add(new THREE.TorusGeometry(0.96, 0.02, 12, 48, Math.PI), "VermilionCopper", {
    pos: [0, -0.44, 0],
    rot: [0, Math.PI / 4, 0],
    scale: [1.03, 0.9, 1.0],
  });
  b.add(new THREE.TorusGeometry(0.96, 0.02, 12, 48, Math.PI), "VermilionCopper", {
    pos: [0, -0.44, 0],
    rot: [0, -Math.PI / 4, 0],
    scale: [1.03, 0.9, 1.0],
  });

  // Front Arched Vestibule Hood + Dark Interior Doorway
  b.add(new THREE.CylinderGeometry(0.36, 0.44, 0.36, 28, 1, false, -Math.PI / 2, Math.PI), "WarmSandstone", {
    pos: [0, -0.44, 0.78],
    rot: [0, 0, Math.PI / 2],
    scale: [1, 1, 0.9],
  });
  b.add(new THREE.CircleGeometry(0.35, 28, 0, Math.PI), "ElastomerGrip", {
    pos: [0, -0.43, 0.89],
  });

  return b.centerAndNormalize(2.35);
}

// ─── 7. Portable Stage PA Speaker (JBL PartyBox 310) ─────────────────────────
function buildStageSpeaker(): ModelBuilder {
  const b = new ModelBuilder();

  // Tall Acoustic Enclosure
  b.add(createRoundedBox(1.02, 1.92, 0.94, 0.14, 0.04), "ObsidianBody", { pos: [0, 0, 0] });
  // Recessed dark steel acoustic front baffle
  b.add(createRoundedBox(0.84, 1.68, 0.06, 0.09, 0.02), "ElastomerGrip", { pos: [0, -0.02, 0.46] });

  // Dual High-Excursion Woofers + Illuminated Teal/Copper Acoustic Rings
  for (const wy of [0.34, -0.42]) {
    b.add(new THREE.TorusGeometry(0.28, 0.024, 16, 42), wy > 0 ? "VermilionCopper" : "TealGlow", {
      pos: [0, wy, 0.495],
    });
    b.add(new THREE.CylinderGeometry(0.26, 0.18, 0.08, 36), "DarkTitanium", {
      pos: [0, wy, 0.46],
      rot: [Math.PI / 2, 0, 0],
    });
    b.add(new THREE.SphereGeometry(0.11, 28, 16, 0, Math.PI * 2, 0, 0.9), "BrushedMetal", {
      pos: [0, wy, 0.43],
      rot: [Math.PI / 2, 0, 0],
    });
  }

  // Compression Tweeter Horn at top
  b.add(createRoundedBox(0.38, 0.14, 0.05, 0.03, 0.01), "DarkTitanium", { pos: [0, 0.72, 0.48] });
  // Top Telescopic Carry Handle & Mixer Knobs
  b.add(createRoundedBox(0.52, 0.07, 0.12, 0.03, 0.01), "DarkTitanium", { pos: [0, 0.99, -0.22] });
  b.add(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 24), "VermilionCopper", { pos: [-0.18, 0.97, 0.12] });
  b.add(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 24), "BrushedMetal", { pos: [0.0, 0.97, 0.12] });
  b.add(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 24), "SpruceTeal", { pos: [0.18, 0.97, 0.12] });

  return b.centerAndNormalize(2.3);
}

// ─── 8. Wireless Haptic Controller (DualSense / Gaming) ──────────────────────
function buildGamingController(): ModelBuilder {
  const b = new ModelBuilder();

  // Central bridge shell (Two-tone Warm Alabaster + Obsidian Grip Core)
  b.add(createRoundedBox(0.96, 0.34, 0.56, 0.1, 0.035), "WarmCeramic", { pos: [0, 0.08, 0] });
  b.add(createRoundedBox(0.78, 0.26, 0.46, 0.08, 0.025), "ElastomerGrip", { pos: [0, -0.04, 0.06] });

  // Sculpted Left & Right Ergonomic Grips
  for (const side of [-1, 1]) {
    b.add(new THREE.CapsuleGeometry(0.19, 0.58, 12, 24), "WarmCeramic", {
      pos: [side * 0.54, -0.1, 0.18],
      rot: [0.55, side * -0.18, side * 0.32],
    });
    b.add(new THREE.CapsuleGeometry(0.165, 0.48, 12, 24), "ElastomerGrip", {
      pos: [side * 0.52, -0.18, 0.24],
      rot: [0.55, side * -0.18, side * 0.32],
    });
    // Shoulder Bumpers
    b.add(createRoundedBox(0.26, 0.1, 0.14, 0.03, 0.01), "ObsidianBody", {
      pos: [side * 0.42, 0.16, -0.26],
    });
  }

  // Center Touchpad + Spruce Teal Lightbar Accent
  b.add(createRoundedBox(0.46, 0.06, 0.28, 0.04, 0.01), "WarmCeramic", {
    pos: [0, 0.25, -0.06],
    rot: [0.12, 0, 0],
  });
  b.add(createRoundedBox(0.49, 0.03, 0.3, 0.04, 0.006), "TealGlow", {
    pos: [0, 0.235, -0.06],
    rot: [0.12, 0, 0],
  });

  // Symmetrical Concave Thumbsticks
  for (const sx of [-0.24, 0.24]) {
    b.add(new THREE.CylinderGeometry(0.055, 0.075, 0.1, 24), "ObsidianBody", {
      pos: [sx, 0.24, 0.15],
      rot: [0.2, 0, 0],
    });
    b.add(new THREE.CylinderGeometry(0.105, 0.095, 0.035, 28), "ElastomerGrip", {
      pos: [sx, 0.295, 0.16],
      rot: [0.2, 0, 0],
    });
  }

  // D-Pad (Left) & Action Buttons (Right)
  b.add(createRoundedBox(0.18, 0.04, 0.06, 0.015, 0.005), "DarkTitanium", { pos: [-0.46, 0.25, -0.04] });
  b.add(createRoundedBox(0.06, 0.04, 0.18, 0.015, 0.005), "DarkTitanium", { pos: [-0.46, 0.25, -0.04] });

  const btnOffsets: [number, number][] = [
    [0, -0.08],
    [0.08, 0],
    [0, 0.08],
    [-0.08, 0],
  ];
  btnOffsets.forEach(([ox, oz], idx) => {
    b.add(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 20), idx === 1 ? "VermilionCopper" : "BrushedMetal", {
      pos: [0.46 + ox, 0.255, -0.04 + oz],
    });
  });

  return b.centerAndNormalize(2.3);
}

// ─── 9. Studio Electric Guitar (Fender Stratocaster) ─────────────────────────
function buildElectricGuitar(): ModelBuilder {
  const b = new ModelBuilder();

  // Double-cutaway Stratocaster silhouette
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0, -0.82);
  bodyShape.bezierCurveTo(0.46, -0.82, 0.56, -0.52, 0.44, -0.22);
  bodyShape.bezierCurveTo(0.36, -0.04, 0.48, 0.18, 0.42, 0.42);
  bodyShape.bezierCurveTo(0.38, 0.56, 0.24, 0.52, 0.2, 0.34);
  bodyShape.lineTo(0.12, 0.3);
  bodyShape.lineTo(-0.12, 0.3);
  bodyShape.lineTo(-0.2, 0.46);
  bodyShape.bezierCurveTo(-0.26, 0.64, -0.44, 0.62, -0.46, 0.4);
  bodyShape.bezierCurveTo(-0.48, 0.16, -0.35, -0.04, -0.46, -0.24);
  bodyShape.bezierCurveTo(-0.58, -0.54, -0.46, -0.82, 0, -0.82);

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 4,
    curveSegments: 18,
  });
  bodyGeo.center();
  b.add(bodyGeo, "SpruceTeal", { pos: [0, -0.42, 0] });

  // Warm Cream Pickguard
  b.add(createRoundedBox(0.52, 0.64, 0.025, 0.14, 0.005), "WarmCeramic", {
    pos: [0.04, -0.36, 0.095],
  });

  // 3 Single-Coil Pickups + Chrome Tremolo Bridge
  for (const py of [-0.18, -0.34, -0.5]) {
    b.add(createRoundedBox(0.28, 0.055, 0.03, 0.02, 0.004), "ObsidianBody", {
      pos: [0, py, 0.115],
    });
  }
  b.add(createRoundedBox(0.32, 0.14, 0.04, 0.02, 0.006), "BrushedMetal", {
    pos: [0, -0.68, 0.115],
  });
  // Copper Volume/Tone Knobs
  b.add(new THREE.CylinderGeometry(0.035, 0.04, 0.035, 20), "VermilionCopper", {
    pos: [0.22, -0.62, 0.12],
    rot: [Math.PI / 2, 0, 0],
  });
  b.add(new THREE.CylinderGeometry(0.035, 0.04, 0.035, 20), "WarmCeramic", {
    pos: [0.28, -0.74, 0.12],
    rot: [Math.PI / 2, 0, 0],
  });

  // Maple Neck + Rosewood Fretboard + Headstock
  b.add(createRoundedBox(0.16, 1.28, 0.06, 0.025, 0.01), "MapleWood", { pos: [0, 0.48, 0.03] });
  b.add(createRoundedBox(0.155, 1.24, 0.022, 0.015, 0.004), "Rosewood", { pos: [0, 0.48, 0.068] });
  b.add(createRoundedBox(0.24, 0.4, 0.045, 0.06, 0.01), "MapleWood", {
    pos: [-0.03, 1.26, 0.03],
    rot: [0, 0, 0.1],
  });
  // 6 Chrome Tuning Pegs
  for (let i = 0; i < 6; i++) {
    b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.06, 14), "BrushedMetal", {
      pos: [-0.14, 1.12 + i * 0.055, 0.03],
      rot: [0, 0, Math.PI / 2],
    });
  }

  return b.centerAndNormalize(2.4);
}

// ─── Write All 9 GLB Assets ──────────────────────────────────────────────────
const OUTPUT_ROOT = path.resolve(process.cwd(), "public", "models");

const TARGETS: { relPath: string; build: () => ModelBuilder }[] = [
  { relPath: "camera/studio-camera.glb", build: buildStudioCamera },
  { relPath: "camera/cinema-drone.glb", build: buildCinemaDrone },
  { relPath: "electronics/creator-laptop.glb", build: buildCreatorLaptop },
  { relPath: "electronics/laser-projector.glb", build: buildLaserProjector },
  { relPath: "tools/cordless-drill.glb", build: buildCordlessDrill },
  { relPath: "camping/alpine-tent.glb", build: buildAlpineTent },
  { relPath: "event/stage-speaker.glb", build: buildStageSpeaker },
  { relPath: "gaming/dualsense-controller.glb", build: buildGamingController },
  { relPath: "instruments/electric-guitar.glb", build: buildElectricGuitar },
];

for (const extraDir of ["public/textures", "public/environments"]) {
  fs.mkdirSync(path.resolve(process.cwd(), extraDir), { recursive: true });
}

for (const t of TARGETS) {
  const fullPath = path.join(OUTPUT_ROOT, t.relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  const glb = exportToGLB(t.build());
  fs.writeFileSync(fullPath, glb);
  console.log(`Generated ${t.relPath} (${(glb.length / 1024).toFixed(1)} KB)`);
}
