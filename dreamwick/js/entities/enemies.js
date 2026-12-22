import * as THREE from 'three';
import { lit, flat } from '../core/psx.js';
import { tex } from '../core/textures.js';
import { angleTo, clamp, damp, lerp, rand } from '../core/util.js';
import { mesh, box, glow } from '../world/builders.js';
import { Projectile } from './projectile.js';

/** Shared life of every nightmare: rising, being hit, being pushed, coming apart. */
export class Enemy {
  constructor(game, x, z, o) {
    Object.assign(this, { game, r: 0.6, tall: 1, hp: 30, speed: 3, aggro: 21, enemy: true, alive: true, t: rand(9), flash: 0, rise: 0.7, cool: rand(0.6, 1.6), act: 0, phase: 'roam' }, o);
    this.g = new THREE.Group(); this.g.position.set(x, 0, z); this.home = new THREE.Vector3(x, 0, z); this.push = new THREE.Vector3(); this.center = new THREE.Vector3(x, this.tall, z); this.skins = [];
    this.build(); this.g.traverse((m) => { if (m.isMesh && m.material.emissive) this.skins.push([m.material, m.material.emissive.clone()]); }); game.scene.add(this.g); game.fx.burst({ x, y: 0.4, z }, 0x2a0f48, 16, 3, { dark: true, size: 0.6, g: -1, life: 1 });
  }
  get hunting() { const p = this.game.player.pos; return this.game.mode === 'play' && p.z < -47 && this.home.distanceTo(p) < 42; }
  hit(dmg, dir, knock) { if (!this.alive) return; this.hp -= dmg; this.flash = 0.11; this.push.addScaledVector(dir, knock / (this.mass || 1)); this.awake = true; this.game.audio.play('hit'); this.stagger?.(knock); if (this.hp <= 0) this.die(); }
  die(quiet) {
    this.alive = false; const { game, center: c } = this; game.scene.remove(this.g); this.g.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } });
    game.fx.burst(c, 0x1d0a34, 22, 5, { dark: true, size: 0.5, life: 1.1, g: 1 }); game.fx.burst(c, 0xc07bff, 18, 4, { g: -3, life: 1.2 }); if (quiet) return;
    game.audio.play('kill'); game.hitstop(0.045); if (Math.random() < 0.55) game.motes.push(new Mote(game, c));
  }
  update(dt) {
    this.t += dt; this.cool -= dt; this.flash = Math.max(0, this.flash - dt); for (const [m, e] of this.skins) { if (this.flash > 0) m.emissive.setHex(0xffffff); else m.emissive.copy(e); }
    const p = this.g.position, q = this.game.player.pos, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 0.01;
    if (this.rise > 0) { this.rise -= dt; this.g.scale.setScalar(clamp(1 - this.rise / 0.7, 0.05, 1)); } else {
      if (!this.awake && d < this.aggro && this.hunting) { this.awake = true; this.spot?.(); } if (this.awake && !this.hunting) this.awake = false;
      if (this.awake) this.think(dt, dx / d, dz / d, d); else this.roam(dt);
    }
    p.addScaledVector(this.push, dt); this.push.multiplyScalar(1 - damp(6, dt));
    for (const e of this.game.enemies) if (e !== this && e.alive) { const ex = p.x - e.g.position.x, ez = p.z - e.g.position.z, l = Math.hypot(ex, ez), m = this.r + e.r; if (l < m && l > 0.01) { p.x += ex / l * (m - l) * 0.3; p.z += ez / l * (m - l) * 0.3; } }
    this.game.collision.resolve(p, this.r * 0.8); this.center.set(p.x, p.y + this.tall, p.z);
  }
  roam(dt) { const a = Math.sin(this.t * 0.3) * 3, h = this.home, tx = h.x + Math.cos(a) * 2, tz = h.z + Math.sin(a) * 2, p = this.g.position, l = Math.hypot(tx - p.x, tz - p.z); if (l > 0.3) this.go((tx - p.x) / l, (tz - p.z) / l, 0.9, dt); }
  go(x, z, v, dt) { this.g.position.x += x * v * dt; this.g.position.z += z * v * dt; this.walk = v; this.face(x, z, dt); }
  face(x, z, dt, k = 7) { this.g.rotation.y += angleTo(this.g.rotation.y, Math.atan2(x, z)) * damp(k, dt); }
}

export class Skeleton extends Enemy {
  constructor(game, x, z) { super(game, x, z, { hp: 46, r: 0.55, tall: 1.15, speed: rand(3.3, 4.1) }); }
  build() {
    const bone = () => lit({ color: 0xd6cbea }), g = this.g, hot = flat({ color: 0xff6ad5 }), dark = flat({ color: 0x1a0c2c });
    mesh(box(0.42, 0.16, 0.22), bone(), 0, 0.95, 0, g); mesh(box(0.1, 0.6, 0.1), bone(), 0, 1.25, 0, g); for (let i = 0; i < 3; i++) mesh(box(0.56 - i * 0.07, 0.07, 0.28), bone(), 0, 1.5 - i * 0.15, 0.02, g);
    const h = this.head = new THREE.Group(); h.position.set(0, 1.83, 0.03); g.add(h); mesh(box(0.36, 0.34, 0.36), bone(), 0, 0.05, 0, h); this.jaw = mesh(box(0.24, 0.1, 0.24), bone(), 0, -0.19, 0.05, h);
    for (const s of [-1, 1]) { mesh(box(0.11, 0.12, 0.04), dark, s * 0.09, 0.06, 0.18, h); mesh(box(0.05, 0.05, 0.04), hot, s * 0.09, 0.06, 0.2, h); }
    const limb = (x, y, l, claw) => { const j = new THREE.Group(); j.position.set(x, y, 0); g.add(j); mesh(box(0.09, l, 0.09), bone(), 0, -l / 2, 0, j); const k = new THREE.Group(); k.position.y = -l; j.add(k); mesh(box(0.08, l, 0.08), bone(), 0, -l / 2, 0, k); mesh(box(claw ? 0.14 : 0.13, claw ? 0.16 : 0.07, claw ? 0.06 : 0.26), bone(), 0, -l, claw ? 0 : 0.06, k); return [j, k]; };
    this.arms = [limb(-0.35, 1.52, 0.38, 1), limb(0.35, 1.52, 0.38, 1)]; this.legs = [limb(-0.14, 0.92, 0.42), limb(0.14, 0.92, 0.42)];
  }
  spot() { this.game.audio.play('rattle'); }
  stagger(k) { if (k > 6) { this.act = 0; this.phase = 'roam'; this.cool = 0.7; } }
  think(dt, x, z, d) {
    this.walk = 0;
    if (this.phase === 'swing') {
      this.act += dt; this.face(x, z, dt, this.act < 0.45 ? 8 : 0);
      if (this.act > 0.5 && !this.done) { this.done = true; this.game.audio.play('swing'); this.push.set(Math.sin(this.g.rotation.y), 0, Math.cos(this.g.rotation.y)).multiplyScalar(5); }
      if (this.act > 0.5 && this.act < 0.68 && d < 2 && this.game.player.pos.y < 1.3 && Math.sin(this.g.rotation.y) * x + Math.cos(this.g.rotation.y) * z > 0.4) this.game.player.hurt(14, this.g.position);
      if (this.act > 1) { this.phase = 'roam'; this.cool = rand(0.5, 1.1); }
    } else if (d < 1.9 && this.cool <= 0) { this.phase = 'swing'; this.act = 0; this.done = false; } else if (d > 1.5) this.go(x, z, this.speed, dt); else this.face(x, z, dt);
  }
  update(dt) {
    super.update(dt); if (!this.alive) return; const w = this.walk ? Math.sin(this.t * (this.walk > 2 ? 9 : 4)) * (this.walk > 2 ? 0.75 : 0.4) : 0, sw = this.phase === 'swing' ? this.act : -1;
    this.legs.forEach(([a, b], i) => { const s = i ? w : -w; a.rotation.x = lerp(a.rotation.x, s, 0.4); b.rotation.x = Math.max(0, -s) * 1.1; });
    const arm = sw < 0 ? -0.7 : sw < 0.5 ? -2.9 * Math.min(1, sw / 0.35) : -0.3; this.arms.forEach(([a, b], i) => { a.rotation.x = lerp(a.rotation.x, arm + (sw < 0 ? (i ? -w : w) * 0.5 : 0), 0.35); b.rotation.x = -0.45; });
    this.jaw.position.y = -0.19 - Math.abs(Math.sin(this.t * 6)) * (this.awake ? 0.07 : 0.01); this.head.rotation.z = Math.sin(this.t * 2.3) * 0.12; this.walk = 0;
  }
}

export class Gazer extends Enemy {
  constructor(game, x, z, o) { super(game, x, z, { hp: 32, r: 0.62, tall: 0, speed: 4, aggro: 24, mass: 0.7, side: Math.random() < 0.5 ? 1 : -1, cool: rand(1, 2.6), ...o }); this.g.position.y = 2.6; }
  build() {
    this.ball = mesh(new THREE.SphereGeometry(0.55, 9, 7), lit({ map: tex('orb'), emissive: 0x2a1030 }), 0, 0, 0, this.g); const skin = () => lit({ color: 0x6b3a86 });
    const lid = mesh(new THREE.SphereGeometry(0.6, 9, 4, 0, 6.3, 0, 1.45), skin(), 0, 0, 0, this.g); lid.rotation.x = -0.75;
    this.tails = [-0.25, 0, 0.25].map((x, i) => { const t = mesh(new THREE.ConeGeometry(0.09, 1 + (i % 2) * 0.4, 4), skin(), x, -0.85, -0.15, this.g); t.rotation.x = Math.PI; return t; });
    this.halo = glow(0xff4fa0, 1.2, 0); this.halo.position.z = 0.6; this.g.add(this.halo);
  }
  hit(d, dir, k, src) { super.hit(d, dir, k, src); this.act = 0; this.cool = Math.max(this.cool, 0.5); }
  think(dt, x, z, d) {
    const want = d > 11 ? 1 : d < 7 ? -1 : 0, s = this.side; if (Math.random() < dt * 0.3) this.side *= -1;
    this.g.position.x += (x * want - z * s * 0.6) * this.speed * dt; this.g.position.z += (z * want + x * s * 0.6) * this.speed * dt;
    if (this.cool <= 0 && d < 19) { this.act += dt; if (this.act > 0.6) { this.act = 0; this.cool = rand(1.7, 2.8); shoot(this.game, this.center, 11, 10); } }
  }
  update(dt) {
    super.update(dt); if (!this.alive) return; const p = this.g.position, q = this.game.player.pos; p.y = lerp(p.y, 2.3 + Math.sin(this.t * 1.7) * 0.45, damp(3, dt)); if (this.awake) this.g.lookAt(q.x, q.y + 1.4, q.z);
    this.halo.material.opacity = this.act * 1.6; this.halo.scale.setScalar(0.6 + this.act * 2.4); this.tails.forEach((t, i) => { t.rotation.z = Math.sin(this.t * 3 + i) * 0.3; }); this.center.y = p.y;
  }
}

/** A hole in the shape of a person. Only its eyes give it away, until it lunges. */
export class Shade extends Enemy {
  constructor(game, x, z) { super(game, x, z, { hp: 38, r: 0.6, tall: 1.2, speed: 4.4, aggro: 19 }); }
  build() {
    this.m = lit({ color: 0x120a28, emissive: 0x150a2e, transparent: true, opacity: 0.4 }); mesh(new THREE.ConeGeometry(0.62, 2, 7, 3), this.m, 0, 1, 0, this.g); mesh(new THREE.IcosahedronGeometry(0.34, 0), this.m, 0, 1.95, 0, this.g);
    for (const s of [-1, 1]) { const a = mesh(new THREE.ConeGeometry(0.11, 1.2, 4), this.m, s * 0.5, 1.15, 0.25, this.g); a.rotation.set(-1.9, 0, s * 0.3); const e = mesh(box(0.09, 0.14, 0.05), flat({ color: 0xfff0a0 }), s * 0.12, 1.98, 0.3, this.g); e.rotation.z = s * 0.35; }
  }
  think(dt, x, z, d) {
    if (this.phase === 'lunge') { this.act += dt; if (this.act < 0.42) this.face(x, z, dt, 12); else { if (!this.done) { this.done = true; this.game.audio.play('swing'); this.dx = x; this.dz = z; } if (this.act < 0.75) { this.g.position.x += this.dx * 17 * dt; this.g.position.z += this.dz * 17 * dt; if (d < 1.3) this.game.player.hurt(16, this.g.position); } else if (this.act > 1.5) { this.phase = 'roam'; this.cool = rand(1.2, 2.2); } } } else if (d < 6.5 && this.cool <= 0) { this.phase = 'lunge'; this.act = 0; this.done = false; } else { const w = Math.sin(this.t * 3) * 0.9, k = d > 4 ? 1 : -0.4; this.go(x * k - z * w, z * k + x * w, this.speed, dt); this.face(x, z, dt, 12); }
  }
  update(dt) { super.update(dt); if (!this.alive) return; const goal = this.phase === 'lunge' ? 0.95 : 0.35 + Math.sin(this.t * 2.1) * 0.18; this.m.opacity = lerp(this.m.opacity, goal, damp(7, dt)); this.g.position.y = 0.08 + Math.sin(this.t * 2) * 0.08; if (Math.random() < dt * 14) this.game.fx.dark.emit({ x: this.center.x + rand(-0.4, 0.4), y: rand(0.1, 1.6), z: this.center.z + rand(-0.4, 0.4), vy: 0.8, size: 0.4, life: 0.8, color: 0x12081f, alpha: 0.6 }); }
}

/** A nightmare's shot. Dark, slow enough to sidestep, and the energy wave erases it. */
export function shoot(game, from, speed, damage, dir) {
  const q = game.player.pos, v = dir ? dir.clone() : new THREE.Vector3(q.x - from.x, q.y + 1.15 - from.y, q.z - from.z); v.normalize().multiplyScalar(speed); game.audio.play('spit');
  game.projectiles.push(new Projectile(game, { friendly: false, pos: from.clone().addScaledVector(v, 0.07), vel: v, damage, size: 0.5, color: 0xff3f9a, life: 4.5, trail: 1, radius: 0.12 }));
}

/** What a broken nightmare leaves behind: a drop of good sleep. */
export class Mote {
  constructor(game, p) { this.game = game; this.alive = true; this.t = 0; this.s = glow(0xffe08a, 0.9); this.s.position.copy(p); game.scene.add(this.s); }
  update(dt) {
    this.t += dt; const p = this.s.position, q = this.game.player.pos, d = Math.hypot(q.x - p.x, q.z - p.z); p.y = lerp(p.y, 0.9 + Math.sin(this.t * 3) * 0.12, damp(3, dt)); this.s.scale.setScalar(0.8 + Math.sin(this.t * 8) * 0.12);
    if (d < 6 && this.t > 0.4) { const v = (8 - d) * 1.6 * dt; p.x += (q.x - p.x) / d * v; p.z += (q.z - p.z) / d * v; } if (Math.random() < dt * 8) this.game.fx.light.emit({ x: p.x, y: p.y, z: p.z, vy: 0.6, size: 0.1, life: 0.7, color: 0xffd070 });
    if (d < 1) { this.game.player.heal(12, 15); this.game.audio.play('mote'); this.end(); } else if (this.t > 30) this.end();
  }
  end() { this.alive = false; this.game.scene.remove(this.s); }
}
export const BESTIARY = { skeleton: Skeleton, gazer: Gazer, shade: Shade };
