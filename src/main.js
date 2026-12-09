import React from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CULTURAL_HOTSPOTS,
  EXPLORATION_MAP_CONFIG,
  computeCompassBearing,
  matchHotspotByMeshName,
} from './config/explorationMap.ts';
import { formatKeyDisplay } from './config/settings.ts';
import { detectSoftwareWebGL } from './engine/engineConfig.ts';
import { soundEngine } from './engine/soundEffects.ts';
import {
  createProceduralTongkonanWorld,
  getProceduralTerrainHeight,
} from './three/proceduralTongkonan.js';
import { createTorchFlameShaderMaterial } from './three/torchShader.js';
import { applyWaterRippleShader } from './three/waterRippleShader.js';
import { createHighlandParticles } from './three/atmosphereParticleShader.js';
import { SpeedInsights } from '@vercel/speed-insights/react';
import App from './App.tsx';
import './index.css';

// ============================================================================
// KONFIGURASI MODEL BANGUNAN TONGKONAN TAMBAHAN (.glb)
// File diletakkan di: public/models/map/bangunan_tongkonan.glb
// ============================================================================
const CUSTOM_TONGKONAN_CONFIG = {
  url: '/models/map/bangunan_tongkonan.glb',
  x: 0,          // Koordinat X di atas peta (ubah sesuai lokasi yang diinginkan)
  z: 0,         // Koordinat Z di atas peta (ubah sesuai lokasi yang diinginkan)
  yOffset: 0,     // Penyesuaian tinggi vertikal tambahan jika perlu (meter)
  scale: 1,       // Skala model (misal 0.5 untuk memperkecil, 2 untuk memperbesar)
  rotationY: Math.PI,   // Rotasi horizontal dalam radian (misal Math.PI / 2 untuk 90 derajat)
  hotspotId: null // Opsional: isi dengan key dari CULTURAL_HOTSPOTS agar bisa diinspeksi
};

// ============================================================================
// KONFIGURASI MODEL 3D PEMANDU WISATA (GUIDER)
// File diletakkan di: public/models/map/indonesia-guide-2nd.glb
// Posisi sesuai titik kuning pada denah: ~12.4m dari pusat Tongkonan (0, 0),
// sedikit ke arah Utara (-X) & Timur (-Z): x = -9m, z = -8.5m, menghadap jalur kedatangan.
// ============================================================================
const CUSTOM_GUIDE_CONFIG = {
  url: '/models/map/indonesia-guide-2nd.glb',
  x: -9,             // Koordinat X sesuai titik kuning (~10–13m dari pusat Tongkonan)
  z: -8.5,           // Koordinat Z sesuai titik kuning (sisi atas sumbu X = -Z)
  yOffset: 0,        // Penyesuaian tinggi vertikal tambahan jika perlu (meter)
  scale: 1,          // Tinggi asli model sudah 1.90m (skala 1:1)
  rotationY: -1.05,  // Menghadap arah jalur kedatangan pemain dari titik spawn (-115, 0)
  hotspotId: 'tour_guide',
};

// ============================================================================
// MODUL UTAMA THREE.JS (VANILLA JS) — PROYEK AKHIR GRAFIKA KOMPUTER PNUP 2026
// Mencakup:
//  1. Scene Graph & Pemodelan 3D (.glb/.gltf via GLTFLoader + DRACOLoader & hierarki THREE.Group)
//  2. Pencahayaan & Bayangan (HemisphereLight + DirectionalLight ShadowMap + SpotLight aksen)
//  3. Material & Tekstur PBR (Albedo/Base Color, Normal Map, Roughness Map + PMREM RoomEnvironment)
//  4. Kontrol Kamera & Interaksi (PointerLockControls + Drag Fallback + Raycasting Edukatif)
//  5. Optimasi & Fitur Lanjutan (Custom GLSL Torch Shader, Draco, Render Distance 200m & >70 FPS)
// ============================================================================

function disposeObjectTree(root) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        mat.map?.dispose?.();
        mat.normalMap?.dispose?.();
        mat.roughnessMap?.dispose?.();
        mat.metalnessMap?.dispose?.();
        mat.bumpMap?.dispose?.();
        mat.aoMap?.dispose?.();
        mat.emissiveMap?.dispose?.();
        mat.dispose?.();
      }
    }
  });
}

function setTreeWireframe(root, enabled) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (mat && 'wireframe' in mat) {
          mat.wireframe = enabled;
        }
      }
    }
  });
}

function matchesKeybind(eventKey, binding) {
  const normalizedEvent = formatKeyDisplay(eventKey).toLowerCase();
  const normalizedBind = String(binding ?? '').trim().toLowerCase();
  if (normalizedEvent === normalizedBind) return true;
  if (normalizedBind === 'shift' && normalizedEvent === 'shift') return true;
  if (normalizedBind === 'space' && (eventKey === ' ' || normalizedEvent === 'space')) return true;
  return false;
}

function findHotspotInAncestors(obj) {
  let cursor = obj;
  while (cursor) {
    if (typeof cursor.userData?.hotspotId === 'string') {
      return cursor.userData.hotspotId;
    }
    cursor = cursor.parent;
  }
  return null;
}

function getHierarchyName(obj) {
  let combined = obj.name || '';
  if (obj.parent?.name) combined += ' ' + obj.parent.name;
  if (obj.parent?.parent?.name) combined += ' ' + obj.parent.parent.name;
  return combined;
}

function buildSpatialIndex(root, collisionSet) {
  root.updateMatrixWorld(true);
  const entries = [];
  const box = new THREE.Box3();
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
    box.setFromObject(obj);
    if (box.isEmpty()) return;

    box.getCenter(center);
    box.getSize(size);
    const horizontalRadius = Math.hypot(size.x * 0.5, size.z * 0.5);
    const isMonolithicTerrain = horizontalRadius > 235;
    const hName = getHierarchyName(obj);

    const isNonSolid = /nonsolid|leaves|foliage|water|obor_adat|flame/i.test(hName);
    const isGroundSurface =
      !isNonSolid && /terrain|ground|platform|deck|floor|bridge|road|path/i.test(hName);

    let isCollidable = !isNonSolid;
    if (collisionSet) {
      isCollidable = false;
      let cursor = obj;
      while (cursor) {
        if (collisionSet.has(cursor)) {
          isCollidable = true;
          break;
        }
        cursor = cursor.parent;
      }
    }

    entries.push({
      mesh: obj,
      cx: center.x,
      cz: center.z,
      radius: horizontalRadius,
      minX: box.min.x - 0.5,
      maxX: box.max.x + 0.5,
      minZ: box.min.z - 0.5,
      maxZ: box.max.z + 0.5,
      alwaysVisible: isMonolithicTerrain,
      collidable: isCollidable,
      isGroundSurface,
    });
  });

  return entries;
}

/**
 * Avatar 3D ringkas mahasiswa penjelajah Toraja untuk mode Kamera Depan (Selfie).
 * Default visible = false sehingga 0 beban GPU saat mode normal / kamera belakang.
 * Menghadap arah -Z lokal agar sejajar dengan orientasi yaw kamera pemain.
 */
function createSelfieAvatarGroup() {
  const group = new THREE.Group();
  group.name = 'Explorer_Selfie_Avatar';
  group.visible = false;
  // Skala 0.90 agar tinggi mata avatar (~1.46m) selaras dengan eyeHeight 1.42m & lebih proporsional terhadap pemandu 1.90m
  group.scale.setScalar(0.9);

  const skinMat = new THREE.MeshStandardMaterial({ color: '#d8a47f', roughness: 0.72, metalness: 0.04 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#1b1715', roughness: 0.85, metalness: 0.05 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: '#1d3557', roughness: 0.78, metalness: 0.05 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: '#f1ece1', roughness: 0.85, metalness: 0.02 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: '#b83527', roughness: 0.7, metalness: 0.06 });
  const goldAccentMat = new THREE.MeshStandardMaterial({ color: '#e6b14e', roughness: 0.5, metalness: 0.25 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#262b36', roughness: 0.86, metalness: 0.04 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#15181f', roughness: 0.75, metalness: 0.1 });

  // Kaki & Sepatu
  const legGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.78, 8);
  const shoeGeo = new THREE.BoxGeometry(0.14, 0.1, 0.24);
  for (const sx of [-0.11, 0.11]) {
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.set(sx, 0.44, 0);
    group.add(leg);

    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(sx, 0.05, -0.04);
    group.add(shoe);
  }

  // Badan (Jaket lapangan kampus + kaus dalam + syal tenun Toraja)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.22), jacketMat);
  torso.position.set(0, 1.1, 0);
  group.add(torso);

  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.23), shirtMat);
  innerShirt.position.set(0, 1.11, -0.005);
  group.add(innerShirt);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.042, 8, 16), scarfMat);
  scarf.rotation.x = Math.PI * 0.5;
  scarf.position.set(0, 1.38, 0);
  group.add(scarf);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.04), goldAccentMat);
  scarfTail.position.set(-0.08, 1.24, -0.12);
  scarfTail.rotation.z = 0.08;
  group.add(scarfTail);

  // Leher & Kepala
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.11, 8), skinMat);
  neck.position.set(0, 1.43, 0);
  group.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), skinMat);
  head.position.set(0, 1.61, 0);
  group.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.175, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.set(0, 1.625, 0.015);
  hair.rotation.x = 0.16;
  group.add(hair);

  // Mata (menghadap -Z)
  const eyeGeo = new THREE.SphereGeometry(0.018, 6, 6);
  for (const ex of [-0.055, 0.055]) {
    const eye = new THREE.Mesh(eyeGeo, hairMat);
    eye.position.set(ex, 1.62, -0.148);
    group.add(eye);
  }

  // Lengan kiri santai di samping
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.52, 8), jacketMat);
  leftArm.position.set(-0.27, 1.09, 0.01);
  leftArm.rotation.z = 0.1;
  group.add(leftArm);

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
  leftHand.position.set(-0.295, 0.82, 0.01);
  group.add(leftHand);

  // Lengan kanan terulur natural ke arah kamera selfie (tanpa model HP terlihat di tangan)
  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.54, 8), jacketMat);
  rightArm.position.set(0.26, 1.25, -0.2);
  rightArm.rotation.x = Math.PI * 0.44;
  rightArm.rotation.z = -0.14;
  group.add(rightArm);

  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
  rightHand.position.set(0.22, 1.3, -0.45);
  group.add(rightHand);

  return group;
}

/**
 * Gerbang Pulang Adat Toraja 3D (composite multi-part THREE.Group) di sisi Selatan (+X).
 * - Pintu kayu berengsel tertutup saat misi belum selesai, lalu terbuka lebar mulus saat 7/7 misi selesai.
 * - Cahaya portal biru-emas & suar vertikal hanya menyala ketika gerbang sudah terbuka.
 */
function createReturnGateGroup() {
  const group = new THREE.Group();
  group.name = 'Toraja_Return_Gate';
  // Putar 90 derajat pada sumbu Y agar lengkung gerbang menghadap Barat-Timur melintang di sumbu X (jalan datang dari -X ke +X)
  group.rotation.y = Math.PI * 0.5;

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#6b6258', roughness: 0.92, metalness: 0.04 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: '#3b2212', roughness: 0.78, metalness: 0.06 });
  const woodDoorMat = new THREE.MeshStandardMaterial({ color: '#59341b', roughness: 0.72, metalness: 0.08 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#2b1b11', roughness: 0.84, metalness: 0.05 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: '#8f2e1d', roughness: 0.65, metalness: 0.1 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#d4a357', roughness: 0.28, metalness: 0.78 });

  const portalVeilMat = new THREE.MeshBasicMaterial({
    color: '#5fa8ff',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const beaconMat = new THREE.MeshBasicMaterial({
    color: '#60a5fa',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#3b82f6',
    emissive: '#3b82f6',
    emissiveIntensity: 0.05,
    roughness: 0.25,
    metalness: 0.2,
  });

  const geometries = [];
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };

  // 1. Fondasi batu & sepasang pilar kayu utama
  const plinthGeo = trackGeo(new THREE.BoxGeometry(1.45, 0.95, 1.45));
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.44, 6.2, 12));
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.34, 12));
  const lanternGeo = trackGeo(new THREE.OctahedronGeometry(0.36, 1));

  for (const sx of [-3.3, 3.3]) {
    const plinth = new THREE.Mesh(plinthGeo, stoneMat);
    plinth.position.set(sx, 0.475, 0);
    plinth.userData.hotspotId = 'return_gate';
    group.add(plinth);

    const pillar = new THREE.Mesh(pillarGeo, woodDarkMat);
    pillar.position.set(sx, 3.9, 0);
    pillar.userData.hotspotId = 'return_gate';
    group.add(pillar);

    for (const cy of [1.4, 5.95]) {
      const collar = new THREE.Mesh(collarGeo, brassMat);
      collar.position.set(sx, cy, 0);
      group.add(collar);
    }

    const lantern = new THREE.Mesh(lanternGeo, lanternMat);
    lantern.position.set(sx, 7.25, 0);
    group.add(lantern);
  }

  // 2. Balok lintang & atap melengkung khas Tongkonan di atas gerbang
  const beamGeo = trackGeo(new THREE.BoxGeometry(8.2, 0.62, 0.95));
  const beam = new THREE.Mesh(beamGeo, woodDarkMat);
  beam.position.set(0, 6.5, 0);
  beam.userData.hotspotId = 'return_gate';
  group.add(beam);

  const trimGeo = trackGeo(new THREE.BoxGeometry(7.8, 0.22, 1.04));
  const trim = new THREE.Mesh(trimGeo, crimsonMat);
  trim.position.set(0, 6.5, 0);
  group.add(trim);

  const roofCenterGeo = trackGeo(new THREE.BoxGeometry(6.8, 0.45, 2.2));
  const roofCenter = new THREE.Mesh(roofCenterGeo, roofMat);
  roofCenter.position.set(0, 7.25, 0);
  group.add(roofCenter);

  const eaveGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.36, 2.1));
  const leftEave = new THREE.Mesh(eaveGeo, roofMat);
  leftEave.position.set(-4.35, 8.12, 0);
  leftEave.rotation.z = -0.46;
  group.add(leftEave);

  const rightEave = new THREE.Mesh(eaveGeo, roofMat);
  rightEave.position.set(4.35, 8.12, 0);
  rightEave.rotation.z = 0.46;
  group.add(rightEave);

  const ridgeFinialGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.28, 2.25));
  for (const fx of [-5.75, 5.75]) {
    const finial = new THREE.Mesh(ridgeFinialGeo, brassMat);
    finial.position.set(fx, 8.88, 0);
    group.add(finial);
  }

  // 3. Dua daun pintu kayu berengsel (kiri & kanan) yang membuka lebar saat semua misi selesai
  const doorGeo = trackGeo(new THREE.BoxGeometry(2.85, 5.45, 0.22));
  const barGeo = trackGeo(new THREE.BoxGeometry(2.45, 0.2, 0.3));

  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-2.9, 0.35, 0);
  const leftDoor = new THREE.Mesh(doorGeo, woodDoorMat);
  leftDoor.position.set(1.44, 2.75, 0);
  leftDoor.userData.hotspotId = 'return_gate';
  leftDoorPivot.add(leftDoor);
  const leftBar = new THREE.Mesh(barGeo, brassMat);
  leftBar.position.set(1.44, 2.75, 0);
  leftDoorPivot.add(leftBar);
  group.add(leftDoorPivot);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(2.9, 0.35, 0);
  const rightDoor = new THREE.Mesh(doorGeo, woodDoorMat);
  rightDoor.position.set(-1.44, 2.75, 0);
  rightDoor.userData.hotspotId = 'return_gate';
  rightDoorPivot.add(rightDoor);
  const rightBar = new THREE.Mesh(barGeo, brassMat);
  rightBar.position.set(-1.44, 2.75, 0);
  rightDoorPivot.add(rightBar);
  group.add(rightDoorPivot);

  // 4. Cahaya portal gerbang & suar vertikal menuju langit (hanya aktif saat misi selesai)
  const portalVeil = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 5.9)), portalVeilMat);
  portalVeil.position.set(0, 3.3, 0);
  portalVeil.visible = false;
  group.add(portalVeil);

  const beacon = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.95, 2.4, 72, 16, 1, true)),
    beaconMat
  );
  beacon.position.set(0, 36, 0);
  beacon.visible = false;
  group.add(beacon);

  return {
    group,
    leftDoorPivot,
    rightDoorPivot,
    portalVeil,
    portalVeilMat,
    beacon,
    beaconMat,
    lanternMat,
    dispose: () => {
      for (const g of geometries) g.dispose();
      stoneMat.dispose();
      woodDarkMat.dispose();
      woodDoorMat.dispose();
      roofMat.dispose();
      crimsonMat.dispose();
      brassMat.dispose();
      portalVeilMat.dispose();
      beaconMat.dispose();
      lanternMat.dispose();
    },
  };
}

/**
 * Inisialisasi penuh Scene 3D Jelajah Tongkonan (600m x 600m) menggunakan Vanilla Three.js di main.js.
 * Mengembalikan controller API agar antarmuka React dapat menyinkronkan settings, .glb swap,
 * wireframe, render distance (200m), dan reset spawn tanpa overhead React re-render.
 */
export function mountTongkonan3DScene(container, initialOptions) {
  const isSoftwareGl = detectSoftwareWebGL();
  let disposed = false;

  // State reaktif ringan yang disinkronkan dari UI
  let currentSettings = initialOptions.settings;
  let isSettingsOpen = Boolean(initialOptions.settingsOpen);
  let isPhoneOpen = Boolean(initialOptions.phoneOpen);
  let phoneCamera = {
    active: Boolean(initialOptions.phoneCameraState?.active),
    facing: initialOptions.phoneCameraState?.facing ?? 'rear',
    zoom: initialOptions.phoneCameraState?.zoom ?? 1,
    orientation: initialOptions.phoneCameraState?.orientation ?? 'portrait',
  };
  let isWireframe = Boolean(initialOptions.wireframe);
  let renderDistance =
    initialOptions.renderDistance ?? EXPLORATION_MAP_CONFIG.performance.defaultRenderDistance;
  const onTelemetry = initialOptions.onTelemetry;
  const onInspectHit = initialOptions.onInspectHit;
  const onContextLostChange = initialOptions.onContextLostChange;

  // --- 1. WebGLRenderer (Optimized untuk 70-90+ FPS) ---
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    stencil: false,
    powerPreference: 'high-performance',
  });
  const resolvePixelRatio = (quality) => {
    if (isSoftwareGl) return 1;
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'low') return Math.min(dpr, 0.85);
    if (quality === 'high') return Math.min(dpr, 1.75);
    return Math.min(dpr, EXPLORATION_MAP_CONFIG.performance.maxPixelRatio);
  };
  renderer.setPixelRatio(resolvePixelRatio(currentSettings.view?.graphicsQuality));
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  if (!isSoftwareGl) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // Shadow map di-update secara on-demand saat pemain berpindah >10m agar GPU tetap >70 FPS
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
  }

  renderer.domElement.className = 'block h-full w-full touch-none';
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  // --- 2. Scene, Horizon Fog (Minecraft-style), & PMREM RoomEnvironment ---
  const skyColor = new THREE.Color('#b9cfe3');
  const scene = new THREE.Scene();
  scene.background = skyColor;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envTarget = pmrem.fromScene(envScene, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.68;

  // --- 3. PerspectiveCamera & PointerLockControls ---
  const initialFov = currentSettings.view?.fov ?? 62;
  const camera = new THREE.PerspectiveCamera(
    initialFov,
    (container.clientWidth || window.innerWidth) /
      Math.max(container.clientHeight || window.innerHeight, 1),
    0.25,
    renderDistance + 10
  );

  const controls = new PointerLockControls(camera, document.body);
  controls.pointerSpeed = currentSettings.mouseSensitivity;

  const applyRenderDistanceToCameraAndFog = () => {
    camera.far = renderDistance + 10;
    camera.updateProjectionMatrix();
    const fogOn = currentSettings.view?.fogEnabled !== false;
    if (fogOn) {
      const fogNear = Math.round(renderDistance * EXPLORATION_MAP_CONFIG.performance.fogNearRatio);
      scene.fog = new THREE.Fog('#b9cfe3', fogNear, renderDistance);
    } else {
      scene.fog = null;
    }
  };
  applyRenderDistanceToCameraAndFog();

  // --- 4. Pencahayaan Multi-Sumber Sesuai Ketentuan Modul PDF (3 Jenis Cahaya) ---
  // (a) HemisphereLight: cahaya langit Toraja & pantulan tanah
  const hemiLight = new THREE.HemisphereLight('#dcecff', '#5c5240', 1.15);
  scene.add(hemiLight);

  // (b) DirectionalLight + Shadow Mapping proporsional: matahari dataran tinggi
  const sunLight = new THREE.DirectionalLight('#fff1d4', 2.35);
  sunLight.position.set(-44, 68, 38);
  const shadowHalf = EXPLORATION_MAP_CONFIG.performance.shadowFrustumHalf;
  const shadowSize = isSoftwareGl ? 512 : EXPLORATION_MAP_CONFIG.performance.shadowMapSize;
  sunLight.castShadow = !isSoftwareGl && currentSettings.view?.shadowsEnabled !== false;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.near = 8;
  sunLight.shadow.camera.far = 200;
  sunLight.shadow.camera.left = -shadowHalf;
  sunLight.shadow.camera.right = shadowHalf;
  sunLight.shadow.camera.top = shadowHalf;
  sunLight.shadow.camera.bottom = -shadowHalf;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // (c) SpotLight aksen hangat pada fasad ukiran Pa'ssura' & Tiang Tulak Somba Tongkonan utama
  const facadeSpot = new THREE.SpotLight('#ffd28c', 42, 48, Math.PI / 4.2, 0.55, 1.35);
  facadeSpot.position.set(-2, 11.5, 0);
  facadeSpot.target.position.set(11, 4.5, 0);
  facadeSpot.castShadow = false; // DirectionalLight menangani shadow utama agar FPS > 70
  scene.add(facadeSpot);
  scene.add(facadeSpot.target);

  // --- 5. Container Dunia 3D (.glb atau Fallback 600m x 600m) + Bangunan Tambahan + Avatar Selfie ---
  const worldContainer = new THREE.Group();
  worldContainer.name = 'World_Root_600x600';
  scene.add(worldContainer);

  const extraBuildingsGroup = new THREE.Group();
  extraBuildingsGroup.name = 'Custom_Tongkonan_Buildings';
  scene.add(extraBuildingsGroup);

  const selfieAvatar = createSelfieAvatarGroup();
  scene.add(selfieAvatar);

  const returnGate = createReturnGateGroup();
  scene.add(returnGate.group);
  let isReturnGateOpen = Boolean(initialOptions.returnGateOpen);
  let returnGateDoorAngle = isReturnGateOpen ? 1.95 : 0;

  // Custom GLSL Shaders ringan sesuai rekomendasi Modul UAS 2026 (riak air + partikel cahaya)
  const waterShaderUniforms = { uTime: { value: 0 } };
  const highlandParticles = createHighlandParticles(isSoftwareGl ? 48 : 96);
  scene.add(highlandParticles.points);

  let activeWorldRoot = null;
  let activeWorldCleanup = null;
  let activeTorchShader = null;
  let activeRotatingCrown = null;
  let activeTongkonanModel = null;
  let activeGuideModel = null;
  const activeHornNodes = [];
  let spatialEntries = [];
  let hasExplicitGroundSurfaces = false;
  let activeHalfExtent = EXPLORATION_MAP_CONFIG.halfExtent;
  let activeWalkableHalfExtent = EXPLORATION_MAP_CONFIG.walkableHalfExtent;
  let isGlb = false;
  let loadGeneration = 0;

  // Pre-allocated raycaster & scratch vectors untuk deteksi objek 3D saat memotret dengan HP
  const photoDetectRaycaster = new THREE.Raycaster();
  const photoDetectNdc = new THREE.Vector2();
  const photoDetectTargets = [];
  const photoDetectProj = new THREE.Vector3();
  const photoDetectDir = new THREE.Vector3();
  const photoDetectSamplePt = new THREE.Vector3();
  const photoDetectBox = new THREE.Box3();

  const meta = {
    mapLabel: 'Memuat Peta 3D...',
    mapDimensions: '500m × 500m',
    mapHalfExtent: 250,
    isGlb: false,
    isPermanentMap: false,
    loading: true,
    loadError: null,
    visibleMeshes: 0,
    totalMeshes: 0,
  };

  // Titik spawn aktif (dapat disesuaikan otomatis lewat public/models/map/manifest.json)
  const activeSpawn = {
    x: EXPLORATION_MAP_CONFIG.spawn.x,
    z: EXPLORATION_MAP_CONFIG.spawn.z,
  };

  // --- 6. Fisika Pemain & Pre-Allocated Scratch Math (Zero Allocation Loop) ---
  const player = {
    position: new THREE.Vector3(
      EXPLORATION_MAP_CONFIG.spawn.x,
      EXPLORATION_MAP_CONFIG.spawn.eyeHeight,
      EXPLORATION_MAP_CONFIG.spawn.z
    ),
    velocity: new THREE.Vector3(0, 0, 0),
    verticalSpeed: 0,
    grounded: true,
    pointerLocked: false,
    lastGroundX: Number.NaN,
    lastGroundZ: Number.NaN,
    cachedGroundY: 0,
    lastCullX: Number.NaN,
    lastCullZ: Number.NaN,
    lastShadowX: Number.NaN,
    lastShadowZ: Number.NaN,
  };

  const keysPressed = new Set();
  const dragState = { active: false, pointerId: -1, moved: false, lastX: 0, lastY: 0 };
  const touchInput = { moveX: 0, moveY: 0, sprint: false };

  const UP = new THREE.Vector3(0, 1, 0);
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const moveDir = new THREE.Vector3();
  const rayOrigin = new THREE.Vector3();
  const rayDown = new THREE.Vector3(0, -1, 0);
  const rayUp = new THREE.Vector3(0, 1, 0);
  const downRaycaster = new THREE.Raycaster();
  const pickRaycaster = new THREE.Raycaster();
  const wallRaycaster = new THREE.Raycaster();
  const ceilingRaycaster = new THREE.Raycaster();
  const wallRayDir = new THREE.Vector3();
  const wallRayOrigin = new THREE.Vector3();
  const normalMatrixTemp = new THREE.Matrix3();
  const hitNormalTemp = new THREE.Vector3();
  const pickNdc = new THREE.Vector2();
  const lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const savedRearQuat = new THREE.Quaternion();
  const nearbyMeshes = [];
  const nearbyWallMeshes = [];
  const solidBuildingEntries = [];

  // Radius tubuh 0.22m: muat mulus naik tangga Tongkonan (lebar bersih 0.62m) & pintu masuk (1.06m),
  // sekaligus memblokir dinding, tiang, pagar teras, dan kolong secara solid.
  const PLAYER_RADIUS = 0.22;
  const WALL_RAY_HEIGHTS = [0.48, 0.96, 1.42];
  const WALL_LATERAL_OFFSETS = [0, -0.12, 0.12];

  const isBlockedHorizontally = (px, feetY, pz, dirX, dirZ, stepDist) => {
    if (solidBuildingEntries.length === 0) return false;
    const reach = stepDist + PLAYER_RADIUS + 0.18;
    const minYCheck = feetY + 0.36;
    const maxYCheck = feetY + 1.56;

    nearbyWallMeshes.length = 0;
    for (let i = 0; i < solidBuildingEntries.length; i++) {
      const e = solidBuildingEntries[i];
      if (!e.mesh.visible) continue;
      if (maxYCheck < e.minY || minYCheck > e.maxY) continue;
      if (
        px + reach < e.minX ||
        px - reach > e.maxX ||
        pz + reach < e.minZ ||
        pz - reach > e.maxZ
      ) {
        continue;
      }
      nearbyWallMeshes.push(e.mesh);
    }
    if (nearbyWallMeshes.length === 0) return false;

    wallRayDir.set(dirX, 0, dirZ).normalize();
    const perpX = -wallRayDir.z;
    const perpZ = wallRayDir.x;
    wallRaycaster.near = 0.02;
    wallRaycaster.far = stepDist + PLAYER_RADIUS;

    for (let h = 0; h < WALL_RAY_HEIGHTS.length; h++) {
      const ry = feetY + WALL_RAY_HEIGHTS[h];
      for (let o = 0; o < WALL_LATERAL_OFFSETS.length; o++) {
        const lat = WALL_LATERAL_OFFSETS[o];
        wallRayOrigin.set(px + perpX * lat, ry, pz + perpZ * lat);
        wallRaycaster.set(wallRayOrigin, wallRayDir);
        const hits = wallRaycaster.intersectObjects(nearbyWallMeshes, false);
        if (hits.length > 0) return true;
      }
    }
    return false;
  };

  const hasCeilingAbove = (px, eyeY, pz, upwardDist) => {
    if (solidBuildingEntries.length === 0) return false;
    const headClearance = 0.22;
    const checkTop = eyeY + headClearance + upwardDist;
    nearbyWallMeshes.length = 0;
    for (let i = 0; i < solidBuildingEntries.length; i++) {
      const e = solidBuildingEntries[i];
      if (!e.mesh.visible) continue;
      if (px + PLAYER_RADIUS < e.minX || px - PLAYER_RADIUS > e.maxX) continue;
      if (pz + PLAYER_RADIUS < e.minZ || pz - PLAYER_RADIUS > e.maxZ) continue;
      if (checkTop < e.minY || eyeY > e.maxY) continue;
      nearbyWallMeshes.push(e.mesh);
    }
    if (nearbyWallMeshes.length === 0) return false;

    wallRayOrigin.set(px, eyeY, pz);
    ceilingRaycaster.set(wallRayOrigin, rayUp);
    ceilingRaycaster.near = 0.02;
    ceilingRaycaster.far = headClearance + upwardDist;
    return ceilingRaycaster.intersectObjects(nearbyWallMeshes, false).length > 0;
  };

  let inSelfieMode = false;
  let selfieYaw = EXPLORATION_MAP_CONFIG.spawn.initialYawRad;
  let selfiePitch = 0.06;

  let fpsSamples = 0;
  let fpsAccum = 0;
  let lastFps = 75;
  let telemetryTimer = 0;
  let elapsedShaderTime = 0;
  let crownBoostSpin = 0;

  // --- Distance Culling ala Minecraft (batas renderDistance = 200m) ---
  const updateDistanceCulling = (px, pz) => {
    let visibleCount = 0;
    for (let i = 0; i < spatialEntries.length; i++) {
      const e = spatialEntries[i];
      if (e.alwaysVisible) {
        e.mesh.visible = true;
        visibleCount += 1;
        continue;
      }
      const dx = e.cx - px;
      const dz = e.cz - pz;
      const lim = renderDistance + e.radius;
      const inRange = dx * dx + dz * dz <= lim * lim;
      if (e.mesh.visible !== inRange) {
        e.mesh.visible = inRange;
      }
      if (inRange) visibleCount += 1;
    }
    player.lastCullX = px;
    player.lastCullZ = pz;
    meta.visibleMeshes = visibleCount;
    meta.totalMeshes = spatialEntries.length;
  };

  // --- On-Demand Shadow Map Update ---
  const refreshShadowAnchor = (px, groundY, pz) => {
    if (isSoftwareGl) return;
    sunLight.target.position.set(px, groundY, pz);
    sunLight.target.updateMatrixWorld();
    sunLight.position.set(px - 44, groundY + 68, pz + 38);
    sunLight.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = true;
    player.lastShadowX = px;
    player.lastShadowZ = pz;
  };

  // --- Spatial AABB Ground Raycast (hanya memindai tanah, lantai & tangga; menolak pohon & atap) ---
  const queryGroundY = (x, z, castFromY, forceRaycast = false) => {
    if (!isGlb && !forceRaycast && Math.hypot(x, z) > 36) {
      return getProceduralTerrainHeight(x, z);
    }

    nearbyMeshes.length = 0;
    for (let i = 0; i < spatialEntries.length; i++) {
      const e = spatialEntries[i];
      if (!e.collidable || e.noClimb) continue;
      if (hasExplicitGroundSurfaces && !e.isGroundSurface) continue;
      if (x >= e.minX && x <= e.maxX && z >= e.minZ && z <= e.maxZ) {
        nearbyMeshes.push(e.mesh);
      }
    }

    if (nearbyMeshes.length > 0) {
      rayOrigin.set(x, castFromY, z);
      downRaycaster.set(rayOrigin, rayDown);
      downRaycaster.near = 0.05;
      downRaycaster.far = 420;
      const hits = downRaycaster.intersectObjects(nearbyMeshes, false);
      for (let i = 0; i < hits.length; i++) {
        const hit = hits[i];
        // Tolak bidang vertikal/terlalu curam (dinding, tiang, batang pohon) agar tidak bisa dipanjat
        if (hit.face) {
          normalMatrixTemp.getNormalMatrix(hit.object.matrixWorld);
          hitNormalTemp.copy(hit.face.normal).applyMatrix3(normalMatrixTemp).normalize();
          if (Math.abs(hitNormalTemp.y) < 0.55) continue;
        }
        return hit.point.y;
      }
    }

    return isGlb
      ? EXPLORATION_MAP_CONFIG.spawn.fallbackGroundY
      : getProceduralTerrainHeight(x, z);
  };

  // --- Teleport ke Titik Spawn Oranye (X: +45m, Z: +180m) ---
  const placePlayerAtSpawn = () => {
    const { eyeHeight, initialYawRad, initialPitchRad } = EXPLORATION_MAP_CONFIG.spawn;
    const x = activeSpawn.x;
    const z = activeSpawn.z;
    const groundY = queryGroundY(x, z, 260, true);
    player.position.set(x, groundY + eyeHeight, z);
    player.velocity.set(0, 0, 0);
    player.verticalSpeed = 0;
    player.grounded = true;
    player.lastGroundX = x;
    player.lastGroundZ = z;
    player.cachedGroundY = groundY;

    camera.position.copy(player.position);
    lookEuler.set(initialPitchRad, initialYawRad, 0, 'YXZ');
    camera.quaternion.setFromEuler(lookEuler);
    savedRearQuat.copy(camera.quaternion);
    selfieYaw = initialYawRad;
    selfiePitch = 0.06;

    updateDistanceCulling(x, z);
    refreshShadowAnchor(x, groundY, z);
  };

  // --- Raycasting Interaktif untuk Inspeksi Objek Budaya & Mesh .glb ---
  const performRaycastInspect = (ndcX, ndcY) => {
    nearbyMeshes.length = 0;
    const px = player.position.x;
    const pz = player.position.z;
    const pickLimit = Math.min(140, renderDistance);

    for (let i = 0; i < spatialEntries.length; i++) {
      const e = spatialEntries[i];
      if (!e.mesh.visible) continue;
      if (e.alwaysVisible) {
        nearbyMeshes.push(e.mesh);
        continue;
      }
      const dx = e.cx - px;
      const dz = e.cz - pz;
      const lim = pickLimit + e.radius;
      if (dx * dx + dz * dz <= lim * lim) {
        nearbyMeshes.push(e.mesh);
      }
    }

    if (nearbyMeshes.length === 0) return;

    pickNdc.set(ndcX, ndcY);
    pickRaycaster.setFromCamera(pickNdc, camera);
    pickRaycaster.near = 0.2;
    pickRaycaster.far = pickLimit;

    const hits = pickRaycaster.intersectObjects(nearbyMeshes, false);
    if (hits.length === 0) {
      onInspectHit?.(null);
      return;
    }

    const first = hits[0];
    const hotspotId = findHotspotInAncestors(first.object);
    const pt = [
      Number(first.point.x.toFixed(1)),
      Number(first.point.y.toFixed(1)),
      Number(first.point.z.toFixed(1)),
    ];

    if (hotspotId && CULTURAL_HOTSPOTS[hotspotId]) {
      soundEngine.playSelect();
      if (hotspotId === 'north_monolith') {
        crownBoostSpin = 6.5; // Memicu animasi rotasi saat menhir Utara diklik
      }
      const info = CULTURAL_HOTSPOTS[hotspotId];
      onInspectHit?.({
        title: info.title,
        category: info.category,
        description: info.description,
        distance: Number(first.distance.toFixed(1)),
        hitPoint: pt,
      });
      return;
    }

    const hierarchyName = getHierarchyName(first.object);
    const matchedCultural = matchHotspotByMeshName(hierarchyName);
    if (matchedCultural) {
      soundEngine.playSelect();
      onInspectHit?.({
        title: matchedCultural.title,
        category: matchedCultural.category,
        description: matchedCultural.description,
        distance: Number(first.distance.toFixed(1)),
        hitPoint: pt,
      });
      return;
    }

    // Abaikan mesh lingkungan biasa (daun, pohon, tanah mentah) agar tetap imersif
    onInspectHit?.(null);
  };

  // --- Loader Dunia 3D: .glb/.gltf (GLTFLoader + DRACOLoader) atau Procedural Fallback ---
  const clearExtraBuildings = () => {
    solidBuildingEntries.length = 0;
    activeTongkonanModel = null;
    activeGuideModel = null;
    activeHornNodes.length = 0;
    while (extraBuildingsGroup.children.length > 0) {
      const child = extraBuildingsGroup.children[0];
      extraBuildingsGroup.remove(child);
      disposeObjectTree(child);
    }
  };

  const clearCurrentWorld = () => {
    while (worldContainer.children.length > 0) {
      worldContainer.remove(worldContainer.children[0]);
    }
    clearExtraBuildings();
    if (activeWorldCleanup) {
      activeWorldCleanup();
      activeWorldCleanup = null;
    }
    activeWorldRoot = null;
    activeTorchShader = null;
    activeRotatingCrown = null;
    spatialEntries = [];
  };

  /**
   * Memuat bangunan bangunan_tongkonan.glb dari public/models/map/bangunan_tongkonan.glb
   * dan menempatkannya menapak di permukaan tanah peta pada koordinat CUSTOM_TONGKONAN_CONFIG.
   */
  const loadCustomTongkonanOnMap = (genId) => {
    const { url, x, z, yOffset, scale, rotationY, hotspotId } = CUSTOM_TONGKONAN_CONFIG;
    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    loader.setDRACOLoader(draco);

    loader.load(
      url,
      (gltf) => {
        draco.dispose();
        if (disposed || genId !== loadGeneration) {
          disposeObjectTree(gltf.scene);
          return;
        }

        const model = gltf.scene;
        model.name = 'Bangunan_Tongkonan_Custom';
        model.scale.setScalar(scale);
        model.rotation.y = rotationY;

        // Hitung bounding box agar bagian bawah model tepat menapak tanah peta
        model.updateMatrixWorld(true);
        const bbox = new THREE.Box3().setFromObject(model);
        const minY = Number.isFinite(bbox.min.y) ? bbox.min.y : 0;
        const groundY = queryGroundY(x, z, 260, true);
        model.position.set(x, groundY - minY + yOffset, z);

        model.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = !isSoftwareGl;
            obj.receiveShadow = true;
            obj.frustumCulled = true;
            if (hotspotId) {
              obj.userData.hotspotId = hotspotId;
            }
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const mat of mats) {
              if (mat && mat.map) {
                mat.map.anisotropy = 2;
              }
            }
          }
        });

        setTreeWireframe(model, isWireframe);
        extraBuildingsGroup.add(model);
        activeTongkonanModel = model;
        // Pastikan transform akhir (termasuk rotationY: 0, Math.PI, dll.) sudah terhitung penuh di matrixWorld
        model.updateMatrixWorld(true);

        // Simpan referensi node tanduk kerbau / Kabongo untuk deteksi framing foto yang presisi
        activeHornNodes.length = 0;
        model.traverse((obj) => {
          const n = obj.name || '';
          if (/^Buffalo_Horns_TandukTedong|^Kabongo_(West|Center|East)_(Brown|Black)$/i.test(n)) {
            activeHornNodes.push(obj);
          }
        });

        // Klasifikasi kolisi solid bangunan_tongkonan.glb:
        //  - Lantai interior, anak tangga, teras & dek papan bawah (cek langsung nama mesh agar pagar tidak ikut) -> walkable
        //  - Atap, bubungan, ujung perahu (prow), gable & plafon -> noClimb: true (tidak bisa naik ke atas atap)
        //  - Dinding, tiang, pagar, sekat & struktur bangunan -> solid horizontal blocker (tidak bisa ditembus)
        const walkableMeshRegex =
          /stair_tread|floor_interior|floor_sali|floor_tangdo|floor_sumbung|floor_girder|porch_landing|porch_deck|lower_deck_plank|plinth_base|plinth_cap|porch_plinth/i;
        const roofOrUpperRegex = /roof|prow|gable|ridge|ceiling|soffit|fascia|batten|rattan/i;
        const lowFloorOnlyRegex = /stair_tread|plinth_base|plinth_cap|porch_plinth/i;
        const meshBox = new THREE.Box3();

        const buildingEntries = buildSpatialIndex(model, null).map((entry) => {
          const meshName = entry.mesh.name || '';
          const hName = getHierarchyName(entry.mesh);
          const isRoofPart = roofOrUpperRegex.test(hName);
          const isWalkablePart = !isRoofPart && walkableMeshRegex.test(meshName);

          meshBox.setFromObject(entry.mesh);
          if (!meshBox.isEmpty() && !lowFloorOnlyRegex.test(meshName)) {
            solidBuildingEntries.push({
              mesh: entry.mesh,
              minX: meshBox.min.x,
              maxX: meshBox.max.x,
              minY: meshBox.min.y,
              maxY: meshBox.max.y,
              minZ: meshBox.min.z,
              maxZ: meshBox.max.z,
            });
          }

          return {
            ...entry,
            collidable: true,
            isGroundSurface: isWalkablePart,
            noClimb: isRoofPart,
          };
        });
        spatialEntries.push(...buildingEntries);
        updateDistanceCulling(player.position.x, player.position.z);

        if (!isSoftwareGl) {
          renderer.shadowMap.needsUpdate = true;
        }
      },
      undefined,
      (err) => {
        draco.dispose();
        console.error(`Gagal memuat model bangunan ${url}:`, err);
      }
    );
  };

  /**
   * Memuat model 3D pemandu wisata dari public/models/map/indonesia-guide.glb
   * dan menempatkannya menapak di permukaan tanah pada posisi titik kuning denah.
   */
  const loadCustomGuideOnMap = (genId) => {
    const { url, x, z, yOffset, scale, rotationY, hotspotId } = CUSTOM_GUIDE_CONFIG;
    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    loader.setDRACOLoader(draco);

    loader.load(
      url,
      (gltf) => {
        draco.dispose();
        if (disposed || genId !== loadGeneration) {
          disposeObjectTree(gltf.scene);
          return;
        }

        const model = gltf.scene;
        model.name = 'Indonesia_Guide_NPC';
        model.scale.setScalar(scale);
        model.rotation.y = rotationY;

        // Hitung bounding box agar telapak kaki pemandu tepat menapak tanah peta
        model.updateMatrixWorld(true);
        const bbox = new THREE.Box3().setFromObject(model);
        const minY = Number.isFinite(bbox.min.y) ? bbox.min.y : 0;
        const groundY = queryGroundY(x, z, 260, true);
        model.position.set(x, groundY - minY + yOffset, z);
        model.updateMatrixWorld(true);

        const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        model.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = !isSoftwareGl;
            obj.receiveShadow = true;
            obj.frustumCulled = true;
            obj.matrixAutoUpdate = false;
            if (hotspotId) {
              obj.userData.hotspotId = hotspotId;
            }
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const mat of mats) {
              if (mat && mat.map) {
                mat.map.anisotropy = maxAniso;
              }
            }
          }
        });

        setTreeWireframe(model, isWireframe);
        extraBuildingsGroup.add(model);
        activeGuideModel = model;

        // Daftarkan ke spatial index agar ikut distance culling & raycasting inspeksi
        const guideEntries = buildSpatialIndex(model, null).map((entry) => ({
          ...entry,
          isGroundSurface: false,
        }));
        spatialEntries.push(...guideEntries);
        updateDistanceCulling(player.position.x, player.position.z);

        if (!isSoftwareGl) {
          renderer.shadowMap.needsUpdate = true;
        }
      },
      undefined,
      (err) => {
        draco.dispose();
        console.error(`Gagal memuat model pemandu ${url}:`, err);
      }
    );
  };

  /**
   * Membuat 2 obor adat penyambut (Custom GLSL Shader) di sisi gerbang spawn pada peta .glb
   * sehingga syarat "Custom Shader (efek cahaya obor)" Modul PDF 2026 selalu aktif pada peta permanen.
   */
  const createGlbEntryTorches = (glbRoot) => {
    const torchGroup = new THREE.Group();
    torchGroup.name = 'Obor_Adat_GLSL_Shader_Group';

    const torchShaderMat = createTorchFlameShaderMaterial();
    const postGeo = new THREE.CylinderGeometry(0.1, 0.13, 2.2, 6);
    const bowlGeo = new THREE.CylinderGeometry(0.22, 0.13, 0.26, 6);
    const flameGeo = new THREE.PlaneGeometry(0.65, 1.0, 4, 8);
    flameGeo.translate(0, 0.5, 0);

    const postMat = new THREE.MeshStandardMaterial({ color: '#4d3221', roughness: 0.85, metalness: 0.05 });
    const bowlMat = new THREE.MeshStandardMaterial({ color: '#5c5852', roughness: 0.9, metalness: 0.1 });

    // Raycast ketinggian tanah TerrainChunk .glb saja (menghindari tajuk pohon)
    const groundOnlyMeshes = [];
    glbRoot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const hn = getHierarchyName(obj);
      if (/terrain|ground|platform|deck/i.test(hn) && !/nonsolid|leaves|water/i.test(hn)) {
        groundOnlyMeshes.push(obj);
      }
    });

    const tempRay = new THREE.Raycaster();
    const tempOrigin = new THREE.Vector3();
    const sampleY = (tx, tz) => {
      tempOrigin.set(tx, 260, tz);
      tempRay.set(tempOrigin, rayDown);
      tempRay.near = 0.05;
      tempRay.far = 520;
      const hits =
        groundOnlyMeshes.length > 0
          ? tempRay.intersectObjects(groundOnlyMeshes, false)
          : tempRay.intersectObject(glbRoot, true);
      return hits.length > 0 ? hits[0].point.y : EXPLORATION_MAP_CONFIG.spawn.fallbackGroundY;
    };

    const offsets = [
      [5.5, -4.2],
      [5.5, 4.2],
    ];

    for (let i = 0; i < offsets.length; i++) {
      const tx = activeSpawn.x + offsets[i][0];
      const tz = activeSpawn.z + offsets[i][1];
      const ty = sampleY(tx, tz);

      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(tx, ty + 1.1, tz);
      post.castShadow = !isSoftwareGl;
      post.userData.hotspotId = 'ceremonial_torch';
      torchGroup.add(post);

      const bowl = new THREE.Mesh(bowlGeo, bowlMat);
      bowl.position.set(tx, ty + 2.25, tz);
      bowl.userData.hotspotId = 'ceremonial_torch';
      torchGroup.add(bowl);

      const flameA = new THREE.Mesh(flameGeo, torchShaderMat);
      flameA.position.set(tx, ty + 2.34, tz);
      flameA.rotation.y = Math.PI * 0.25;
      flameA.userData.hotspotId = 'ceremonial_torch';
      torchGroup.add(flameA);

      const flameB = new THREE.Mesh(flameGeo, torchShaderMat);
      flameB.position.set(tx, ty + 2.34, tz);
      flameB.rotation.y = -Math.PI * 0.25;
      flameB.userData.hotspotId = 'ceremonial_torch';
      torchGroup.add(flameB);
    }

    torchGroup.updateMatrixWorld(true);
    torchGroup.traverse((o) => {
      if (o !== torchGroup) o.matrixAutoUpdate = false;
    });

    return {
      torchGroup,
      torchShaderMat,
      dispose: () => {
        postGeo.dispose();
        bowlGeo.dispose();
        flameGeo.dispose();
        postMat.dispose();
        bowlMat.dispose();
        torchShaderMat.dispose();
      },
    };
  };

  const mountWorldRoot = (
    root,
    collisionList,
    label,
    glbFlag,
    permanentFlag,
    errorMsg,
    cleanupFn,
    extras = {}
  ) => {
    const currentGen = loadGeneration;
    clearCurrentWorld();

    let combinedRoot = root;
    let combinedCleanup = cleanupFn;
    let torchMat = extras.torchShaderMaterial ?? null;

    if (glbFlag) {
      root.updateMatrixWorld(true);
      const tmpBox = new THREE.Box3();
      const tmpSize = new THREE.Vector3();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          tmpBox.setFromObject(obj);
          tmpBox.getSize(tmpSize);
          const hn = getHierarchyName(obj);
          const isTerrainOrWater = /terrain|ground|water/i.test(hn);
          const isHighPolyFoliage = /leaves|foliage|nonsolid/i.test(hn);
          const isLargeGround = Math.max(tmpSize.x, tmpSize.z) > 120 && tmpSize.y < 30;

          // Optimasi GPU >70 FPS: terrain & dedaunan masif (110k+ tris) tidak melempar shadow map,
          // sementara batang pohon, batu, platform, & landmark tetap melempar bayangan tajam
          obj.castShadow = !isSoftwareGl && !isTerrainOrWater && !isHighPolyFoliage && !isLargeGround;
          obj.receiveShadow = !isHighPolyFoliage;
          obj.frustumCulled = true;
          obj.matrixAutoUpdate = false;

          // Optimasi tekstur PBR hasil ekspor Blender (.glb) & Custom GLSL Water Ripple pada permukaan air
          const isWaterSurface = /water|pond|lake|river|telaga|kolam/i.test(hn);
          if (isWaterSurface && obj.material) {
            if (Array.isArray(obj.material)) {
              obj.material = obj.material.map((m) =>
                applyWaterRippleShader(m, waterShaderUniforms)
              );
            } else {
              obj.material = applyWaterRippleShader(obj.material, waterShaderUniforms);
            }
          } else {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const mat of mats) {
              if (mat && mat.map) {
                mat.map.anisotropy = 2;
              }
            }
          }
        }
      });

      // Bungkus .glb dalam hierarki Scene Graph + Obor Adat GLSL Shader (ketentuan Modul 2026)
      const wrapper = new THREE.Group();
      wrapper.name = permanentFlag ? 'Permanent_GLB_SceneGraph_Root' : 'Preview_GLB_SceneGraph_Root';
      root.name = root.name || 'Blender_Map_500x500';
      wrapper.add(root);

      const torches = createGlbEntryTorches(root);
      wrapper.add(torches.torchGroup);

      combinedRoot = wrapper;
      torchMat = torches.torchShaderMat;
      combinedCleanup = () => {
        cleanupFn?.();
        torches.dispose();
      };
    }

    setTreeWireframe(combinedRoot, isWireframe);
    worldContainer.add(combinedRoot);
    activeWorldRoot = combinedRoot;
    activeWorldCleanup = combinedCleanup;
    activeTorchShader = torchMat;
    activeRotatingCrown = extras.rotatingCrown ?? null;
    isGlb = glbFlag;

    const collisionSet = collisionList ? new Set(collisionList) : null;
    spatialEntries = buildSpatialIndex(combinedRoot, collisionSet);
    hasExplicitGroundSurfaces = spatialEntries.some((e) => e.isGroundSurface);

    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxSpan = isFinite(size.x) && isFinite(size.z) ? Math.max(size.x, size.z) : 500;
    const computedHalf = Math.max(120, Math.round(maxSpan * 0.5));
    activeHalfExtent = computedHalf;
    activeWalkableHalfExtent = Math.max(100, computedHalf - 6);

    const dimText =
      isFinite(size.x) && isFinite(size.z) && size.x > 0.1
        ? `${Math.round(size.x)}m × ${Math.round(size.z)}m`
        : '500m × 500m';

    meta.mapLabel = label;
    meta.mapDimensions = dimText;
    meta.mapHalfExtent = activeHalfExtent;
    meta.isGlb = glbFlag;
    meta.isPermanentMap = permanentFlag;
    meta.loading = false;
    meta.loadError = errorMsg;

    onInspectHit?.(null);
    // Posisikan Gerbang Pulang tepat di tanah pada sumbu +X (sesuai pentagon biru di peta)
    const gateX = Math.min(EXPLORATION_MAP_CONFIG.returnGate.x, activeWalkableHalfExtent - 10);
    const gateZ = EXPLORATION_MAP_CONFIG.returnGate.z;
    const gateGroundY = queryGroundY(gateX, gateZ, 260, true);
    returnGate.group.position.set(gateX, gateGroundY - 0.12, gateZ);
    placePlayerAtSpawn();

    // Muat bangunan bangunan_tongkonan.glb & model pemandu indonesia-guide-2nd.glb di atas peta yang aktif
    loadCustomTongkonanOnMap(currentGen);
    loadCustomGuideOnMap(currentGen);
  };

  const loadFallbackProcedural = (errorMsg = null) => {
    const world = createProceduralTongkonanWorld();
    mountWorldRoot(
      world.group,
      world.collisionMeshes,
      'Toraja Default 600×600m (public/models/map/)',
      false,
      false,
      errorMsg,
      world.dispose,
      {
        torchShaderMaterial: world.torchShaderMaterial,
        rotatingCrown: world.rotatingCrown,
      }
    );
  };

  const parseGlbBuffer = async (buffer, fileName, genId, isPermanent) => {
    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    loader.setDRACOLoader(draco);

    try {
      const gltf = await new Promise((resolve, reject) => {
        loader.parse(buffer, '', resolve, reject);
      });
      if (disposed || genId !== loadGeneration) {
        disposeObjectTree(gltf.scene);
        return;
      }
      mountWorldRoot(
        gltf.scene,
        null,
        fileName,
        true,
        isPermanent,
        null,
        () => disposeObjectTree(gltf.scene)
      );
    } finally {
      draco.dispose();
    }
  };

  const tryFetchGlbUrl = async (url) => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') ?? '';
      if (contentType.includes('text/html')) return null;
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 12) return null;
      const view = new DataView(buf);
      const magic = view.getUint32(0, true);
      const firstChar = view.getUint8(0);
      // 0x46546C67 === 'glTF' binary (.glb) atau 0x7B === '{' (.gltf)
      if (magic === 0x46546c67 || firstChar === 0x7b) {
        return buf;
      }
      return null;
    } catch {
      return null;
    }
  };

  const loadMapSource = async (customFile) => {
    const myGen = ++loadGeneration;
    meta.loading = true;
    meta.loadError = null;

    if (customFile) {
      try {
        await parseGlbBuffer(customFile.buffer.slice(0), customFile.name, myGen, false);
      } catch (err) {
        if (disposed || myGen !== loadGeneration) return;
        const msg = err instanceof Error ? err.message : 'Gagal memuat file .glb.';
        loadFallbackProcedural(`Gagal membaca ${customFile.name}: ${msg}`);
      }
      return;
    }

    // 1. Cek manifest permanen di public/models/map/manifest.json
    const candidateUrls = [];
    let manifestPermanent = true;

    try {
      const manifestRes = await fetch(EXPLORATION_MAP_CONFIG.mapManifestUrl);
      if (manifestRes.ok) {
        const ct = manifestRes.headers.get('content-type') ?? '';
        if (!ct.includes('text/html')) {
          const manifest = await manifestRes.json();
          if (manifest && typeof manifest.file === 'string' && manifest.file.trim()) {
            const cleaned = manifest.file.trim().replace(/^\/+/, '');
            candidateUrls.push({
              url: `${EXPLORATION_MAP_CONFIG.mapFolderBaseUrl}${cleaned}`,
              name: cleaned,
            });
          }
          if (typeof manifest?.permanent === 'boolean') {
            manifestPermanent = manifest.permanent;
          }
          if (typeof manifest?.spawn?.x === 'number' && typeof manifest?.spawn?.z === 'number') {
            activeSpawn.x = manifest.spawn.x;
            activeSpawn.z = manifest.spawn.z;
          }
        }
      }
    } catch {
      // Manifest opsional — lanjut cek file default folder map
    }

    // 2. Fallback cek langsung file hutan-toraja-500m.glb di public/models/map/
    candidateUrls.push(
      { url: EXPLORATION_MAP_CONFIG.defaultGlbUrl, name: 'hutan-toraja-500m.glb' },
      { url: '/models/map/tongkonan_map.glb', name: 'tongkonan_map.glb' },
      { url: EXPLORATION_MAP_CONFIG.legacyGlbUrl, name: 'tongkonan_map.glb' }
    );

    const seen = new Set();
    for (const cand of candidateUrls) {
      if (seen.has(cand.url)) continue;
      seen.add(cand.url);
      const buf = await tryFetchGlbUrl(cand.url);
      if (buf && !disposed && myGen === loadGeneration) {
        await parseGlbBuffer(buf, cand.name, myGen, manifestPermanent);
        return;
      }
    }

    if (!disposed && myGen === loadGeneration) {
      loadFallbackProcedural(null);
    }
  };

  // --- 7. Event Listeners (Keyboard, Desktop Free Mouse-Look + PointerLock, Mobile Touch Swipe, Resize) ---
  let ignoreNextUnlock = false;
  const hoverMouse = {
    hasLast: false,
    lastX: 0,
    lastY: 0,
    edgeTurnRate: 0,
  };

  const isDesktopFreeLook = () =>
    currentSettings.deviceMode !== 'mobile' && !isSettingsOpen && !isPhoneOpen;

  const updateCanvasCursor = () => {
    if (isDesktopFreeLook()) {
      renderer.domElement.style.cursor = 'none';
    } else if (currentSettings.deviceMode === 'mobile') {
      renderer.domElement.style.cursor = 'default';
    } else {
      renderer.domElement.style.cursor = isPhoneOpen && phoneCamera.active ? 'grab' : 'default';
    }
  };
  updateCanvasCursor();

  const unlockPointerSafely = () => {
    hoverMouse.hasLast = false;
    hoverMouse.edgeTurnRate = 0;
    if (controls.isLocked || document.pointerLockElement === document.body) {
      ignoreNextUnlock = true;
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore
      }
    }
  };

  const requestBodyPointerLock = () => {
    try {
      const res = document.body.requestPointerLock?.();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {
          // Browser membutuhkan klik langsung atau iframe membatasi PointerLock — fallback hover + edge-turn tetap aktif
        });
      }
    } catch {
      // Fallback hover + edge-turn tetap aktif
    }
  };

  const lockPointerSafely = () => {
    if (disposed || !isDesktopFreeLook() || inSelfieMode) return;
    if (document.pointerLockElement === document.body) {
      controls.isLocked = true;
      player.pointerLocked = true;
      hoverMouse.edgeTurnRate = 0;
      return;
    }
    requestBodyPointerLock();
  };

  // Jika PointerLock sudah langsung aktif dari klik tombol "Jelajah 3D", sinkronkan segera
  if (document.pointerLockElement === document.body && isDesktopFreeLook()) {
    controls.isLocked = true;
    player.pointerLocked = true;
  }

  const onControlsLock = () => {
    player.pointerLocked = true;
    hoverMouse.hasLast = false;
    hoverMouse.edgeTurnRate = 0;
    updateCanvasCursor();
  };
  const onControlsUnlock = () => {
    player.pointerLocked = false;
    hoverMouse.hasLast = false;
    hoverMouse.edgeTurnRate = 0;
    ignoreNextUnlock = false;
    updateCanvasCursor();
  };
  controls.addEventListener('lock', onControlsLock);
  controls.addEventListener('unlock', onControlsUnlock);

  const onKeyDown = (e) => {
    if (isSettingsOpen) return;
    const target = e.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

    const keyStr = formatKeyDisplay(e.key);
    keysPressed.add(keyStr.toLowerCase());

    const binds = currentSettings.keybinds;
    if (e.key === ' ') e.preventDefault();

    if (matchesKeybind(e.key, binds.jump) && player.grounded) {
      player.verticalSpeed = EXPLORATION_MAP_CONFIG.movement.jumpVelocity;
      player.grounded = false;
    }

    if (
      binds.interact !== 'Left Click' &&
      binds.interact !== 'Right Click' &&
      matchesKeybind(e.key, binds.interact)
    ) {
      performRaycastInspect(0, 0);
    }
  };

  const onKeyUp = (e) => {
    const keyStr = formatKeyDisplay(e.key);
    keysPressed.delete(keyStr.toLowerCase());
  };

  const onBlur = () => {
    keysPressed.clear();
    dragState.active = false;
    dragState.pointerId = -1;
    hoverMouse.hasLast = false;
    hoverMouse.edgeTurnRate = 0;
    touchInput.moveX = 0;
    touchInput.moveY = 0;
    touchInput.sprint = false;
  };

  const onPointerLeaveWindow = () => {
    hoverMouse.hasLast = false;
    hoverMouse.edgeTurnRate = 0;
  };

  const onPointerDown = (e) => {
    if (isSettingsOpen) return;
    const binds = currentSettings.keybinds;

    if (controls.isLocked) {
      if (
        (binds.interact === 'Left Click' && e.button === 0) ||
        (binds.interact === 'Right Click' && e.button === 2)
      ) {
        performRaycastInspect(0, 0);
      }
      return;
    }

    // Mode Desktop 3D aktif (HP & menu Esc tertutup): klik mengunci PointerLock 360° penuh agar mouse tidak bisa keluar window
    if (isDesktopFreeLook() && e.pointerType === 'mouse') {
      if (e.button === 0) {
        lockPointerSafely();
      }
      if (
        (binds.interact === 'Left Click' && e.button === 0) ||
        (binds.interact === 'Right Click' && e.button === 2)
      ) {
        performRaycastInspect(0, 0);
      }
      return;
    }

    // Mode HP (sentuh multi-touch) atau saat HP terbuka di Desktop (geser latar belakang untuk atur frame kamera)
    if (!dragState.active && (e.pointerType === 'touch' || e.button === 0 || e.button === 2)) {
      dragState.active = true;
      dragState.pointerId = e.pointerId;
      dragState.moved = false;
      dragState.lastX = e.clientX;
      dragState.lastY = e.clientY;
    }
  };

  const onPointerMove = (e) => {
    if (isSettingsOpen || controls.isLocked) return;

    // Mode Desktop 3D (sebelum PointerLock terkunci): gerakkan mouse langsung memutar view + edge-turn di tepi layar agar tidak mentok
    if (isDesktopFreeLook() && e.pointerType === 'mouse') {
      let dx = 0;
      let dy = 0;
      if (hoverMouse.hasLast) {
        dx = e.clientX - hoverMouse.lastX;
        dy = e.clientY - hoverMouse.lastY;
      }
      hoverMouse.lastX = e.clientX;
      hoverMouse.lastY = e.clientY;
      hoverMouse.hasLast = true;

      // Hitung zona tepi kiri/kanan agar saat kursor mendekati pinggir window kamera tetap bisa berputar mulus 360°
      const vw = Math.max(window.innerWidth, 1);
      const edgeZone = Math.min(90, vw * 0.1);
      if (e.clientX <= edgeZone) {
        hoverMouse.edgeTurnRate = 1 - Math.max(0, e.clientX) / edgeZone;
      } else if (e.clientX >= vw - edgeZone) {
        hoverMouse.edgeTurnRate = -(1 - Math.max(0, vw - e.clientX) / edgeZone);
      } else {
        hoverMouse.edgeTurnRate = 0;
      }

      // Abaikan lonjakan koordinat ekstrem saat kursor baru masuk jendela
      if (Math.abs(dx) > 180 || Math.abs(dy) > 180) return;
      if (dx === 0 && dy === 0) return;

      const sens = currentSettings.mouseSensitivity * 0.0032;
      lookEuler.setFromQuaternion(camera.quaternion, 'YXZ');
      lookEuler.y -= dx * sens;
      lookEuler.x = THREE.MathUtils.clamp(lookEuler.x - dy * sens, -Math.PI * 0.46, Math.PI * 0.46);
      camera.quaternion.setFromEuler(lookEuler);
      return;
    }

    hoverMouse.edgeTurnRate = 0;
    if (!dragState.active || e.pointerId !== dragState.pointerId) return;

    const dx = e.clientX - dragState.lastX;
    const dy = e.clientY - dragState.lastY;
    dragState.lastX = e.clientX;
    dragState.lastY = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 2) {
      dragState.moved = true;
    }

    // Sedikit lebih responsif pada usapan jari touchscreen
    const touchMult = e.pointerType === 'touch' ? 1.45 : 1.0;
    const sens = currentSettings.mouseSensitivity * 0.0028 * touchMult;
    if (inSelfieMode) {
      selfieYaw -= dx * sens;
      selfiePitch = THREE.MathUtils.clamp(selfiePitch + dy * sens, -0.28, 0.42);
      return;
    }

    lookEuler.setFromQuaternion(camera.quaternion, 'YXZ');
    lookEuler.y -= dx * sens;
    lookEuler.x = THREE.MathUtils.clamp(lookEuler.x - dy * sens, -Math.PI * 0.46, Math.PI * 0.46);
    camera.quaternion.setFromEuler(lookEuler);
  };

  const onPointerUp = (e) => {
    if (!dragState.active || e.pointerId !== dragState.pointerId) return;
    const wasClick = !dragState.moved;
    dragState.active = false;
    dragState.pointerId = -1;

    if (wasClick && !isSettingsOpen && !phoneCamera.active) {
      const rect = renderer.domElement.getBoundingClientRect();
      const ndcX = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ndcY = -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;

      const binds = currentSettings.keybinds;
      if (
        e.pointerType === 'touch' ||
        (binds.interact === 'Left Click' && e.button === 0) ||
        (binds.interact === 'Right Click' && e.button === 2)
      ) {
        performRaycastInspect(ndcX, ndcY);
      }
    }
  };

  const onPointerCancel = (e) => {
    if (e.pointerId === dragState.pointerId) {
      dragState.active = false;
      dragState.pointerId = -1;
    }
  };

  const onContextMenu = (e) => e.preventDefault();

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(container.clientHeight || window.innerHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  const onWebglLost = (ev) => {
    ev.preventDefault();
    onContextLostChange?.(true);
  };
  const onWebglRestored = () => {
    onContextLostChange?.(false);
  };

  const canvas = renderer.domElement;
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('mouseleave', onPointerLeaveWindow);
  window.addEventListener('resize', onResize);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('webglcontextlost', onWebglLost, false);
  canvas.addEventListener('webglcontextrestored', onWebglRestored, false);

  // Langsung coba kunci PointerLock saat masuk scene 3D di Desktop (didukung dari klik tombol Jelajah 3D)
  if (isDesktopFreeLook()) {
    lockPointerSafely();
  }

  // --- 8. Main Animation Loop (requestAnimationFrame, 70-90+ FPS) ---
  let rafId = 0;
  let lastTimeMs = performance.now();

  const animate = (nowMs) => {
    if (disposed) return;
    rafId = window.requestAnimationFrame(animate);

    const rawDelta = Math.max(0.0001, (nowMs - lastTimeMs) / 1000);
    lastTimeMs = nowMs;
    const dt = Math.min(rawDelta, 1 / 30);

    // Perhitungan FPS halus
    fpsSamples += 1;
    fpsAccum += rawDelta;
    if (fpsAccum >= 0.45) {
      lastFps = Math.round(fpsSamples / Math.max(fpsAccum, 0.001));
      fpsSamples = 0;
      fpsAccum = 0;
    }

    // Update Custom GLSL Shaders (Obor Adat, Riak Air, Partikel Dataran Tinggi) & Animasi Mahkota Utara
    elapsedShaderTime += dt;
    waterShaderUniforms.uTime.value = elapsedShaderTime;
    highlandParticles.update(
      elapsedShaderTime,
      player.position.x,
      player.position.y,
      player.position.z
    );
    if (activeTorchShader) {
      activeTorchShader.uniforms.uTime.value = elapsedShaderTime;
    }
    if (activeRotatingCrown) {
      crownBoostSpin = THREE.MathUtils.damp(crownBoostSpin, 0, 2.8, dt);
      activeRotatingCrown.rotation.y += (0.85 + crownBoostSpin) * dt;
    }

    // Animasi Gerbang Pulang (pintu kayu membuka lebar + cahaya suar biru-emas saat misi selesai)
    const targetDoorAngle = isReturnGateOpen ? 1.95 : 0;
    returnGateDoorAngle = THREE.MathUtils.damp(returnGateDoorAngle, targetDoorAngle, 3.2, dt);
    returnGate.leftDoorPivot.rotation.y = -returnGateDoorAngle;
    returnGate.rightDoorPivot.rotation.y = returnGateDoorAngle;
    if (isReturnGateOpen) {
      const shimmer = 0.5 + 0.5 * Math.sin(elapsedShaderTime * 2.2);
      returnGate.portalVeil.visible = true;
      returnGate.beacon.visible = true;
      returnGate.portalVeilMat.opacity = 0.24 + shimmer * 0.14;
      returnGate.beaconMat.opacity = 0.11 + shimmer * 0.07;
      returnGate.lanternMat.emissiveIntensity = 1.6 + shimmer * 0.8;
    } else {
      returnGate.portalVeil.visible = false;
      returnGate.beacon.visible = false;
      returnGate.lanternMat.emissiveIntensity = 0.05;
    }

    // Putar kamera halus di tepi layar jika Desktop belum mengunci PointerLock
    if (!controls.isLocked && isDesktopFreeLook() && !inSelfieMode && Math.abs(hoverMouse.edgeTurnRate) > 0.01) {
      lookEuler.setFromQuaternion(camera.quaternion, 'YXZ');
      lookEuler.y += hoverMouse.edgeTurnRate * currentSettings.mouseSensitivity * 2.1 * dt;
      camera.quaternion.setFromEuler(lookEuler);
    }

    // Basis arah horizontal dari rotasi kamera aktif (atau selfieYaw saat mode Kamera Depan/Selfie)
    if (inSelfieMode) {
      forward.set(-Math.sin(selfieYaw), 0, -Math.cos(selfieYaw));
    } else {
      camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() > 0.0001) {
        forward.normalize();
      } else {
        forward.set(0, 0, -1);
      }
    }
    right.crossVectors(forward, UP).normalize();

    moveDir.set(0, 0, 0);
    if (!isSettingsOpen) {
      const binds = currentSettings.keybinds;
      const fBind = binds.moveForward.trim().toLowerCase();
      const bBind = binds.moveBackward.trim().toLowerCase();
      const lBind = binds.moveLeft.trim().toLowerCase();
      const rBind = binds.moveRight.trim().toLowerCase();

      if (keysPressed.has(fBind) || keysPressed.has('arrowup')) moveDir.add(forward);
      if (keysPressed.has(bBind) || keysPressed.has('arrowdown')) moveDir.sub(forward);
      if (keysPressed.has(rBind) || keysPressed.has('arrowright')) moveDir.add(right);
      if (keysPressed.has(lBind) || keysPressed.has('arrowleft')) moveDir.sub(right);

      // Tambah vektor analog layar sentuh (HP/tablet) secara proporsional
      if (Math.abs(touchInput.moveY) > 0.01) {
        moveDir.addScaledVector(forward, touchInput.moveY);
      }
      if (Math.abs(touchInput.moveX) > 0.01) {
        moveDir.addScaledVector(right, touchInput.moveX);
      }
    }

    const moveMag = moveDir.length();
    if (moveMag > 1) {
      moveDir.divideScalar(moveMag);
    }

    const sprintBind = currentSettings.keybinds.sprint.trim().toLowerCase();
    const isSprinting = keysPressed.has(sprintBind) || touchInput.sprint;
    const targetSpeed = isSprinting
      ? EXPLORATION_MAP_CONFIG.movement.sprintSpeed
      : EXPLORATION_MAP_CONFIG.movement.walkSpeed;

    const damping = EXPLORATION_MAP_CONFIG.movement.damping;
    player.velocity.x = THREE.MathUtils.damp(player.velocity.x, moveDir.x * targetSpeed, damping, dt);
    player.velocity.z = THREE.MathUtils.damp(player.velocity.z, moveDir.z * targetSpeed, damping, dt);

    const limit = activeWalkableHalfExtent;
    const eyeHeight = EXPLORATION_MAP_CONFIG.spawn.eyeHeight;
    const feetYNow = player.position.y - eyeHeight;

    // Kolisi horizontal terpisah per sumbu (sliding collision) terhadap dinding, tiang & pagar Tongkonan
    const stepX = player.velocity.x * dt;
    if (Math.abs(stepX) > 0.00005) {
      if (
        !isBlockedHorizontally(
          player.position.x,
          feetYNow,
          player.position.z,
          Math.sign(stepX),
          0,
          Math.abs(stepX)
        )
      ) {
        player.position.x = THREE.MathUtils.clamp(player.position.x + stepX, -limit, limit);
      } else {
        player.velocity.x = 0;
      }
    }

    const stepZ = player.velocity.z * dt;
    if (Math.abs(stepZ) > 0.00005) {
      if (
        !isBlockedHorizontally(
          player.position.x,
          feetYNow,
          player.position.z,
          0,
          Math.sign(stepZ),
          Math.abs(stepZ)
        )
      ) {
        player.position.z = THREE.MathUtils.clamp(player.position.z + stepZ, -limit, limit);
      } else {
        player.velocity.z = 0;
      }
    }

    // Spatial AABB cached ground elevation (castHeight = feetY + 0.65m: mulus naik anak tangga 0.23m,
    // namun tetap jauh di bawah plafon/atap sehingga tidak pernah menarik pemain ke atap atau pohon)
    const movedHorizSq =
      (player.position.x - player.lastGroundX) * (player.position.x - player.lastGroundX) +
      (player.position.z - player.lastGroundZ) * (player.position.z - player.lastGroundZ);

    let groundY = player.cachedGroundY;
    if (!player.grounded || movedHorizSq > 0.0025 || Number.isNaN(player.lastGroundX)) {
      const feetY = player.position.y - eyeHeight;
      const castHeight = feetY + 0.65;
      groundY = queryGroundY(player.position.x, player.position.z, castHeight, false);
      player.cachedGroundY = groundY;
      player.lastGroundX = player.position.x;
      player.lastGroundZ = player.position.z;
    }

    const targetEyeY = groundY + eyeHeight;
    player.verticalSpeed -= EXPLORATION_MAP_CONFIG.movement.gravity * dt;

    // Cegah menembus lantai dari bawah kolong rumah atau melompat menembus plafon ke arah atap
    if (player.verticalSpeed > 0) {
      const upStep = player.verticalSpeed * dt;
      if (hasCeilingAbove(player.position.x, player.position.y, player.position.z, upStep)) {
        player.verticalSpeed = 0;
      }
    }
    player.position.y += player.verticalSpeed * dt;

    if (player.position.y <= targetEyeY) {
      player.position.y = targetEyeY;
      player.verticalSpeed = 0;
      player.grounded = true;
    } else if (player.position.y - targetEyeY > 0.25) {
      player.grounded = false;
    }

    // FOV dinamis (mengikuti pengaturan View FOV & zoom kamera HP 1x / 1.5x / 2x)
    const baseFov = currentSettings.view?.fov ?? 62;
    const targetFov = phoneCamera.active
      ? Math.max(24, baseFov / Math.max(1, phoneCamera.zoom || 1))
      : baseFov;
    const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 10, dt);
    if (Math.abs(nextFov - camera.fov) > 0.02) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    if (inSelfieMode) {
      const feetY = player.position.y - eyeHeight;
      selfieAvatar.visible = true;
      selfieAvatar.position.set(player.position.x, feetY, player.position.z);
      selfieAvatar.rotation.set(0, selfieYaw, 0);

      const selfieDist = phoneCamera.orientation === 'landscape' ? 2.28 : 2.05;
      const fx = -Math.sin(selfieYaw);
      const fz = -Math.cos(selfieYaw);
      camera.position.set(
        player.position.x + fx * selfieDist,
        player.position.y + 0.04 + Math.sin(selfiePitch) * 0.72,
        player.position.z + fz * selfieDist
      );
      camera.lookAt(player.position.x, player.position.y - 0.08, player.position.z);
    } else {
      if (selfieAvatar.visible) {
        selfieAvatar.visible = false;
      }
      camera.position.copy(player.position);
    }

    // Minecraft-style 200m Distance Culling (hanya saat bergerak > 2.5m)
    const cullThresh = EXPLORATION_MAP_CONFIG.performance.cullCheckMoveThreshold;
    const cullDistSq =
      (player.position.x - player.lastCullX) * (player.position.x - player.lastCullX) +
      (player.position.z - player.lastCullZ) * (player.position.z - player.lastCullZ);
    if (cullDistSq > cullThresh * cullThresh || Number.isNaN(player.lastCullX)) {
      updateDistanceCulling(player.position.x, player.position.z);
    }

    // On-demand Shadow Map Refresh (hanya saat bergerak > 10m)
    const shadowStep = EXPLORATION_MAP_CONFIG.performance.shadowUpdateMoveThreshold;
    const shadowDistSq =
      (player.position.x - player.lastShadowX) * (player.position.x - player.lastShadowX) +
      (player.position.z - player.lastShadowZ) * (player.position.z - player.lastShadowZ);
    if (shadowDistSq > shadowStep * shadowStep || Number.isNaN(player.lastShadowX)) {
      refreshShadowAnchor(player.position.x, groundY, player.position.z);
    }

    renderer.render(scene, camera);

    // Update HUD telemetry ~4Hz
    telemetryTimer += dt;
    if (telemetryTimer >= 0.24) {
      telemetryTimer = 0;
      const bearingDeg = computeCompassBearing(forward.x, forward.z);
      onTelemetry?.({
        x: player.position.x,
        y: player.position.y - eyeHeight,
        z: player.position.z,
        bearingDeg,
        fps: lastFps,
        renderDistance,
        visibleMeshes: meta.visibleMeshes,
        totalMeshes: meta.totalMeshes,
        mapLabel: meta.mapLabel,
        mapDimensions: meta.mapDimensions,
        mapHalfExtent: meta.mapHalfExtent,
        isGlb: meta.isGlb,
        isPermanentMap: meta.isPermanentMap,
        pointerLocked: player.pointerLocked,
        loading: meta.loading,
        loadError: meta.loadError,
      });
    }
  };

  void loadMapSource(initialOptions.customMapFile ?? null);
  rafId = window.requestAnimationFrame(animate);

  return {
    updateSettings(nextSettings) {
      const prevView = currentSettings.view;
      currentSettings = nextSettings;
      controls.pointerSpeed = nextSettings.mouseSensitivity;

      if (nextSettings.deviceMode === 'mobile') {
        unlockPointerSafely();
      }
      updateCanvasCursor();

      const nextView = nextSettings.view;
      if (nextView) {
        if (nextView.graphicsQuality !== prevView?.graphicsQuality) {
          renderer.setPixelRatio(resolvePixelRatio(nextView.graphicsQuality));
        }
        if (nextView.shadowsEnabled !== prevView?.shadowsEnabled && !isSoftwareGl) {
          sunLight.castShadow = nextView.shadowsEnabled !== false;
          renderer.shadowMap.needsUpdate = true;
        }
        if (
          typeof nextView.renderDistance === 'number' &&
          nextView.renderDistance !== renderDistance
        ) {
          renderDistance = nextView.renderDistance;
          applyRenderDistanceToCameraAndFog();
          updateDistanceCulling(player.position.x, player.position.z);
          refreshShadowAnchor(player.position.x, player.cachedGroundY, player.position.z);
        } else if (nextView.fogEnabled !== prevView?.fogEnabled) {
          applyRenderDistanceToCameraAndFog();
        }
      }
    },
    setSettingsOpen(open) {
      isSettingsOpen = open;
      hoverMouse.hasLast = false;
      if (open) {
        keysPressed.clear();
        dragState.active = false;
        dragState.pointerId = -1;
        touchInput.moveX = 0;
        touchInput.moveY = 0;
        unlockPointerSafely();
      }
      updateCanvasCursor();
    },
    lockPointer() {
      if (disposed || currentSettings.deviceMode === 'mobile' || inSelfieMode) {
        return;
      }
      isSettingsOpen = false;
      isPhoneOpen = false;
      hoverMouse.hasLast = false;
      hoverMouse.edgeTurnRate = 0;
      updateCanvasCursor();
      if (document.pointerLockElement === document.body) {
        controls.isLocked = true;
        player.pointerLocked = true;
        return;
      }
      requestBodyPointerLock();
    },
    unlockPointer() {
      unlockPointerSafely();
      updateCanvasCursor();
    },
    setTouchInput(nextTouch) {
      touchInput.moveX = THREE.MathUtils.clamp(Number(nextTouch?.moveX) || 0, -1, 1);
      touchInput.moveY = THREE.MathUtils.clamp(Number(nextTouch?.moveY) || 0, -1, 1);
      touchInput.sprint = Boolean(nextTouch?.sprint);
    },
    triggerJump() {
      if (isSettingsOpen || !player.grounded) return;
      player.verticalSpeed = EXPLORATION_MAP_CONFIG.movement.jumpVelocity;
      player.grounded = false;
    },
    setPhoneOpen(open) {
      isPhoneOpen = Boolean(open);
      hoverMouse.hasLast = false;
      if (isPhoneOpen) {
        unlockPointerSafely();
      }
      updateCanvasCursor();
    },
    setPhoneCameraMode(nextMode) {
      const nextActive = Boolean(nextMode?.active);
      const nextFacing = nextMode?.facing === 'front' ? 'front' : 'rear';
      const nextZoom = Number(nextMode?.zoom) || 1;
      const nextOrientation = nextMode?.orientation === 'landscape' ? 'landscape' : 'portrait';
      phoneCamera = {
        active: nextActive,
        facing: nextFacing,
        zoom: nextZoom,
        orientation: nextOrientation,
      };

      const wantSelfie = nextActive && nextFacing === 'front';
      if (wantSelfie && !inSelfieMode) {
        savedRearQuat.copy(camera.quaternion);
        lookEuler.setFromQuaternion(savedRearQuat, 'YXZ');
        selfieYaw = lookEuler.y;
        selfiePitch = 0.06;
        unlockPointerSafely();
        inSelfieMode = true;
      } else if (!wantSelfie && inSelfieMode) {
        inSelfieMode = false;
        selfieAvatar.visible = false;
        camera.position.copy(player.position);
        camera.quaternion.copy(savedRearQuat);
      }
      updateCanvasCursor();
    },
    captureSnapshot(
      filterCss = 'none',
      facing = 'rear',
      orientation = 'portrait',
      viewportCrop = null
    ) {
      if (disposed) return null;
      // Render 1 frame segar agar backbuffer WebGL terisi tanpa preserveDrawingBuffer
      renderer.render(scene, camera);

      const src = renderer.domElement;
      const sw = src.width;
      const sh = src.height;
      if (!sw || !sh) return null;

      const isLandscape = orientation === 'landscape';
      let outW = isLandscape ? 768 : 480;
      let outH = isLandscape ? 432 : 640;
      let cropX = 0;
      let cropY = 0;
      let cropW = sw;
      let cropH = sh;

      const canvasRect = src.getBoundingClientRect();
      if (
        viewportCrop &&
        viewportCrop.width > 8 &&
        viewportCrop.height > 8 &&
        canvasRect.width > 0 &&
        canvasRect.height > 0
      ) {
        // Petakan koordinat kotak viewfinder HP secara presisi ke piksel buffer WebGL
        const scaleX = sw / canvasRect.width;
        const scaleY = sh / canvasRect.height;
        const rawX = (viewportCrop.left - canvasRect.left) * scaleX;
        const rawY = (viewportCrop.top - canvasRect.top) * scaleY;
        const rawW = viewportCrop.width * scaleX;
        const rawH = viewportCrop.height * scaleY;

        cropX = Math.max(0, Math.min(sw - 1, Math.round(rawX)));
        cropY = Math.max(0, Math.min(sh - 1, Math.round(rawY)));
        cropW = Math.max(1, Math.min(sw - cropX, Math.round(rawW)));
        cropH = Math.max(1, Math.min(sh - cropY, Math.round(rawH)));

        const cropAspect = cropW / cropH;
        const maxDim = 768;
        if (cropAspect >= 1) {
          outW = maxDim;
          outH = Math.max(1, Math.round(maxDim / cropAspect));
        } else {
          outH = maxDim;
          outW = Math.max(1, Math.round(maxDim * cropAspect));
        }
      } else {
        const targetAspect = outW / outH;
        if (sw / sh > targetAspect) {
          cropH = sh;
          cropW = Math.round(sh * targetAspect);
        } else {
          cropW = sw;
          cropH = Math.round(sw / targetAspect);
        }
        cropX = Math.floor((sw - cropW) * 0.5);
        cropY = Math.floor((sh - cropH) * 0.5);
      }

      // Analisis objek 3D yang tertangkap di area viewfinder kamera saat memotret
      const analyzeCapturedPhotoTargets = () => {
        camera.updateMatrixWorld(true);
        const uMin = cropX / sw;
        const uMax = (cropX + cropW) / sw;
        const vMin = cropY / sh;
        const vMax = (cropY + cropH) / sh;
        const ndcMinX = uMin * 2 - 1;
        const ndcMaxX = uMax * 2 - 1;
        const ndcMaxY = 1 - vMin * 2;
        const ndcMinY = 1 - vMax * 2;

        const maxDetectRange = Math.min(140, renderDistance);
        photoDetectTargets.length = 0;
        let hasAlangInWorld = false;

        for (let i = 0; i < spatialEntries.length; i++) {
          const e = spatialEntries[i];
          const hn = getHierarchyName(e.mesh);
          const hid = findHotspotInAncestors(e.mesh);
          if (!hasAlangInWorld && (hid === 'alang' || /alang|lumbung|granary/i.test(hn))) {
            hasAlangInWorld = true;
          }
          if (!e.mesh.visible) continue;
          const dx = e.cx - camera.position.x;
          const dz = e.cz - camera.position.z;
          const lim = maxDetectRange + e.radius;
          if (dx * dx + dz * dz <= lim * lim) {
            photoDetectTargets.push(e.mesh);
          }
        }

        const roofRegex = /boat_roof_atap|roof_|prow_|ridge_rattan|atap/i;
        const strictHornRegex = /buffalo_horn|horn_east|horn_west|horn_skullboss|tanduk|kabongo/i;
        const frontPostRegex = /tulak_somba.*north_front/i;
        const ukiranRegex =
          /passura|walls_west_north_south|wall_east_side_entrance|wall_west|wall_east|endwall_|belt_?rail|pilaster|bamboo_frieze|window_|gable_lindo|gable_center|balustrade|ukiran/i;
        const kolongRegex =
          /foundation_stilts|ironwood_stilt|stone_plinth|floor_girder|tiebeam_|joinery_peg|stilt_collar|corner_knee_bracket|lower_deck|front_ceremonial_porch_deck|porch_post|porch_plinth|kolong|tiang|tulak_somba_plinth|tulak_somba_redbase/i;
        const tongkonanRegex = /bangunan_tongkonan_custom|tongkonan/i;
        const alangRegex = /alang|lumbung|granary/i;
        const guideRegex = /indonesia_guide_npc|pemandu|guide/i;
        const platformRegex = /centralplatform/i;
        const landmarkRegex = /hiddenlandmarks|landmark_/i;

        let tongkonanHits = 0;
        let tongkonanMinDist = Infinity;
        let roofHits = 0;
        let roofCenterHits = 0;
        let roofMinDist = Infinity;
        let strictHornHits = 0;
        let strictHornMinDist = Infinity;
        let tandukHits = 0;
        let tandukMinDist = Infinity;
        let ukiranHits = 0;
        let ukiranCenterHits = 0;
        let ukiranMinDist = Infinity;
        let kolongHits = 0;
        let kolongCenterHits = 0;
        let kolongMinDist = Infinity;
        let alangHits = 0;
        let alangMinDist = Infinity;
        let guideHits = 0;
        let guideMinDist = Infinity;
        let platformHits = 0;
        let platformMinDist = Infinity;
        let landmarkHits = 0;
        let landmarkMinDist = Infinity;

        if (photoDetectTargets.length > 0) {
          const gridN = 7;
          photoDetectRaycaster.near = 0.2;
          photoDetectRaycaster.far = maxDetectRange;

          for (let gy = 0; gy < gridN; gy++) {
            const ty = 0.08 + (gy / (gridN - 1)) * 0.84;
            const ny = ndcMinY + (ndcMaxY - ndcMinY) * ty;
            for (let gx = 0; gx < gridN; gx++) {
              const tx = 0.08 + (gx / (gridN - 1)) * 0.84;
              const nx = ndcMinX + (ndcMaxX - ndcMinX) * tx;
              const isCenter = gx >= 2 && gx <= 4 && gy >= 2 && gy <= 4;

              photoDetectNdc.set(nx, ny);
              photoDetectRaycaster.setFromCamera(photoDetectNdc, camera);
              const hits = photoDetectRaycaster.intersectObjects(photoDetectTargets, false);
              if (hits.length === 0) continue;

              const hit = hits[0];
              const dist = hit.distance;
              const hName = getHierarchyName(hit.object);
              const hid = findHotspotInAncestors(hit.object);

              if (hid === 'tour_guide' || guideRegex.test(hName)) {
                guideHits += 1;
                if (dist < guideMinDist) guideMinDist = dist;
                continue;
              }

              if (hid === 'alang' || alangRegex.test(hName)) {
                alangHits += 1;
                if (dist < alangMinDist) alangMinDist = dist;
                continue;
              }

              if (landmarkRegex.test(hName)) {
                landmarkHits += 1;
                if (dist < landmarkMinDist) landmarkMinDist = dist;
              } else if (platformRegex.test(hName)) {
                platformHits += 1;
                if (dist < platformMinDist) platformMinDist = dist;
              }

              const isTongkonanHit =
                hid === 'tongkonan' ||
                tongkonanRegex.test(hName) ||
                (activeTongkonanModel !== null &&
                  (roofRegex.test(hName) ||
                    strictHornRegex.test(hName) ||
                    ukiranRegex.test(hName) ||
                    kolongRegex.test(hName)));

              if (isTongkonanHit) {
                tongkonanHits += 1;
                if (dist < tongkonanMinDist) tongkonanMinDist = dist;

                if (roofRegex.test(hName)) {
                  roofHits += 1;
                  if (isCenter) roofCenterHits += 1;
                  if (dist < roofMinDist) roofMinDist = dist;
                }
                if (strictHornRegex.test(hName)) {
                  strictHornHits += 1;
                  tandukHits += 1;
                  if (dist < strictHornMinDist) strictHornMinDist = dist;
                  if (dist < tandukMinDist) tandukMinDist = dist;
                } else if (frontPostRegex.test(hName)) {
                  tandukHits += 1;
                  if (dist < tandukMinDist) tandukMinDist = dist;
                }
                if (ukiranRegex.test(hName)) {
                  ukiranHits += 1;
                  if (isCenter) ukiranCenterHits += 1;
                  if (dist < ukiranMinDist) ukiranMinDist = dist;
                }
                if (kolongRegex.test(hName)) {
                  kolongHits += 1;
                  if (isCenter) kolongCenterHits += 1;
                  if (dist < kolongMinDist) kolongMinDist = dist;
                }
              }
            }
          }
        }

        // Helper proyeksi 3D langsung + cek oklusi untuk objek ramping (Guide & deretan Tanduk Kerbau)
        const isWorldPointVisibleInCrop = (worldPt, maxDist, acceptRegex, marginDist) => {
          const dist = camera.position.distanceTo(worldPt);
          if (dist < 0.3 || dist > maxDist) return false;
          photoDetectProj.copy(worldPt).project(camera);
          if (
            photoDetectProj.z < -1 ||
            photoDetectProj.z > 1 ||
            photoDetectProj.x < ndcMinX ||
            photoDetectProj.x > ndcMaxX ||
            photoDetectProj.y < ndcMinY ||
            photoDetectProj.y > ndcMaxY
          ) {
            return false;
          }
          if (photoDetectTargets.length === 0) return true;
          photoDetectDir.copy(worldPt).sub(camera.position).normalize();
          photoDetectRaycaster.set(camera.position, photoDetectDir);
          photoDetectRaycaster.near = 0.2;
          photoDetectRaycaster.far = dist + 0.5;
          const occHits = photoDetectRaycaster.intersectObjects(photoDetectTargets, false);
          if (occHits.length === 0) return true;
          const firstOcc = occHits[0];
          const occName = getHierarchyName(firstOcc.object);
          if (acceptRegex.test(occName)) return true;
          return firstOcc.distance >= dist - marginDist;
        };

        // Cek langsung apakah Pemandu (Indonesia_Guide_NPC) masuk bingkai (rear maupun selfie)
        let guideVisibleInFrame = false;
        if (activeGuideModel && activeGuideModel.visible) {
          photoDetectBox.setFromObject(activeGuideModel);
          if (!photoDetectBox.isEmpty()) {
            const gx = (photoDetectBox.min.x + photoDetectBox.max.x) * 0.5;
            const gz = (photoDetectBox.min.z + photoDetectBox.max.z) * 0.5;
            const gh = photoDetectBox.max.y - photoDetectBox.min.y;
            const maxGuideDist = facing === 'front' ? 24 : 30;
            const sampleHeights = [0.38, 0.6, 0.82];
            for (let s = 0; s < sampleHeights.length; s++) {
              photoDetectSamplePt.set(gx, photoDetectBox.min.y + gh * sampleHeights[s], gz);
              if (isWorldPointVisibleInCrop(photoDetectSamplePt, maxGuideDist, guideRegex, 0.85)) {
                guideVisibleInFrame = true;
                break;
              }
            }
          }
        }

        // Cek langsung apakah deretan Tanduk Kerbau / Kabongo masuk bingkai dan tidak terhalang dinding
        let hornClusterVisibleInFrame = false;
        if (activeHornNodes.length > 0) {
          let visibleHornSamples = 0;
          let inFrameHornSamples = 0;
          const hornAcceptRegex = /buffalo_horn|horn_|tanduk|kabongo|tulak_somba/i;

          for (let h = 0; h < activeHornNodes.length; h++) {
            const node = activeHornNodes[h];
            photoDetectBox.setFromObject(node);
            if (photoDetectBox.isEmpty()) continue;
            const hx = (photoDetectBox.min.x + photoDetectBox.max.x) * 0.5;
            const hz = (photoDetectBox.min.z + photoDetectBox.max.z) * 0.5;
            const hh = photoDetectBox.max.y - photoDetectBox.min.y;
            const fractions = hh > 1.5 ? [0.15, 0.35, 0.55, 0.75, 0.9] : [0.5];
            for (let f = 0; f < fractions.length; f++) {
              photoDetectSamplePt.set(hx, photoDetectBox.min.y + hh * fractions[f], hz);
              const d = camera.position.distanceTo(photoDetectSamplePt);
              if (d < 0.3 || d > 34) continue;
              photoDetectProj.copy(photoDetectSamplePt).project(camera);
              if (
                photoDetectProj.z >= -1 &&
                photoDetectProj.z <= 1 &&
                photoDetectProj.x >= ndcMinX &&
                photoDetectProj.x <= ndcMaxX &&
                photoDetectProj.y >= ndcMinY &&
                photoDetectProj.y <= ndcMaxY
              ) {
                inFrameHornSamples += 1;
                if (isWorldPointVisibleInCrop(photoDetectSamplePt, 34, hornAcceptRegex, 1.15)) {
                  visibleHornSamples += 1;
                }
              }
            }
          }
          if (inFrameHornSamples >= 2 && visibleHornSamples >= 1) {
            hornClusterVisibleInFrame = true;
          }
        }

        const matchedTaskIds = [];

        // Foto 1: Tampak Depan Tongkonan (bentuk rumah terlihat utuh — minimal 2 zona struktur terlihat)
        const distinctTongkonanSections =
          (roofHits >= 2 ? 1 : 0) +
          (ukiranHits >= 2 ? 1 : 0) +
          (kolongHits >= 2 ? 1 : 0) +
          (tandukHits >= 1 ? 1 : 0);
        if (
          tongkonanHits >= 6 &&
          distinctTongkonanSections >= 2 &&
          tongkonanMinDist >= 2.5 &&
          tongkonanMinDist <= 105
        ) {
          matchedTaskIds.push('foto_1_tampak_depan');
        }

        // Foto 2: Atap Melengkung Tongkonan
        if (
          roofHits >= 4 &&
          (roofCenterHits >= 1 || roofHits >= 8) &&
          roofMinDist <= 90 &&
          (roofHits >= kolongHits * 0.45 || roofHits >= 8)
        ) {
          matchedTaskIds.push('foto_3_atap');
        }

        // Foto 3: Lumbung Padi / Alang (jika peta belum memiliki mesh Alang terpisah, terima area rumah/pelataran/landmark agar tidak soft-lock)
        if (hasAlangInWorld) {
          if (alangHits >= 4 && alangMinDist <= 85) {
            matchedTaskIds.push('foto_2_alang');
          }
        } else if (
          (landmarkHits >= 3 && landmarkMinDist <= 80) ||
          (tongkonanHits >= 5 && tongkonanMinDist <= 85) ||
          (platformHits >= 8 && platformMinDist <= 65)
        ) {
          matchedTaskIds.push('foto_2_alang');
        }

        // Foto 4: Tiang & Kolong Rumah (Sulluk Banua)
        if (
          kolongHits >= 4 &&
          (kolongCenterHits >= 1 || kolongHits >= 7) &&
          kolongMinDist <= 48
        ) {
          matchedTaskIds.push('foto_6_kolong');
        }

        // Foto 5: Ukiran Dinding Depan (Passura)
        if (
          ukiranHits >= 4 &&
          (ukiranCenterHits >= 1 || ukiranHits >= 8) &&
          ukiranMinDist <= 45
        ) {
          matchedTaskIds.push('foto_5_ukiran');
        }

        // Foto 6: Tanduk Kerbau & Kabongo di tiang depan (Tulak Somba)
        if (
          (strictHornHits >= 1 && strictHornMinDist <= 40) ||
          (tandukHits >= 2 && tandukMinDist <= 35) ||
          hornClusterVisibleInFrame
        ) {
          matchedTaskIds.push('foto_4_tanduk');
        }

        // Foto 7: Foto Bersama Guide (kamera belakang maupun selfie depan)
        if ((guideHits >= 2 && guideMinDist <= 36) || guideVisibleInFrame) {
          matchedTaskIds.push('foto_7_guide');
        }

        return matchedTaskIds;
      };

      const matchedTaskIds = analyzeCapturedPhotoTargets();

      const off = document.createElement('canvas');
      off.width = outW;
      off.height = outH;
      const ctx = off.getContext('2d');
      if (!ctx) return null;

      ctx.save();
      if (filterCss && filterCss !== 'none') {
        ctx.filter = filterCss;
      }
      if (facing === 'front') {
        ctx.translate(outW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(src, cropX, cropY, cropW, cropH, 0, 0, outW, outH);
      ctx.restore();

      try {
        return {
          dataUrl: off.toDataURL('image/jpeg', 0.9),
          matchedTaskIds,
        };
      } catch {
        return null;
      }
    },
    setWireframe(enabled) {
      isWireframe = enabled;
      if (activeWorldRoot) {
        setTreeWireframe(activeWorldRoot, enabled);
      }
      setTreeWireframe(extraBuildingsGroup, enabled);
    },
    setRenderDistance(meters) {
      renderDistance = meters;
      applyRenderDistanceToCameraAndFog();
      updateDistanceCulling(player.position.x, player.position.z);
      refreshShadowAnchor(player.position.x, player.cachedGroundY, player.position.z);
    },
    loadCustomGlb(customFile) {
      void loadMapSource(customFile);
    },
    setReturnGateOpen(open) {
      isReturnGateOpen = Boolean(open);
    },
    resetSpawn() {
      placePlayerAtSpawn();
      soundEngine.playSelect();
    },
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(rafId);

      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('mouseleave', onPointerLeaveWindow);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('webglcontextlost', onWebglLost, false);
      canvas.removeEventListener('webglcontextrestored', onWebglRestored, false);

      controls.removeEventListener('lock', onControlsLock);
      controls.removeEventListener('unlock', onControlsUnlock);
      unlockPointerSafely();
      controls.dispose();

      clearCurrentWorld();
      scene.remove(extraBuildingsGroup);
      scene.remove(highlandParticles.points);
      highlandParticles.dispose();
      scene.remove(returnGate.group);
      returnGate.dispose();
      scene.remove(selfieAvatar);
      disposeObjectTree(selfieAvatar);
      scene.environment = null;
      scene.fog = null;
      envTarget.dispose();
      envScene.dispose();
      pmrem.dispose();
      renderer.dispose();

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    },
  };
}

// ============================================================================
// BOOTSTRAP APLIKASI WEB
// ============================================================================
const rootElement = document.getElementById('root');

if (rootElement) {
  createRoot(rootElement).render(
    React.createElement(
      React.StrictMode,
      null,
      React.createElement(React.Fragment, null,
        React.createElement(App, { mount3DScene: mountTongkonan3DScene }),
        React.createElement(SpeedInsights)
      )
    )
  );
}
