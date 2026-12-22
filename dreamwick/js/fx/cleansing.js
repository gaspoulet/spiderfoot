import * as THREE from 'three';
import { lit, flat } from '../core/psx.js';
import { tex } from '../core/textures.js';
import { clamp, damp, rand, smooth } from '../core/util.js';
import { Ring } from '../entities/projectile.js';
import { box, buildVillager, glow, mesh, stuff, tube } from '../world/builders.js';

const COUNT = 38, GATHER = 3, SOAR = 5.4, HOME = 7.7, INSIDE = 11.5, WAKE = 17.2, END = 21.3;
const HUES = [0x8fe6ff, 0xffd98a, 0xff9fd8, 0xc3a5ff, 0xa8ffd9];
const V = new THREE.Vector3(), U = new THREE.Vector3();

/** The sleeper's bedroom: a small stage set kept far outside the map, shared by every cleansing. */
class Bedroom {
  constructor(scene, villager) {
    const g = this.g = new THREE.Group(); g.position.set(600, 0, 600); scene.add(g); const wood = stuff('wood', 4, 4);
    mesh(box(9, 0.2, 8), wood, 0, -0.1, 0, g); mesh(box(9, 5, 0.2), lit({ map: tex('plaster', 3, 1) }), 0, 2.5, -3.6, g); mesh(box(0.2, 5, 8), lit({ map: tex('plaster', 3, 1) }), -4.2, 2.5, 0, g); mesh(box(0.2, 5, 8), lit({ map: tex('plaster', 3, 1) }), 4.4, 2.5, 0, g); mesh(box(9, 0.2, 8), wood, 0, 5, 0, g);
    // Fireplace on the left, bed on the right.
    const st = stuff('stone', 2, 2); mesh(box(0.9, 5, 0.6), st, -3.4, 2.5, -3.3, g); mesh(box(0.9, 5, 0.6), st, -1.2, 2.5, -3.3, g); mesh(box(3.1, 3.2, 0.8), st, -2.3, 3.4, -3.3, g); mesh(box(1.5, 1.8, 0.1), flat({ color: 0x0d0718 }), -2.3, 0.9, -3.45, g); mesh(box(3.4, 0.2, 1.2), wood, -2.3, 1.85, -3.1, g);
    this.hearth = new THREE.Vector3(-2.3, 0.8, -3); this.pane = flat({ map: tex('window'), color: 0x8a55e8 }); mesh(new THREE.PlaneGeometry(1.4, 1.4), this.pane, 2, 3, -3.48, g);
    const frame = stuff('wood', 1, 1); mesh(box(3.7, 0.5, 1.9), frame, 1.9, 0.4, -0.7, g); mesh(box(0.2, 1.7, 1.9), frame, 3.75, 0.85, -0.7, g); mesh(box(0.2, 1, 1.9), frame, 0.05, 0.5, -0.7, g); mesh(box(3.4, 0.25, 1.7), lit({ color: 0xe6daf4 }), 1.95, 0.75, -0.7, g); mesh(box(0.8, 0.28, 1.2), lit({ color: 0xffffff }), 3.2, 0.95, -0.7, g).rotation.z = 0.2;
    mesh(box(2.2, 0.42, 1.85), lit({ map: tex('roof', 3, 2), color: 0xffd0d8 }), 1.15, 0.98, -0.7, g); mesh(tube(0.3, 0.35, 0.8, 6), wood, 3.4, 0.4, 1.1, g); mesh(tube(0.06, 0.08, 0.3, 5), lit({ color: 0xfff0d0 }), 3.4, 0.95, 1.1, g);
    // Lying on their back, head on the pillow; the hinge is at the hips so they can sit up.
    this.hip = new THREE.Group(); this.hip.position.set(2, 0.82, -0.7); g.add(this.hip); const v = this.who = buildVillager({ ...villager.look, height: 0.9 }); v.rotation.y = -Math.PI / 2; v.position.y = -0.55; this.hip.add(v); this.eyes = v.userData.eyes; this.sit = 0; this.open = 0; this.pose();
    this.aura = glow(0xffe2a0, 1, 0); this.hip.add(this.aura); this.aura.position.set(0, 0.95, 0);
  }
  pose() { this.hip.rotation.z = -Math.PI / 2 * (1 - this.sit) * 0.94; this.hip.position.y = 0.84 + this.sit * 0.12; this.eyes.forEach((e) => { e.scale.y = 0.2 + this.open * 1.1; }); }
  head(out) { return this.who.userData.head.getWorldPosition(out); }
}

/**
 * The signature. The nightmare gathers, blooms into wisps, crosses the sky, drops down the sleeper's chimney,
 * and settles back into their head. Works for any district: give it a place, a house, and what to do with the husk.
 *   { from: Vector3, house: House, husk?: (0..1) => void, onBloom?: () => void, onDone: () => void }
 */
export class Cleansing {
  constructor(game, o) {
    Object.assign(this, { game, t: 0, notes: 0, shot: -1, alive: true }, o); const c = this.house.chimney, f = this.from; this.room = new Bedroom(game.scene, this.house.owner); this.room.g.updateMatrixWorld(true);
    this.sky = new THREE.CatmullRomCurve3([f.clone(), f.clone().add(V.set(3, 11, 5)), new THREE.Vector3(f.x * 0.6 - 4, 27, f.z * 0.72), new THREE.Vector3(c.x + 12, 32, (f.z + c.z) * 0.5), new THREE.Vector3(c.x + 7, 24, c.z - 9), new THREE.Vector3(c.x, c.y + 9, c.z), c.clone().setY(c.y + 0.2)]);
    const h = this.room.hearth.clone().add(this.room.g.position), e = this.room.head(new THREE.Vector3()); this.den = new THREE.CatmullRomCurve3([h, h.clone().add(V.set(0.5, 0.5, 1.8)), h.clone().add(V.set(2.4, 2.4, 2.4)), e.clone().add(V.set(-0.3, 1.5, 0.4)), e]);
    this.wisps = Array.from({ length: COUNT }, (_, i) => { const g = new THREE.Group(), hue = HUES[i % HUES.length], a = glow(hue, 1.9, 0.9), b = glow(0xffffff, 0.7); g.add(a, b); g.visible = false; game.scene.add(g); return { g, hue, i, a: rand(6.283), r: rand(0.8, 3), w: rand(1.6, 3.4) * (i % 2 ? 1 : -1), delay: i * 0.042, last: new THREE.Vector3(), in: 0 }; });
    this.angle = this.clearAngle(); this.warm = 0; game.audio.play('condense'); document.body.classList.add('cine'); this.fov = game.camera.fov;
  }
  /** The opening arc starts wherever nothing stands between the camera and the husk. */
  clearAngle() {
    const { from: f, game } = this, d = new THREE.Vector3(); let best = 0.9, open = -1;
    for (let i = 0; i < 24; i++) {
      const a0 = 0.45 + i * 0.262; let free = 0;
      for (let k = 0; k < 6; k++) { const a = a0 - k * 0.18; d.set(Math.sin(a), 0, Math.cos(a)); free += game.collision.ray(new THREE.Vector3(f.x, 1.5, f.z), d, 15.5); }
      free -= Math.abs(Math.sin(a0 / 2)) * 4; // prefer looking north, with the moon behind
      if (free > open) { open = free; best = a0; }
    }
    return best;
  }
  /** Cuts between fixed shots, dipping to black like an old cutscene. */
  camera(dt) {
    const { t, game, from: f, house } = this, cam = game.camera, c = house.chimney; const shot = t < SOAR ? 0 : t < HOME ? 1 : t < INSIDE ? 2 : t < WAKE ? 3 : 4; const cut = shot !== this.shot; if (cut) { this.shot = shot; this.ct = 0; } this.ct += dt;
    const edge = [SOAR, HOME, INSIDE, WAKE, END][shot]; game.fade = Math.max(shot ? 1 - this.ct / 0.28 : 0, 1 - (edge - t) / (shot === 4 ? 0.7 : 0.25), 0); const heart = this.heart(U), look = this.look ||= new THREE.Vector3(); let fov = 58; const goal = V;
    if (shot === 0) { const a = this.angle - t * 0.17, d = 11.5 + smooth(GATHER, SOAR, t) * 3; cam.position.set(f.x + Math.sin(a) * d, 2.2 + smooth(GATHER, SOAR, t) * 1.5, f.z + Math.cos(a) * d); goal.copy(t < GATHER ? f : heart); }
    else if (shot === 1) { cam.position.set(c.x + 19 - this.ct, 19 + this.ct * 0.8, c.z - 16 + this.ct * 1.2); goal.copy(heart); fov = 64; }
    else if (shot === 2) { const k = smooth(0, 4.2, this.ct); cam.position.set(c.x + 7.5 - k * 2.2, 2 + k * 2.4, c.z + 18.5 - k * 3.5); goal.set(c.x, c.y + 2.4 - k * 1.6, c.z); fov = 60 - k * 9; }
    else if (shot === 3) { const k = smooth(0, 5.4, this.ct); cam.position.copy(this.room.g.position).add(U.set(-1.4 + k * 2.1, 2.3 - k * 0.25, 3.35 - k * 0.6)); goal.copy(this.room.g.position).add(U.set(0.2 + k * 2, 1.35 + k * 0.1, -1.3)); fov = 66 - k * 14; }
    else { const k = smooth(0, 4, this.ct); cam.position.set(c.x + 8 + k * 2, 3 + k * 2.5, c.z + 17 + k * 3); goal.set(c.x, c.y - 2 + k * 1.5, c.z); fov = 60; }
    if (cut) look.copy(goal); else look.lerp(goal, damp(5, dt)); cam.up.set(0, 1, 0); cam.lookAt(look); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
  heart(out) { out.set(0, 0, 0); let n = 0; for (const w of this.wisps) if (w.g.visible) { out.add(w.g.position); n++; } return n ? out.multiplyScalar(1 / n) : out.copy(this.t < GATHER ? this.from : this.house.chimney); }
  update(dt) {
    const { game, from: f } = this, { fx, audio } = game; this.t += dt; const t = this.t;
    if (t > 1.2 && (game.input.pressed('use') || game.input.pressed('jump'))) return this.finish();
    if (t < GATHER) {
      const k = t / GATHER; this.husk?.(k); game.shakeAmt = Math.max(game.shakeAmt, k * 0.22);
      for (let i = 0; i < 5; i++) { const a = rand(6.283), r = rand(5, 13), y = rand(-3.5, 6); fx.dark.emit({ x: f.x + Math.cos(a) * r, y: Math.max(0.2, f.y + y), z: f.z + Math.sin(a) * r, vx: -Math.sin(a) * 9, vz: Math.cos(a) * 9, size: rand(0.4, 1), life: rand(0.5, 1), color: Math.random() < 0.3 ? 0x6a2a9a : 0x14081f, to: f }); }
      if (k > 0.35) for (let i = 0; i < 2; i++) { const a = rand(6.283), r = rand(3, 7) * k; fx.light.emit({ x: f.x + Math.cos(a) * r, y: f.y + rand(-3, 3), z: f.z + Math.sin(a) * r, size: 0.24, life: 0.45, color: HUES[(Math.random() * 5) | 0], to: f }); } if (Math.random() < 0.3) fx.flash(f, 0xb070ff, 60 * k, 0.2);
    } else if (!this.bloomed) {
      this.bloomed = true; this.house.quiet = true; this.husk?.(1); audio.play('bloom'); fx.flash(f, 0xfff0d0, 260, 1.3); game.white(1, 0.5); for (const c of HUES) fx.burst(f, c, 26, 13, { size: 0.3, life: 1.5, g: 1 }); game.rings.push(new Ring(game, f, 0xffe6b0, 16, 1), new Ring(game, f.clone().setY(0.2), 0xc3a5ff, 20, 1.4)); this.onBloom?.();
    }
    for (const w of this.wisps) this.fly(w, t, dt);
    if (t > INSIDE) this.bedroom(dt, t);
    if (t > WAKE && !this.woke) { this.woke = true; this.house.wake(); audio.play('awaken'); const p = this.house.group.position; game.rings.push(new Ring(game, p.clone().setY(0.3), 0xffc070, 34, 2.4, 2)); game.hud.card(`${this.house.owner.name} wakes`, this.house.owner.trade); }
    if (t > WAKE) { const c = this.house.chimney; if (Math.random() < dt * 40) fx.light.emit({ x: c.x + rand(-0.4, 0.4), y: c.y, z: c.z + rand(-0.4, 0.4), vx: rand(-1.4, 1.4), vy: rand(3, 6), vz: rand(-1.4, 1.4), g: 2.4, size: 0.24, life: 1.8, color: HUES[(Math.random() * 5) | 0] }); fx.flash(U.copy(this.house.window), 0xffa550, 30 * smooth(WAKE, WAKE + 1.5, t), 0.1); }
    this.camera(dt); if (t >= END) this.finish();
  }
  fly(w, t, dt) {
    const { game } = this, { fx, audio } = game, p = w.g.position; w.last.copy(p); let trail = 2;
    const s = t - GATHER - w.delay, L = 6.1; // seconds from bloom to chimney
    if (s < 0) return;
    if (s < L + 1) {
      if (w.in === 0) { w.in = 1; w.g.visible = true; w.g.scale.setScalar(1); }
      if (w.in === 1) {
        // Swirl round the bloom, stream along the sky, then tighten into a spiral above the chimney.
        const k = clamp(s / L, 0, 1), u = k < 0.2 ? k * 0.45 : 0.09 + 0.91 * smooth(0.12, 1, k), a = w.a + s * w.w, near = 1 - smooth(0.8, 1, k), r = w.r * (0.35 + smooth(0, 0.15, k) * 1.25) * near + 0.1; this.sky.getPoint(Math.min(1, u), p); p.x += Math.cos(a) * r; p.y += Math.sin(a * 1.3) * r * 0.55 * near; p.z += Math.sin(a) * r; w.g.scale.setScalar(1 - 0.45 * smooth(0.82, 1, k));
        if (k >= 1) { w.in = 2; w.g.visible = false; audio.chime(Math.floor(w.i / 4) + (w.i % 3), 0.1); const c = this.house.chimney; fx.burst(c, w.hue, 9, 3.4, { size: 0.2, up: 2.4 }); if (w.i % 4 === 0) { fx.flash(c, w.hue, 50, 0.35); game.shakeAmt = Math.max(game.shakeAmt, 0.12); } }
      }
    }
    const q = t - INSIDE - 0.15 - w.i * 0.07, D = 2.1;
    if (q > 0 && w.in === 2) { w.in = 3; w.g.visible = true; }
    if (w.in === 3) {
      const k = clamp(q / D, 0, 1), a = w.a + q * w.w * 1.5, r = 0.42 * Math.sin(k * Math.PI) + 0.02; this.den.getPoint(k * k * (3 - 2 * k), p); p.x += Math.cos(a) * r; p.y += Math.sin(a) * r; p.z += Math.sin(a * 1.4) * r; w.g.scale.setScalar(0.24 * (1 - k * 0.4)); trail = 1; fx.light.emit({ x: p.x, y: p.y, z: p.z, size: 0.06, life: 0.4, color: w.hue });
      if (w.i % 6 === 0) fx.flash(p, w.hue, 2.5, 0.12); if (k >= 1) { w.in = 4; w.g.visible = false; this.warm = Math.min(1, this.warm + 1 / COUNT); audio.chime(3 + Math.floor(w.i / 5), 0.09); fx.burst(p, w.hue, 4, 1.2, { size: 0.06, life: 0.5, g: 0 }); } return;
    }
    if (!w.g.visible) return; for (let i = 0; i < trail; i++) { const k = Math.random(); fx.light.emit({ x: p.x + (w.last.x - p.x) * k, y: p.y + (w.last.y - p.y) * k, z: p.z + (w.last.z - p.z) * k, vx: rand(-0.3, 0.3), vy: rand(-0.5, 0.2), vz: rand(-0.3, 0.3), size: 0.3, life: rand(0.4, 0.95), color: w.hue }); }
  }
  bedroom(dt, t) {
    const r = this.room, k = t - INSIDE; r.aura.material.opacity = this.warm * 0.75 * (1 - smooth(5, 5.7, k)); r.aura.scale.setScalar(0.8 + this.warm * 1.3 + Math.sin(t * 9) * 0.05); r.pane.color.setHex(0x8a55e8).lerp(new THREE.Color(0xffb057), this.warm); this.game.fx.flash(V.copy(r.g.position).add(U.set(2.2, 3, 1.6)), 0xffb060, 7 + this.warm * 7, 0.1);
    if (k > 4.3) { if (!this.gasp) { this.gasp = true; this.game.audio.play('ready'); this.game.fx.burst(r.head(new THREE.Vector3()), 0xffe6a8, 20, 2.4, { size: 0.07, g: 0 }); } r.open += (1 - r.open) * damp(16, dt); r.sit += (0.86 - r.sit) * damp(5, dt); } else r.hip.scale.setScalar(1 + Math.sin(t * 2) * 0.012); r.pose();
  }
  finish() {
    if (!this.alive) return; this.alive = false; const { game } = this; for (const w of this.wisps) { game.scene.remove(w.g); w.g.children.forEach((s) => s.material.dispose()); } game.scene.remove(this.room.g); this.husk?.(1); if (!this.bloomed) this.onBloom?.(); this.house.wake(); document.body.classList.remove('cine'); game.fade = 1; this.onDone();
  }
}
