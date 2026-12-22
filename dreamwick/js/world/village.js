import * as THREE from 'three';
import { lit } from '../core/psx.js';
import { tex } from '../core/textures.js';
import { rng, damp, rand } from '../core/util.js';
import { VILLAGERS } from '../data/villagers.js';
import { buildHouse, buildLamp, buildWell, buildTower, buildVillager, stuff, mesh, box, tube, billboard, glow } from './builders.js';

export const RING = 45;
/** Compass angle (degrees, 0 = north) to a position. */
export const at = (deg, r) => { const a = deg * Math.PI / 180; return [Math.sin(a) * r, -Math.cos(a) * r]; };

const HOUSES = [
  { id: 'orrin', deg: -27, r: 31, owner: 'orrin', w: 8, d: 6.5, h: 4.4, roof: 4.6, lean: 0.06, tint: 0xfff0e0 },
  { deg: 29, r: 32, w: 7, h: 5, lean: -0.05, tint: 0xe0d8ff }, { deg: 60, r: 33, w: 8, lean: 0.07, tint: 0xffe0ec },
  { id: 'mirabel', deg: 121, r: 31, owner: 'mirabel', w: 7, h: 5.6, roof: 5, lean: -0.06, tint: 0xe8d0ff },
  { deg: 153, r: 33, w: 8, lean: 0.05, tint: 0xd8e4ff }, { deg: 188, r: 32, w: 9, lean: -0.04, tint: 0xffe8d8 },
  { id: 'bram', deg: 262, r: 31, owner: 'bram', w: 7.5, h: 3.8, roof: 4.8, lean: 0.08, tint: 0xd0e8f4 },
  { deg: 298, r: 33, w: 7, h: 4.8, lean: -0.07, tint: 0xf4e0ff },
];
const SICK = new THREE.Color(0x9a5cff), WARM = new THREE.Color(0xffa347), WARMGLOW = new THREE.Color(0xff9238);

/** One cottage, its sleeper, and whatever is coming out of the chimney. */
class House {
  constructor(game, o) {
    Object.assign(this, { game, owner: o.owner && VILLAGERS[o.owner], id: o.id, cursed: !!o.owner });
    const b = buildHouse(o), [x, z] = at(o.deg, o.r), ry = Math.atan2(-x, -z);
    b.group.position.set(x, 0, z); b.group.rotation.y = ry; b.group.updateMatrixWorld(true); game.scene.add(b.group);
    this.group = b.group; this.pane = b.pane; this.halo = b.halo;
    this.chimney = b.group.localToWorld(b.chimney.clone());
    this.front = b.group.localToWorld(new THREE.Vector3(-b.w * 0.2, 0, b.d / 2 + 2.6));
    this.window = b.group.localToWorld(new THREE.Vector3(b.w * 0.22, 1.5, b.d / 2 + 1.2));
    game.collision.box(x, z, b.w / 2 + 0.1, b.d / 2 + 0.1, ry, o.h ?? 4.2);
    this.warmth = this.cursed ? 0 : 1; this.t = rand(3); this.flicker = 0;
    if (this.cursed) {
      this.zeds = [0, 1, 2].map(() => { const s = billboard('zed', 0xcab8ff, 0.5, { depthWrite: false }); game.scene.add(s); return s; });
      this.smokeDir = new THREE.Vector3(...((d) => [d[0], 0, d[1]])(at(o.owner === 'orrin' ? 0 : o.owner === 'mirabel' ? 90 : 225, 1)));
      const v = this.owner;
      this.peek = game.interactables.add({ pos: this.window, radius: 2.6, label: 'Look through the window', use: () => game.hud.say(v.asleep.map((l) => ['Nyx', l])) });
    }
  }
  /** instant is used when loading a save. */
  wake(instant) {
    if (!this.cursed) return;
    this.cursed = false; this.flicker = instant ? 0 : 1.4; if (instant) this.warmth = 1;
    this.zeds.forEach((s) => this.game.scene.remove(s)); this.peek.off = true;
  }
  /** Brings the villager to the doorstep. */
  stepOut() {
    if (this.npc) return this.npc;
    const n = this.npc = buildVillager(this.owner.look); n.position.copy(this.front); this.game.scene.add(n);
    this.game.collision.circle(this.front.x, this.front.z, 0.5);
    return n;
  }
  update(dt) {
    this.t += dt; const { fx } = this.game;
    this.flicker = Math.max(0, this.flicker - dt);
    const goal = this.cursed ? 0 : this.flicker > 0 ? (Math.random() < 0.5 ? 1 : 0.1) : 1;
    this.warmth += (goal - this.warmth) * damp(this.flicker > 0 ? 25 : 4, dt);
    const pulse = this.cursed ? 0.62 + Math.sin(this.t * 1.6) * 0.22 : 0.94 + Math.sin(this.t * 7) * 0.03 + Math.sin(this.t * 11.3) * 0.03;
    this.pane.color.copy(SICK).lerp(WARM, this.warmth).multiplyScalar(pulse);
    this.halo.material.color.copy(SICK).lerp(WARMGLOW, this.warmth); this.halo.material.opacity = 0.45 * pulse;
    this.puff = (this.puff ?? 0) - dt;
    if (this.puff <= 0 && !(this.quiet && this.cursed)) {
      const c = this.chimney;
      if (this.cursed) {
        this.puff = 0.07; const d = this.smokeDir;
        fx.dark.emit({ x: c.x + rand(-0.3, 0.3), y: c.y, z: c.z + rand(-0.3, 0.3), vx: d.x * 2.4 + rand(-0.4, 0.4), vy: rand(1, 2), vz: d.z * 2.4 + rand(-0.4, 0.4), size: rand(0.9, 1.5), grow: 0.55, life: 5, color: Math.random() < 0.25 ? 0x7a35b0 : 0x1a0a30, alpha: 0.7 });
        if (Math.random() < 0.18) fx.light.emit({ x: c.x, y: c.y, z: c.z, vx: d.x * 2.4 + rand(-1, 1), vy: rand(1, 2.4), vz: d.z * 2.4 + rand(-1, 1), size: 0.22, life: 3, color: 0xb45cff });
      } else { this.puff = 0.5; fx.dark.emit({ x: c.x, y: c.y, z: c.z, vx: rand(-0.2, 0.4), vy: 1, size: 0.6, grow: 0.35, life: 4, color: 0x7d6aa0, alpha: 0.35 }); }
    }
    if (this.cursed) this.zeds.forEach((s, i) => { const k = (this.t * 0.35 + i / 3) % 1; s.position.set(this.window.x + Math.sin(k * 7 + i) * 0.3, 2.6 + k * 2.4, this.window.z); s.scale.setScalar(0.25 + k * 0.5); s.material.opacity = Math.sin(k * Math.PI); });
    if (this.npc) {
      const p = this.game.player.pos, n = this.npc, a = Math.atan2(p.x - n.position.x, p.z - n.position.z);
      n.rotation.y += Math.atan2(Math.sin(a - n.rotation.y), Math.cos(a - n.rotation.y)) * damp(4, dt);
      n.position.y = Math.abs(Math.sin(this.t * 1.5)) * 0.03; n.userData.head.rotation.z = Math.sin(this.t * 0.8) * 0.07;
    }
  }
}

export class Village {
  constructor(game, gates) {
    this.game = game; const { scene, collision } = game, r = rng(41);
    const ground = new THREE.PlaneGeometry(420, 420, 84, 84); ground.rotateX(-Math.PI / 2);
    mesh(ground, stuff('grass', 105, 105), 0, 0, -60, scene);
    const plaza = new THREE.CircleGeometry(23, 28); plaza.rotateX(-Math.PI / 2); mesh(plaza, stuff('cobble', 14, 14), 0, 0.03, 0, scene);
    this.houses = {}; this.all = HOUSES.map((o) => { const h = new House(game, o); if (o.id) this.houses[o.id] = h; return h; });

    const well = buildWell(); scene.add(well); collision.circle(0, 0, 2.1, 1.3);
    this.tower = buildTower(); this.tower.group.position.set(15, 0, 13); this.tower.group.rotation.y = -2.3; scene.add(this.tower.group); collision.box(15, 13, 2.8, 2.8, -2.3, 17);
    game.interactables.add({ pos: this.tower.group.localToWorld(new THREE.Vector3(0, 1, 3.6)), radius: 2.8, label: 'Try the bell tower door', use: () => game.hud.say([
      ['Nyx', 'Locked, and stitched over with violet thread. It is warm, like something asleep.'],
      ['Nyx', 'Behind the wood, very softly, someone is humming. Three sleepers. Three knots in the thread.']]) });

    for (const [i, deg] of [45, 135, 225, 315].entries()) {
      const [x, z] = at(deg, i === 1 ? 23.5 : 17.5), l = buildLamp(); l.position.set(x, 0, z); l.rotation.y = r() * 6; scene.add(l); collision.circle(x, z, 0.25);
      const p = new THREE.PointLight(0xff9a48, 34, 17, 1.6); p.position.set(x, 3.4, z); scene.add(p);
    }
    // Clutter: each cottage keeps a little of its owner outside.
    for (const o of HOUSES) for (let i = 0; i < 3; i++) {
      const [x, z] = at(o.deg + (r() < 0.5 ? -1 : 1) * (9 + r() * 4), o.r - 1 - r() * 4), s = 0.6 + r() * 0.4;
      if (r() < 0.55) { const b = mesh(tube(s * 0.55, s * 0.5, s * 1.4, 7), stuff('wood'), x, s * 0.7, z, scene); b.rotation.y = r() * 6; } else mesh(box(s * 1.2, s * 1.2, s * 1.2), stuff('wood'), x, s * 0.6, z, scene).rotation.y = r() * 6;
      collision.circle(x, z, s * 0.65, 1.2);
    }
    // Moonflowers mark the way to each gate.
    const stem = lit({ color: 0x4a7a86 });
    for (const g of gates) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
      const [x, z] = at(g + s * (9 - i * 0.45), 24 + i * 2.3), h = 0.35 + r() * 0.35;
      mesh(tube(0.03, 0.05, h, 4), stem, x, h / 2, z, scene); mesh(new THREE.ConeGeometry(0.17, 0.2, 5), lit({ color: 0xbfe8ff, emissive: 0x3f6fa0 }), x, h + 0.05, z, scene).rotation.x = Math.PI;
      if (i % 3 === 0) { const q = glow(0x6fc0ff, 1.5, 0.5); q.position.set(x, h, z); scene.add(q); }
    }
    for (const g of gates) for (let d = 21; d < 48; d += 2.4) { const [x, z] = at(g, d); const t = new THREE.CircleGeometry(2.6 + r(), 7); t.rotateX(-Math.PI / 2); mesh(t, stuff('dirt'), x + r() - 0.5, 0.012 + r() * 0.01, z, scene); }

    // The hedge: a ring of dark bushes with a gap at every gate.
    const spots = [];
    for (let d = 0; d < 360; d += 3) { if (gates.some((g) => Math.abs(((d - g + 540) % 360) - 180) < 7)) continue; spots.push(at(d + r(), RING + r() * 1.2)); }
    const hedge = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), lit({ map: tex('leaves', 3, 3) }, { sway: true }), spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    spots.forEach(([x, z], i) => { const s = 1.7 + r() * 0.5; q.setFromEuler(e.set(0, r() * 6, 0)); m.compose(new THREE.Vector3(x, 1.2 + r(), z), q, new THREE.Vector3(s, s * 1.7, s)); hedge.setMatrixAt(i, m); collision.circle(x, z, 1.7); });
    hedge.frustumCulled = false; scene.add(hedge);

    this.cat = this.buildCat(); this.cat.position.set(1.5, 1.32, 0.9); scene.add(this.cat);
    game.interactables.add({ pos: new THREE.Vector3(1.5, 1, 0.9), radius: 3, label: 'Pet the cat', use: () => { game.audio.chime(4); game.hud.toast('It purrs without waking. Nothing haunts a cat.'); game.fx.burst(this.cat.position, 0xffd98a, 14, 2); } });
    this.t = 0;
  }
  buildCat() {
    const g = new THREE.Group(), f = lit({ color: 0x3a2f55 });
    const b = mesh(new THREE.IcosahedronGeometry(0.3, 1), f, 0, 0.12, 0, g); b.scale.set(1.25, 0.65, 1); mesh(new THREE.IcosahedronGeometry(0.17, 0), f, 0.3, 0.12, 0.16, g);
    for (const z of [0.08, 0.24]) mesh(new THREE.ConeGeometry(0.06, 0.13, 4), f, 0.3, 0.3, z, g); mesh(new THREE.TorusGeometry(0.3, 0.05, 4, 8, 3), f, 0, 0.05, 0, g).rotation.x = Math.PI / 2;
    return g;
  }
  update(dt) {
    this.t += dt; for (const h of this.all) h.update(dt);
    this.tower.bell.rotation.z = Math.sin(this.t * 0.7) * 0.12; const s = 1 + Math.sin(this.t * 1.4) * 0.05; this.cat.scale.set(1, s, 1);
  }
}
