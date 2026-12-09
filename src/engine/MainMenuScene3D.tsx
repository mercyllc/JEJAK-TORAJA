import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ASSETS } from '../config/assets.ts';
import { ENGINE_CONFIG } from './engineConfig.ts';
import {
  createBackdropMaterial,
  createMoteParticleMaterial,
  createSunbeamMaterial,
} from './chromaKeyMaterial.ts';

interface MainMenuScene3DProps {
  visible: boolean;
  mouseSensitivity: number;
  isDimmed: boolean;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}

const MOTE_COUNT = 85;

const BG_DEPTH_TARGET = new THREE.Vector3(0, 0, -2.5);

export function MainMenuScene3D({
  visible,
  mouseSensitivity,
  isDimmed,
  pointerRef,
}: MainMenuScene3DProps) {
  const { camera, viewport, gl } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const backdropMeshRef = useRef<THREE.Mesh>(null);

  const opacityRef = useRef(visible ? 1 : 0);
  const darkenRef = useRef(isDimmed ? 0.38 : 0.08);
  const camOffsetRef = useRef({ x: 0, y: 0 });

  // Procedural 1x1 warm fallback texture so shader never renders blank during async image decode
  const fallbackTex = useMemo(() => {
    const data = new Uint8Array([18, 22, 28, 255]);
    const tex = new THREE.DataTexture(data, 1, 1);
    tex.needsUpdate = true;
    return tex;
  }, []);

  const backdropMat = useMemo(
    () => createBackdropMaterial(fallbackTex, 0.05, 0.08),
    [fallbackTex]
  );

  const sunbeamMat = useMemo(() => createSunbeamMaterial(), []);
  const moteMat = useMemo(() => createMoteParticleMaterial(), []);

  // Load the user's Toraja Tongkonan photograph onto the 3D parallax canvas
  useEffect(() => {
    let active = true;
    const loader = new THREE.TextureLoader();
    loader.load(ASSETS.mainMenuBackground, (tex) => {
      if (!active) {
        tex.dispose();
        return;
      }
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
      tex.needsUpdate = true;

      const img = tex.image as HTMLImageElement | undefined;
      const aspect = img && img.height > 0 ? img.width / img.height : 16 / 9;

      backdropMat.uniforms.uTexA.value = tex;
      backdropMat.uniforms.uTexB.value = tex;
      backdropMat.uniforms.uTexAspectA.value = aspect;
      backdropMat.uniforms.uTexAspectB.value = aspect;
    });

    return () => {
      active = false;
      const texA = backdropMat.uniforms.uTexA.value as THREE.Texture;
      if (texA && texA !== fallbackTex) texA.dispose();
      backdropMat.dispose();
      sunbeamMat.dispose();
      moteMat.dispose();
      fallbackTex.dispose();
    };
  }, [backdropMat, fallbackTex, gl, moteMat, sunbeamMat]);

  // Pre-generate instanced particle buffer once (zero GC in render loop)
  const moteGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(MOTE_COUNT * 3);
    const scales = new Float32Array(MOTE_COUNT);
    const phases = new Float32Array(MOTE_COUNT);
    const speeds = new Float32Array(MOTE_COUNT);

    for (let i = 0; i < MOTE_COUNT; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
      positions[i * 3 + 2] = -0.8 + Math.random() * 2.6;
      scales[i] = 1.6 + Math.random() * 3.6;
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.25 + Math.random() * 0.55;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      moteGeometry.dispose();
    };
  }, [moteGeometry]);

  // Compute true frustum dimensions at z = -2.5 so backdrop fills 100% edge-to-edge + parallax margin
  const bgVp = viewport.getCurrentViewport(camera, BG_DEPTH_TARGET);
  const planeW = bgVp.width * 1.18;
  const planeH = bgVp.height * 1.18;

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, ENGINE_CONFIG.maxDeltaSeconds);
    const elapsed = state.clock.elapsedTime;

    const targetOpacity = visible ? 1 : 0;
    opacityRef.current = THREE.MathUtils.damp(
      opacityRef.current,
      targetOpacity,
      4.8,
      dt
    );

    if (groupRef.current) {
      groupRef.current.visible = opacityRef.current > 0.005;
    }
    if (opacityRef.current <= 0.005) return;

    const sens = THREE.MathUtils.clamp(mouseSensitivity, 0.2, 2.5);
    const targetX = -pointerRef.current.x * ENGINE_CONFIG.menuParallaxRange.x * sens;
    const targetY = -pointerRef.current.y * ENGINE_CONFIG.menuParallaxRange.y * sens;

    camOffsetRef.current.x = THREE.MathUtils.damp(
      camOffsetRef.current.x,
      targetX,
      ENGINE_CONFIG.cameraDamping,
      dt
    );
    camOffsetRef.current.y = THREE.MathUtils.damp(
      camOffsetRef.current.y,
      targetY,
      ENGINE_CONFIG.cameraDamping,
      dt
    );

    if (backdropMeshRef.current) {
      // Subtle organic highland breathing drift + mouse parallax
      const breathZoom = 1.0 + Math.sin(elapsed * 0.24) * 0.015;
      backdropMeshRef.current.position.x = camOffsetRef.current.x;
      backdropMeshRef.current.position.y = camOffsetRef.current.y;
      backdropMeshRef.current.scale.set(breathZoom, breathZoom, 1);
    }

    const targetDarken = isDimmed ? 0.36 : 0.06;
    darkenRef.current = THREE.MathUtils.damp(darkenRef.current, targetDarken, 5.0, dt);

    backdropMat.uniforms.uOpacity.value = opacityRef.current;
    backdropMat.uniforms.uDarken.value = darkenRef.current;
    backdropMat.uniforms.uPlaneAspect.value = planeW / Math.max(planeH, 0.001);
    backdropMat.uniforms.uTime.value = elapsed;

    sunbeamMat.uniforms.uTime.value = elapsed;
    sunbeamMat.uniforms.uOpacity.value = 0.14 * opacityRef.current;

    moteMat.uniforms.uTime.value = elapsed;
    moteMat.uniforms.uOpacity.value = 0.85 * opacityRef.current;
    moteMat.uniforms.uPixelRatio.value = gl.getPixelRatio();
  });

  return (
    <group ref={groupRef}>
      {/* User's Toraja Tongkonan background with 3D parallax */}
      <mesh
        ref={backdropMeshRef}
        position={[0, 0, -2.5]}
        material={backdropMat}
        renderOrder={1}
      >
        <planeGeometry args={[planeW, planeH]} />
      </mesh>

      {/* Atmospheric golden morning sunbeams angled across Tongkonan roofs */}
      <mesh
        position={[planeW * 0.16, planeH * 0.14, -1.2]}
        rotation={[0, 0, -0.46]}
        material={sunbeamMat}
        renderOrder={2}
      >
        <planeGeometry args={[planeW * 0.72, planeH * 1.15]} />
      </mesh>

      {/* Kena-inspired floating golden highland embers/motes */}
      <points geometry={moteGeometry} material={moteMat} renderOrder={3} />
    </group>
  );
}
