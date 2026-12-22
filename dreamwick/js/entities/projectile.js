import * as THREE from 'three';
import { tex } from '../core/textures.js';
import { rand } from '../core/util.js';

const cache = new Map();
const mat = (color) => { if (!cache.has(color)) cache.set(color, new THREE.SpriteMaterial({ map: tex('glow'), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); return cache.get(color); };
const A = new THREE.Vector3(), B = new THREE.Vector3();

/** Shortest distance from a moving point's last step to a centre. Stops fast bolts tunnelling through things. */
function sweep(from, to, c) {
  A.subVectors(to, from); const l2 = A.lengthSq(); const t = l2 ? Math.max(0, Math.min(1, B.subVectors(c, from).dot(A) / l2)) : 0;
  return B.copy(from).addScaledVector(A, t).distanceTo(c);
}

export class Projectile {
  /** o: pos, vel, friendly, damage, size, color, life, pierce, blast, homing (target) */
  constructor(game, o) {
    Object.assign(this, { game, life: 2.2, size: 0.5, damage: 10, color: 0x9fe4ff, trail: 2, radius: 0.18, knock: 3 }, o);
    this.pos = o.pos.clone(); this.vel = o.vel.clone(); this.prev = this.pos.clone(); this.alive = true; this.struck = new Set();
    this.g = new THREE.Group(); const halo = new THREE.Sprite(mat(this.color)), core = new THREE.Sprite(mat(0xffffff));
    halo.scale.setScalar(this.size * 2.4); core.scale.setScalar(this.size); this.g.add(halo, core); this.g.position.copy(this.pos); game.scene.add(this.g);
  }
  update(dt) {
    const { game } = this; this.life -= dt; if (this.life <= 0) return this.end(false);
    if (this.target?.alive && !this.struck.size) {
      const s = this.vel.length(); A.subVectors(this.target.center, this.pos).normalize(); this.vel.normalize().lerp(A, Math.min(1, dt * 7)).normalize().multiplyScalar(s);
    }
    this.prev.copy(this.pos); this.pos.addScaledVector(this.vel, dt); this.g.position.copy(this.pos); this.g.scale.setScalar(1 + rand(-0.12, 0.12));
    for (let i = 0; i < this.trail; i++) { const k = Math.random(); game.fx.light.emit({ x: this.prev.x + (this.pos.x - this.prev.x) * k + rand(-0.06, 0.06), y: this.prev.y + (this.pos.y - this.prev.y) * k + rand(-0.06, 0.06), z: this.prev.z + (this.pos.z - this.prev.z) * k + rand(-0.06, 0.06), vx: rand(-0.4, 0.4), vy: rand(-0.3, 0.5), vz: rand(-0.4, 0.4), size: this.size * 0.42, life: 0.35, color: this.color }); }
    if (this.friendly) {
      for (const h of game.hittables) {
        if (!h.alive || this.struck.has(h) || sweep(this.prev, this.pos, h.center) > h.r + this.radius) continue;
        this.struck.add(h); const dir = A.copy(this.vel).setY(0).normalize().clone();
        h.hit(this.damage, dir, this.knock, this); game.onHit(h, this); if (!this.pierce) return this.end(true);
      }
    } else {
      const p = game.player; B.set(p.pos.x, p.pos.y + 1.1, p.pos.z);
      if (sweep(this.prev, this.pos, B.clone()) < 0.55 + this.radius) { p.hurt(this.damage, this.pos); return this.end(true); }
    }
    if (this.pos.y < 0.05 || game.collision.blocked(this.pos.x, this.pos.y, this.pos.z)) this.end(true);
  }
  end(impact) {
    if (!this.alive) return; this.alive = false; const { game } = this; game.scene.remove(this.g); if (!impact) return;
    game.fx.burst(this.pos, this.color, this.blast ? 46 : 11, this.blast ? 9 : 4.5, { size: this.blast ? 0.26 : 0.16 }); game.fx.flash(this.pos, this.color, this.blast ? 110 : 26, this.blast ? 0.4 : 0.18);
    if (this.blast) {
      game.audio.play('burst'); game.shake(0.45); game.rings.push(new Ring(game, this.pos, this.color, this.blast, 0.35));
      for (const h of game.hittables) if (h.alive && !this.struck.has(h) && h.center.distanceTo(this.pos) < this.blast + h.r) { h.hit(this.damage * 0.6, A.subVectors(h.center, this.pos).setY(0).normalize().clone(), 7, this); game.onHit(h, this); }
    }
  }
}

/** An expanding band of light: the energy wave, lance impacts, awakenings. */
export class Ring {
  constructor(game, pos, color, radius, dur, height = 0) {
    Object.assign(this, { game, radius, dur, t: 0, alive: true });
    const geo = height ? new THREE.CylinderGeometry(1, 1, height, 26, 1, true) : new THREE.RingGeometry(0.78, 1, 26);
    this.m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex('mist', 5, 1), color, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    if (!height) this.m.rotation.x = -Math.PI / 2; this.flat = !height; this.m.position.copy(pos); if (height) this.m.position.y += height / 2; game.scene.add(this.m); this.update(0);
  }
  get reach() { return this.radius * (1 - (1 - Math.min(1, this.t / this.dur)) ** 2.4); }
  update(dt) {
    this.t += dt; const s = Math.max(0.01, this.reach); if (this.flat) this.m.scale.set(s, s, 1); else this.m.scale.set(s, 1, s);
    this.m.material.opacity = Math.max(0, 1 - this.t / this.dur) * 1.2; this.m.rotation.y += this.flat ? 0 : dt * 3;
    if (this.t >= this.dur) { this.alive = false; this.game.scene.remove(this.m); this.m.geometry.dispose(); this.m.material.dispose(); }
  }
}
