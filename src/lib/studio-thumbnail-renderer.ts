import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { ModelAssetConfig } from "./model-registry";

const renderCache = new Map<string, string>();
const pendingRenders = new Map<string, Promise<string | null>>();

let sharedLoader: GLTFLoader | null = null;
let renderQueue: Promise<void> = Promise.resolve();

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      4,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, "rgba(17, 22, 21, 0.34)");
    grad.addColorStop(0.55, "rgba(17, 22, 21, 0.12)");
    grad.addColorStop(1, "rgba(17, 22, 21, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Renders a real Three.js GLB model with studio RoomEnvironment reflections,
 * 3-point lighting, and soft contact shadow into a cached 2x retina PNG data URL,
 * then immediately releases the offscreen WebGL context so 0 extra WebGL contexts
 * remain active on the page.
 */
export function renderStudioThumbnail(
  cacheKey: string,
  config: ModelAssetConfig
): Promise<string | null> {
  const hit = renderCache.get(cacheKey);
  if (hit) return Promise.resolve(hit);

  const existing = pendingRenders.get(cacheKey);
  if (existing) return existing;

  const job = new Promise<string | null>((resolve) => {
    renderQueue = renderQueue.then(async () => {
      if (typeof window === "undefined") {
        resolve(null);
        return;
      }

      const cachedNow = renderCache.get(cacheKey);
      if (cachedNow) {
        resolve(cachedNow);
        return;
      }

      let renderer: THREE.WebGLRenderer | null = null;
      let envTarget: THREE.WebGLRenderTarget | null = null;
      let shadowTex: THREE.CanvasTexture | null = null;

      try {
        if (!sharedLoader) {
          sharedLoader = new GLTFLoader();
        }

        const gltf = await sharedLoader.loadAsync(config.url);

        const width = 240;
        const height = 200;
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
          powerPreference: "low-power",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;

        const scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        const room = new RoomEnvironment();
        envTarget = pmrem.fromScene(room, 0.04);
        scene.environment = envTarget.texture;
        scene.environmentIntensity = 0.9;
        room.dispose();
        pmrem.dispose();

        const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
        camera.position.set(...config.cameraPosition);
        camera.lookAt(0, -0.05, 0);

        scene.add(new THREE.AmbientLight(0xfaf8f3, 0.4));
        const key = new THREE.DirectionalLight(0xfffdf8, 2.2);
        key.position.set(4, 6, 4.5);
        scene.add(key);

        const fill = new THREE.DirectionalLight(0xf0ede6, 0.85);
        fill.position.set(-4, 2.5, 3);
        scene.add(fill);

        const rim = new THREE.DirectionalLight(0xd9ece9, 1.2);
        rim.position.set(-2.5, 4, -5);
        scene.add(rim);

        const root = gltf.scene.clone(true);
        const upgradedMats: THREE.Material[] = [];
        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            const mat = m.material as THREE.MeshStandardMaterial;
            if (mat?.name === "OpticalGlass") {
              const glass = new THREE.MeshPhysicalMaterial({
                color: new THREE.Color("#0D2E2C"),
                roughness: 0.04,
                metalness: 0.1,
                clearcoat: 1,
                ior: 1.54,
                reflectivity: 1,
                transparent: true,
                opacity: 0.94,
              });
              m.material = glass;
              upgradedMats.push(glass);
            }
          }
        });

        root.rotation.set(...config.defaultRotation);
        root.scale.setScalar(config.scale * 0.92);
        root.position.set(0, 0.05, 0);
        scene.add(root);

        shadowTex = createContactShadowTexture();
        const shadowPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(2.3, 1.8),
          new THREE.MeshBasicMaterial({
            map: shadowTex,
            transparent: true,
            depthWrite: false,
          })
        );
        shadowPlane.rotation.x = -Math.PI / 2;
        shadowPlane.position.y = -0.92;
        scene.add(shadowPlane);

        renderer.render(scene, camera);
        const dataUrl = renderer.domElement.toDataURL("image/png");
        renderCache.set(cacheKey, dataUrl);

        shadowPlane.geometry.dispose();
        (shadowPlane.material as THREE.Material).dispose();
        upgradedMats.forEach((m) => m.dispose());

        resolve(dataUrl);
      } catch {
        resolve(null);
      } finally {
        shadowTex?.dispose();
        envTarget?.dispose();
        if (renderer) {
          renderer.dispose();
          renderer.forceContextLoss();
        }
        pendingRenders.delete(cacheKey);
      }
    });
  });

  pendingRenders.set(cacheKey, job);
  return job;
}
