import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ASSETS } from '../config/assets.ts';
import type { GuideExpression, StoryBackdropKey } from '../types/game.ts';
import { ENGINE_CONFIG } from './engineConfig.ts';
import {
  createBackdropMaterial,
  createChromaCharacterMaterial,
  createMoteParticleMaterial,
  createSunbeamMaterial,
} from './chromaKeyMaterial.ts';

interface StoryScene3DProps {
  visible: boolean;
  backdropKey: StoryBackdropKey;
  expression: GuideExpression;
  showCharacter: boolean;
  cameraMood: 'wide' | 'intimate' | 'story' | 'ascending';
  dialoguePulseKey: number;
  mouseSensitivity: number;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}

const STORY_MOTE_COUNT = 55;

const MOOD_ZOOM: Record<'wide' | 'intimate' | 'story' | 'ascending', number> = {
  wide: 1.0,
  intimate: 1.055,
  story: 1.03,
  ascending: 1.08,
};

const STORY_BG_TARGET = new THREE.Vector3(0, 0, -2.0);
const STORY_CHAR_TARGET = new THREE.Vector3(0, 0, 0.4);

export function StoryScene3D({
  visible,
  backdropKey,
  expression,
  showCharacter,
  cameraMood,
  dialoguePulseKey,
  mouseSensitivity,
  pointerRef,
}: StoryScene3DProps) {
  const { camera, viewport, gl } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const bgMeshRef = useRef<THREE.Mesh>(null);
  const charMeshRef = useRef<THREE.Mesh>(null);

  const sceneOpacityRef = useRef(visible ? 1 : 0);
  const charOpacityRef = useRef(0);
  const charSlideXRef = useRef(-1.2);
  const talkBounceRef = useRef(0);
  const zoomRef = useRef(1.0);
  const parallaxRef = useRef({ x: 0, y: 0 });

  // Crossfade state for backgrounds & character expressions
  const bgTexturesRef = useRef<Partial<Record<StoryBackdropKey, THREE.Texture>>>({});
  const charTexturesRef = useRef<Partial<Record<GuideExpression, THREE.Texture>>>({});
  const activeBgKeyRef = useRef<StoryBackdropKey>(backdropKey);
  const bgMixRef = useRef(1.0);
  const activeExprRef = useRef<GuideExpression>(expression);
  const exprMixRef = useRef(1.0);

  const fallbackTex = useMemo(() => {
    const data = new Uint8Array([22, 24, 28, 255]);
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
    () => createBackdropMaterial(fallbackTex, 0.025, 0.03),
    [fallbackTex]
  );

  const characterMat = useMemo(
    () => createChromaCharacterMaterial(transparentTex),
    [transparentTex]
  );

  const sunbeamMat = useMemo(() => createSunbeamMaterial(), []);
  const moteMat = useMemo(() => createMoteParticleMaterial(), []);

  // Preload all story backgrounds and Dimas expressions once for instant zero-hitch crossfades
  useEffect(() => {
    let active = true;
    const loader = new THREE.TextureLoader();
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());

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

    (Object.keys(ASSETS.backdrops) as StoryBackdropKey[]).forEach((key) => {
      loadTex(ASSETS.backdrops[key], (tex) => {
        bgTexturesRef.current[key] = tex;
        if (key === activeBgKeyRef.current) {
          const img = tex.image as HTMLImageElement | undefined;
          const aspect = img && img.height > 0 ? img.width / img.height : 16 / 9;
          backdropMat.uniforms.uTexA.value = tex;
          backdropMat.uniforms.uTexB.value = tex;
          backdropMat.uniforms.uTexAspectA.value = aspect;
          backdropMat.uniforms.uTexAspectB.value = aspect;
          bgMixRef.current = 1.0;
          backdropMat.uniforms.uMix.value = 1.0;
        }
      });
    });

    (Object.keys(ASSETS.characters.yosua) as GuideExpression[]).forEach((expr) => {
      loadTex(ASSETS.characters.yosua[expr], (tex) => {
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
      Object.values(bgTexturesRef.current).forEach((t) => t?.dispose());
      Object.values(charTexturesRef.current).forEach((t) => t?.dispose());
      backdropMat.dispose();
      characterMat.dispose();
      sunbeamMat.dispose();
      moteMat.dispose();
      fallbackTex.dispose();
      transparentTex.dispose();
    };
  }, [backdropMat, characterMat, fallbackTex, gl, moteMat, sunbeamMat, transparentTex]);

  // Trigger smooth crossfade when story backdrop changes (e.g. Arrival -> Mountain Footpath -> Real Tongkonan)
  useEffect(() => {
    if (backdropKey === activeBgKeyRef.current) return;
    const prevTex =
      bgTexturesRef.current[activeBgKeyRef.current] ??
      (backdropMat.uniforms.uTexB.value as THREE.Texture);
    const nextTex = bgTexturesRef.current[backdropKey];

    activeBgKeyRef.current = backdropKey;

    if (nextTex) {
      const prevImg = prevTex?.image as HTMLImageElement | undefined;
      const nextImg = nextTex.image as HTMLImageElement | undefined;
      const prevAspect =
        prevImg && prevImg.height > 0 ? prevImg.width / prevImg.height : 16 / 9;
      const nextAspect =
        nextImg && nextImg.height > 0 ? nextImg.width / nextImg.height : 16 / 9;

      backdropMat.uniforms.uTexA.value = prevTex;
      backdropMat.uniforms.uTexB.value = nextTex;
      backdropMat.uniforms.uTexAspectA.value = prevAspect;
      backdropMat.uniforms.uTexAspectB.value = nextAspect;
      bgMixRef.current = 0.0;
      backdropMat.uniforms.uMix.value = 0.0;
    }
  }, [backdropKey, backdropMat]);

  // Trigger smooth crossfade when Dimas changes expression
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

  // Trigger subtle conversational bounce impulse on every new dialogue line
  useEffect(() => {
    if (visible && showCharacter) {
      talkBounceRef.current = 1.0;
    }
  }, [dialoguePulseKey, visible, showCharacter]);

  // Particle geometry for soft story sunlight dust motes
  const moteGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(STORY_MOTE_COUNT * 3);
    const scales = new Float32Array(STORY_MOTE_COUNT);
    const phases = new Float32Array(STORY_MOTE_COUNT);
    const speeds = new Float32Array(STORY_MOTE_COUNT);

    for (let i = 0; i < STORY_MOTE_COUNT; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 2] = 0.9 + Math.random() * 1.4;
      scales[i] = 1.2 + Math.random() * 2.4;
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.18 + Math.random() * 0.42;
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

  // True frustum size at z = -2.0 so background covers 100% edge-to-edge with zero inner border
  const bgVp = viewport.getCurrentViewport(camera, STORY_BG_TARGET);
  const planeW = bgVp.width * 1.18;
  const planeH = bgVp.height * 1.18;

  // Lock Dimas strictly to the inscribed 16:9 virtual stage at z = 0.4 so his scale and position
  // match the 1600x900 ScaledGameViewport identically at every window size or aspect ratio
  const charVp = viewport.getCurrentViewport(camera, STORY_CHAR_TARGET);
  const stageH = Math.min(charVp.height, charVp.width * (9 / 16));
  const stageW = stageH * (16 / 9);
  const charHeight = stageH * 0.86;
  const charWidth = charHeight * 0.75;
  const charAnchorX = -stageW * 0.255;
  const charAnchorY = -stageH * 0.065;

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, ENGINE_CONFIG.maxDeltaSeconds);
    const elapsed = state.clock.elapsedTime;

    const targetSceneOpacity = visible ? 1 : 0;
    sceneOpacityRef.current = THREE.MathUtils.damp(
      sceneOpacityRef.current,
      targetSceneOpacity,
      5.2,
      dt
    );

    if (groupRef.current) {
      groupRef.current.visible = sceneOpacityRef.current > 0.005;
    }
    if (sceneOpacityRef.current <= 0.005) return;

    // Smooth crossfades
    if (bgMixRef.current < 1.0) {
      bgMixRef.current = Math.min(1.0, bgMixRef.current + dt * 1.9);
      backdropMat.uniforms.uMix.value = bgMixRef.current;
    }
    if (exprMixRef.current < 1.0) {
      exprMixRef.current = Math.min(1.0, exprMixRef.current + dt * 4.5);
      characterMat.uniforms.uMix.value = exprMixRef.current;
    }

    // Mouse parallax scaled by Mouse Sensitivity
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

    // Smooth camera mood zoom
    const targetZoom = MOOD_ZOOM[cameraMood] ?? 1.0;
    zoomRef.current = THREE.MathUtils.damp(zoomRef.current, targetZoom, 2.8, dt);

    if (bgMeshRef.current) {
      const slowDrift = Math.sin(elapsed * 0.28) * 0.008;
      bgMeshRef.current.position.x = parallaxRef.current.x * 0.85;
      bgMeshRef.current.position.y = parallaxRef.current.y * 0.75;
      const s = zoomRef.current + slowDrift;
      bgMeshRef.current.scale.set(s, s, 1);
    }

    // Character entrance slide, breathing kinematics, and talk-bounce decay
    const targetCharOp = visible && showCharacter ? 1 : 0;
    charOpacityRef.current = THREE.MathUtils.damp(
      charOpacityRef.current,
      targetCharOp,
      6.5,
      dt
    );

    const targetSlideX = visible && showCharacter ? 0 : -0.85;
    charSlideXRef.current = THREE.MathUtils.damp(
      charSlideXRef.current,
      targetSlideX,
      7.2,
      dt
    );

    talkBounceRef.current = THREE.MathUtils.damp(talkBounceRef.current, 0, 8.0, dt);

    if (charMeshRef.current) {
      const breathY = Math.sin(elapsed * 1.9) * 0.045;
      const breathScaleY = 1.0 + Math.sin(elapsed * 1.9) * 0.009;
      const swayRotZ = Math.sin(elapsed * 1.15) * 0.011;
      const bounceY = Math.sin(talkBounceRef.current * Math.PI) * 0.14;

      // Foreground layer moves slightly more than backdrop for rich 3D visual-novel depth
      charMeshRef.current.position.x =
        charAnchorX + charSlideXRef.current + parallaxRef.current.x * 1.35;
      charMeshRef.current.position.y =
        charAnchorY + breathY + bounceY + parallaxRef.current.y * 1.1;
      charMeshRef.current.rotation.z = swayRotZ;
      charMeshRef.current.scale.set(1.0, breathScaleY, 1.0);
    }

    backdropMat.uniforms.uOpacity.value = sceneOpacityRef.current;
    backdropMat.uniforms.uPlaneAspect.value = planeW / Math.max(planeH, 0.001);
    backdropMat.uniforms.uTime.value = elapsed;

    characterMat.uniforms.uOpacity.value = charOpacityRef.current * sceneOpacityRef.current;
    characterMat.uniforms.uTalkGlow.value = talkBounceRef.current;

    sunbeamMat.uniforms.uTime.value = elapsed;
    sunbeamMat.uniforms.uOpacity.value = 0.11 * sceneOpacityRef.current;

    moteMat.uniforms.uTime.value = elapsed;
    moteMat.uniforms.uOpacity.value = 0.6 * sceneOpacityRef.current;
    moteMat.uniforms.uPixelRatio.value = gl.getPixelRatio();
  });

  return (
    <group ref={groupRef}>
      {/* Illustrated Toraja Highland Background */}
      <mesh
        ref={bgMeshRef}
        position={[0, 0, -2.0]}
        material={backdropMat}
        renderOrder={10}
      >
        <planeGeometry args={[planeW, planeH]} />
      </mesh>

      {/* Soft dappled golden morning rays */}
      <mesh
        position={[planeW * 0.22, planeH * 0.18, -0.8]}
        rotation={[0, 0, -0.38]}
        material={sunbeamMat}
        renderOrder={11}
      >
        <planeGeometry args={[planeW * 0.62, planeH * 1.05]} />
      </mesh>

      {/* Live Animated Dimas Character Plane (GPU Chroma-Keyed) */}
      <mesh
        ref={charMeshRef}
        position={[charAnchorX, charAnchorY, 0.4]}
        material={characterMat}
        renderOrder={12}
      >
        <planeGeometry args={[charWidth, charHeight]} />
      </mesh>

      {/* Subtle sunlit foreground pollen motes */}
      <points geometry={moteGeometry} material={moteMat} renderOrder={13} />
    </group>
  );
}
