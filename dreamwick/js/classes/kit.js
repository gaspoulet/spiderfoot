import * as THREE from 'three';

/**
 * What a class must provide. The player calls update(dt) every frame after moving and draws `view` in front of the camera.
 * abilities: [{ id, key, name, state: () => ({ cool: 0..1, poor: bool }) }] feeds the on-screen buttons.
 */
export class Kit {
  constructor(game, player) { this.game = game; this.player = player; this.view = new THREE.Group(); this.abilities = []; }
  update() {}
  /** The living target closest to the crosshair within a cone, or null. Touch and controller players get a wider cone. */
  aimed(cone, range = 45) {
    const { game } = this, cam = game.camera, f = this.player.forward(), d = new THREE.Vector3(); let best = null, score = cone * (game.input.loose ? 2.2 : 1);
    for (const h of game.hittables) {
      if (!h.alive || h.passive) continue; d.subVectors(h.center, cam.position); const l = d.length(); if (l > range) continue;
      const a = Math.max(0, f.angleTo(d) - Math.atan2(h.r * 0.6, l)); if (a < score) { score = a; best = h; }
    }
    return best;
  }
}
