import * as THREE from 'three';
import { lit } from '../core/psx.js';
import { tex } from '../core/textures.js';
import { clamp, damp, lerp, rand } from '../core/util.js';
import { mesh, box, glow } from '../world/builders.js';
import { Gazer, shoot } from './enemies.js';

const MAX = 1000, R = 2.5, V = new THREE.Vector3(), W = new THREE.Vector3();

/** The Sleepless Eye. Bolts slide off its shut lid, but a lance pries it open and leaves it reeling. */
export class SleeplessEye {
  constructor(game, arena, onDeath) {
    Object.assign(this, { game, arena, onDeath, r: R, enemy: true, alive: false, name: 'The Sleepless Eye', t: 0, lid: 0, lidGoal: 0, skins: [], flash: 0, minions: [] });
    const g = this.g = new THREE.Group(); this.center = g.position; g.position.set(arena.x, 6.2, arena.z); game.scene.add(g); const hide = () => lit({ color: 0xb070d8, emissive: 0x2c1244, map: tex('bark', 6, 3) });
    this.eye = mesh(new THREE.SphereGeometry(R, 16, 12), lit({ map: tex('orb'), emissive: 0x341436 }), 0, 0, 0, g); this.top = new THREE.Group(); this.low = new THREE.Group(); g.add(this.top, this.low);
    mesh(new THREE.SphereGeometry(R * 1.07, 14, 6, 0, 6.3, 0, Math.PI / 2), hide(), 0, 0, 0, this.top); mesh(new THREE.SphereGeometry(R * 1.07, 14, 6, 0, 6.3, Math.PI / 2, Math.PI / 2), hide(), 0, 0, 0, this.low);
    // Lashes above, antlers behind, roots below: the forest grew around it.
    for (let i = -3; i <= 3; i++) { const l = mesh(new THREE.ConeGeometry(0.1, 1.5, 4), lit({ color: 0x2a1640 }), Math.sin(i * 0.33) * R * 1.12, 0.35, Math.cos(i * 0.33) * R * 1.12, this.top); l.rotation.set(1.15, 0, -i * 0.3); }
    const branch = (o, l, a, b, n) => { const j = new THREE.Group(); j.position.y = o === g ? 0 : l * 0.85; j.rotation.set(b, 0, a); o.add(j); const m = mesh(new THREE.ConeGeometry(l * 0.09, l, 4), lit({ color: 0x6a4690, emissive: 0x1c0c30 }), 0, l / 2, 0, j); m.name = 'horn'; if (n) { branch(j, l * 0.7, 0.65, 0.1, n - 1); branch(j, l * 0.65, -0.55, -0.2, n - 1); } return j; };
    for (const s of [-1, 1]) { const b = branch(g, 2.6, s * -0.75, -0.35, 2); b.position.set(s * 1.3, 1.7, -0.9); }
    this.roots = [0, 1, 2, 3, 4, 5].map((i) => { const j = new THREE.Group(); j.position.set(Math.cos(i * 1.05) * 1.3, -R * 0.85, Math.sin(i * 1.05) * 1.3); g.add(j); const m = mesh(new THREE.ConeGeometry(0.24, 2.6 + (i % 3) * 0.7, 5), lit({ color: 0x7a4ea0, emissive: 0x1c0c30 }), 0, -1.3, 0, j); m.rotation.x = Math.PI; return j; });
    this.halo = glow(0xff4fa0, 5, 0); this.halo.position.z = R; g.add(this.halo);
    this.beam = mesh(box(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xff4f8f, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, 0, game.scene); this.beam.visible = false; this.dir = new THREE.Vector3(0, 0, 1);
    g.traverse((m) => { if (m.isMesh && m.material.emissive) this.skins.push([m.material, m.material.emissive.clone()]); });
  }
  start() { this.alive = true; this.hp = MAX; this.mode = 'wake'; this.act = 0; this.round = 0; this.summoned = 0; this.lidGoal = 1; this.game.audio.play('roar'); this.game.shake(0.9); this.game.hud.card(this.name, 'It has watched Orrin since the first night'); this.game.boss = this; }
  /** Back to sleep, after the player falls. */
  reset() { this.alive = false; this.mode = null; this.lidGoal = 0; this.beam.visible = false; this.halo.material.opacity = 0; this.g.position.set(this.arena.x, 6.2, this.arena.z); this.minions.forEach((m) => m.alive && m.die(true)); this.minions = []; this.game.boss = null; }
  get rage() { return this.hp < MAX * 0.33 ? 2 : this.hp < MAX * 0.68 ? 1 : 0; }
  hit(dmg, dir, knock, src = {}) {
    if (!this.alive || this.mode === 'wake') return;
    if (this.lid < 0.45 && !src.lance) { this.game.audio.play('block'); if (!this.told) { this.told = true; this.game.hud.toast('Its lid is shut. A held lance could force it open.'); } return; }
    if (this.lid < 0.45) { this.lid = this.lidGoal = 1; this.set('reel'); this.game.hud.toast('Forced open!'); this.game.shake(0.6); } else if (this.mode === 'reel') dmg *= 1.4;
    this.hp -= dmg; this.flash = 0.09; this.game.audio.play('hit'); if (this.hp <= 0) this.fall();
  }
  set(mode) { this.mode = mode; this.act = 0; this.n = 0; this.beam.visible = false; this.halo.material.opacity = 0; }
  next() {
    this.round++; if (this.round % 4 === 0) { this.lidGoal = 0; this.set('shut'); return; } this.lidGoal = 1; const list = [['volley'], ['volley', 'ring', 'ring'], ['volley', 'gaze', 'ring', 'gaze']][this.rage]; this.set(list[this.round % list.length]);
  }
  fall() {
    this.alive = false; this.beam.visible = false; this.game.boss = null; this.minions.forEach((m) => m.alive && m.die(true)); this.game.projectiles.forEach((p) => !p.friendly && p.end(true)); this.game.hitstop(0.35); this.game.shake(1); this.game.audio.play('roar'); this.halo.material.opacity = 0; this.lidGoal = 1; this.mode = 'fallen'; this.onDeath();
  }
  update(dt) {
    this.t += dt; this.act += dt; this.flash = Math.max(0, this.flash - dt); for (const [m, e] of this.skins) { if (this.flash > 0) m.emissive.setHex(0xd8b0d8); else m.emissive.copy(e); }
    this.lid = lerp(this.lid, this.lidGoal, damp(9, dt)); this.top.rotation.x = -this.lid * (1 + Math.sin(this.t * 1.1) * 0.05); this.low.rotation.x = this.lid * 0.85; this.roots.forEach((r, i) => { r.rotation.x = Math.sin(this.t * 1.3 + i) * 0.25; r.rotation.z = Math.cos(this.t * 1.1 + i * 2) * 0.25; });
    if (!this.alive) { if (this.mode !== 'fallen') this.g.position.y = 6.2 + Math.sin(this.t * 0.8) * 0.25; return; }
    const { game } = this, p = game.player.pos, g = this.g.position, a = this.t * 0.28, fast = 1 + this.rage * 0.22; const still = this.mode === 'gaze' || this.mode === 'reel';
    if (!still) { g.x = lerp(g.x, this.arena.x + Math.cos(a) * 6, damp(1, dt)); g.z = lerp(g.z, this.arena.z + Math.sin(a) * 6, damp(1, dt)); } g.y = lerp(g.y, (this.mode === 'reel' ? 3.6 : 5.6) + Math.sin(this.t * 1.2) * 0.5, damp(2.2, dt));
    if (this.mode !== 'gaze') { V.set(p.x, p.y + 1.2, p.z).sub(g).normalize(); this.dir.lerp(V, damp(5, dt)).normalize(); } this.g.lookAt(W.copy(g).add(this.dir)); if (this.mode === 'reel') this.g.rotation.z += Math.sin(this.t * 22) * 0.12;
    const muzzle = W.copy(g).addScaledVector(this.dir, R + 0.3);
    switch (this.mode) {
      case 'wake': if (this.act > 1.9) this.next(); break;
      case 'reel': if (this.act > 2.6) this.next(); break;
      case 'shut': if (this.rage && this.act > 0.5 && !this.n) { this.n = 1; this.minions = this.minions.filter((m) => m.alive); for (let i = this.minions.length; i < 1 + this.rage; i++) { const m = new Gazer(game, g.x + rand(-6, 6), g.z + rand(-6, 6), { awake: true }); this.minions.push(m); game.addEnemy(m); } } if (this.act > 3.2) this.next(); break;
      case 'volley': {
        const gap = 0.95 / fast; this.halo.material.opacity = clamp((this.act - this.n * gap - 0.35) / 0.4, 0, 1); if (this.act > 0.75 + this.n * gap) { this.n++; const n = 3 + this.rage; for (let i = 0; i < n; i++) { const d = V.set(p.x, p.y + 1.1, p.z).sub(muzzle).normalize().clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (i - (n - 1) / 2) * 0.17); shoot(game, muzzle, 12.5 * fast, 11, d); } } if (this.n > 3) this.next(); break; }
      case 'ring': {
        this.halo.material.opacity = clamp(this.act / 0.8, 0, 1); if (this.act > 0.9 + this.n * 0.62) { this.n++; const o = this.n * 0.17; for (let i = 0; i < 15; i++) { const b = i / 15 * 6.283 + o; shoot(game, V.set(g.x, 1.15, g.z).clone(), 8.5, 11, new THREE.Vector3(Math.cos(b), 0, Math.sin(b))); } game.shake(0.15); } if (this.n > 3) this.next(); break; }
      case 'gaze': this.gaze(dt, p, g); break;
    }
    if (this.rage && Math.random() < dt * 20) game.fx.dark.emit({ x: g.x + rand(-2, 2), y: g.y + rand(-2, 2), z: g.z + rand(-2, 2), vy: 1.5, size: 0.7, life: 1.2, color: 0x2a0a3c, alpha: 0.7 });
  }
  /** Thin line first, then the beam, turning slower than the player can run. Standing stones stop it. */
  gaze(dt, p, g) {
    const { game } = this, aim = this.act < 1.15; if (!this.n) { this.n = 1; game.audio.play('aim'); } V.set(p.x, p.y + 0.9, p.z).sub(g).normalize(); this.dir.lerp(V, damp(aim ? 4.5 : 1.35, dt)).normalize();
    if (!aim && this.n === 1) { this.n = 2; game.audio.play('beam'); game.shake(0.5); } const len = game.collision.ray(W.copy(g).addScaledVector(this.dir, R), this.dir, 46), b = this.beam, wide = aim ? 0.07 : 0.75 + Math.sin(this.t * 40) * 0.12; b.visible = true; b.scale.set(wide, wide, len); b.material.opacity = aim ? 0.6 : 0.85; b.position.copy(W).addScaledVector(this.dir, len / 2); b.lookAt(V.copy(b.position).add(this.dir));
    if (!aim) { const e = W.addScaledVector(this.dir, len); game.fx.burst(e, 0xff5fa0, 2, 5); V.set(p.x, p.y + 1, p.z).sub(g); const k = clamp(V.dot(this.dir), 0, R + len + 0.3); if (V.addScaledVector(this.dir, -k).length() < 0.95) game.player.hurt(17, g); } if (this.act > 3.7) this.next();
  }
}
