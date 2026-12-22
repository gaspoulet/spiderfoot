import * as THREE from 'three';
import { rng } from './util.js';

const SOFT = new Set(['glow']);
function paint(w, h, draw, soft) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = soft ? THREE.LinearFilter : THREE.NearestFilter;
  t.minFilter = soft ? THREE.LinearFilter : THREE.NearestFilter;
  t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const speck = (g, w, h, cols, n, seed, s = 1) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { g.fillStyle = cols[(r() * cols.length) | 0]; g.fillRect((r() * w) | 0, (r() * h) | 0, s + ((r() * 2) | 0), s); }
};
const fill = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };

// Every texture in the game is drawn here, at 16 to 128 pixels, so there is nothing to download.
const ART = {
  grass: [64, 64, (g, w, h) => { fill(g, w, h, '#3b3a6e'); speck(g, w, h, ['#33325f', '#45477f', '#2d2b56', '#41527f'], 900, 1); speck(g, w, h, ['#5a6a9c'], 40, 9); }],
  dirt: [64, 64, (g, w, h) => { fill(g, w, h, '#584a78'); speck(g, w, h, ['#4c3f69', '#655788', '#443860', '#6f618f'], 800, 2); }],
  cobble: [64, 64, (g, w, h) => {
    fill(g, w, h, '#332c55'); const r = rng(3);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) {
      const l = 82 + r() * 30, X = x * 8 + (y % 2) * 4;
      g.fillStyle = `rgb(${l},${l * 0.92},${l * 1.5})`; g.fillRect(X + 1, y * 8 + 1, 6, 6);
      g.fillStyle = 'rgba(255,240,255,.13)'; g.fillRect(X + 1, y * 8 + 1, 6, 1);
      g.fillStyle = 'rgba(10,0,40,.25)'; g.fillRect(X + 1, y * 8 + 6, 6, 1);
    }
  }],
  plaster: [64, 64, (g, w, h) => {
    fill(g, w, h, '#a493c4'); speck(g, w, h, ['#998ab9', '#ad9ccc', '#9080b0'], 500, 4, 2);
    g.fillStyle = '#4b3354'; g.fillRect(0, 0, 64, 5); g.fillRect(0, 59, 64, 5); g.fillRect(0, 0, 4, 64); g.fillRect(60, 0, 4, 64); g.fillRect(0, 32, 64, 3);
    g.strokeStyle = '#4b3354'; g.lineWidth = 4; g.beginPath(); g.moveTo(4, 59); g.lineTo(20, 35); g.moveTo(60, 59); g.lineTo(44, 35); g.stroke();
  }],
  roof: [32, 32, (g, w, h) => {
    fill(g, w, h, '#4a2f6b'); const r = rng(5);
    for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) {
      const X = x * 8 + (y % 2) * 4, l = r() * 24;
      g.fillStyle = `rgb(${88 + l},${52 + l * 0.7},${128 + l})`; g.fillRect(X, y * 8, 7, 7);
      g.fillStyle = '#2f1d4a'; g.fillRect(X, y * 8 + 7, 8, 1);
    }
  }],
  stone: [32, 32, (g, w, h) => {
    fill(g, w, h, '#3b3560'); const r = rng(6);
    for (let y = 0; y < 4; y++) for (let x = -1; x < 2; x++) {
      const l = 92 + r() * 26; g.fillStyle = `rgb(${l},${l * 0.93},${l * 1.4})`; g.fillRect(x * 16 + (y % 2) * 8 + 1, y * 8 + 1, 15, 7);
    }
    speck(g, w, h, ['#6d6596', '#8079a8'], 60, 7);
  }],
  wood: [32, 32, (g, w, h) => {
    fill(g, w, h, '#6a4a68'); speck(g, w, h, ['#5e4060', '#785672'], 90, 8, 1);
    g.fillStyle = '#3a2542'; for (let x = 0; x < 32; x += 8) g.fillRect(x, 0, 1, 32);
  }],
  bark: [32, 32, (g, w, h) => {
    fill(g, w, h, '#54406c'); const r = rng(10);
    for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? '#3f2f55' : '#6a5484'; g.fillRect((r() * 32) | 0, (r() * 32) | 0, 1, 4 + r() * 12); }
  }],
  leaves: [32, 32, (g, w, h) => { fill(g, w, h, '#2f4a6b'); speck(g, w, h, ['#263c5c', '#3b5c7d', '#223354', '#4a7590'], 260, 11, 2); }],
  door: [16, 32, (g, w, h) => {
    fill(g, w, h, '#6b3d4c'); g.fillStyle = '#43233a'; for (let x = 0; x < 16; x += 4) g.fillRect(x, 0, 1, 32);
    g.fillRect(0, 0, 16, 1); g.fillStyle = '#2a1c3a'; g.fillRect(0, 6, 16, 2); g.fillRect(0, 23, 16, 2); g.fillStyle = '#ffce7a'; g.fillRect(12, 16, 2, 2);
  }],
  // Drawn in greys so a material colour can turn it from sick violet to lamplight.
  window: [16, 16, (g, w, h) => {
    fill(g, w, h, '#fff'); g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, 16, 5); g.fillStyle = '#20122e';
    g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16); g.fillRect(7, 0, 2, 16); g.fillRect(0, 7, 16, 2);
  }],
  glow: [64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff'); r.addColorStop(0.18, 'rgba(255,255,255,.75)'); r.addColorStop(0.5, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  }],
  mist: [64, 64, (g, w, h) => {
    const r = rng(12);
    for (let i = 0; i < 46; i++) for (const ox of [0, 64]) for (const oy of [0, 64]) {
      if (!ox && !oy) { const s = 6 + r() * 12; ART._m = [s + r() * 64, s + r() * 64, s]; }
      const [x, y, s] = ART._m, q = g.createRadialGradient(x - ox, y - oy, 0, x - ox, y - oy, s);
      q.addColorStop(0, 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    }
  }],
  moon: [128, 128, (g) => {
    const q = g.createRadialGradient(52, 46, 8, 64, 64, 62);
    q.addColorStop(0, '#fff6d6'); q.addColorStop(0.65, '#f0dba4'); q.addColorStop(1, '#c79a86');
    g.fillStyle = q; g.beginPath(); g.arc(64, 64, 61, 0, 7); g.fill();
    g.fillStyle = 'rgba(180,130,120,.35)';
    for (const [x, y, r] of [[28, 38, 7], [98, 34, 9], [104, 70, 5], [22, 72, 4], [74, 18, 5], [50, 108, 6]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.strokeStyle = '#4b2350'; g.lineCap = 'round'; g.lineWidth = 5;
    for (const x of [43, 85]) { g.beginPath(); g.arc(x, 56, 10, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); }
    g.fillStyle = 'rgba(226,120,120,.45)'; for (const x of [32, 96]) { g.beginPath(); g.ellipse(x, 70, 8, 5, 0, 0, 7); g.fill(); }
    // The grin: a crescent, with teeth big enough to survive 240 lines.
    const grin = () => { g.beginPath(); g.moveTo(24, 70); g.quadraticCurveTo(64, 134, 104, 70); g.quadraticCurveTo(64, 92, 24, 70); };
    grin(); g.fillStyle = '#4b2350'; g.fill(); g.save(); grin(); g.clip();
    g.fillStyle = '#fff3cf'; for (let k = -3; k <= 3; k++) g.fillRect(64 + k * 10 - 4, 70, 8, 23 - Math.abs(k) * 1.5);
    g.restore(); grin(); g.strokeStyle = '#4b2350'; g.lineWidth = 3; g.stroke();
  }],
  eyeOpen: [32, 32, (g) => eye(g, 9)], eyeHalf: [32, 32, (g) => eye(g, 4)],
  eyeShut: [32, 32, (g) => { g.strokeStyle = '#8f7cc0'; g.lineWidth = 2; g.beginPath(); g.arc(16, 9, 12, 0.6, 2.54); g.stroke(); for (const x of [8, 16, 24]) { g.fillStyle = '#8f7cc0'; g.fillRect(x - 1, x === 16 ? 21 : 19, 2, 4); } }],
  // Wrapped round a sphere, pupil on +z. "iris" is a hot ring, "scl" the white.
  orb: [128, 64, (g, w, h) => {
    fill(g, w, h, '#d9c6dc'); const r = rng(14);
    g.lineWidth = 1;
    for (let i = 0; i < 30; i++) {
      const a = r() * 6.28; let x = 32 + Math.cos(a) * 16, y = 32 + Math.sin(a) * 16; g.strokeStyle = r() < 0.5 ? '#b04a80' : '#9c5a9c'; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += Math.cos(a) * 7 + (r() - 0.5) * 9; y += Math.sin(a) * 6 + (r() - 0.5) * 7; g.lineTo(x, y); } g.stroke();
    }
    for (const [rad, c] of [[17, '#4a1d5e'], [15, '#e0662f'], [11, '#ffb43f'], [8, '#4a1030'], [6.5, '#0d0616']]) { g.fillStyle = c; g.beginPath(); g.arc(32, 32, rad, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.fillRect(27, 26, 4, 4);
  }],
  sigilMoon: [32, 32, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 12, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(21, 12, 10, 0, 7); g.fill(); }],
  sigilStar: [32, 32, (g) => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 5.5 : 14; g.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r); } g.fill(); }],
  sigilEye: [32, 32, (g) => { g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(3, 16); g.quadraticCurveTo(16, 2, 29, 16); g.quadraticCurveTo(16, 30, 3, 16); g.stroke(); g.beginPath(); g.arc(16, 16, 4.5, 0, 7); g.fill(); }],
  zed: [16, 16, (g) => { g.fillStyle = '#fff'; g.fillRect(3, 2, 10, 2); g.fillRect(3, 12, 10, 2); for (let i = 0; i < 8; i++) g.fillRect(10 - i, 4 + i, 3, 1); }],
};
function eye(g, open) {
  const almond = () => { g.beginPath(); g.moveTo(2, 16); g.quadraticCurveTo(16, 16 - open * 2, 30, 16); g.quadraticCurveTo(16, 16 + open * 2, 2, 16); };
  almond(); g.fillStyle = '#efe0b8'; g.fill(); g.save(); almond(); g.clip();
  g.fillStyle = '#d9622f'; g.beginPath(); g.arc(16, 16, 6, 0, 7); g.fill(); g.fillStyle = '#140818'; g.beginPath(); g.ellipse(16, 16, 2, 5, 0, 0, 7); g.fill(); g.restore();
  almond(); g.strokeStyle = '#1b1030'; g.lineWidth = 2; g.stroke();
}

const cache = new Map();
/** Named texture, optionally tiled. Tiled copies share the same picture on the graphics card. */
export function tex(name, rx = 1, ry = 1) {
  const key = `${name}|${rx}|${ry}`;
  if (!cache.has(key)) {
    if (rx === 1 && ry === 1) { const [w, h, d] = ART[name]; cache.set(key, paint(w, h, d, SOFT.has(name))); }
    else { const t = tex(name).clone(); t.repeat.set(rx, ry); t.needsUpdate = true; cache.set(key, t); }
  }
  return cache.get(key);
}
