import * as THREE from 'three';
import { lit, flat } from '../core/psx.js';
import { tex } from '../core/textures.js';

const mats = new Map();
/** Shared lit material for a texture. */
export function stuff(name, rx = 1, ry = 1, extra = {}) {
  const k = `${name}${rx},${ry}${JSON.stringify(extra)}`;
  if (!mats.has(k)) mats.set(k, lit({ map: tex(name, rx, ry), ...extra }));
  return mats.get(k);
}
export function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent?.add(m); return m;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const tube = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n, 1);

export function glow(color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); return s;
}
export function billboard(name, color, size, opts = {}) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(name), color, transparent: true, alphaTest: 0.1, ...opts }));
  s.scale.setScalar(size); return s;
}

function roofGeo(w, d, h, o) {
  const x = w / 2 + o, z = d / 2 + o, pos = [], uv = [], s = Math.hypot(z, h) / 2.2, u = w / 2.2;
  const quad = (a, b, c, e) => { pos.push(...a, ...b, ...c, ...a, ...c, ...e); uv.push(0, 0, u, 0, u, s, 0, 0, u, s, 0, s); };
  quad([-x, 0, z], [x, 0, z], [x, h, 0], [-x, h, 0]); quad([x, 0, -z], [-x, 0, -z], [-x, h, 0], [x, h, 0]);
  const X = x - o * 0.8;
  pos.push(X, 0, z - o, X, 0, -z + o, X, h, 0, -X, 0, -z + o, -X, 0, z - o, -X, h, 0); uv.push(0, 0, 1, 0, 0.5, 0.5, 0, 0, 1, 0, 0.5, 0.5);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}

/** A crooked cottage. Front faces +z. Returns the parts the cleansing sequence needs. */
export function buildHouse({ w = 7, d = 6, h = 4.2, roof = 4, lean = 0.05, tint = 0xffffff }) {
  const group = new THREE.Group(), shear = new THREE.Matrix4().set(1, lean, 0, 0, 0, 1, 0, 0, 0, lean * 0.5, 1, 0, 0, 0, 0, 1);
  const put = (geo, mat, x, y, z) => { geo.translate(x, y, z); geo.applyMatrix4(shear); return mesh(geo, mat, 0, 0, 0, group); };
  put(box(w + 0.3, 0.7, d + 0.3), stuff('stone', 3, 0.5), 0, 0.35, 0);
  put(box(w, h, d), lit({ map: tex('plaster', 2, 1), color: tint }), 0, h / 2, 0);
  put(roofGeo(w, d, roof, 0.7), stuff('roof', 1, 1, { side: THREE.DoubleSide }), 0, h, 0);
  const cx = w * 0.27, top = h + roof + 1.1;
  put(box(1.2, roof + 1.6, 1.2), stuff('stone', 1, 2), cx, top - roof / 2 - 0.8, -d * 0.12);
  put(box(1.5, 0.35, 1.5), stuff('stone'), cx, top, -d * 0.12);
  put(new THREE.PlaneGeometry(1.4, 2.5), stuff('door'), -w * 0.2, 1.3, d / 2 + 0.04);
  put(box(2, 0.25, 1), stuff('stone'), -w * 0.2, 0.12, d / 2 + 0.6);
  const pane = flat({ map: tex('window'), color: 0xffa347 });
  const win = (x, y, z, ry, s = 1.3) => { const g = new THREE.PlaneGeometry(s, s); g.rotateY(ry); put(g, pane, x, y, z); };
  win(w * 0.22, 2, d / 2 + 0.05, 0, 1.5);
  win(w / 2 + 0.05, 2.1, 0, Math.PI / 2); win(-w / 2 - 0.05, 2.1, 0, -Math.PI / 2);
  // A sagging dormer with one lit pane, like a half-open eye.
  put(box(1.9, 1.7, 1.6), stuff('plaster'), -w * 0.18, h + 1, d * 0.3);
  const dr = roofGeo(1.6, 1.9, 1.1, 0.25); dr.rotateY(Math.PI / 2); put(dr, stuff('roof', 1, 1, { side: THREE.DoubleSide }), -w * 0.18, h + 1.85, d * 0.3);
  win(-w * 0.18, h + 1.05, d * 0.3 + 0.85, 0, 1.1);
  const halo = glow(0xff9238, 5, 0.45); halo.position.set(w * 0.22, 2, d / 2 + 0.5); group.add(halo);
  const chimney = new THREE.Vector3(cx, top + 0.2, -d * 0.12).applyMatrix4(shear);
  return { group, pane, halo, chimney, w, d };
}

export function buildLamp() {
  const g = new THREE.Group(), iron = lit({ color: 0x4a3f70 });
  mesh(tube(0.09, 0.16, 3.6, 5), iron, 0, 1.8, 0, g); mesh(box(0.9, 0.1, 0.1), iron, 0.35, 3.5, 0, g);
  mesh(box(0.42, 0.55, 0.42), flat({ color: 0xffc062 }), 0.7, 3.1, 0, g); mesh(new THREE.ConeGeometry(0.42, 0.35, 4), iron, 0.7, 3.5, 0, g);
  const s = glow(0xff9a3c, 3.4, 0.7); s.position.set(0.7, 3.1, 0); g.add(s);
  return g;
}

export function buildWell() {
  const g = new THREE.Group(), st = stuff('stone', 6, 1);
  mesh(new THREE.CylinderGeometry(1.7, 1.8, 1.1, 10, 1, true), lit({ map: tex('stone', 5, 1), side: THREE.DoubleSide }), 0, 0.55, 0, g);
  mesh(new THREE.TorusGeometry(1.72, 0.2, 4, 10), st, 0, 1.1, 0, g).rotation.x = Math.PI / 2;
  const water = mesh(new THREE.CircleGeometry(1.6, 10), flat({ color: 0x6fb7ff }), 0, 0.7, 0, g); water.rotation.x = -Math.PI / 2;
  for (const x of [-1.5, 1.5]) mesh(box(0.2, 3, 0.2), stuff('wood'), x, 1.5, 0, g);
  mesh(roofGeo(3.4, 2, 1.2, 0.3), stuff('roof', 1, 1, { side: THREE.DoubleSide }), 0, 2.9, 0, g);
  const s = glow(0x5aa8ff, 4.5, 0.5); s.position.y = 1.2; g.add(s);
  return g;
}

export function buildTower() {
  const g = new THREE.Group(), st = stuff('stone', 2, 6), wood = stuff('wood');
  const base = box(5.4, 17, 5.4); base.applyMatrix4(new THREE.Matrix4().makeShear(0.035, 0, 0, 0, 0, 0)); mesh(base, st, 0, 8.5, 0, g);
  mesh(box(6.4, 0.6, 6.4), stuff('stone', 3, 1), 0, 17, 0, g);
  for (const x of [-2.4, 2.4]) for (const z of [-2.4, 2.4]) mesh(box(0.6, 4, 0.6), wood, x, 19.2, z, g);
  mesh(new THREE.ConeGeometry(5.4, 6.5, 4), stuff('roof', 6, 3), 0, 24.3, 0, g).rotation.y = Math.PI / 4;
  const bell = mesh(new THREE.CylinderGeometry(0.5, 1.3, 1.7, 7), lit({ color: 0xc09058 }), 0, 19.4, 0, g);
  mesh(new THREE.PlaneGeometry(2, 3.4), stuff('door'), 0, 1.7, 2.76, g);
  const thread = glow(0xb36bff, 5, 0.55); thread.position.set(0, 1.9, 3.1); g.add(thread);
  mesh(new THREE.CircleGeometry(1.3, 8), flat({ color: 0xf3dba0 }), 0, 13, 2.95, g); // a clock without hands
  return { group: g, bell };
}

export function buildSign() {
  const g = new THREE.Group();
  mesh(box(0.18, 2.2, 0.18), stuff('wood'), 0, 1.1, 0, g); const b = mesh(box(1.9, 0.75, 0.14), stuff('wood', 1, 0.5), 0.15, 1.75, 0.1, g); b.rotation.z = 0.07;
  return g;
}

/** Villagers share one pattern: a robe, a round head, a nightcap. */
export function buildVillager({ robe, skin, cap, beard, height = 1 }) {
  const g = new THREE.Group(), R = lit({ color: robe }), S = lit({ color: skin }), C = lit({ color: cap });
  mesh(tube(0.3, 0.55, 1.15, 6), R, 0, 0.6, 0, g);
  const head = new THREE.Group(); head.position.y = 1.42; g.add(head);
  mesh(new THREE.IcosahedronGeometry(0.32, 1), S, 0, 0, 0, head); mesh(box(0.1, 0.1, 0.12), S, 0, -0.03, 0.33, head);
  const ink = flat({ color: 0x1b1030 }); g.userData.eyes = [-0.12, 0.12].map((x) => mesh(box(0.06, 0.09, 0.04), ink, x, 0.05, 0.3, head));
  if (beard) mesh(new THREE.ConeGeometry(0.27, 0.55, 5), lit({ color: beard }), 0, -0.33, 0.12, head).rotation.x = Math.PI;
  const hat = mesh(new THREE.ConeGeometry(0.33, 0.85, 6), C, 0.05, 0.5, -0.05, head); hat.rotation.z = -0.35; mesh(new THREE.IcosahedronGeometry(0.1, 0), lit({ color: 0xffffff }), 0.22, 0.9, -0.05, head);
  for (const s of [-1, 1]) { const a = mesh(box(0.15, 0.62, 0.17), R, s * 0.42, 0.85, 0.05, g); a.rotation.z = s * 0.28; mesh(box(0.13, 0.13, 0.13), S, s * 0.52, 0.5, 0.05, g); }
  g.scale.setScalar(height * 1.12); g.userData.head = head;
  return g;
}

/** Joins simple geometries into one, so a whole tree can be a single instanced draw. */
export function weld(list) {
  const out = { position: [], normal: [], uv: [] };
  for (const g of list) { const n = g.index ? g.toNonIndexed() : g; for (const k in out) for (const v of n.attributes[k].array) out[k].push(v); }
  const g = new THREE.BufferGeometry(); for (const k in out) g.setAttribute(k, new THREE.Float32BufferAttribute(out[k], k === 'uv' ? 2 : 3)); return g;
}
/** A geometry moved, turned and scaled in place. */
export function put(g, x, y, z, rx = 0, ry = 0, rz = 0) {
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
}
