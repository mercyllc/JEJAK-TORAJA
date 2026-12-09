/**
 * Core rendering & animation constants for the React Three Fiber 90 FPS engine.
 * Frame-rate-independent damping ensures silky visual fluidity across 60Hz, 90Hz, and 120Hz displays.
 */
export const ENGINE_CONFIG = {
  targetFps: 90,
  fixedStepSeconds: 1 / 90,
  maxDeltaSeconds: 1 / 30,
  cameraDamping: 6.5,
  characterDamping: 8.5,
  crossfadeSpeed: 3.4,
  menuParallaxRange: { x: 0.42, y: 0.22 },
  storyParallaxRange: { x: 0.28, y: 0.14 },
} as const;

/**
 * Detects software WebGL renderers (SwiftShader, llvmpipe, WARP) purely from the GPU renderer string
 * so pixel ratio and antialiasing adapt gracefully without altering scene content or layout.
 */
export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}
