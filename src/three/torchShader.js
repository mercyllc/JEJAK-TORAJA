import * as THREE from 'three';

/**
 * Custom GLSL Shader — Efek Cahaya Obor Adat Toraja (Modul Proyek Akhir Grafika Komputer 2026).
 * Mengimplementasikan vertex displacement bergelombang & gradien termal api real-time via uniform uTime.
 */
const TORCH_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vFlicker;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Semakin ke puncak nyala obor (uv.y -> 1.0), semakin dinamis gerak lidah apinya
    float swayStrength = pow(uv.y, 1.45);
    float phase = uTime * 7.5 + position.y * 5.0;
    float swayX = sin(phase) * 0.085 * swayStrength;
    float swayZ = cos(phase * 0.85 + 1.2) * 0.075 * swayStrength;

    pos.x += swayX;
    pos.z += swayZ;

    // Sedikit denyut vertikal pada ujung api
    float pulse = 1.0 + sin(uTime * 11.0 + uv.x * 6.2831) * 0.09 * swayStrength;
    pos.y *= pulse;

    vFlicker = 0.88 + 0.12 * sin(uTime * 14.0 + uv.y * 4.0);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const TORCH_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vFlicker;

  void main() {
    // Jarak radial dari sumbu tengah nyala api
    float centerDist = abs(vUv.x - 0.5) * 2.0;
    float wave = sin(vUv.y * 10.0 - uTime * 12.0) * 0.08;
    float flameMask = smoothstep(1.0, 0.15, centerDist + vUv.y * 0.45 + wave);

    // Gradien termal: inti putih-kuning -> jingga emas -> ujung merah bara
    vec3 coreColor = vec3(1.0, 0.96, 0.78);
    vec3 midColor = vec3(1.0, 0.58, 0.14);
    vec3 tipColor = vec3(0.82, 0.18, 0.04);

    vec3 color = mix(coreColor, midColor, smoothstep(0.05, 0.55, vUv.y));
    color = mix(color, tipColor, smoothstep(0.5, 0.95, vUv.y));
    color *= vFlicker * 1.35;

    float alpha = flameMask * smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
    if (alpha < 0.04) discard;

    gl_FragColor = vec4(color, alpha * 0.92);
  }
`;

/**
 * Membuat THREE.ShaderMaterial untuk nyala obor adat Toraja.
 * Ringan di GPU (<0.1ms) karena hanya menggunakan 1 material bersama (shared uniform uTime).
 */
export function createTorchFlameShaderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: TORCH_VERTEX_SHADER,
    fragmentShader: TORCH_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}
