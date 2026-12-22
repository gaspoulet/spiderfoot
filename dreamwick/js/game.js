import * as THREE from 'three';
import { Renderer } from './core/renderer.js';
import { Input } from './core/input.js';
import { Sound } from './core/audio.js';
import { psx } from './core/psx.js';
import { clamp, damp, lerp, rand } from './core/util.js';
import { loadOptions, loadSave, writeOptions, writeSave } from './core/save.js';
import { Collision } from './world/collision.js';
import { Sky } from './world/sky.js';
import { Village } from './world/village.js';
import { Effects } from './fx/particles.js';
import { Player } from './entities/player.js';
import { DISTRICTS } from './districts/index.js';
import { POWERS } from './powers/index.js';
import { Hud } from './ui/hud.js';

const FOV = 72;
const AIR = { fog: 0x3a2478, near: 14, far: 96, sky: 0xa892ff, ground: 0x40286e };

/**
 * Owns the world and the frame. Modes: title, play, talk (dialogue), cine (cutscene), dead.
 * `paused` sits on top of any mode.
 */
export class Game {
  constructor(canvas) {
    this.options = loadOptions(); this.renderer = new Renderer(canvas); this.input = new Input(canvas); this.audio = new Sound(this.options.vol); this.hud = new Hud(this);
    this.mode = 'title'; this.paused = false; this.time = 0; this.fade = 1; this.whiteAmt = 0; this.shakeAmt = 0; this.stop = 0; this.fovKick = 0; this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.08, 900); this.applyOptions(); this.buildWorld();
    addEventListener('resize', () => { this.renderer.resize(); this.lens(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.audio.suspend(); this.pause(); } else if (!this.paused) this.audio.resume(); });
    this.input.onPause = () => this.pause(); this.input.onLockFail = () => { if (this.mode === 'play') this.hud.toast('Mouse capture is blocked here, so the free pointer steers instead.'); };
    this.input.onDevice = () => { if (this.player) this.hud.buildAbilities(this.player); this.onDevice?.(); };
    this.lens(); let last = performance.now(); const loop = (now) => { requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; this.frame(dt); }; requestAnimationFrame(loop);
  }

  buildWorld() {
    const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog(AIR.fog, AIR.near, AIR.far); this.hemi = new THREE.HemisphereLight(AIR.sky, AIR.ground, 2.5); s.add(this.hemi); const m = new THREE.DirectionalLight(0xd6ccff, 1.7); m.position.set(-0.45, 0.75, -0.6); s.add(m, m.target); this.fogC = new THREE.Color(AIR.fog); this.skyC = new THREE.Color(AIR.sky); this.groundC = new THREE.Color(AIR.ground); this.tmpC = new THREE.Color();
    this.collision = new Collision(); this.fx = new Effects(s); this.sky = new Sky(s); this.enemies = []; this.projectiles = []; this.motes = []; this.rings = []; this.props = []; this.hittables = []; this.boss = null; this.player = null; this.near = null; this.cine = null; this.checkpoint = null; this.dread = 0;
    const list = []; this.interactables = { list, add(o) { list.push(o); return o; } };
    this.districts = DISTRICTS.map((D) => new D(this)); this.village = new Village(this, this.districts.map((d) => d.gate)); this.districts.forEach((d) => d.build()); this.inside = null;
  }

  /* ---- starting, stopping, saving ---- */
  start(classId, save) {
    this.audio.start(); if (this.used) { this.teardown(); this.buildWorld(); } this.used = true; this.player = new Player(this, classId); this.districts.forEach((d) => d.restore(save?.districts?.[d.id])); this.hud.buildAbilities(this.player); this.hud.show(true); document.body.classList.toggle('touch', this.input.touch);
    this.input.clear(); this.input.enabled = true; this.input.lock(); this.lens(); this.setMode('play'); this.fade = 1; this.refreshObjective(); this.last = null;
    if (save) this.hud.card('Dreamwick', 'The night resumes'); else {
      this.hud.card('Dreamwick', 'A village, asleep'); this.save(); this.hud.say([['Nyx', 'Midnight. I called the hour, and nobody shouted at me to be quiet.'], ['Nyx', 'Every door shut. Every soul asleep, and none of them will wake. Only me. Only the watch.'], ['Nyx', 'And their bad dreams have got out into the streets.'], ['Nyx', 'Orrin\'s chimney is pouring black. Whatever he is dreaming, it walked north.']],
        () => this.hud.toast(this.input.touch ? 'Left thumb walks, right thumb looks. Tap Bolt, or hold it for a lance.' : this.input.pad ? 'RT for bolts. Hold, then release, for a lance. LT throws a wave.' : 'Click for bolts. Hold, then release, for a lance. Q throws a wave.'));
    }
  }
  teardown() { this.scene.traverse((o) => { o.geometry?.dispose(); }); }
  quit() { this.paused = false; this.input.enabled = false; this.input.unlock(); this.hud.hush(); this.hud.show(false); this.cine = null; document.body.classList.remove('cine', 'touch'); this.teardown(); this.buildWorld(); this.used = false; this.audio.resume(); this.setMode('title'); this.fade = 1; this.lens(); }
  save() { if (this.player) writeSave({ cls: this.player.classId, districts: Object.fromEntries(this.districts.filter((d) => !d.sealed).map((d) => [d.id, d.state()])) }); }
  savedGame() { return loadSave(); }
  setMode(m) { this.mode = m; }
  pause() { if (this.paused || this.mode === 'title') return; this.paused = true; this.input.unlock(); this.input.clear(); this.audio.suspend(); this.onPause?.(true); }
  resume() { this.paused = false; this.audio.resume(); this.input.clear(); this.input.lock(); this.onPause?.(false); }
  applyOptions() { const o = this.options; this.audio.setVolume(o.vol); this.renderer.lines = +o.res; this.renderer.calm = o.calm; this.renderer.resize(); writeOptions(o); this.lens(); }
  lens() { const a = this.renderer.aspect; this.camera.aspect = a; this.camera.fov = FOV; this.camera.updateProjectionMatrix(); if (this.player) { const c = this.player.vmCam; c.aspect = a; c.updateProjectionMatrix(); } }

  /* ---- things the rest of the game asks for ---- */
  shake(n) { this.shakeAmt = Math.min(1, this.shakeAmt + n); }
  hitstop(t) { this.stop = Math.max(this.stop, t); }
  punchFov(n) { if (!this.options.calm) this.fovKick = Math.max(this.fovKick, n); }
  white(n, dur) { this.whiteAmt = this.options.calm ? n * 0.4 : n; this.whiteRate = 1 / dur; }
  addEnemy(e) { this.enemies.push(e); this.hittables.push(e); }
  onHit(h) { if (h.enemy) this.hud.hitmark(); }
  playCine(c) { this.cine = c; this.near = null; this.setMode('cine'); this.hud.charge(0); }
  placePlayer(pos, look) { const p = this.player; p.pos.copy(pos); p.pos.y = 0; p.vel.set(0, 0, 0); p.pitch = 0.02; p.yaw = Math.atan2(-(look.x - pos.x), -(look.z - pos.z)); p.hp = p.maxHp; p.mana = p.maxMana; this.cine = null; this.input.clear(); this.lens(); this.setMode('play'); }
  grantPower(id) {
    const P = POWERS[id]; this.player.grant(id); this.hud.buildAbilities(this.player); this.audio.play('awaken'); this.fx.burst(this.player.pos.clone().setY(1.4), 0xf3e2b0, 50, 5, { size: 0.24, g: 0 }); this.hud.card(P.name, this.input.touch ? P.touchHint : this.input.pad ? P.padHint : P.hint);
    const left = this.districts.filter((d) => !d.cleansed).length; setTimeout(() => { if (this.player && this.mode !== 'title') this.hud.toast(`One dream is quiet. ${left} still walk, behind the mist.`); }, 4300);
  }
  refreshObjective() { this.hud.objective(this.districts.map((d) => d.objective()).find(Boolean) || 'The other sleepers wait behind the mist. Listen at the bell tower.'); }
  die() {
    this.setMode('dead'); this.shake(1); this.hud.toast('You nod off. Something carries you back a little way.'); this.deadT = 0;
  }
  revive() { let to = null; for (const d of this.districts) { const r = d === this.inside ? d.respawn() : null; if (r) to = r; } this.projectiles.forEach((p) => p.end(false)); this.enemies.forEach((e) => { e.awake = false; }); to ||= new THREE.Vector3(0, 0, 9); this.placePlayer(to, to.clone().setZ(to.z - 5)); this.player.safe = 2; this.fade = 1; this.refreshObjective(); }

  /* ---- the frame ---- */
  frame(real) {
    this.input.readPad(real, this.paused || this.mode === 'title'); if (this.paused) { this.draw(); return; }
    this.input.poll(); if (this.stop > 0) { this.stop -= real; real *= 0.08; } const dt = real; this.time += dt; psx.uTime.value = this.time; this.fade = Math.max(0, this.fade - dt * 1.4);
    if (this.mode === 'talk') { if (['use', 'fire', 'jump'].some((a) => this.input.pressed(a))) this.hud.advance(); }
    if (this.mode === 'play') this.play(dt); else if (this.mode === 'title') this.orbit(); else if (this.mode === 'dead') { this.deadT += dt; const c = this.camera; c.position.y = lerp(c.position.y, 0.35, damp(3, dt)); c.rotation.z = lerp(c.rotation.z, 0.7, damp(2, dt)); this.fade = clamp((this.deadT - 0.6) / 1.2, 0, 1); if (this.deadT > 2.3) this.revive(); }
    if (this.mode === 'cine') this.cine.update(dt); else if (this.mode === 'talk') this.player.placeCamera(this.camera);
    this.village.update(dt); for (const d of this.districts) d.update(dt); for (const r of this.rings) { r.sweep?.(); r.update(dt); } this.rings = this.rings.filter((r) => r.alive); this.fx.update(dt); this.air(dt); this.sky.update(dt, this.camera, this.scene.fog.color); this.hud.update(dt); this.audio.update(this.dread, this.boss ? 1 : 0, this.mode === 'cine'); this.input.flush(); this.draw(dt);
  }
  play(dt) {
    this.player.update(dt); this.hittables = [...this.enemies, ...this.props]; if (this.boss) this.hittables.push(this.boss);
    for (const e of this.enemies) if (e.alive) e.update(dt); for (const p of this.projectiles) if (p.alive) p.update(dt); for (const m of this.motes) if (m.alive) m.update(dt); if (this.mode !== 'play') return;
    this.enemies = this.enemies.filter((e) => e.alive); this.projectiles = this.projectiles.filter((e) => e.alive); this.motes = this.motes.filter((e) => e.alive); const p = this.player.pos, f = this.player.forward(); let best = null, score = 1e9;
    for (const i of this.interactables.list) { if (i.off) continue; const dx = i.pos.x - p.x, dz = i.pos.z - p.z, d = Math.hypot(dx, dz); if (d > i.radius || (d > 0.8 && (dx * f.x + dz * f.z) / d < 0.35) || d > score) continue; best = i; score = d; } this.near = best; if (best && this.input.pressed('use')) { this.input.clear(); best.use(); }
    const now = this.districts.find((d) => d.contains(p)) || null; if (now !== this.inside) { this.inside = now; if (now && !this.boss) this.hud.card(now.name, now.cleansed ? 'Sleeping soundly' : now.subtitle); this.refreshObjective(); }
  }
  orbit() { const a = this.time * 0.045 + 0.5, c = this.camera; const wide = clamp((this.renderer.aspect - 1) * 24, 0, 20); c.position.set(Math.sin(a) * 5 - 4, 3.2 + Math.sin(this.time * 0.2) * 0.4, 17); c.lookAt(-19 - wide + Math.sin(a) * 3, 11, -30); }
  /** Blends every district's mood into the village air. */
  air(dt) {
    const at = this.mode === 'play' || this.mode === 'talk' ? this.player.pos : this.camera.position; let near = AIR.near, far = AIR.far, dread = 0; const fog = this.fogC.setHex(AIR.fog), sky = this.skyC.setHex(AIR.sky), gr = this.groundC.setHex(AIR.ground), t = this.tmpC;
    for (const d of this.districts) { const m = d.mood(at); if (!m) continue; fog.lerp(t.setHex(m.fog), m.w); sky.lerp(t.setHex(m.sky), m.w); gr.lerp(t.setHex(m.ground), m.w); near = lerp(near, m.near, m.w); far = lerp(far, m.far, m.w); dread = lerp(dread, m.dread, m.w); }
    if (this.mode === 'cine') { near = 25; far = 170; } const k = this.mode === 'cine' ? damp(9, dt) : damp(1.8, dt), F = this.scene.fog; F.color.lerp(fog, k); F.near = lerp(F.near, near, k); F.far = lerp(F.far, far, k); this.hemi.color.lerp(sky, k); this.hemi.groundColor.lerp(gr, k); this.dread = lerp(this.dread, dread, k); psx.uDream.value = this.dread;
  }
  draw(dt = 0) {
    const c = this.camera, u = this.renderer.post.uniforms, play = this.mode === 'play' || this.mode === 'talk'; this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.9); this.whiteAmt = Math.max(0, this.whiteAmt - dt * (this.whiteRate || 1)); this.fovKick = lerp(this.fovKick, 0, damp(7, dt));
    if (play) { const f = FOV + this.fovKick; if (Math.abs(c.fov - f) > 0.02) { c.fov = f; c.updateProjectionMatrix(); } } const s = this.options.calm ? 0 : this.shakeAmt ** 2, keep = c.rotation.clone(); c.rotation.x += rand(-1, 1) * s * 0.06; c.rotation.y += rand(-1, 1) * s * 0.06; c.rotation.z += rand(-1, 1) * s * 0.04;
    this.fx.view(this.renderer.h, c.fov, this.scene.fog.far); u.uWarp.value = this.options.calm ? 0 : this.dread * 0.5 + (this.mode === 'dead' ? 3 : 0); u.uFade.value = Math.max(clamp(this.fade, 0, 1), this.whiteAmt); u.uFadeColor.value.setHex(this.whiteAmt > this.fade ? 0xfff4dc : 0x07040f); this.renderer.render(this.scene, c, play ? this.player.vm : null, this.player?.vmCam); c.rotation.copy(keep);
  }
}
