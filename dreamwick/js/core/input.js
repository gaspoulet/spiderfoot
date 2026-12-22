import { clamp } from './util.js';

const KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'jump', KeyE: 'use', KeyQ: 'wave', ShiftLeft: 'dash', ShiftRight: 'dash', Enter: 'use',
};

// Standard controller layout: A jump, B dash, X use, Y or either left trigger wave, RT fire, Start pause.
const PAD = { 0: 'jump', 1: 'dash', 2: 'use', 3: 'wave', 4: 'wave', 5: 'fire', 6: 'wave', 7: 'fire' };
const dead = (x, y) => { const l = Math.hypot(x, y); if (l < 0.18) return [0, 0]; const k = Math.min(1, (l - 0.18) / 0.78) / l; return [x * k, y * k]; };

/** Keyboard, mouse, touch and controller, reduced to one set of actions: held(a), pressed(a), released(a), move and look. */
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.on = new Set(); this.down = new Set(); this.up = new Set();
    this.move = { x: 0, y: 0 }; this.stick = { x: 0, y: 0 }; this.look = { x: 0, y: 0 };
    this.touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
    this.enabled = false;
    this.pad = false; this.padOn = new Set(); this.padStick = { x: 0, y: 0 }; this.onMenu = () => {}; this.onDevice = () => {};
    this.onPause = () => {};
    this.onLockFail = () => {};

    addEventListener('keydown', (e) => {
      this.usePad(false);
      if (!this.enabled) return;
      if (e.code === 'KeyP' || e.code === 'Escape') { this.onPause(); return; }
      const a = KEYS[e.code];
      if (!a) return;
      e.preventDefault();
      if (!e.repeat) this.press(a);
    });
    addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) this.release(a); });
    addEventListener('blur', () => this.clear());
    addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('mousedown', (e) => {
      this.usePad(false);
      if (!this.enabled || this.touch) return;
      // First click only takes the pointer back, unless the browser has refused pointer lock.
      if (!this.locked && !this.dragLook) { this.lock(); return; }
      this.press(e.button === 2 ? 'wave' : 'fire');
      this.dragging = true;
    });
    addEventListener('mouseup', (e) => { this.release(e.button === 2 ? 'wave' : 'fire'); this.dragging = false; });
    addEventListener('mousemove', (e) => {
      if (!this.enabled || !(this.locked || this.dragLook)) return;
      this.look.x += clamp(e.movementX, -250, 250); this.look.y += clamp(e.movementY, -250, 250);
    });
    document.addEventListener('pointerlockchange', () => {
      const had = this.hadLock; this.hadLock = this.locked;
      if (had && !this.locked && this.enabled) this.onPause();
    });
    document.addEventListener('pointerlockerror', () => this.lockFailed());
    this.bindTouch();
  }

  /** Thumbs need more forgiving aim than a mouse. */
  get loose() { return this.touch || this.pad; }
  get locked() { return document.pointerLockElement === this.canvas; }
  lock() {
    if (this.touch || this.locked) return;
    try { this.canvas.requestPointerLock()?.catch?.(() => this.lockFailed()); } catch { this.lockFailed(); }
  }
  /** Some embedded frames forbid pointer lock: fall back to steering with the free mouse. */
  lockFailed() {
    if (this.dragLook) return;
    // A refusal right after Escape is only the browser's cooldown. Two in a row means it is really forbidden.
    this.fails = (this.fails || 0) + 1;
    if (this.fails > 1 || !this.hadLock) { this.dragLook = !this.everLocked; if (this.dragLook) this.onLockFail(); }
  }
  unlock() { if (this.locked) { this.hadLock = false; document.exitPointerLock(); } }

  press(a) { if (!this.on.has(a)) this.down.add(a); this.on.add(a); }
  release(a) { if (this.on.delete(a)) this.up.add(a); }
  held(a) { return this.on.has(a); }
  pressed(a) { return this.down.has(a); }
  released(a) { return this.up.has(a); }
  clear() { this.on.clear(); this.down.clear(); this.up.clear(); this.stick.x = this.stick.y = this.look.x = this.look.y = 0; }

  usePad(on) { if (this.pad !== on) { this.pad = on; this.onDevice(); } }
  /** Reads the controller. Runs even while paused, so menus work from the couch. */
  readPad(dt, menu) {
    const g = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected && p.mapping === 'standard'); if (!g) { this.padStick.x = this.padStick.y = 0; return; }
    const now = new Set(); g.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.4) now.add(i); });
    const [mx, my] = dead(g.axes[0], g.axes[1]), [lx, ly] = dead(g.axes[2], g.axes[3]); if (now.size || mx || my || lx || ly) this.usePad(true);
    if (menu) { if (my < -0.5) now.add(12); if (my > 0.5) now.add(13); if (mx < -0.5) now.add(14); if (mx > 0.5) now.add(15); }
    const fresh = [...now].filter((i) => !this.padOn.has(i)), gone = [...this.padOn].filter((i) => !now.has(i)); this.padOn = now;
    this.padStick.x = menu ? 0 : mx; this.padStick.y = menu ? 0 : -my;
    if (menu) { fresh.forEach((i) => this.onMenu(i)); return; }
    if (fresh.includes(9)) { this.onPause(); return; }
    fresh.forEach((i) => PAD[i] && this.press(PAD[i])); gone.forEach((i) => PAD[i] && this.release(PAD[i]));
    // Squared response: small tilts aim, full tilts turn.
    this.look.x += lx * Math.abs(lx) * 1500 * dt; this.look.y += ly * Math.abs(ly) * 950 * dt;
  }
  /** Called once a frame before game logic. */
  poll() {
    if (this.locked) this.everLocked = true;
    let x = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0) + this.stick.x + this.padStick.x;
    let y = (this.held('up') ? 1 : 0) - (this.held('down') ? 1 : 0) + this.stick.y + this.padStick.y;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    this.move.x = x; this.move.y = y;
  }
  /** Called once a frame after game logic. */
  flush() { this.down.clear(); this.up.clear(); this.look.x = this.look.y = 0; }

  bindTouch() {
    const zone = document.getElementById('joyzone'), joy = document.getElementById('joy'), knob = joy.firstElementChild;
    let id = null, cx = 0, cy = 0;
    const setStick = (e) => {
      let dx = (e.clientX - cx) / 52, dy = (e.clientY - cy) / 52;
      const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      this.stick.x = dx; this.stick.y = -dy;
      knob.style.transform = `translate(${dx * 42}px,${dy * 42}px)`;
    };
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      id = e.pointerId; zone.setPointerCapture(id);
      const z = zone.getBoundingClientRect();
      cx = e.clientX; cy = e.clientY;
      joy.style.left = `${cx - z.left - 60}px`; joy.style.bottom = `${z.bottom - cy - 60}px`;
      setStick(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) setStick(e); });
    const endStick = (e) => {
      if (e.pointerId !== id) return;
      id = null; this.stick.x = this.stick.y = 0; knob.style.transform = ''; joy.style.left = joy.style.bottom = '';
    };
    zone.addEventListener('pointerup', endStick); zone.addEventListener('pointercancel', endStick);

    // The look area and the fire button both steer, so a held charge can still be aimed.
    const steer = (el) => {
      const last = new Map();
      el.addEventListener('pointerdown', (e) => { last.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); });
      el.addEventListener('pointermove', (e) => {
        const p = last.get(e.pointerId); if (!p) return;
        this.look.x += (e.clientX - p[0]) * 2.4; this.look.y += (e.clientY - p[1]) * 2.4;
        last.set(e.pointerId, [e.clientX, e.clientY]);
      });
      const end = (e) => last.delete(e.pointerId);
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    };
    steer(document.getElementById('look'));
    for (const b of document.querySelectorAll('#touch button')) {
      const a = b.dataset.act;
      if (a === 'fire') steer(b);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (a === 'pause') { this.onPause(); return; }
        b.classList.add('held'); this.press(a);
      });
      const end = () => { b.classList.remove('held'); this.release(a); };
      b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
    }
  }
}
