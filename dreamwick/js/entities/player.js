import * as THREE from 'three';
import { clamp, damp, lerp, rand } from '../core/util.js';
import { CLASSES } from '../classes/index.js';
import { POWERS } from '../powers/index.js';

const RUN = 6.4, JUMP = 7.2, GRAVITY = 20, EYE = 1.62;

export class Player {
  constructor(game, classId) {
    this.game = game; this.pos = new THREE.Vector3(0, 0, 9); this.vel = new THREE.Vector3(); this.yaw = 0; this.pitch = 0.06; this.radius = 0.45;
    this.maxHp = this.hp = 100; this.maxMana = this.mana = 100; this.safe = 0; this.calm = 9; this.bob = 0; this.kick = 0; this.lean = 0; this.grounded = true; this.powers = new Map();
    this.vm = new THREE.Scene(); this.vmCam = new THREE.PerspectiveCamera(55, 1, 0.05, 10); this.vm.add(new THREE.AmbientLight(0x9a86d8, 2.2)); const l = new THREE.DirectionalLight(0xffe2b0, 1.6); l.position.set(-1, 2, 1); this.vm.add(l);
    this.kit = new CLASSES[classId].Kit(game, this); this.classId = classId; this.vm.add(this.kit.view);
  }
  grant(id) { if (!this.powers.has(id)) this.powers.set(id, new POWERS[id].Power(this.game, this)); }
  get abilities() { return [...this.kit.abilities, ...[...this.powers.values()].flatMap((p) => p.abilities)]; }
  spend(n) { if (this.mana < n) { this.game.audio.play('empty'); return false; } this.mana -= n; return true; }
  forward(out = new THREE.Vector3()) { return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  /** Movement direction in the world, or straight ahead when standing still. */
  heading() {
    const { x, y } = this.game.input.move, s = Math.sin(this.yaw), c = Math.cos(this.yaw); const v = new THREE.Vector3(c * x - s * y, 0, -s * x - c * y);
    return v.lengthSq() > 0.02 ? v.normalize() : v.set(-s, 0, -c);
  }
  update(dt) {
    const { game } = this, inp = game.input, sens = 0.0022 * game.options.sens;
    this.yaw -= inp.look.x * sens; this.pitch = clamp(this.pitch - inp.look.y * sens, -1.45, 1.45);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), { x, y } = inp.move, k = damp(this.grounded ? 13 : 4, dt);
    this.vel.x = lerp(this.vel.x, (c * x - s * y) * RUN, k); this.vel.z = lerp(this.vel.z, (-s * x - c * y) * RUN, k);
    if (inp.pressed('jump') && this.grounded) { this.vel.y = JUMP; this.grounded = false; }
    this.vel.y -= GRAVITY * dt;
    for (const p of this.powers.values()) p.update(dt);
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y <= 0) { if (!this.grounded && this.vel.y < -4) this.kick = -0.05; this.pos.y = 0; this.vel.y = 0; this.grounded = true; }
    game.collision.resolve(this.pos, this.radius);
    this.safe = Math.max(0, this.safe - dt); this.calm += dt;
    this.mana = Math.min(this.maxMana, this.mana + dt * 13); if (this.calm > 6) this.hp = Math.min(this.maxHp, this.hp + dt * 5);
    const speed = Math.hypot(this.vel.x, this.vel.z), step = this.bob; if (this.grounded) this.bob += speed * dt * 1.35;
    if (Math.floor(step / Math.PI) !== Math.floor(this.bob / Math.PI) && speed > 2) game.audio.play('step');
    this.kick = lerp(this.kick, 0, damp(10, dt)); this.lean = lerp(this.lean, -x * 0.018, damp(8, dt));
    this.sway = this.sway || { x: 0, y: 0 }; this.sway.x = lerp(this.sway.x, clamp(inp.look.x * 0.0016, -0.09, 0.09), damp(9, dt)); this.sway.y = lerp(this.sway.y, clamp(inp.look.y * 0.0016, -0.09, 0.09), damp(9, dt));
    this.placeCamera(game.camera); this.kit.update(dt);
    const v = this.kit.view, a = game.options.calm ? 0.3 : 1; v.position.set(-this.sway.x + Math.sin(this.bob) * 0.018 * a, this.sway.y - Math.abs(Math.cos(this.bob)) * 0.022 * a - this.vel.y * 0.004, 0);
  }
  placeCamera(cam) {
    const a = this.game.options.calm ? 0 : 1;
    cam.position.set(this.pos.x, this.pos.y + EYE + Math.abs(Math.cos(this.bob)) * 0.055 * a, this.pos.z); cam.rotation.set(this.pitch + this.kick, this.yaw, this.lean * a, 'YXZ'); cam.updateMatrixWorld();
  }
  hurt(n, from) {
    const { game } = this; if (this.safe > 0 || this.hp <= 0 || game.mode !== 'play') return;
    this.hp = Math.max(0, this.hp - n); this.safe = 0.45; this.calm = 0; game.audio.play('hurt'); game.shake(0.5); game.hud.hurt(n);
    if (from) { const d = new THREE.Vector3(this.pos.x - from.x, 0, this.pos.z - from.z).normalize(); this.vel.x += d.x * 7; this.vel.z += d.z * 7; }
    if (this.hp <= 0) game.die();
  }
  heal(hp, mana) { this.hp = Math.min(this.maxHp, this.hp + hp); this.mana = Math.min(this.maxMana, this.mana + mana); this.game.fx.burst({ x: this.pos.x, y: 0.8, z: this.pos.z }, 0xffe08a, 6, rand(1, 2), { g: -2 }); }
}
