import * as THREE from 'three';
import { lit, flat } from '../core/psx.js';
import { tex } from '../core/textures.js';
import { damp, lerp, rand, rng, segDist, smooth } from '../core/util.js';
import { BESTIARY } from '../entities/enemies.js';
import { SleeplessEye } from '../entities/boss.js';
import { billboard, box, buildSign, glow, mesh, put, stuff, tube, weld } from '../world/builders.js';
import { District } from './district.js';

const GATE_Z = -132, ARENA = { x: 0, z: -154, r: 19 };
const PATH = [[0, -46], [-4, -62], [6, -80], [-2, -98], [4, -115], [0, GATE_Z], [0, ARENA.z]];
const SPURS = [[[-4, -63], [-25, -76]], [[-1, -98], [28, -105]], [[3, -113], [-27, -120]]];
const LANTERNS = [{ id: 'moon', art: 'sigilMoon', x: -26, z: -77, color: 0x8fd4ff }, { id: 'star', art: 'sigilStar', x: 29, z: -105, color: 0xffd98a }, { id: 'eye', art: 'sigilEye', x: -28, z: -120, color: 0xff8fc8 }];
const PACKS = [
  { x: 4, z: -74, who: [['skeleton', 0, 0], ['skeleton', -4, 2]] }, { x: -25, z: -78, who: [['gazer', 2, -3], ['skeleton', -3, 2]] },
  { x: 0, z: -94, who: [['gazer', -4, 0], ['gazer', 5, -2], ['skeleton', 1, 0]] }, { x: 28, z: -105, who: [['skeleton', -3, 2], ['skeleton', 2, -3], ['shade', 0, 4]] },
  { x: -26, z: -119, who: [['shade', 3, 2], ['shade', -2, -3], ['gazer', 0, 0]] }, { x: 3, z: -122, who: [['skeleton', 2, 1], ['shade', -3, 0]] },
];
const distTo = (x, z, lines) => Math.min(...lines.map(([a, b]) => segDist(x, z, a[0], a[1], b[0], b[1])));
const MAIN = PATH.slice(1).map((p, i) => [PATH[i], p]);

/** A lantern on a stone. Any player attack lights it. */
class Lantern {
  constructor(game, d, onHit) {
    Object.assign(this, { game, ...d, onHit, alive: true, r: 0.85, lit: false, t: rand(5), heat: 0 }); this.center = new THREE.Vector3(d.x, 1.9, d.z); const g = this.g = new THREE.Group(), iron = lit({ color: 0x4d4270 }); g.position.set(d.x, 0, d.z); game.scene.add(g);
    mesh(tube(0.55, 0.85, 1.2, 6), stuff('stone', 3, 1), 0, 0.6, 0, g); mesh(box(0.9, 0.12, 0.9), iron, 0, 1.28, 0, g); for (const x of [-0.36, 0.36]) for (const z of [-0.36, 0.36]) mesh(box(0.08, 1.1, 0.08), iron, x, 1.85, z, g); mesh(new THREE.ConeGeometry(0.75, 0.6, 4), iron, 0, 2.65, 0, g).rotation.y = Math.PI / 4;
    this.core = mesh(new THREE.OctahedronGeometry(0.24), flat({ color: 0x3a2a60 }), 0, 1.85, 0, g); this.halo = glow(d.color, 2, 0.25); this.halo.position.y = 1.85; g.add(this.halo); this.sigil = billboard(d.art, d.color, 1.1, { fog: false, depthWrite: false }); this.sigil.position.y = 3.7; g.add(this.sigil); this.light = new THREE.PointLight(d.color, 0, 20, 1.5); this.light.position.set(d.x, 2.6, d.z); game.scene.add(this.light); game.collision.circle(d.x, d.z, 0.9, 1.6);
  }
  /** Lit lanterns stop drawing aim assist. */
  get passive() { return this.lit; }
  hit() { if (!this.lit) this.onHit(this); }
  update(dt) {
    this.t += dt; this.heat = lerp(this.heat, this.lit ? 1 : 0, damp(5, dt)); const h = this.heat; this.light.intensity = h * (42 + Math.sin(this.t * 9) * 5); this.halo.material.opacity = 0.22 + h * 0.65 + Math.sin(this.t * 2) * 0.05; this.halo.scale.setScalar(1.8 + h * 2.6); this.core.material.color.setHex(0x3a2a60).lerp(new THREE.Color(this.color), h); this.core.rotation.y += dt * (0.4 + h * 2);
    this.sigil.position.y = 3.7 + Math.sin(this.t * 1.4) * 0.12; this.sigil.material.opacity = 0.55 + h * 0.45; if (h > 0.5 && Math.random() < dt * 9) this.game.fx.light.emit({ x: this.x + rand(-0.3, 0.3), y: 2, z: this.z + rand(-0.3, 0.3), vy: rand(0.8, 1.8), size: 0.14, life: 1.4, color: this.color });
  }
}

export class ForestOfEyes extends District {
  id = 'forest'; villager = 'orrin'; name = 'The Forest of Eyes'; subtitle = "Orrin's nightmare"; gate = 0; power = 'moonstep';

  build() {
    const { game } = this, C = game.collision, r = rng(9); this.arena = new THREE.Vector3(ARENA.x, 0, ARENA.z); this.open = 0; this.solved = false; this.next = 0; this.t = 0; this.packs = PACKS.map((p) => ({ ...p, up: false })); this.plantTrees(r);
    // Walls: the far edges, the southern treeline, and the thicket on either side of the gate.
    C.box(-47, -114, 1.5, 70); C.box(47, -114, 1.5, 70); C.box(0, -181, 48, 1.5); for (const s of [-1, 1]) { C.box(s * 27, -48.5, 21.5, 1); C.box(s * 27, GATE_Z, 21.2, 1.3); }
    for (const [a, b] of [...MAIN, ...SPURS]) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.6), spur = !MAIN.some((m) => m[0] === a && m[1] === b); for (let i = 0; i <= n; i++) { const k = i / n, x = lerp(a[0], b[0], k) + r() * 1.2 - 0.6, z = lerp(a[1], b[1], k), g = new THREE.CircleGeometry((spur ? 1.3 : 2.1) + r() * 0.7, 7); g.rotateX(-Math.PI / 2); g.rotateY(r() * 6); mesh(g, stuff('dirt'), x, 0.014 + r() * 0.012, z, this.group); } }
    this.shrooms(r); this.lanterns = LANTERNS.map((d) => new Lantern(game, d, (l) => this.light(l))); game.props.push(...this.lanterns);

    const sign = buildSign(); sign.position.set(3.6, 0, -50); sign.rotation.y = -0.3; this.group.add(sign); const slab = new THREE.Vector3(-5.5, 1.2, -57); const st = mesh(box(2, 2.6, 0.5), stuff('stone', 1, 1.5), slab.x, 1.2, slab.z, this.group); st.rotation.set(-0.08, 0.5, 0.05); C.circle(slab.x, slab.z, 0.9); LANTERNS.forEach((l, i) => { const s = billboard(l.art, l.color, 0.5); s.position.set(slab.x + 0.18 + (i - 1) * 0.5, 1.9, slab.z + 0.5 - (i - 1) * 0.27); this.group.add(s); });
    game.interactables.add({ pos: new THREE.Vector3(3.6, 1, -50), radius: 2.6, label: 'Read the sign', use: () => game.hud.say([['Sign', 'NORTH WOOD. Mind the roots.'], ['Sign', 'Beneath, in fresh scratches: MIND THE EYES.']]) });
    game.interactables.add({ pos: slab, radius: 3.4, label: 'Read the stone', use: () => { this.read = true; game.hud.say([['Stone', 'Three lights to shut the eyes that stare.'], ['Stone', 'First the moon, who began it. Then the star, who fell for it. Last the eye, who saw it all.'], ['Nyx', this.game.input.touch ? 'Three lanterns, off the path. A bolt of light should wake them.' : 'Three lanterns, off the path. A bolt of light should wake them, in that order.']]); game.refreshObjective(); } });

    // The gate: two leaning stones, a shut eye above, thorns between.
    for (const s of [-1, 1]) { mesh(box(1.8, 7.6, 1.8), stuff('stone', 1, 4), s * 6, 3.7, GATE_Z, this.group).rotation.z = s * -0.09; } mesh(box(13.5, 1.2, 1.7), stuff('stone', 7, 1), 0, 7.7, GATE_Z, this.group).rotation.z = -0.03;
    this.gateEye = billboard('eyeShut', 0xffffff, 2.6); this.gateEye.position.set(0, 7.9, GATE_Z + 1.3); this.group.add(this.gateEye); this.thorns = new THREE.Group(); this.thorns.position.z = GATE_Z; this.group.add(this.thorns); const T = lit({ map: tex('bark', 1, 3), color: 0xc88ad0 }); const vines = [];
    for (let i = 0; i < 16; i++) { const x = -5 + i * 0.66, l = 6 + r() * 2.4; vines.push(put(new THREE.ConeGeometry(0.34, l, 5), x, l / 2 - 0.4, r() - 0.5, r() * 0.3 - 0.15, 0, r() * 0.8 - 0.4)); for (let k = 0; k < 3; k++) vines.push(put(new THREE.ConeGeometry(0.09, 0.9, 4), x + r() * 0.6 - 0.3, 1 + k * 1.5, 0.35, 1.2 + r(), 0, r() * 3)); } mesh(weld(vines), T, 0, 0, 0, this.thorns); this.block = C.box(0, GATE_Z, 6, 1.1); this.marks = LANTERNS.map((l, i) => { const s = billboard(l.art, 0x4a3a70, 1.2, { depthWrite: false }); s.position.set((i - 1) * 2, 4.4, GATE_Z + 1.6); this.group.add(s); return s; });

    // Four standing stones: the only shelter from the gaze.
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, x = ARENA.x + Math.cos(a) * 11.5, z = ARENA.z + Math.sin(a) * 11.5; const s = mesh(box(2.3, 6, 1.8), stuff('stone', 1.5, 3), x, 2.8, z, this.group); s.rotation.set(r() * 0.12, r() * 3, r() * 0.14 - 0.07); C.circle(x, z, 1.25, 5.6); }
    this.boss = new SleeplessEye(game, this.arena, () => this.cleanse(this.boss.center.clone(), (k) => { const b = this.boss.g; b.scale.setScalar(Math.max(0.001, 1 - k ** 3)); b.rotation.y += 0.02 + k * 0.4; b.visible = k < 1; }));
  }
  plantTrees(r) {
    const { game } = this, trunk = weld([put(tube(0.24, 0.62, 3.4, 6), 0, 1.7, 0), put(tube(0.17, 0.27, 3, 6), 0.32, 4.7, 0.1, 0, 0, -0.22), put(new THREE.ConeGeometry(0.15, 2.8, 4), 0.95, 3.6, 0, 0, 0, -1), put(new THREE.ConeGeometry(0.13, 2.4, 4), -0.85, 4.2, 0.2, 0.2, 0, 0.95), put(new THREE.ConeGeometry(0.2, 1.4, 4), 0.6, 0.15, 0.2, 0.3, 0, -1.35), put(new THREE.ConeGeometry(0.2, 1.4, 4), -0.5, 0.15, -0.35, -0.5, 0, 1.35)]);
    const crown = weld([put(new THREE.ConeGeometry(2.5, 2.7, 7), 0.35, 6, 0, 0.08), put(new THREE.ConeGeometry(1.9, 2.5, 7), 0.6, 7.6, 0.1, 0, 0.4, -0.1), put(new THREE.ConeGeometry(1.15, 2.4, 6), 0.95, 9.2, 0.1, 0, 0, -0.22)]);
    const spots = [], bare = [], clear = LANTERNS.map((l) => [l.x, l.z, 6.5]);
    for (let x = -49; x <= 49; x += 4.4) for (let z = -48; z > -186; z -= 4.4) {
      const X = x + r() * 2.8 - 1.4, Z = z + r() * 2.8 - 1.4; if (Math.hypot(X - ARENA.x, Z - ARENA.z) < ARENA.r + 1) continue; if (distTo(X, Z, MAIN) < 4.2 || distTo(X, Z, SPURS) < 3 || clear.some(([a, b, q]) => Math.hypot(X - a, Z - b) < q)) continue; if (Math.abs(Z - GATE_Z) < 3 && Math.abs(X) < 8) continue; if (Z > -47) continue;
      spots.push([X, Z, 0.85 + r() * 0.5, r() * 6.28]);
    }
    for (let x = 8; x < 48; x += 2.3) for (const s of [-1, 1]) spots.push([s * x, GATE_Z + r() * 2 - 1, 0.9 + r() * 0.4, r() * 6.28], [s * (x - 1.5), -49 + r(), 0.8 + r() * 0.4, r() * 6.28]); for (let i = 0; i < 52; i++) { const a = i / 52 * 6.283; if (Math.abs(Math.sin(a) - 1) < 0.1) continue; spots.push([ARENA.x + Math.cos(a) * (ARENA.r + 1.6), ARENA.z + Math.sin(a) * (ARENA.r + 1.6), 0.95 + r() * 0.5, r() * 6.28]); }
    for (const s of spots) (r() < 0.28 ? bare : spots.leafy ||= []).push(s); const inst = (geo, mat, list) => { const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), K = new THREE.Color(); list.forEach(([x, z, s, a], i) => { Q.setFromEuler(E.set(0, a, 0)); M.compose(new THREE.Vector3(x, 0, z), Q, new THREE.Vector3(s, s * 1.08, s)); m.setMatrixAt(i, M); m.setColorAt(i, K.setHSL(0.68 + (i * 0.37 % 1) * 0.12, 0.3, 0.72 + (i * 0.61 % 1) * 0.25)); }); m.frustumCulled = false; this.group.add(m); return m; };
    inst(trunk, lit({ map: tex('bark', 1, 2) }, { sway: true }), spots); inst(crown, lit({ map: tex('leaves', 4, 2) }, { sway: true }), spots.leafy); for (const [x, z, s] of spots) game.collision.circle(x, z, 0.55 * s);
    // Eyes sit on the side of the trunk that faces the path. They are drawn flat, so the pupil is always on you.
    const M = (n) => new THREE.SpriteMaterial({ map: tex(n), transparent: true, alphaTest: 0.3 }); this.lids = { open: M('eyeOpen'), half: M('eyeHalf'), shut: M('eyeShut') }; this.eyes = []; const all = [...MAIN, ...SPURS];
    for (const [x, z, s] of spots) { const d = Math.min(distTo(x, z, all), Math.abs(Math.hypot(x - ARENA.x, z - ARENA.z) - ARENA.r + 1)); if (d > 9 || r() < 0.42 || this.eyes.length > 150) continue; const near = all.reduce((b, [a, c]) => { const k = Math.max(0, Math.min(1, ((x - a[0]) * (c[0] - a[0]) + (z - a[1]) * (c[1] - a[1])) / ((c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2))), px = a[0] + (c[0] - a[0]) * k, pz = a[1] + (c[1] - a[1]) * k, q = Math.hypot(px - x, pz - z); return q < b.q ? { q, px, pz } : b; }, { q: 1e9 }); const n = 1 + (r() < 0.35 ? 1 : 0); for (let i = 0; i < n; i++) { const e = new THREE.Sprite(this.lids.open); e.scale.setScalar(0.65 + r() * 0.6); e.position.set(x + (near.px - x) / near.q * 0.75 * s, 1.5 + r() * 1.1 + i * 1.25, z + (near.pz - z) / near.q * 0.75 * s); this.group.add(e); this.eyes.push({ e, t: r() * 6, shy: r() < 0.3 }); } }
  }
  shrooms(r) {
    const list = []; for (const [a, b] of [...MAIN, ...SPURS]) for (let i = 0; i < 7; i++) { const k = r(), s = r() < 0.5 ? -1 : 1, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); list.push([a[0] + dx * k - dz / l * s * (2.6 + r()), a[1] + dz * k + dx / l * s * (2.6 + r())]); } for (let i = 0; i < 26; i++) { const a = r() * 6.28; list.push([ARENA.x + Math.cos(a) * 18, ARENA.z + Math.sin(a) * 18]); }
    const geo = weld([put(tube(0.05, 0.08, 0.35, 5), 0, 0.17, 0), put(new THREE.ConeGeometry(0.24, 0.22, 6), 0, 0.42, 0)]), m = new THREE.InstancedMesh(geo, lit({ color: 0x8fe0e8, emissive: 0x2f7f9a }), list.length), M = new THREE.Matrix4(); list.forEach(([x, z], i) => { const s = 0.7 + r() * 1.2; m.setMatrixAt(i, M.makeScale(s, s, s).setPosition(x, 0, z)); if (i % 3 === 0) { const g = glow(0x4fc8e0, 1.8 * s, 0.35); g.position.set(x, 0.4 * s, z); this.group.add(g); } }); m.frustumCulled = false; this.group.add(m);
  }
  light(l) {
    const { game } = this; if (this.solved) return; if (LANTERNS[this.next].id !== l.id) { this.next = 0; this.lanterns.forEach((x) => { x.lit = false; }); this.startle = 2.5; game.audio.play('giggle'); game.shake(0.3); game.hud.toast(this.read ? 'The lanterns go out. The trees are laughing. Moon, star, eye.' : 'The lanterns go out. The trees are laughing. There must be an order.'); game.refreshObjective(); return; }
    l.lit = true; this.next++; [0, 2, 4].forEach((k) => game.audio.chime(this.next * 2 + k, 0.13)); game.fx.burst(l.center, l.color, 40, 6, { size: 0.24, g: 1 }); game.shake(0.2); if (this.next === 3) { this.solved = true; game.audio.play('gate'); game.shake(0.8); game.hud.toast('Somewhere north, thorns are letting go.'); } game.refreshObjective(); game.save();
  }
  contains(p) { return p.z < -49 && p.z > -182; }
  mood(p) {
    const w = smooth(-38, -62, p.z); if (!w) return null; if (this.cleansed) return { w, fog: 0x2b2d74, near: 12, far: 82, sky: 0xa6a4ff, ground: 0x3a3a78, dread: 0 }; const deep = smooth(-126, -142, p.z);
    return { w, fog: deep > 0.5 ? 0x3a1650 : 0x1f2456, near: lerp(4, 10, deep), far: lerp(44, 62, deep), sky: deep > 0.5 ? 0xe09af8 : 0xa0b8ff, ground: 0x54408c, dread: 1 };
  }
  objective() {
    if (this.cleansed) return this.thanked ? null : 'Orrin is on his doorstep. Speak with him.'; const p = this.game.player.pos; if (this.game.boss) return 'Shut the Sleepless Eye'; if (this.solved) return 'Go north, through the broken thorns'; if (p.z > -49 && !this.next) return 'Black smoke leaves Orrin\'s chimney. Follow it north.';
    if (!this.read && !this.next) return 'Read the standing stone'; return `Light the lanterns: ${LANTERNS.map((l, i) => (i < this.next ? `(${l.id})` : l.id)).join(', ')}`;
  }
  calm(instant) { this.solved = true; this.open = 1; this.lanterns.forEach((l) => { l.lit = true; }); this.packs.forEach((p) => { p.up = true; }); if (instant) this.boss.g.visible = false; }
  state() { return { ...super.state(), solved: this.solved }; }
  restore(s) { super.restore(s); if (s?.solved && !this.cleansed) { this.solved = true; this.next = 3; this.open = 1; this.lanterns.forEach((l) => { l.lit = true; }); } }
  respawn() { this.boss.reset(); return this.solved ? new THREE.Vector3(0.5, 0, -124) : new THREE.Vector3(0, 0, -51); }

  update(dt) {
    this.t += dt; const { game } = this, p = game.player?.pos, C = game.camera.position; for (const l of this.lanterns) l.update(dt); this.boss.update(dt); this.startle = Math.max(0, (this.startle || 0) - dt);
    const shutGate = !this.solved || game.boss; this.open = lerp(this.open, shutGate ? 0 : 1, damp(shutGate ? 5 : 1.1, dt)); this.thorns.position.y = -this.open * 9; this.thorns.visible = this.open < 0.97; this.block.on = this.open < 0.55; this.marks.forEach((m, i) => { m.material.color.setHex(i < this.next || this.solved ? LANTERNS[i].color : 0x4a3a70); m.visible = this.open < 0.4; }); this.gateEye.material.map = tex(this.cleansed || !this.solved ? 'eyeShut' : 'eyeOpen');
    for (const k of this.eyes) { const e = k.e, d = Math.hypot(e.position.x - C.x, e.position.z - C.z); e.visible = d < 70; if (!e.visible) continue; if (this.cleansed) { e.material = this.lids.shut; continue; } const b = (this.t + k.t) % 4.6; e.material = this.startle ? this.lids.open : k.shy && d < 7 ? this.lids.shut : b < 0.09 || (b > 0.2 && b < 0.28) ? this.lids.half : b < 0.2 ? this.lids.shut : this.lids.open; }
    if (Math.random() < dt * 7 && C.z < -40) game.fx.light.emit({ x: C.x + rand(-16, 16), y: rand(0.3, 4), z: C.z + rand(-16, 16), vx: rand(-0.4, 0.4), vy: rand(0, 0.4), vz: rand(-0.4, 0.4), size: 0.09, life: 3, color: this.cleansed ? 0xffe08a : 0x9a7cff });
    if (!p || game.mode !== 'play' || this.cleansed) return;
    for (const k of this.packs) if (!k.up && Math.hypot(k.x - p.x, k.z - p.z) < 25) { k.up = true; for (const [n, x, z] of k.who) game.addEnemy(new BESTIARY[n](game, k.x + x, k.z + z)); }
    if (this.solved && !this.boss.alive && this.boss.mode !== 'fallen' && p.z < -140) { this.boss.start(); game.refreshObjective(); }
  }
}
