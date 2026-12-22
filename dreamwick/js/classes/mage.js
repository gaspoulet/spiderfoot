import * as THREE from 'three';
import { lit, flat } from '../core/psx.js';
import { clamp, damp, lerp, rand } from '../core/util.js';
import { Projectile, Ring } from '../entities/projectile.js';
import { mesh, box, tube, stuff, glow } from '../world/builders.js';
import { Kit } from './kit.js';

const BOLT = { every: 0.17, speed: 46, damage: 12, color: 0x7fd8ff };
const LANCE = { after: 0.2, charge: 0.75, cost: 22, speed: 58, damage: 62, color: 0xffe08a };
const WAVE = { cost: 32, cool: 2.6, radius: 9.5, damage: 26, color: 0x9a8cff };
const REST = new THREE.Vector3(0.5, -0.5, -0.95);

/** Tap for bolts. Hold to gather a lance that pierces and bursts. Wave to push the dark away and swat its shots. */
export class MageKit extends Kit {
  constructor(game, player) {
    super(game, player);
    this.cool = 0; this.waveCool = 0; this.held = 0; this.charge = 0; this.punch = 0; this.sweep = 0; this.t = 0; this.side = 1; this.buffer = 0;
    this.abilities = [
      { id: 'fire', key: 'Click', name: 'Bolt', state: () => ({ cool: 0 }) },
      { id: 'lance', key: 'Hold', name: 'Lance', state: () => ({ cool: 0, poor: player.mana < LANCE.cost }) },
      { id: 'wave', key: 'Q', name: 'Wave', state: () => ({ cool: this.waveCool / WAVE.cool, poor: player.mana < WAVE.cost }) },
    ];
    const s = this.staff = new THREE.Group(), wood = stuff('wood', 1, 3), gold = lit({ color: 0xd49a4a });
    mesh(tube(0.022, 0.03, 1.1, 5), wood, 0, -0.25, 0, s); mesh(tube(0.036, 0.036, 0.05, 6), gold, 0, 0.27, 0, s);
    // A crescent cradle, echoing the moon she keeps an eye on.
    const cr = mesh(new THREE.TorusGeometry(0.095, 0.017, 4, 9, 4.3), gold, 0, 0.4, 0, s); cr.rotation.z = -0.58 + Math.PI / 2 + 2.6;
    this.gem = mesh(new THREE.OctahedronGeometry(0.058), flat({ color: BOLT.color }), 0, 0.4, 0, s); this.halo = glow(BOLT.color, 0.42, 0.7); this.halo.position.copy(this.gem.position); s.add(this.halo);
    const sleeve = lit({ color: 0x3b2f78 }), skin = lit({ color: 0xe8bfa8 });
    mesh(box(0.085, 0.085, 0.09), skin, 0, -0.02, 0.01, s); const arm = mesh(tube(0.055, 0.095, 0.5, 6), sleeve, 0.06, -0.15, 0.27, s); arm.rotation.set(1.05, 0, 0.25);
    s.rotation.set(-0.3, 0.1, 0.16); s.position.copy(REST); this.view.add(s);
  }
  /** World position of the crystal, corrected for the hand camera's narrower lens. */
  tip() {
    const v = this.gem.getWorldPosition(new THREE.Vector3()), k = Math.tan(this.game.camera.fov * Math.PI / 360) / Math.tan(this.player.vmCam.fov * Math.PI / 360); v.x *= k; v.y *= k;
    return v.applyMatrix4(this.game.camera.matrixWorld);
  }
  launch(o, cone) {
    const { game, player } = this, target = this.aimed(cone), f = player.forward(), cam = game.camera.position, from = this.tip(); if (game.collision.blocked(from.x, from.y, from.z)) from.copy(cam);
    const to = target ? target.center.clone() : cam.clone().addScaledVector(f, Math.max(4, game.collision.ray(cam, f, 45)));
    game.projectiles.push(new Projectile(game, { friendly: true, pos: from, vel: to.sub(from).normalize().multiplyScalar(o.speed), target, ...o }));
    return from;
  }
  bolt() {
    this.cool = BOLT.every; this.side *= -1; this.punch = 1; this.player.kick += 0.008;
    const p = this.launch({ ...BOLT, size: 0.36, trail: 3 }, 0.075); this.game.audio.play('bolt'); this.game.fx.burst(p, BOLT.color, 5, 2.4, { size: 0.09, life: 0.25 }); this.game.fx.flash(p, BOLT.color, 16, 0.12);
  }
  lance() {
    const { game, player } = this; player.mana -= LANCE.cost; this.cool = 0.3; this.punch = 2.6; player.kick += 0.05; game.shake(0.32); game.punchFov(7);
    const p = this.launch({ ...LANCE, size: 0.95, trail: 9, pierce: true, blast: 4, radius: 0.45, knock: 9, lance: true, life: 1.3 }, 0.09); game.audio.play('lance'); game.fx.burst(p, LANCE.color, 26, 6, { size: 0.14 }); game.fx.flash(p, LANCE.color, 70, 0.25);
    const back = player.forward().setY(0).multiplyScalar(-4.5); player.vel.add(back);
  }
  wave() {
    const { game, player } = this; if (this.waveCool > 0 || !player.spend(WAVE.cost)) return;
    this.waveCool = WAVE.cool; this.sweep = 1; game.audio.play('wave'); game.shake(0.4); game.punchFov(12); const p = player.pos.clone(); game.fx.flash(p.clone().setY(1.5), WAVE.color, 130, 0.5);
    const ring = new Ring(game, p.clone().setY(0.1), WAVE.color, WAVE.radius, 0.5, 1.5); game.rings.push(ring, new Ring(game, p.clone().setY(0.12), 0xbfeaff, WAVE.radius, 0.6)); const hit = new Set();
    ring.sweep = () => {
      const r = ring.reach;
      for (const h of game.hittables) {
        const dx = h.center.x - p.x, dz = h.center.z - p.z, d = Math.hypot(dx, dz); if (!h.alive || hit.has(h) || d - h.r > r) continue;
        hit.add(h); h.hit(WAVE.damage, new THREE.Vector3(dx / (d || 1), 0, dz / (d || 1)), 17, { wave: true }); game.onHit(h, {});
      }
      for (const q of game.projectiles) if (q.alive && !q.friendly && Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < r + 0.6) { q.end(true); player.mana = Math.min(player.maxMana, player.mana + 3); }
    };
    for (let i = 0; i < 70; i++) { const a = i / 70 * 6.283, s = rand(13, 21); game.fx.light.emit({ x: p.x, y: rand(0.1, 1.2), z: p.z, vx: Math.cos(a) * s, vy: rand(0, 2), vz: Math.sin(a) * s, drag: 2.6, size: rand(0.12, 0.3), life: rand(0.4, 0.75), color: i % 3 ? WAVE.color : 0xdff6ff }); }
  }
  update(dt) {
    const { game, player } = this, inp = game.input; this.t += dt; this.cool -= dt; this.waveCool = Math.max(0, this.waveCool - dt); this.buffer -= dt;
    if (inp.pressed('fire')) this.buffer = 0.16; if (this.buffer > 0 && this.cool <= 0) { this.buffer = 0; this.bolt(); }
    if (inp.held('fire')) this.held += dt;
    const was = this.charge; this.charge = inp.held('fire') && this.held > LANCE.after && player.mana >= LANCE.cost ? clamp((this.held - LANCE.after) / LANCE.charge, 0, 1) : inp.released('fire') ? this.charge : 0;
    if (this.charge === 1 && was < 1) { game.audio.play('ready'); game.fx.burst(this.tip(), LANCE.color, 14, 2, { size: 0.08, life: 0.4 }); }
    if (inp.released('fire')) { if (this.charge >= 1) this.lance(); this.charge = 0; }
    if (!inp.held('fire')) this.held = 0;
    if (inp.pressed('wave')) this.wave();
    game.hud.charge(this.charge);

    this.punch = lerp(this.punch, 0, damp(13, dt)); this.sweep = lerp(this.sweep, 0, damp(5, dt)); const c = this.charge, j = c * 0.006;
    this.staff.position.set(REST.x - c * 0.05 + rand(-j, j), REST.y + c * 0.05 + this.sweep * 0.16 + rand(-j, j) + Math.sin(this.t * 1.7) * 0.004, REST.z + this.punch * 0.075 + c * 0.1);
    this.staff.rotation.set(-0.3 - this.punch * 0.24 + c * 0.32 + this.sweep * 0.5, 0.1 + this.punch * 0.05 * this.side, 0.16 + this.sweep * 0.9 + this.punch * 0.03 * this.side);
    this.gem.rotation.y += dt * (1.5 + c * 16); this.gem.scale.setScalar(1 + c * 0.55 + this.punch * 0.3); this.gem.material.color.set(BOLT.color).lerp(new THREE.Color(LANCE.color), c);
    this.halo.material.color.copy(this.gem.material.color); this.halo.scale.setScalar(0.34 + c * 0.42 + this.punch * 0.16 + Math.sin(this.t * 3) * 0.02);
    if (c > 0 && Math.random() < 0.85) { const p = this.tip(), a = rand(6.283), b = rand(6.283); game.fx.light.emit({ x: p.x + Math.cos(a) * 0.45, y: p.y + Math.sin(b) * 0.45, z: p.z + Math.sin(a) * 0.45, size: 0.07, life: 0.28, color: c === 1 ? LANCE.color : BOLT.color, to: p }); }
  }
}
