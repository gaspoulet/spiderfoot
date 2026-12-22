import * as THREE from 'three';
import { psx } from '../core/psx.js';
import { rand } from '../core/util.js';

/** A fixed pool of square, dithery particles in a single draw call. */
class Pool {
  constructor(scene, max, additive) {
    this.max = max; this.n = 0; this.list = [];
    const g = this.geo = new THREE.BufferGeometry();
    for (const [name, k] of [['position', 3], ['color', 4], ['size', 1]]) { const a = new THREE.BufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); }
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uScale: { value: 200 }, uFar: { value: 80 }, uTime: psx.uTime },
      vertexShader: `attribute vec4 color; attribute float size; uniform float uScale, uFar; varying vec4 vC;
        void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = clamp(size * uScale / max(-p.z, 0.1), 1.0, 70.0);
        vC = color; vC.a *= 1.0 - smoothstep(uFar * 0.6, uFar, -p.z); vC.a *= smoothstep(0.2, 1.2, -p.z); }`,
      fragmentShader: `varying vec4 vC; void main(){ vec2 d = abs(gl_PointCoord - 0.5); if (d.x + d.y > 0.62) discard; gl_FragColor = vC; }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = additive ? 6 : 5; scene.add(this.points);
    this.tmp = new THREE.Color();
  }
  emit(o) {
    const p = this.list.length < this.max ? {} : this.list.shift(), c = this.tmp.set(o.color ?? 0xffffff);
    p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.g = o.g || 0; p.drag = o.drag || 0; p.size = o.size ?? 0.2; p.grow = o.grow || 0;
    p.life = p.max = o.life ?? 1; p.a = o.alpha ?? 1; p.r = c.r; p.gr = c.g; p.b = c.b; p.to = o.to || null;
    this.list.push(p);
  }
  update(dt) {
    const L = this.list, P = this.geo.attributes.position.array, C = this.geo.attributes.color.array, S = this.geo.attributes.size.array; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.life -= dt; if (p.life <= 0) continue;
      if (p.to) { const k = Math.min(1, dt / p.life); p.x += (p.to.x - p.x) * k; p.y += (p.to.y - p.y) * k; p.z += (p.to.z - p.z) * k; }
      const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.04 && p.g) { p.y = 0.04; p.vy *= -0.35; }
      p.size += p.grow * dt; const f = p.life / p.max; L[n] = p; P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z; C[n * 4] = p.r; C[n * 4 + 1] = p.gr; C[n * 4 + 2] = p.b; C[n * 4 + 3] = p.a * Math.min(1, f * 2.2); S[n] = p.size * (p.grow ? 1 : 0.35 + 0.65 * f); n++;
    }
    L.length = n; this.geo.setDrawRange(0, n); for (const a of ['position', 'color', 'size']) this.geo.attributes[a].needsUpdate = true;
  }
}

export class Effects {
  constructor(scene) {
    this.dark = new Pool(scene, 1100, false); this.light = new Pool(scene, 1800, true);
    // The light count never changes, because changing it would recompile every shader mid-fight.
    this.flashes = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 16, 1.5); scene.add(l); return { l, t: 0, d: 1, p: 0 }; });
  }
  burst(p, color, n, speed, o = {}) {
    const pool = o.dark ? this.dark : this.light;
    for (let i = 0; i < n; i++) { const a = rand(6.283), u = rand(-1, 1), q = Math.sqrt(1 - u * u), s = speed * rand(0.3, 1); pool.emit({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * q * s, vy: u * s + (o.up || 0), vz: Math.sin(a) * q * s, g: 5, drag: 1.5, size: 0.18, life: rand(0.35, 0.9), color, ...o }); }
  }
  flash(p, color, power, dur) { const f = this.flashes.reduce((a, b) => (a.t < b.t ? a : b)); f.l.position.copy(p); f.l.color.set(color); f.p = power; f.t = f.d = dur; }
  update(dt) { this.dark.update(dt); this.light.update(dt); for (const f of this.flashes) { f.t = Math.max(0, f.t - dt); f.l.intensity = f.p * (f.t / f.d); } }
  view(lines, fov, far) { const s = lines / (2 * Math.tan(fov * Math.PI / 360)); for (const p of [this.dark, this.light]) { p.mat.uniforms.uScale.value = s; p.mat.uniforms.uFar.value = far; } }
}
