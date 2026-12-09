import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ASSETS } from '../config/assets.ts';
import { ENGINE_CONFIG } from './engineConfig.ts';
import {
  createBackdropMaterial,
  createChromaCharacterMaterial,
  createMoteParticleMaterial,
} from './chromaKeyMaterial.ts';

export type LecturerExpression = 'neutral' | 'react';

interface DefenseScene3DProps {
  visible: boolean;
  expression: LecturerExpression;
  showCharacter: boolean;
  pulseKey: number;
  mouseSensitivity: number;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}

const DEFENSE_MOTE_COUNT = 64;
const BG_TARGET = new THREE.Vector3(0, 0, -2.0);
const CHAR_TARGET = new THREE.Vector3(0, 0, 0.4);

function drawWhiteboardProjectionCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Bright central projector light pool tapering softly toward the board edges
  const glow = ctx.createRadialGradient(
    canvas.width * 0.52,
    canvas.height * 0.46,
    40,
    canvas.width * 0.52,
    canvas.height * 0.48,
    canvas.width * 0.52
  );
  glow.addColorStop(0.0, 'rgba(248, 251, 255, 0.96)');
  glow.addColorStop(0.58, 'rgba(232, 241, 255, 0.88)');
  glow.addColorStop(0.88, 'rgba(196, 214, 240, 0.52)');
  glow.addColorStop(1.0, 'rgba(170, 194, 228, 0.0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle crisp projected slide inner frame
  const padX = 96;
  const padY = 58;
  ctx.strokeStyle = 'rgba(26, 42, 72, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(padX, padY, canvas.width - padX * 2, canvas.height - padY * 2);

  // Corner architectural brackets (subtle Toraja gold-bronze accent)
  const cornerLen = 26;
  ctx.strokeStyle = 'rgba(166, 114, 48, 0.72)';
  ctx.lineWidth = 3.5;
  const drawCorner = (x: number, y: number, dx: number, dy: number) => {
    ctx.beginPath();
    ctx.moveTo(x + dx * cornerLen, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * cornerLen);
    ctx.stroke();
  };
  drawCorner(padX, padY, 1, 1);
  drawCorner(canvas.width - padX, padY, -1, 1);
  drawCorner(padX, canvas.height - padY, 1, -1);
  drawCorner(canvas.width - padX, canvas.height - padY, -1, -1);

  // Subtle top academic header
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(54, 72, 102, 0.82)';
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('JEJAK TORAJA  ·  EVALUASI LAPANGAN', canvas.width * 0.52, canvas.height * 0.31);

  // Hero Projected Title: "Pengujian Laporan"
  ctx.fillStyle = '#0e1726';
  ctx.shadowColor = 'rgba(180, 208, 255, 0.55)';
  ctx.shadowBlur = 14;
  ctx.font = '700 78px "Cinzel", Georgia, serif';
  ctx.fillText('Pengujian Laporan', canvas.width * 0.52, canvas.height * 0.51);
  ctx.shadowBlur = 0;

  // Fine bronze hairline ornament beneath the title
  const lineGrad = ctx.createLinearGradient(
    canvas.width * 0.28,
    0,
    canvas.width * 0.76,
    0
  );
  lineGrad.addColorStop(0, 'rgba(168, 118, 52, 0)');
  lineGrad.addColorStop(0.5, 'rgba(168, 118, 52, 0.85)');
  lineGrad.addColorStop(1, 'rgba(168, 118, 52, 0)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(canvas.width * 0.28, canvas.height * 0.64, canvas.width * 0.48, 3);

  // Quiet academic subtitle
  ctx.fillStyle = 'rgba(34, 48, 72, 0.78)';
  ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    'Arsitektur & Kosmologi Rumah Adat Tongkonan',
    canvas.width * 0.52,
    canvas.height * 0.74
  );
}

/**
 * Generates a high-resolution CanvasTexture simulating a luminous classroom projector slide
 * illuminating the whiteboard with "Pengujian Laporan".
 */
function createWhiteboardProjectionTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 512;
  drawWhiteboardProjectionCanvas(canvas);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      drawWhiteboardProjectionCanvas(canvas);
      tex.needsUpdate = true;
    });
  }

  return tex;
}

/**
 * Custom animated GLSL shader for the projected image cast onto the classroom whiteboard.
 * Adds gentle projector lamp breathing, subtle horizontal light sweep, soft keystone edge falloff,
 * and organic optical micro-shimmer.
 */
function createWhiteboardProjectorMaterial(tex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uTex: { value: tex },
      uTime: { value: 0.0 },
      uOpacity: { value: 1.0 },
      uWarmup: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uWarmup;
      varying vec2 vUv;

      void main() {
        vec4 sampleCol = texture2D(uTex, vUv);

        // Soft rectangular projection mask so edges melt smoothly onto the whiteboard
        float edgeX = smoothstep(0.0, 0.075, vUv.x) * smoothstep(1.0, 0.925, vUv.x);
        float edgeY = smoothstep(0.0, 0.095, vUv.y) * smoothstep(1.0, 0.905, vUv.y);
        float rectMask = edgeX * edgeY;

        // Subtle projector lamp optical shimmer & breathing intensity
        float lampPulse = 0.955 + 0.045 * sin(uTime * 1.4) + 0.014 * sin(uTime * 11.5);

        // Elegant diagonal projector light sweep gliding softly across the whiteboard
        float sweepPos = fract(uTime * 0.14);
        float sweepDist = abs((vUv.x * 0.85 + vUv.y * 0.25) - (sweepPos * 1.55 - 0.22));
        float sweepBand = exp(-sweepDist * sweepDist * 52.0) * 0.16;

        // Very fine projector pixel/scanline realism
        float scan = 0.975 + 0.025 * sin(vUv.y * 220.0 + uTime * 2.4);

        vec3 color = sampleCol.rgb * lampPulse * scan + vec3(0.95, 0.97, 1.0) * sweepBand;
        float alpha = sampleCol.a * rectMask * uOpacity * uWarmup * 0.92;
        if (alpha < 0.005) discard;

        gl_FragColor = vec4(clamp(color, 0.0, 1.0), alpha);
      }
    `,
  });
}

/**
 * Volumetric additive light-cone shader descending from a ceiling projector onto the whiteboard.
 */
function createProjectorBeamMaterial(tiltShift = 0.0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.28 },
      uTiltShift: { value: tiltShift },
      uColor: { value: new THREE.Color('#dbeaff') },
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
      uniform float uTiltShift;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        // vUv.y = 1.0 at ceiling projector lens, 0.0 at whiteboard bottom
        float progress = 1.0 - vUv.y;

        // Center x widens as light travels downward from the projector lens to the whiteboard
        float center = 0.5 + uTiltShift * (1.0 - progress * 0.72);
        float halfWidth = mix(0.05, 0.48, pow(progress, 0.85));
        float dist = abs(vUv.x - center) / max(halfWidth, 0.001);

        float coneMask = smoothstep(1.0, 0.12, dist);
        float vertFade = smoothstep(0.0, 0.14, progress) * smoothstep(1.0, 0.22, progress);

        // Animated light rays & drifting atmospheric haze inside the projector cone
        float rays =
          0.74 +
          0.16 * sin((vUv.x - center) * 28.0 + uTime * 0.55) +
          0.10 * sin((vUv.x - center) * 46.0 - uTime * 0.9 + progress * 4.0);
        float flicker = 0.92 + 0.08 * sin(uTime * 1.9 + uTiltShift * 4.0) + 0.02 * sin(uTime * 13.0);

        // Brighter hotspot right near the projector lens
        float lensGlow = exp(-pow(progress * 5.2, 2.0)) * smoothstep(1.0, 0.0, dist * 1.6) * 0.7;

        float alpha = (coneMask * vertFade * rays + lensGlow) * flicker * uOpacity;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.65));
      }
    `,
  });
}

/**
 * Soft ambient light spill halo cast onto the surrounding wall around the brightened whiteboard.
 */
function createWhiteboardHaloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.22 },
      uColor: { value: new THREE.Color('#cce0ff') },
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
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p * vec2(0.88, 1.05));
        float glow = pow(clamp(1.0 - r, 0.0, 1.0), 2.1);
        float pulse = 0.93 + 0.07 * sin(uTime * 1.4);
        gl_FragColor = vec4(uColor, glow * pulse * uOpacity);
      }
    `,
  });
}

export function DefenseScene3D({
  visible,
  expression,
  showCharacter,
  pulseKey,
  mouseSensitivity,
  pointerRef,
}: DefenseScene3DProps) {
  const { camera, viewport, gl } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const bgGroupRef = useRef<THREE.Group>(null);
  const charMeshRef = useRef<THREE.Mesh>(null);

  const sceneOpacityRef = useRef(visible ? 1 : 0);
  const projectorWarmupRef = useRef(0);
  const charOpacityRef = useRef(0);
  const charSlideXRef = useRef(-0.9);
  const talkBounceRef = useRef(0);
  const parallaxRef = useRef({ x: 0, y: 0 });
  const bgAspectRef = useRef(16 / 9);

  const charTexturesRef = useRef<Partial<Record<LecturerExpression, THREE.Texture>>>({});
  const activeExprRef = useRef<LecturerExpression>(expression);
  const exprMixRef = useRef(1.0);

  const fallbackTex = useMemo(() => {
    const data = new Uint8Array([14, 18, 28, 255]);
    const tex = new THREE.DataTexture(data, 1, 1);
    tex.needsUpdate = true;
    return tex;
  }, []);

  const transparentTex = useMemo(() => {
    const data = new Uint8Array([0, 255, 0, 255]);
    const tex = new THREE.DataTexture(data, 1, 1);
    tex.needsUpdate = true;
    return tex;
  }, []);

  const backdropMat = useMemo(
    () => createBackdropMaterial(fallbackTex, 0.0, 0.03),
    [fallbackTex]
  );

  const characterMat = useMemo(() => {
    const mat = createChromaCharacterMaterial(transparentTex);
    // Cooler classroom lighting tint so Dr. Hendra integrates naturally into the evening lecture hall
    mat.uniforms.uWarmth.value = 0.015;
    return mat;
  }, [transparentTex]);

  const whiteboardTex = useMemo(() => createWhiteboardProjectionTexture(), []);
  const whiteboardMat = useMemo(
    () => createWhiteboardProjectorMaterial(whiteboardTex),
    [whiteboardTex]
  );
  const haloMat = useMemo(() => createWhiteboardHaloMaterial(), []);
  const leftBeamMat = useMemo(() => createProjectorBeamMaterial(-0.22), []);
  const rightBeamMat = useMemo(() => createProjectorBeamMaterial(0.24), []);

  const moteMat = useMemo(() => {
    const mat = createMoteParticleMaterial();
    mat.uniforms.uColorA.value = new THREE.Color('#d7e8ff');
    mat.uniforms.uColorB.value = new THREE.Color('#fff1d6');
    return mat;
  }, []);

  // Load lecture hall background (generate v2.png) & Dr. Hendra chroma-key sprites
  useEffect(() => {
    let active = true;
    const loader = new THREE.TextureLoader();
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    let loadedBgTex: THREE.Texture | null = null;

    const loadTex = (url: string, onReady: (tex: THREE.Texture) => void) => {
      loader.load(url, (tex) => {
        if (!active) {
          tex.dispose();
          return;
        }
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
        onReady(tex);
      });
    };

    loadTex(ASSETS.defenseClassroomBackground, (tex) => {
      loadedBgTex = tex;
      const img = tex.image as HTMLImageElement | undefined;
      const aspect = img && img.height > 0 ? img.width / img.height : 16 / 9;
      bgAspectRef.current = aspect;
      backdropMat.uniforms.uTexA.value = tex;
      backdropMat.uniforms.uTexB.value = tex;
      backdropMat.uniforms.uTexAspectA.value = aspect;
      backdropMat.uniforms.uTexAspectB.value = aspect;
      backdropMat.uniforms.uMix.value = 1.0;
    });

    (Object.keys(ASSETS.characters.hendra) as LecturerExpression[]).forEach((expr) => {
      loadTex(ASSETS.characters.hendra[expr], (tex) => {
        charTexturesRef.current[expr] = tex;
        if (expr === activeExprRef.current) {
          characterMat.uniforms.uTexA.value = tex;
          characterMat.uniforms.uTexB.value = tex;
          exprMixRef.current = 1.0;
          characterMat.uniforms.uMix.value = 1.0;
        }
      });
    });

    return () => {
      active = false;
      loadedBgTex?.dispose();
      Object.values(charTexturesRef.current).forEach((t) => t?.dispose());
      backdropMat.dispose();
      characterMat.dispose();
      whiteboardTex.dispose();
      whiteboardMat.dispose();
      haloMat.dispose();
      leftBeamMat.dispose();
      rightBeamMat.dispose();
      moteMat.dispose();
      fallbackTex.dispose();
      transparentTex.dispose();
    };
  }, [
    backdropMat,
    characterMat,
    fallbackTex,
    gl,
    haloMat,
    leftBeamMat,
    moteMat,
    rightBeamMat,
    transparentTex,
    whiteboardMat,
    whiteboardTex,
  ]);

  // Smooth expression crossfade (neutral <-> pen & clipboard react)
  useEffect(() => {
    if (expression === activeExprRef.current) return;
    const prevTex =
      charTexturesRef.current[activeExprRef.current] ??
      (characterMat.uniforms.uTexB.value as THREE.Texture);
    const nextTex = charTexturesRef.current[expression];

    activeExprRef.current = expression;
    if (nextTex) {
      characterMat.uniforms.uTexA.value = prevTex;
      characterMat.uniforms.uTexB.value = nextTex;
      exprMixRef.current = 0.0;
      characterMat.uniforms.uMix.value = 0.0;
    }
  }, [expression, characterMat]);

  // Subtle conversational bounce whenever a new question or feedback triggers
  useEffect(() => {
    if (visible && showCharacter) {
      talkBounceRef.current = 1.0;
    }
  }, [pulseKey, visible, showCharacter]);

  // Reset projector lamp warm-up on entry
  useEffect(() => {
    if (visible) {
      projectorWarmupRef.current = 0.15;
    }
  }, [visible]);

  // Dust motes drifting through the projector beam
  const moteGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(DEFENSE_MOTE_COUNT * 3);
    const scales = new Float32Array(DEFENSE_MOTE_COUNT);
    const phases = new Float32Array(DEFENSE_MOTE_COUNT);
    const speeds = new Float32Array(DEFENSE_MOTE_COUNT);

    for (let i = 0; i < DEFENSE_MOTE_COUNT; i++) {
      // Concentrate motes softly near the upper-middle classroom & projector beam zone
      positions[i * 3 + 0] = (Math.random() - 0.5) * 11.5;
      positions[i * 3 + 1] = (Math.random() - 0.35) * 6.5;
      positions[i * 3 + 2] = 0.7 + Math.random() * 1.4;
      scales[i] = 1.0 + Math.random() * 2.1;
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.12 + Math.random() * 0.28;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    return geo;
  }, []);

  useEffect(() => {
    return () => moteGeometry.dispose();
  }, [moteGeometry]);

  // Exact frustum sizing at z = -2.0 with 1.18x overscan for seamless mouse parallax
  const bgVp = viewport.getCurrentViewport(camera, BG_TARGET);
  const planeW = bgVp.width * 1.18;
  const planeH = bgVp.height * 1.18;

  // Match coverUv image geometry so whiteboard projection & projector beams stay locked to generate v2.png
  const imgAspect = bgAspectRef.current || 16 / 9;
  const planeAspect = planeW / Math.max(planeH, 0.001);
  const renderedW = planeAspect > imgAspect ? planeW : planeH * imgAspect;
  const renderedH = planeAspect > imgAspect ? planeW / imgAspect : planeH;

  // Normalized whiteboard placement measured directly on generate_v2_44871f6b.png
  const wbWidth = renderedW * 0.478;
  const wbHeight = renderedH * 0.258;
  const wbCenterX = renderedW * 0.006;
  const wbCenterY = renderedH * 0.122;

  // Dual ceiling projector cones descending from ceiling units onto the whiteboard
  const beamWidth = renderedW * 0.44;
  const beamHeight = renderedH * 0.44;
  const leftBeamX = renderedW * -0.115;
  const rightBeamX = renderedW * 0.128;
  const beamCenterY = renderedH * 0.205;

  // Lock Dr. Hendra to the inscribed 16:9 virtual stage so his placement matches the 1600x900 quiz card
  const charVp = viewport.getCurrentViewport(camera, CHAR_TARGET);
  const stageH = Math.min(charVp.height, charVp.width * (9 / 16));
  const stageW = stageH * (16 / 9);
  const charHeight = stageH * 0.61;
  const charWidth = charHeight * 0.75;
  const charAnchorX = -stageW * 0.295;
  const charAnchorY = stageH * 0.155;

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, ENGINE_CONFIG.maxDeltaSeconds);
    const elapsed = state.clock.elapsedTime;

    const targetSceneOpacity = visible ? 1 : 0;
    sceneOpacityRef.current = THREE.MathUtils.damp(
      sceneOpacityRef.current,
      targetSceneOpacity,
      5.5,
      dt
    );

    if (groupRef.current) {
      groupRef.current.visible = sceneOpacityRef.current > 0.005;
    }
    if (sceneOpacityRef.current <= 0.005) return;

    // Smooth projector lamp warm-up curve
    projectorWarmupRef.current = THREE.MathUtils.damp(
      projectorWarmupRef.current,
      1.0,
      2.6,
      dt
    );

    if (exprMixRef.current < 1.0) {
      exprMixRef.current = Math.min(1.0, exprMixRef.current + dt * 4.5);
      characterMat.uniforms.uMix.value = exprMixRef.current;
    }

    // Mouse-driven parallax identical in feel to the 1st 2D story scene
    const sens = THREE.MathUtils.clamp(mouseSensitivity, 0.2, 2.5);
    const targetPX = -pointerRef.current.x * ENGINE_CONFIG.storyParallaxRange.x * sens;
    const targetPY = -pointerRef.current.y * ENGINE_CONFIG.storyParallaxRange.y * sens;

    parallaxRef.current.x = THREE.MathUtils.damp(
      parallaxRef.current.x,
      targetPX,
      ENGINE_CONFIG.cameraDamping,
      dt
    );
    parallaxRef.current.y = THREE.MathUtils.damp(
      parallaxRef.current.y,
      targetPY,
      ENGINE_CONFIG.cameraDamping,
      dt
    );

    if (bgGroupRef.current) {
      const slowDrift = Math.sin(elapsed * 0.26) * 0.006;
      bgGroupRef.current.position.x = parallaxRef.current.x * 0.85;
      bgGroupRef.current.position.y = parallaxRef.current.y * 0.72;
      const s = 1.045 + slowDrift;
      bgGroupRef.current.scale.set(s, s, 1);
    }

    // Lecturer entrance slide, breathing kinematics, and talk-bounce decay
    const targetCharOp = visible && showCharacter ? 1 : 0;
    charOpacityRef.current = THREE.MathUtils.damp(
      charOpacityRef.current,
      targetCharOp,
      6.5,
      dt
    );

    const targetSlideX = visible && showCharacter ? 0 : -0.75;
    charSlideXRef.current = THREE.MathUtils.damp(
      charSlideXRef.current,
      targetSlideX,
      7.2,
      dt
    );

    talkBounceRef.current = THREE.MathUtils.damp(talkBounceRef.current, 0, 8.0, dt);

    if (charMeshRef.current) {
      const breathY = Math.sin(elapsed * 1.8) * 0.032;
      const breathScaleY = 1.0 + Math.sin(elapsed * 1.8) * 0.008;
      const swayRotZ = Math.sin(elapsed * 1.1) * 0.009;
      const bounceY = Math.sin(talkBounceRef.current * Math.PI) * 0.095;

      charMeshRef.current.position.x =
        charAnchorX + charSlideXRef.current + parallaxRef.current.x * 1.38;
      charMeshRef.current.position.y =
        charAnchorY + breathY + bounceY + parallaxRef.current.y * 1.08;
      charMeshRef.current.rotation.z = swayRotZ;
      charMeshRef.current.scale.set(1.0, breathScaleY, 1.0);
    }

    // Update shader uniforms
    backdropMat.uniforms.uOpacity.value = sceneOpacityRef.current;
    backdropMat.uniforms.uPlaneAspect.value = planeW / Math.max(planeH, 0.001);
    backdropMat.uniforms.uTime.value = elapsed;

    whiteboardMat.uniforms.uTime.value = elapsed;
    whiteboardMat.uniforms.uOpacity.value = sceneOpacityRef.current;
    whiteboardMat.uniforms.uWarmup.value = projectorWarmupRef.current;

    haloMat.uniforms.uTime.value = elapsed;
    haloMat.uniforms.uOpacity.value = 0.24 * sceneOpacityRef.current * projectorWarmupRef.current;

    leftBeamMat.uniforms.uTime.value = elapsed;
    leftBeamMat.uniforms.uOpacity.value =
      0.24 * sceneOpacityRef.current * projectorWarmupRef.current;

    rightBeamMat.uniforms.uTime.value = elapsed + 1.3;
    rightBeamMat.uniforms.uOpacity.value =
      0.22 * sceneOpacityRef.current * projectorWarmupRef.current;

    characterMat.uniforms.uOpacity.value = charOpacityRef.current * sceneOpacityRef.current;
    characterMat.uniforms.uTalkGlow.value = talkBounceRef.current;

    moteMat.uniforms.uTime.value = elapsed;
    moteMat.uniforms.uOpacity.value = 0.52 * sceneOpacityRef.current * projectorWarmupRef.current;
    moteMat.uniforms.uPixelRatio.value = gl.getPixelRatio();
  });

  return (
    <group ref={groupRef}>
      {/* Background Group: Classroom + Pixel-Locked Whiteboard Projection + Projector Light Beams */}
      <group ref={bgGroupRef} position={[0, 0, -2.0]}>
        {/* Main Lecture Hall Background (generate v2.png) */}
        <mesh position={[0, 0, 0]} material={backdropMat} renderOrder={20}>
          <planeGeometry args={[planeW, planeH]} />
        </mesh>

        {/* Soft ambient projector light spill brightening the wall around the whiteboard */}
        <mesh
          position={[wbCenterX, wbCenterY, 0.02]}
          material={haloMat}
          renderOrder={21}
        >
          <planeGeometry args={[wbWidth * 1.42, wbHeight * 1.72]} />
        </mesh>

        {/* Animated Whiteboard Projection: Brightened Screen with "Pengujian Laporan" */}
        <mesh
          position={[wbCenterX, wbCenterY, 0.04]}
          material={whiteboardMat}
          renderOrder={22}
        >
          <planeGeometry args={[wbWidth, wbHeight]} />
        </mesh>

        {/* Left Ceiling Projector Volumetric Light Cone */}
        <mesh
          position={[leftBeamX, beamCenterY, 0.08]}
          material={leftBeamMat}
          renderOrder={23}
        >
          <planeGeometry args={[beamWidth, beamHeight]} />
        </mesh>

        {/* Right Ceiling Projector Volumetric Light Cone */}
        <mesh
          position={[rightBeamX, beamCenterY, 0.08]}
          material={rightBeamMat}
          renderOrder={23}
        >
          <planeGeometry args={[beamWidth, beamHeight]} />
        </mesh>
      </group>

      {/* Live Animated Lecturer Dr. Hendra (GPU Chroma-Keyed, Foreground Parallax Layer) */}
      <mesh
        ref={charMeshRef}
        position={[charAnchorX, charAnchorY, 0.4]}
        material={characterMat}
        renderOrder={24}
      >
        <planeGeometry args={[charWidth, charHeight]} />
      </mesh>

      {/* Subtle Floating Dust Motes Illuminated by the Classroom Projectors */}
      <points geometry={moteGeometry} material={moteMat} renderOrder={25} />
    </group>
  );
}
