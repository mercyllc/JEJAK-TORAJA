import * as THREE from 'three';

/**
 * Custom GPU ShaderMaterial for cover-fitted, crossfading 2D/3D backdrops.
 * Preserves exact photographic and watercolor color fidelity while supporting
 * silky 90fps crossfades, subtle atmospheric color grading, and Ken Burns motion.
 */
export function createBackdropMaterial(
  initialTex: THREE.Texture,
  gradeWarmth = 0.04,
  darken = 0.0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uTexA: { value: initialTex },
      uTexB: { value: initialTex },
      uMix: { value: 0.0 },
      uOpacity: { value: 1.0 },
      uPlaneAspect: { value: 16 / 9 },
      uTexAspectA: { value: 16 / 9 },
      uTexAspectB: { value: 16 / 9 },
      uGradeWarmth: { value: gradeWarmth },
      uDarken: { value: darken },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexA;
      uniform sampler2D uTexB;
      uniform float uMix;
      uniform float uOpacity;
      uniform float uPlaneAspect;
      uniform float uTexAspectA;
      uniform float uTexAspectB;
      uniform float uGradeWarmth;
      uniform float uDarken;
      varying vec2 vUv;

      vec2 coverUv(vec2 uv, float planeAspect, float texAspect) {
        vec2 ratio = vec2(
          min(planeAspect / texAspect, 1.0),
          min(texAspect / planeAspect, 1.0)
        );
        return vec2(
          uv.x * ratio.x + (1.0 - ratio.x) * 0.5,
          uv.y * ratio.y + (1.0 - ratio.y) * 0.5
        );
      }

      void main() {
        vec2 uvA = coverUv(vUv, uPlaneAspect, uTexAspectA);
        vec2 uvB = coverUv(vUv, uPlaneAspect, uTexAspectB);

        vec4 colA = texture2D(uTexA, uvA);
        vec4 colB = texture2D(uTexB, uvB);
        vec3 color = mix(colA.rgb, colB.rgb, smoothstep(0.0, 1.0, uMix));

        // Subtle warm golden highland grade
        color.r = clamp(color.r + uGradeWarmth * 0.45, 0.0, 1.0);
        color.g = clamp(color.g + uGradeWarmth * 0.18, 0.0, 1.0);
        color.b = clamp(color.b - uGradeWarmth * 0.16, 0.0, 1.0);

        // Optional atmospheric dimming (used during transitions)
        color *= (1.0 - uDarken);

        gl_FragColor = vec4(color, uOpacity);
      }
    `,
  });
}

/**
 * Custom GPU ShaderMaterial for hand-drawn character sprites on chroma-key green (#00FF00).
 * Performs anti-aliased green-excess alpha keying, edge spill suppression (zero green halo),
 * smooth expression crossfade (uTexA -> uTexB), and subtle warm highland rim light.
 */
export function createChromaCharacterMaterial(
  initialTex: THREE.Texture
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uTexA: { value: initialTex },
      uTexB: { value: initialTex },
      uMix: { value: 0.0 },
      uOpacity: { value: 1.0 },
      uWarmth: { value: 0.05 },
      uTalkGlow: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTexA;
      uniform sampler2D uTexB;
      uniform float uMix;
      uniform float uOpacity;
      uniform float uWarmth;
      uniform float uTalkGlow;
      varying vec2 vUv;

      vec4 sampleKeyed(sampler2D tex, vec2 uv) {
        vec3 col = texture2D(tex, uv).rgb;
        float maxRB = max(col.r, col.b);
        float greenExcess = col.g - maxRB;

        // Smooth anti-aliased alpha cut tuned for pure chroma green (#00FF00)
        // Preserves muted earth tones, indigo jacket, terracotta scarf, and skin
        float alpha = 1.0 - smoothstep(0.16, 0.38, greenExcess);

        // Suppress residual green bounce along dark ink outlines
        if (greenExcess > 0.04) {
          float spill = smoothstep(0.04, 0.30, greenExcess);
          col.g = mix(col.g, maxRB * 0.96, spill);
        }

        // Feather tiny outer UV edges to guarantee zero border artifacts
        float edgeMask =
          smoothstep(0.0, 0.015, uv.x) *
          smoothstep(1.0, 0.985, uv.x) *
          smoothstep(1.0, 0.985, uv.y);

        // Soft fade near the very bottom waist edge so sprite melts smoothly behind dialogue bar
        float bottomSoft = smoothstep(0.0, 0.08, uv.y);

        return vec4(col, alpha * edgeMask * bottomSoft);
      }

      void main() {
        vec4 a = sampleKeyed(uTexA, vUv);
        vec4 b = sampleKeyed(uTexB, vUv);

        float t = smoothstep(0.0, 1.0, uMix);
        // Premultiplied blend prevents dark fringes during expression crossfade
        vec3 premul = mix(a.rgb * a.a, b.rgb * b.a, t);
        float alpha = mix(a.a, b.a, t);

        if (alpha < 0.01) discard;

        vec3 color = premul / max(alpha, 0.001);

        // Gentle morning highland sunlight warmth & subtle brightness lift when speaking
        color += vec3(uWarmth * 0.45, uWarmth * 0.25, -uWarmth * 0.1);
        color *= (1.0 + uTalkGlow * 0.045);

        gl_FragColor = vec4(clamp(color, 0.0, 1.0), alpha * uOpacity);
      }
    `,
  });
}

/**
 * Single-draw-call GPU shader for floating golden highland motes / Kena-style spirit embers.
 */
export function createMoteParticleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.85 },
      uPixelRatio: { value: 1.0 },
      uColorA: { value: new THREE.Color('#ffd991') },
      uColorB: { value: new THREE.Color('#fff5dd') },
    },
    vertexShader: /* glsl */ `
      attribute float aScale;
      attribute float aPhase;
      attribute float aSpeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      varying float vMix;

      void main() {
        vec3 pos = position;
        float t = uTime * aSpeed + aPhase;

        // Gentle upward highland breeze drift with wrap-around
        pos.y = mod(pos.y + t * 0.32 + 4.5, 9.0) - 4.5;
        pos.x += sin(t * 0.7 + aPhase) * 0.35;
        pos.z += cos(t * 0.55 + aPhase * 1.3) * 0.22;

        vTwinkle = 0.45 + 0.55 * sin(t * 2.1 + aPhase * 2.0);
        vMix = 0.5 + 0.5 * sin(aPhase * 3.7);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aScale * uPixelRatio * (18.0 / max(-mvPosition.z, 1.5));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying float vTwinkle;
      varying float vMix;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;

        float core = smoothstep(0.5, 0.04, d);
        float halo = pow(core, 2.2);
        vec3 col = mix(uColorA, uColorB, vMix);
        gl_FragColor = vec4(col, halo * vTwinkle * uOpacity);
      }
    `,
  });
}

/**
 * Soft procedural volumetric sunlight shaft shader (zero external image needed).
 */
export function createSunbeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.14 },
      uColor: { value: new THREE.Color('#ffe5b4') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        // Diagonal soft shaft mask fading smoothly at all edges
        float horiz = sin(vUv.x * 3.14159265);
        float vert = smoothstep(0.0, 0.55, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
        float shimmer = 0.85 + 0.15 * sin(uTime * 0.45 + vUv.x * 5.0);
        float rays = 0.65 + 0.35 * sin(vUv.x * 16.0 + uTime * 0.2);
        float alpha = pow(horiz, 1.8) * vert * shimmer * rays * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}
