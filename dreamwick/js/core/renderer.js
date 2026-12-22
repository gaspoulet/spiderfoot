import * as THREE from 'three';
import { psx } from './psx.js';

THREE.ColorManagement.enabled = false; // what is typed is what is shown, like the hardware we are imitating

/** Draws the world into a tiny buffer, then dithers it down to 15-bit colour on the way to the screen. */
export class Renderer {
  constructor(canvas) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.autoClear = false;
    this.gl.setPixelRatio(1);
    this.lines = 240;
    this.target = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.post = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tMap: { value: this.target.texture }, uRes: { value: new THREE.Vector2() }, uTime: psx.uTime,
        uWarp: { value: 0 }, uFade: { value: 0 }, uFadeColor: { value: new THREE.Color(0x07040f) }, uGlow: { value: 1 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tMap; uniform vec2 uRes; uniform float uTime, uWarp, uFade, uGlow; uniform vec3 uFadeColor; varying vec2 vUv;
        float b2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
        float b4(vec2 a){ return b2(0.5 * a) * 0.25 + b2(a); }
        vec3 at(vec2 p){ return texture2D(tMap, (floor(p) + 0.5) / uRes).rgb; }
        void main(){
          vec2 uv = vUv;
          uv.x += sin(uv.y * 14.0 + uTime * 1.7) * 0.004 * uWarp;
          uv.y += sin(uv.x * 11.0 + uTime * 1.3) * 0.004 * uWarp;
          vec2 px = uv * uRes;
          vec3 c = at(px);
          // cheap bloom: only bright neighbours bleed
          vec3 g = max(at(px + vec2(2,0)) - 0.55, 0.0) + max(at(px - vec2(2,0)) - 0.55, 0.0)
                 + max(at(px + vec2(0,2)) - 0.55, 0.0) + max(at(px - vec2(0,2)) - 0.55, 0.0)
                 + max(at(px + vec2(4,3)) - 0.55, 0.0) + max(at(px - vec2(4,3)) - 0.55, 0.0);
          c += g * 0.13 * uGlow;
          vec2 d = vUv - 0.5;
          c *= 1.0 - dot(d, d) * 0.75;
          c = mix(c, uFadeColor, uFade);
          c = floor(clamp(c, 0.0, 1.0) * 31.0 + b4(floor(px))) / 31.0;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post);
    tri.frustumCulled = false;
    this.postScene = new THREE.Scene(); this.postScene.add(tri);
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.resize();
  }
  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    this.aspect = w / h;
    this.h = this.lines; this.w = Math.round(this.h * this.aspect);
    this.gl.setSize(w, h, false);
    this.target.setSize(this.w, this.h);
    this.post.uniforms.uRes.value.set(this.w, this.h);
    this.setWobble(this.calm);
  }
  setWobble(calm) {
    this.calm = calm;
    psx.uSnap.value.set(this.w / 2, this.h / 2).multiplyScalar(calm ? 4 : 0.62);
  }
  render(scene, cam, overlay, overlayCam) {
    const gl = this.gl;
    gl.setRenderTarget(this.target);
    gl.clear();
    gl.render(scene, cam);
    if (overlay) { gl.clearDepth(); gl.render(overlay, overlayCam); }
    gl.setRenderTarget(null);
    gl.render(this.postScene, this.postCam);
  }
}
