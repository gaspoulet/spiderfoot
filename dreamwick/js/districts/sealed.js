import * as THREE from 'three';
import { tex } from '../core/textures.js';
import { VILLAGERS } from '../data/villagers.js';
import { at, RING } from '../world/village.js';
import { buildSign, glow, mesh, stuff, box } from '../world/builders.js';
import { District } from './district.js';

/** A district that is on the map but not built yet: its gate, its colour, and a wall of dream mist. */
export const sealed = (def) => class extends District {
  id = def.id; villager = def.villager; name = def.name; gate = def.gate; sealed = true;
  build() {
    const { game, group } = this, [x, z] = at(def.gate, RING - 1), a = Math.atan2(-x, -z); group.position.set(x, 0, z); group.rotation.y = a; group.updateMatrixWorld(true);
    for (const s of [-1, 1]) { const p = mesh(box(1.1, 6.4, 1.1), stuff('stone', 1, 4), s * 4.6, 3.2, 0, group); p.rotation.z = s * 0.07; } mesh(box(11, 0.8, 1.2), stuff('stone', 6, 1), 0, 6.4, 0, group).rotation.z = 0.05;
    this.sheets = [0, 1, 2].map((i) => { const t = tex('mist', 2, 1.5).clone(); t.needsUpdate = true; return mesh(new THREE.PlaneGeometry(8.6, 6.4), new THREE.MeshBasicMaterial({ map: t, color: def.color, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }), 0, 3.1, -i * 0.5, group); });
    mesh(new THREE.PlaneGeometry(9, 6.6), new THREE.MeshBasicMaterial({ color: def.deep }), 0, 3.1, -1.6, group); const g = glow(def.color, 11, 0.4); g.position.set(0, 3, 0.6); group.add(g); game.collision.box(x, z, 5.4, 0.9, a);
    const sign = buildSign(); sign.position.set(-6.6, 0, 2.6); group.add(sign); const v = VILLAGERS[def.villager];
    game.interactables.add({ pos: group.localToWorld(new THREE.Vector3(0, 1, 1.5)), radius: 4.6, label: 'Touch the mist', use: () => game.hud.say([['Sign', `${def.name}. Here walks the dream of ${v.name} ${v.trade}.`], ['Nyx', def.glimpse], ['Nyx', 'It pushes my hand away. Not tonight. This one opens on a later night.']]) }); this.t = 0;
  }
  update(dt) { this.t += dt; this.sheets.forEach((s, i) => { s.material.map.offset.set(this.t * 0.03 * (i + 1) * (i % 2 ? -1 : 1), -this.t * 0.05 * (i + 1)); }); }
};
