import * as THREE from 'three';
import { EXPLORATION_MAP_CONFIG } from '../config/explorationMap.ts';
import { createTorchFlameShaderMaterial } from './torchShader.js';

/**
 * Elevasi medan dataran tinggi Toraja deterministik untuk peta 600m x 600m.
 * - Halaman upacara rata di sekitar origin (0, 0) untuk kompleks Tongkonan & Alang
 * - Jalur kedatangan rata dari titik spawn oranye (45, 180) menuju halaman Tongkonan
 * - Perbukitan alami mengelilingi tepi peta (r > 185m)
 */
export function getProceduralTerrainHeight(x, z) {
  const distOrigin = Math.hypot(x, z);
  const sx = EXPLORATION_MAP_CONFIG.spawn.x;
  const sz = EXPLORATION_MAP_CONFIG.spawn.z;
  const distSpawn = Math.hypot(x - sx, z - sz);

  const segLenSq = sx * sx + sz * sz;
  const t = THREE.MathUtils.clamp((x * sx + z * sz) / segLenSq, 0, 1);
  const distTrail = Math.hypot(x - t * sx, z - t * sz);

  const rolling =
    Math.sin(x * 0.017) * Math.cos(z * 0.015) * 4.5 +
    Math.sin(x * 0.041 + z * 0.033) * 1.6;

  const rimFactor = THREE.MathUtils.smoothstep(distOrigin, 185, 295);
  const rimHeight = rimFactor * rimFactor * (26 + Math.sin(Math.atan2(z, x) * 5) * 7.5);

  const courtyardMask = THREE.MathUtils.smoothstep(distOrigin, 34, 72);
  const spawnMask = THREE.MathUtils.smoothstep(distSpawn, 18, 42);
  const trailMask = THREE.MathUtils.smoothstep(distTrail, 8, 22);
  const flatMask = courtyardMask * spawnMask * trailMask;

  return Math.max(0, (rolling * 0.65 + 1.8) * flatMask + rimHeight * spawnMask);
}

/**
 * Mengonversi grayscale heightmap canvas menjadi tangent-space Normal Map RGB (PBR).
 * Memenuhi standar Modul UAS 2026: Material PBR (Albedo + Normal Map + Roughness Map).
 */
function createNormalCanvasFromHeight(sourceCanvas, strength = 2.4) {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext('2d');
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  if (!srcCtx || !outCtx) return outCanvas;

  const srcData = srcCtx.getImageData(0, 0, w, h).data;
  const outImage = outCtx.createImageData(w, h);
  const dst = outImage.data;

  const sampleLuma = (x, y) => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    const i = (cy * w + cx) * 4;
    return (srcData[i] * 0.3 + srcData[i + 1] * 0.59 + srcData[i + 2] * 0.11) / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sampleLuma(x - 1, y);
      const hR = sampleLuma(x + 1, y);
      const hD = sampleLuma(x, y - 1);
      const hU = sampleLuma(x, y + 1);

      const dx = (hL - hR) * strength;
      const dy = (hD - hU) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImage, 0, 0);
  return outCanvas;
}

/**
 * Membuat Roughness Map PBR dari height/detail canvas: celah ukiran lebih matte (terang),
 * permukaan kayu cat lebih halus (sedikit lebih gelap).
 */
function createRoughnessCanvasFromHeight(sourceCanvas, minRough = 0.52, maxRough = 0.94) {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext('2d');
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  if (!srcCtx || !outCtx) return outCanvas;

  const srcData = srcCtx.getImageData(0, 0, w, h).data;
  const outImage = outCtx.createImageData(w, h);
  const dst = outImage.data;

  for (let i = 0; i < srcData.length; i += 4) {
    const luma = (srcData[i] * 0.3 + srcData[i + 1] * 0.59 + srcData[i + 2] * 0.11) / 255;
    const rough = THREE.MathUtils.lerp(maxRough, minRough, luma);
    const val = Math.round(THREE.MathUtils.clamp(rough, 0, 1) * 255);
    dst[i] = val;
    dst[i + 1] = val;
    dst[i + 2] = val;
    dst[i + 3] = 255;
  }

  outCtx.putImageData(outImage, 0, 0);
  return outCanvas;
}

/**
 * Menghasilkan set tekstur PBR lengkap (Albedo + Normal Map + Roughness Map) untuk kayu ukir Pa'ssura',
 * atap bambu Tongkonan, kayu tiang, dan permukaan tanah Toraja.
 */
function createPbrTextureSet() {
  const createdTextures = [];

  const register = (canvas, isColor, repeatX = 1, repeatY = 1) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 2;
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    createdTextures.push(tex);
    return tex;
  };

  // 1. Dinding Ukiran Pa'ssura' (4 warna sakral Toraja + Normal & Roughness Map)
  const carvCanvas = document.createElement('canvas');
  carvCanvas.width = 256;
  carvCanvas.height = 256;
  const cCtx = carvCanvas.getContext('2d');
  if (cCtx) {
    cCtx.fillStyle = '#241812';
    cCtx.fillRect(0, 0, 256, 256);

    const bands = [
      { y: 0, h: 48, bg: '#7f2419' },
      { y: 48, h: 80, bg: '#191412' },
      { y: 128, h: 64, bg: '#7f2419' },
      { y: 192, h: 64, bg: '#211813' },
    ];
    for (const band of bands) {
      cCtx.fillStyle = band.bg;
      cCtx.fillRect(0, band.y, 256, band.h);
      cCtx.fillStyle = '#d79f3e';
      cCtx.fillRect(0, band.y, 256, 3);
      cCtx.fillStyle = '#efe5d0';
      cCtx.fillRect(0, band.y + 4, 256, 2);
    }

    for (let cx = 32; cx < 256; cx += 64) {
      const cy = 88;
      cCtx.strokeStyle = '#efe5d0';
      cCtx.lineWidth = 2;
      cCtx.beginPath();
      cCtx.arc(cx, cy, 21, 0, Math.PI * 2);
      cCtx.stroke();

      cCtx.fillStyle = '#d79f3e';
      cCtx.beginPath();
      cCtx.arc(cx, cy, 10, 0, Math.PI * 2);
      cCtx.fill();

      cCtx.strokeStyle = '#d79f3e';
      cCtx.lineWidth = 1.5;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        cCtx.beginPath();
        cCtx.moveTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12);
        cCtx.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
        cCtx.stroke();
      }
    }

    cCtx.strokeStyle = '#efe5d0';
    cCtx.lineWidth = 1.5;
    for (let x = 0; x < 256; x += 32) {
      cCtx.beginPath();
      cCtx.moveTo(x + 16, 136);
      cCtx.lineTo(x + 30, 160);
      cCtx.lineTo(x + 16, 184);
      cCtx.lineTo(x + 2, 160);
      cCtx.closePath();
      cCtx.stroke();

      cCtx.fillStyle = '#d79f3e';
      cCtx.beginPath();
      cCtx.arc(x + 16, 160, 4, 0, Math.PI * 2);
      cCtx.fill();
    }
  }
  const passuraAlbedo = register(carvCanvas, true, 2, 1);
  const passuraNormal = register(createNormalCanvasFromHeight(carvCanvas, 2.8), false, 2, 1);
  const passuraRoughness = register(
    createRoughnessCanvasFromHeight(carvCanvas, 0.48, 0.88),
    false,
    2,
    1
  );

  // 2. Atap Bambu Berlapis (Albedo + Normal + Roughness Map)
  const roofCanvas = document.createElement('canvas');
  roofCanvas.width = 256;
  roofCanvas.height = 256;
  const rCtx = roofCanvas.getContext('2d');
  if (rCtx) {
    rCtx.fillStyle = '#4f463b';
    rCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8) {
      const shade = 65 + ((y * 13) % 28);
      rCtx.fillStyle = `rgb(${shade + 12}, ${shade + 4}, ${shade - 8})`;
      rCtx.fillRect(0, y, 256, 7);
      rCtx.fillStyle = 'rgba(20, 16, 12, 0.55)';
      rCtx.fillRect(0, y + 6, 256, 2);
    }
    for (let x = 0; x < 256; x += 6) {
      rCtx.fillStyle = x % 12 === 0 ? 'rgba(22, 18, 13, 0.25)' : 'rgba(180, 165, 135, 0.14)';
      rCtx.fillRect(x, 0, 2, 256);
    }
  }
  const roofAlbedo = register(roofCanvas, true, 6, 4);
  const roofNormal = register(createNormalCanvasFromHeight(roofCanvas, 3.0), false, 6, 4);
  const roofRoughness = register(
    createRoughnessCanvasFromHeight(roofCanvas, 0.78, 0.98),
    false,
    6,
    4
  );

  // 3. Kayu Ukir / Tiang (Albedo + Normal + Roughness Map)
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 128;
  woodCanvas.height = 128;
  const wCtx = woodCanvas.getContext('2d');
  if (wCtx) {
    wCtx.fillStyle = '#5a3b28';
    wCtx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 32; i++) {
      const y = (i / 32) * 128;
      wCtx.fillStyle = i % 2 === 0 ? 'rgba(32, 18, 10, 0.35)' : 'rgba(135, 92, 58, 0.18)';
      wCtx.fillRect(0, y, 128, 2);
    }
  }
  const woodAlbedo = register(woodCanvas, true, 2, 2);
  const woodNormal = register(createNormalCanvasFromHeight(woodCanvas, 2.0), false, 2, 2);
  const woodRoughness = register(
    createRoughnessCanvasFromHeight(woodCanvas, 0.64, 0.92),
    false,
    2,
    2
  );

  // 4. Tekstur Tanah & Rumput Dataran Tinggi
  const groundCanvas = document.createElement('canvas');
  groundCanvas.width = 256;
  groundCanvas.height = 256;
  const gCtx = groundCanvas.getContext('2d');
  if (gCtx) {
    gCtx.fillStyle = '#d4d6cc';
    gCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      const px = (i * 73) % 256;
      const py = (i * 151) % 256;
      const tone = 185 + ((i * 29) % 55);
      gCtx.fillStyle = `rgb(${tone}, ${tone + 4}, ${tone - 8})`;
      gCtx.fillRect(px, py, 2, 2);
    }
  }
  const groundAlbedo = register(groundCanvas, true, 8, 8);
  const groundRoughness = register(
    createRoughnessCanvasFromHeight(groundCanvas, 0.86, 0.99),
    false,
    8,
    8
  );

  return {
    passuraAlbedo,
    passuraNormal,
    passuraRoughness,
    roofAlbedo,
    roofNormal,
    roofRoughness,
    woodAlbedo,
    woodNormal,
    woodRoughness,
    groundAlbedo,
    groundRoughness,
    dispose: () => {
      for (const tex of createdTextures) {
        tex.dispose();
      }
    },
  };
}

/**
 * Geometri atap perahu melengkung khas Tongkonan (sumbu X: Utara -X, Selatan +X).
 */
function createTongkonanRoofGeometry(
  length,
  halfWidth,
  ridgeHeight,
  upturnHeight,
  segmentsX = 24,
  segmentsZ = 10
) {
  const geom = new THREE.PlaneGeometry(length, halfWidth * 2, segmentsX, segmentsZ);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);

    const u = x / (length * 0.5);
    const v = Math.abs(z) / halfWidth;

    const saddleCurve = Math.pow(Math.abs(u), 2.35) * upturnHeight;
    const flareZ = z * (1 + Math.pow(Math.abs(u), 2.1) * 0.22);
    const eaveDrop = Math.pow(v, 0.92) * ridgeHeight;
    const height = ridgeHeight - eaveDrop + saddleCurve * (1 - v * 0.42);

    pos.setXYZ(i, x, height, flareZ);
  }

  geom.computeVertexNormals();
  return geom;
}

/**
 * Membangun hierarki parent-child (THREE.Group) Rumah Adat Tongkonan atau Lumbung Alang.
 */
function buildTongkonanHouse(sharedGeos, materials, scale = 1, hotspotPrefix = 'tongkonan') {
  const house = new THREE.Group();
  house.name = hotspotPrefix === 'tongkonan' ? 'Rumah_Adat_Tongkonan' : 'Lumbung_Padi_Alang';

  const wallHotspot = hotspotPrefix === 'alang' ? 'alang_granary' : 'tongkonan_walls';
  const roofHotspot = hotspotPrefix === 'alang' ? 'alang_granary' : 'tongkonan_roof';
  const pillarHotspot = hotspotPrefix === 'alang' ? 'alang_granary' : 'tongkonan_pillar';

  const tagMesh = (obj, hotspotId, cast = true) => {
    obj.userData.hotspotId = hotspotId;
    obj.castShadow = cast;
    obj.receiveShadow = true;
  };

  // Sub-group 1: Fondasi batu umpak & tiang panggung (parent-child hierarchy)
  const foundationGroup = new THREE.Group();
  foundationGroup.name = 'Fondasi_Sulluk';
  const xCols = [-4.2, -1.4, 1.4, 4.2];
  const zRows = [-2.2, 0, 2.2];
  const stiltCount = xCols.length * zRows.length;
  const plinthInst = new THREE.InstancedMesh(sharedGeos.plinth, materials.stone, stiltCount);
  const pillarInst = new THREE.InstancedMesh(sharedGeos.pillar, materials.woodDark, stiltCount);
  tagMesh(plinthInst, wallHotspot, false);
  tagMesh(pillarInst, wallHotspot, true);

  const dummy = new THREE.Object3D();
  let idx = 0;
  for (const px of xCols) {
    for (const pz of zRows) {
      dummy.position.set(px, 0.18, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      plinthInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(px, 1.65, pz);
      dummy.updateMatrix();
      pillarInst.setMatrixAt(idx, dummy.matrix);
      idx += 1;
    }
  }
  plinthInst.instanceMatrix.needsUpdate = true;
  pillarInst.instanceMatrix.needsUpdate = true;
  foundationGroup.add(plinthInst, pillarInst);

  const beamInst = new THREE.InstancedMesh(sharedGeos.beamLong, materials.woodWarm, 4);
  tagMesh(beamInst, wallHotspot, false);
  let bIdx = 0;
  for (const pz of [-2.2, 2.2]) {
    for (const py of [1.0, 2.2]) {
      dummy.position.set(0, py, pz);
      dummy.updateMatrix();
      beamInst.setMatrixAt(bIdx++, dummy.matrix);
    }
  }
  beamInst.instanceMatrix.needsUpdate = true;
  foundationGroup.add(beamInst);
  house.add(foundationGroup);

  // Sub-group 2: Badan rumah & Dinding Ukiran Pa'ssura'
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'Badan_Kale_Banua';

  const deck = new THREE.Mesh(sharedGeos.deck, materials.woodDark);
  deck.position.set(0, 3.05, 0);
  tagMesh(deck, wallHotspot, true);
  bodyGroup.add(deck);

  const chamber = new THREE.Mesh(sharedGeos.chamber, materials.passura);
  chamber.position.set(0, 4.6, 0);
  tagMesh(chamber, wallHotspot, true);
  bodyGroup.add(chamber);

  for (const dir of [-1, 1]) {
    const gable = new THREE.Mesh(sharedGeos.gable, materials.passura);
    gable.position.set(dir * 4.72, 6.2, 0);
    gable.scale.set(0.25, 1.0, 1.15);
    tagMesh(gable, wallHotspot, false);
    bodyGroup.add(gable);
  }
  house.add(bodyGroup);

  // Sub-group 3: Atap Perahu & Tiang Tulak Somba
  const roofGroup = new THREE.Group();
  roofGroup.name = 'Atap_Rattiang_Banua';

  const roof = new THREE.Mesh(sharedGeos.roof, materials.roof);
  roof.position.set(0, 5.45, 0);
  tagMesh(roof, roofHotspot, true);
  roofGroup.add(roof);

  for (const dir of [-1, 1]) {
    const tip = new THREE.Mesh(sharedGeos.tip, materials.goldAccent);
    tip.position.set(dir * 8.95, 13.75, 0);
    tip.rotation.z = dir * -0.45;
    tagMesh(tip, roofHotspot, false);
    roofGroup.add(tip);

    const tulak = new THREE.Mesh(sharedGeos.tulak, materials.woodDark);
    tulak.position.set(dir * 6.55, 5.3, 0);
    tagMesh(tulak, pillarHotspot, true);
    roofGroup.add(tulak);
  }
  house.add(roofGroup);

  if (hotspotPrefix === 'tongkonan') {
    const hornInst = new THREE.InstancedMesh(sharedGeos.horn, materials.horn, 6);
    tagMesh(hornInst, pillarHotspot, false);
    for (let i = 0; i < 6; i++) {
      const shrink = 1 - i * 0.06;
      dummy.position.set(-6.88, 2.25 + i * 0.56, 0);
      dummy.rotation.set(0, Math.PI / 2, Math.PI * 0.94);
      dummy.scale.set(shrink, shrink, shrink);
      dummy.updateMatrix();
      hornInst.setMatrixAt(i, dummy.matrix);
    }
    hornInst.instanceMatrix.needsUpdate = true;
    house.add(hornInst);

    const stairInst = new THREE.InstancedMesh(sharedGeos.stairStep, materials.woodWarm, 6);
    tagMesh(stairInst, wallHotspot, false);
    for (let s = 0; s < 6; s++) {
      dummy.position.set(-5.15, 0.45 + s * 0.46, 2.85 + (5 - s) * 0.32);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stairInst.setMatrixAt(s, dummy.matrix);
    }
    stairInst.instanceMatrix.needsUpdate = true;
    house.add(stairInst);
  }

  house.scale.setScalar(scale);
  return house;
}

/**
 * Membangun 1 chunk medan 100m x 100m untuk distance culling ala Minecraft (batas 200m).
 */
function buildTerrainChunk(chunkCenterX, chunkCenterZ, chunkSize, segments, terrainMat) {
  const geo = new THREE.PlaneGeometry(chunkSize, chunkSize, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const sx = EXPLORATION_MAP_CONFIG.spawn.x;
  const sz = EXPLORATION_MAP_CONFIG.spawn.z;
  const segLenSq = sx * sx + sz * sz;

  const cGrass = new THREE.Color('#5a7545');
  const cHighSlope = new THREE.Color('#3f5835');
  const cCourtyard = new THREE.Color('#9c8667');
  const cPath = new THREE.Color('#8e7556');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const localX = pos.getX(i);
    const localZ = pos.getZ(i);
    const worldX = chunkCenterX + localX;
    const worldZ = chunkCenterZ + localZ;
    const y = getProceduralTerrainHeight(worldX, worldZ);
    pos.setY(i, y);

    const distOrigin = Math.hypot(worldX, worldZ);
    const t = THREE.MathUtils.clamp((worldX * sx + worldZ * sz) / segLenSq, 0, 1);
    const distTrail = Math.hypot(worldX - t * sx, worldZ - t * sz);

    tmpColor.copy(cGrass);
    if (y > 8) {
      tmpColor.lerp(cHighSlope, THREE.MathUtils.clamp((y - 8) / 22, 0, 1));
    }
    if (distOrigin < 34) {
      const k = 1 - THREE.MathUtils.smoothstep(distOrigin, 22, 34);
      tmpColor.lerp(cCourtyard, k * 0.92);
    }
    if (distTrail < 7.5) {
      const k = 1 - THREE.MathUtils.smoothstep(distTrail, 3.2, 7.5);
      tmpColor.lerp(cPath, k * 0.88);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();

  const mesh = new THREE.Mesh(geo, terrainMat);
  mesh.position.set(chunkCenterX, 0, chunkCenterZ);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.userData.isTerrainChunk = true;
  return mesh;
}

/**
 * Membangun dunia 3D default Toraja 600m x 600m berbasis Vanilla Three.js
 * lengkap dengan PBR textures (Albedo, Normal, Roughness), Custom GLSL Torch Shader,
 * dan hierarki Scene Graph yang siap diganti dengan file .glb buatan Blender.
 */
export function createProceduralTongkonanWorld() {
  const root = new THREE.Group();
  root.name = 'Toraja_Procedural_600x600_World';

  const textures = createPbrTextureSet();
  const collisionMeshes = [];
  const geometries = [];
  const materials = [];

  const trackMat = (m) => {
    materials.push(m);
    return m;
  };
  const trackGeo = (g) => {
    geometries.push(g);
    return g;
  };

  // --- Shared PBR Materials (Albedo + Normal Map + Roughness Map) ---
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.groundAlbedo,
      roughnessMap: textures.groundRoughness,
      vertexColors: true,
      roughness: 1.0,
      metalness: 0.02,
    })
  );
  const woodDark = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodAlbedo,
      normalMap: textures.woodNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: textures.woodRoughness,
      color: '#4a3121',
      roughness: 1.0,
      metalness: 0.05,
    })
  );
  const woodWarm = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodAlbedo,
      normalMap: textures.woodNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: textures.woodRoughness,
      color: '#7e5234',
      roughness: 1.0,
      metalness: 0.04,
    })
  );
  const passuraMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.passuraAlbedo,
      normalMap: textures.passuraNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.passuraRoughness,
      roughness: 1.0,
      metalness: 0.06,
    })
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.roofAlbedo,
      normalMap: textures.roofNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: textures.roofRoughness,
      roughness: 1.0,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#6b6760',
      roughness: 0.9,
      metalness: 0.05,
    })
  );
  const hornMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e5dac3',
      roughness: 0.56,
      metalness: 0.08,
    })
  );
  const goldAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d8a243',
      roughness: 0.38,
      metalness: 0.35,
    })
  );
  const spawnRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e86a2c',
      emissive: '#7a2b09',
      emissiveIntensity: 0.45,
      roughness: 0.5,
      metalness: 0.1,
    })
  );

  // Custom GLSL Shader Material untuk Obor Adat Toraja
  const torchShaderMat = trackMat(createTorchFlameShaderMaterial());

  // --- 1. Grid 6x6 Chunk Medan 600m x 600m ---
  const mapSize = EXPLORATION_MAP_CONFIG.mapSize;
  const chunksPerSide = 6;
  const chunkSize = mapSize / chunksPerSide;
  const halfMap = mapSize * 0.5;

  const terrainGroup = new THREE.Group();
  terrainGroup.name = 'Medan_Dataran_Tinggi_Chunks';
  for (let gx = 0; gx < chunksPerSide; gx++) {
    for (let gz = 0; gz < chunksPerSide; gz++) {
      const cx = -halfMap + (gx + 0.5) * chunkSize;
      const cz = -halfMap + (gz + 0.5) * chunkSize;
      const chunk = buildTerrainChunk(cx, cz, chunkSize, 16, terrainMat);
      chunk.name = `Terrain_Chunk_${gx}_${gz}`;
      trackGeo(chunk.geometry);
      terrainGroup.add(chunk);
      collisionMeshes.push(chunk);
    }
  }
  root.add(terrainGroup);

  // --- 2. Kompleks Rumah Adat Tongkonan & Lumbung Alang (Scene Graph Parent-Child) ---
  const gableGeo = trackGeo(new THREE.ConeGeometry(2.65, 2.4, 4));
  gableGeo.rotateY(Math.PI / 4);
  const sharedHouseGeos = {
    pillar: trackGeo(new THREE.BoxGeometry(0.36, 2.8, 0.36)),
    plinth: trackGeo(new THREE.CylinderGeometry(0.34, 0.42, 0.36, 6)),
    beamLong: trackGeo(new THREE.BoxGeometry(9.4, 0.24, 0.24)),
    deck: trackGeo(new THREE.BoxGeometry(10.6, 0.38, 5.8)),
    chamber: trackGeo(new THREE.BoxGeometry(9.4, 2.8, 4.9)),
    gable: gableGeo,
    roof: trackGeo(createTongkonanRoofGeometry(17.8, 4.35, 3.55, 4.9)),
    tip: trackGeo(new THREE.BoxGeometry(0.45, 0.9, 0.32)),
    tulak: trackGeo(new THREE.BoxGeometry(0.48, 10.6, 0.48)),
    horn: trackGeo(new THREE.TorusGeometry(0.52, 0.065, 6, 12, Math.PI * 1.12)),
    stairStep: trackGeo(new THREE.BoxGeometry(1.1, 0.2, 0.42)),
  };

  const houseMats = {
    woodDark,
    woodWarm,
    passura: passuraMat,
    roof: roofMat,
    stone: stoneMat,
    horn: hornMat,
    goldAccent,
  };

  const complexGroup = new THREE.Group();
  complexGroup.name = 'Kompleks_Kampung_Adat_Tongkonan';
  const tongkonanOffsetsZ = [-13.5, 0, 13.5];

  for (let idx = 0; idx < tongkonanOffsetsZ.length; idx++) {
    const tz = tongkonanOffsetsZ[idx];
    const tx = 14;
    const ty = getProceduralTerrainHeight(tx, tz);
    const house = buildTongkonanHouse(
      sharedHouseGeos,
      houseMats,
      idx === 1 ? 1.05 : 0.92,
      'tongkonan'
    );
    house.position.set(tx, ty, tz);
    complexGroup.add(house);
    collisionMeshes.push(house);
  }

  for (let idx = 0; idx < tongkonanOffsetsZ.length; idx++) {
    const az = tongkonanOffsetsZ[idx];
    const ax = -15;
    const ay = getProceduralTerrainHeight(ax, az);
    const alang = buildTongkonanHouse(sharedHouseGeos, houseMats, 0.62, 'alang');
    alang.position.set(ax, ay, az);
    alang.rotation.y = Math.PI;
    complexGroup.add(alang);
    collisionMeshes.push(alang);
  }
  root.add(complexGroup);

  // --- 3. Penanda Titik Spawn (X: +45m, Z: +180m) & Obor Adat (Custom GLSL Shader) ---
  const sx = EXPLORATION_MAP_CONFIG.spawn.x;
  const sz = EXPLORATION_MAP_CONFIG.spawn.z;
  const segLenSq = sx * sx + sz * sz;
  const spawnY = getProceduralTerrainHeight(sx, sz);

  const spawnRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(1.9, 2.65, 28)),
    spawnRingMat
  );
  spawnRing.name = 'Spawn_Point_Marker';
  spawnRing.rotation.x = -Math.PI / 2;
  spawnRing.position.set(sx, spawnY + 0.06, sz);
  spawnRing.userData.hotspotId = 'spawn_marker';
  root.add(spawnRing);

  // Tiang obor sepanjang jalan menuju Tongkonan + 2 obor utama di gerbang halaman
  const torchPositions = [];
  for (let i = 1; i <= 7; i++) {
    const f = i / 8;
    const lx = sx * f;
    const lz = sz * f;
    for (const side of [-1, 1]) {
      const px = lx + side * 4.6;
      const pz = lz - side * 1.1;
      torchPositions.push([px, getProceduralTerrainHeight(px, pz), pz]);
    }
  }
  // 2 obor pengapit halaman Tongkonan utama
  torchPositions.push([2.5, getProceduralTerrainHeight(2.5, -5.5), -5.5]);
  torchPositions.push([2.5, getProceduralTerrainHeight(2.5, 5.5), 5.5]);

  const postGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 2.2, 6));
  const bowlGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.14, 0.28, 6));
  const flameGeo = trackGeo(new THREE.PlaneGeometry(0.68, 1.05, 4, 8));
  flameGeo.translate(0, 0.52, 0);

  const postInst = new THREE.InstancedMesh(postGeo, woodDark, torchPositions.length);
  const bowlInst = new THREE.InstancedMesh(bowlGeo, stoneMat, torchPositions.length);
  postInst.castShadow = true;

  // Crossed flame quads with Custom GLSL Shader
  const flameInstA = new THREE.InstancedMesh(flameGeo, torchShaderMat, torchPositions.length);
  const flameInstB = new THREE.InstancedMesh(flameGeo, torchShaderMat, torchPositions.length);
  flameInstA.name = 'Obor_Adat_GLSL_Shader_A';
  flameInstB.name = 'Obor_Adat_GLSL_Shader_B';
  flameInstA.castShadow = false;
  flameInstB.castShadow = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < torchPositions.length; i++) {
    const [px, py, pz] = torchPositions[i];
    dummy.position.set(px, py + 1.1, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, py + 2.26, pz);
    dummy.updateMatrix();
    bowlInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, py + 2.34, pz);
    dummy.rotation.set(0, Math.PI * 0.25, 0);
    dummy.updateMatrix();
    flameInstA.setMatrixAt(i, dummy.matrix);

    dummy.rotation.set(0, -Math.PI * 0.25, 0);
    dummy.updateMatrix();
    flameInstB.setMatrixAt(i, dummy.matrix);
  }
  postInst.instanceMatrix.needsUpdate = true;
  bowlInst.instanceMatrix.needsUpdate = true;
  flameInstA.instanceMatrix.needsUpdate = true;
  flameInstB.instanceMatrix.needsUpdate = true;
  postInst.computeBoundingSphere();
  bowlInst.computeBoundingSphere();
  flameInstA.computeBoundingSphere();
  flameInstB.computeBoundingSphere();
  root.add(postInst, bowlInst, flameInstA, flameInstB);

  // --- 4. Menhir Penanda Arah Utara (N · Sumbu -X) dengan Kristal Berputar ---
  const northX = -52;
  const northZ = 0;
  const northY = getProceduralTerrainHeight(northX, northZ);
  const monolithGroup = new THREE.Group();
  monolithGroup.name = 'North_Landmark_Menhir';

  const baseStone = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.6, 3.1, 0.8, 7)),
    stoneMat
  );
  baseStone.position.set(northX, northY + 0.4, northZ);
  baseStone.castShadow = false;
  baseStone.receiveShadow = true;
  baseStone.userData.hotspotId = 'north_monolith';
  monolithGroup.add(baseStone);

  const menhir = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.95, 5.4, 6)), stoneMat);
  menhir.position.set(northX, northY + 3.2, northZ);
  menhir.castShadow = true;
  menhir.receiveShadow = true;
  menhir.userData.hotspotId = 'north_monolith';
  monolithGroup.add(menhir);

  const crown = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.55, 0)), goldAccent);
  crown.name = 'Mahkota_Utara_Animasi';
  crown.position.set(northX, northY + 6.3, northZ);
  crown.userData.hotspotId = 'north_monolith';
  monolithGroup.add(crown);

  root.add(monolithGroup);
  collisionMeshes.push(monolithGroup);

  // --- 5. Sektor Pepohonan 3x3 (InstancedMesh + Distance Culling) ---
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 6.2, 5));
  const foliageGeo = trackGeo(new THREE.ConeGeometry(2.8, 7.5, 6));
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#4d3826', roughness: 0.9 })
  );
  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#2f5231', roughness: 0.88 })
  );

  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const treeSectors = Array.from({ length: 9 }, () => []);
  let totalTrees = 0;
  for (let attempts = 0; attempts < 1800 && totalTrees < 220; attempts++) {
    const rx = (nextRand() * 2 - 1) * 268;
    const rz = (nextRand() * 2 - 1) * 268;

    const distOrigin = Math.hypot(rx, rz);
    const distSpawn = Math.hypot(rx - sx, rz - sz);
    const t = THREE.MathUtils.clamp((rx * sx + rz * sz) / segLenSq, 0, 1);
    const distTrail = Math.hypot(rx - t * sx, rz - t * sz);

    if (distOrigin < 44 || distSpawn < 18 || distTrail < 11) continue;
    if (Math.hypot(rx - northX, rz - northZ) < 12) continue;

    const ry = getProceduralTerrainHeight(rx, rz);
    const sc = 0.85 + nextRand() * 1.1;
    const sxIdx = Math.min(2, Math.max(0, Math.floor((rx + 300) / 200)));
    const szIdx = Math.min(2, Math.max(0, Math.floor((rz + 300) / 200)));
    treeSectors[sxIdx * 3 + szIdx].push({
      x: rx,
      y: ry,
      z: rz,
      rotY: nextRand() * Math.PI * 2,
      sc,
    });
    totalTrees += 1;
  }

  for (let sIdx = 0; sIdx < treeSectors.length; sIdx++) {
    const list = treeSectors[sIdx];
    if (list.length === 0) continue;

    const sectorGroup = new THREE.Group();
    sectorGroup.name = `Trees_Sector_${sIdx}`;

    const tInst = new THREE.InstancedMesh(trunkGeo, trunkMat, list.length);
    const fInst = new THREE.InstancedMesh(foliageGeo, foliageMat, list.length);
    tInst.castShadow = false;
    fInst.castShadow = true;
    fInst.receiveShadow = false;

    for (let i = 0; i < list.length; i++) {
      const tr = list[i];
      dummy.position.set(tr.x, tr.y + 3.0 * tr.sc, tr.z);
      dummy.rotation.set(0, tr.rotY, 0);
      dummy.scale.set(tr.sc, tr.sc, tr.sc);
      dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tr.x, tr.y + 7.2 * tr.sc, tr.z);
      dummy.scale.set(tr.sc * 1.05, tr.sc * 1.1, tr.sc * 1.05);
      dummy.updateMatrix();
      fInst.setMatrixAt(i, dummy.matrix);
    }

    tInst.instanceMatrix.needsUpdate = true;
    fInst.instanceMatrix.needsUpdate = true;
    tInst.computeBoundingSphere();
    fInst.computeBoundingSphere();
    sectorGroup.add(tInst, fInst);
    root.add(sectorGroup);
  }

  // --- 6. Bebatuan Dataran Tinggi (InstancedMesh) ---
  const rockGeo = trackGeo(new THREE.DodecahedronGeometry(1.4, 0));
  const rockInst = new THREE.InstancedMesh(rockGeo, stoneMat, 70);
  rockInst.castShadow = false;
  rockInst.receiveShadow = true;

  let rockPlaced = 0;
  for (let i = 0; i < 450 && rockPlaced < 70; i++) {
    const rx = (nextRand() * 2 - 1) * 255;
    const rz = (nextRand() * 2 - 1) * 255;
    if (Math.hypot(rx, rz) < 36 || Math.hypot(rx - sx, rz - sz) < 15) continue;

    const ry = getProceduralTerrainHeight(rx, rz);
    const sc = 0.6 + nextRand() * 1.8;
    dummy.position.set(rx, ry + 0.45 * sc, rz);
    dummy.rotation.set(nextRand() * 2, nextRand() * 3, nextRand() * 2);
    dummy.scale.set(sc * 1.2, sc * 0.72, sc);
    dummy.updateMatrix();
    rockInst.setMatrixAt(rockPlaced++, dummy.matrix);
  }
  rockInst.count = rockPlaced;
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  root.add(rockInst);

  // Bekukan transformasi matriks objek statis (kecuali mahkota Utara yang berputar)
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (obj !== root && obj !== crown) {
      obj.matrixAutoUpdate = false;
    }
  });

  return {
    group: root,
    collisionMeshes,
    torchShaderMaterial: torchShaderMat,
    rotatingCrown: crown,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      textures.dispose();
    },
  };
}
