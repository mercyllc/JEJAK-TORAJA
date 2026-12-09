import * as THREE from 'three';

/**
 * Custom GLSL Water Ripple Shader (Rekomendasi Modul UAS 2026: "Custom Shader — riak air").
 * Memperluas MeshStandardMaterial via onBeforeCompile agar permukaan air tetap menerima
 * pencahayaan PBR, refleksi RoomEnvironment, dan kabut horizon, dengan beban GPU sangat ringan.
 */
export function applyWaterRippleShader(material, sharedUniforms) {
  if (!material || material.userData?.hasWaterRippleShader) return material;

  const waterMat =
    material instanceof THREE.MeshStandardMaterial ||
    material instanceof THREE.MeshPhysicalMaterial
      ? material
      : new THREE.MeshStandardMaterial({
          color: material.color ? material.color.clone() : new THREE.Color('#2d6b7c'),
          roughness: 0.22,
          metalness: 0.08,
          transparent: true,
          opacity: 0.9,
        });

  waterMat.roughness = Math.min(waterMat.roughness ?? 0.25, 0.24);
  waterMat.metalness = Math.max(waterMat.metalness ?? 0.08, 0.08);
  waterMat.userData = {
    ...waterMat.userData,
    hasWaterRippleShader: true,
  };

  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vWaterWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 waterWp = modelMatrix * vec4(transformed, 1.0);
        float rippleA = sin(waterWp.x * 0.58 + uTime * 1.45) * 0.022;
        float rippleB = cos(waterWp.z * 0.68 - uTime * 1.18) * 0.018;
        transformed.y += rippleA + rippleB;
        vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vWaterWorldPos;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float w1 = sin(vWaterWorldPos.x * 1.35 + vWaterWorldPos.z * 0.65 + uTime * 1.65);
        float w2 = cos(vWaterWorldPos.x * 0.72 - vWaterWorldPos.z * 1.42 - uTime * 1.3);
        float crest = smoothstep(0.45, 0.98, 0.5 + 0.25 * (w1 + w2));
        vec3 shimmerTint = vec3(0.76, 0.91, 0.96);
        diffuseColor.rgb = mix(diffuseColor.rgb, shimmerTint, crest * 0.24);`
      );
  };

  waterMat.customProgramCacheKey = () => 'toraja_water_ripple_pbr_v1';
  waterMat.needsUpdate = true;
  return waterMat;
}
