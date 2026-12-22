import * as THREE from 'three';

/** Shared by every material: the vertex grid, time, and how strongly the dream bends things. */
export const psx = { uSnap: { value: new THREE.Vector2(200, 120) }, uTime: { value: 0 }, uDream: { value: 0 } };

const SNAP = `
  if (gl_Position.w > 0.0) {
    vec2 psxP = gl_Position.xy / gl_Position.w;
    gl_Position.xy = floor(psxP * uSnap + 0.5) / uSnap * gl_Position.w;
  }`;
const SWAY = `
  {
    vec4 o = vec4(0.0, 0.0, 0.0, 1.0);
    #ifdef USE_INSTANCING
      o = instanceMatrix * o;
    #endif
    o = modelMatrix * o;
    float h = max(transformed.y, 0.0) * (0.012 + 0.03 * uDream);
    transformed.x += sin(uTime * 1.2 + o.x * 0.4 + o.z * 0.23) * h;
    transformed.z += cos(uTime * 0.9 + o.z * 0.35) * h;
  }`;

/** Adds the console-era vertex jitter (and optional tree sway) to a built-in material. */
export function psxify(mat, { sway = false } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, psx);
    s.vertexShader = 'uniform vec2 uSnap; uniform float uTime; uniform float uDream;\n' + s.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + (sway ? SWAY : ''))
      .replace('#include <project_vertex>', '#include <project_vertex>' + SNAP);
  };
  mat.customProgramCacheKey = () => (sway ? 'psx-sway' : 'psx');
  return mat;
}
export const lit = (o = {}, p) => psxify(new THREE.MeshLambertMaterial({ flatShading: true, ...o }), p);
export const flat = (o = {}, p) => psxify(new THREE.MeshBasicMaterial(o), p);
