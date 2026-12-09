import * as THREE from 'three';

const PARTICLE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uFocusPos;
  uniform float uPixelRatio;

  attribute float aScale;
  attribute float aPhase;

  varying float vAlpha;
  varying float vWarmth;

  const vec3 VOLUME = vec3(56.0, 14.0, 56.0);
  const vec3 HALF_VOLUME = vec3(28.0, 4.0, 28.0);

  void main() {
    // Pergerakan melayang halus sepenuhnya di GPU (0 beban update CPU per partikel)
    vec3 drift = vec3(
      sin(uTime * 0.28 + aPhase) * 1.6 + uTime * 0.22,
      sin(uTime * 0.52 + aPhase * 1.7) * 0.75 + uTime * 0.14,
      cos(uTime * 0.24 + aPhase * 1.3) * 1.6
    );

    // Bungkus posisi partikel agar selalu mengelilingi pemain secara mulus tanpa teleportasi
    vec3 rel = mod((position + drift) - uFocusPos + HALF_VOLUME, VOLUME) - HALF_VOLUME;
    vec3 worldPos = uFocusPos + rel;

    vec4 mvPosition = viewMatrix * vec4(worldPos, 1.0);
    float dist = max(1.5, -mvPosition.z);

    // Fade halus di tepi volume & dekat kamera agar tidak mengganggu pandangan
    float radialFade = 1.0 - smoothstep(14.0, 27.0, length(rel.xz));
    float nearFade = smoothstep(1.8, 5.2, dist);
    float twinkle = 0.62 + 0.38 * sin(uTime * 1.85 + aPhase * 2.4);

    vAlpha = radialFade * nearFade * twinkle * 0.42;
    vWarmth = 0.5 + 0.5 * sin(aPhase);

    gl_PointSize = clamp((aScale * 34.0 * uPixelRatio) / dist, 1.5, 11.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying float vWarmth;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);
    float r = length(centered);
    if (r > 0.5) discard;

    // Lingkaran cahaya lembut radial
    float glow = smoothstep(0.5, 0.05, r);
    glow *= glow;

    vec3 sunGold = vec3(1.0, 0.91, 0.68);
    vec3 highlandMist = vec3(0.95, 0.97, 0.92);
    vec3 color = mix(highlandMist, sunGold, vWarmth);

    gl_FragColor = vec4(color, glow * vAlpha);
  }
`;

/**
 * Custom GLSL Highland Atmosphere Particle Shader (Rekomendasi Modul UAS 2026: "custom GLSL shader partikel").
 * Hanya menggunakan 1 draw call THREE.Points (<0.08ms di GPU) untuk partikel cahaya hangat dataran tinggi Toraja.
 */
export function createHighlandParticles(count = 96) {
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);

  // Seed deterministik ringan agar distribusi selalu rapi
  let seed = 202605;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * 56;
    positions[i * 3 + 1] = rand() * 14;
    positions[i * 3 + 2] = (rand() - 0.5) * 56;
    scales[i] = 0.75 + rand() * 0.95;
    phases[i] = rand() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFocusPos: { value: new THREE.Vector3(0, 0, 0) },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
    },
    vertexShader: PARTICLE_VERTEX_SHADER,
    fragmentShader: PARTICLE_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'Toraja_Highland_Particles_GLSL';
  points.frustumCulled = false;

  return {
    points,
    update(elapsedSeconds, px, py, pz) {
      material.uniforms.uTime.value = elapsedSeconds;
      material.uniforms.uFocusPos.value.set(px, py, pz);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
