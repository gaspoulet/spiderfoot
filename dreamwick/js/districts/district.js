import * as THREE from 'three';
import { VILLAGERS } from '../data/villagers.js';
import { Cleansing } from '../fx/cleansing.js';

/**
 * One villager's nightmare, laid over part of the map. Subclasses set the fields below and fill in the hooks.
 *   id, villager      who is dreaming (a key of VILLAGERS, and the id of their house)
 *   name, subtitle    title card on entry
 *   gate              compass angle of the gap in the hedge
 *   power             POWERS key granted by the villager after waking
 *   build()           scenery, colliders, interactables, enemies
 *   update(dt)        every frame
 *   contains(p)       is this point inside?
 *   mood(p)           { w: 0..1, fog, near, far, sky, ground, dread } blended into the village air
 *   objective()       what to do next, or null when this district has nothing to ask
 *   calm(instant)     make the place peaceful, once cleansed
 *   respawn()         where a fallen player wakes, and reset any fight
 */
export class District {
  constructor(game) { this.game = game; this.group = new THREE.Group(); game.scene.add(this.group); this.cleansed = false; this.thanked = false; }
  get house() { return this.game.village.houses[this.villager]; }
  build() {}
  update() {}
  contains() { return false; }
  mood() { return null; }
  objective() { return null; }
  calm() {}
  respawn() { return null; }

  /** Call when the boss falls or the puzzle is solved. Plays the signature, then hands over to the villager. */
  cleanse(from, husk) {
    const { game } = this; if (this.cleansed) return; this.cleansed = true; game.enemies.forEach((e) => e.alive && e.die(true)); game.projectiles.forEach((p) => p.end(true));
    game.playCine(new Cleansing(game, { from, house: this.house, husk, onBloom: () => this.calm(false), onDone: () => {
      this.welcome(); const h = this.house, d = new THREE.Vector3().subVectors(h.front, h.group.position).setY(0).normalize(); game.placePlayer(h.front.clone().addScaledVector(d, 2.7), h.front); game.checkpoint = null; game.save(); game.refreshObjective(); } }));
  }
  /** The villager steps outside and can be spoken to. */
  welcome() {
    const { game } = this, v = VILLAGERS[this.villager], n = this.house.stepOut();
    game.interactables.add({ pos: n.position, radius: 3.4, label: `Talk to ${v.name}`, use: () => game.hud.say(this.thanked ? v.after : v.wake, () => { if (this.thanked) return; this.thanked = true; if (this.power) game.grantPower(this.power); game.save(); game.refreshObjective(); }) });
  }
  /** What goes in the save file. */
  state() { return { cleansed: this.cleansed, thanked: this.thanked }; }
  restore(state) { if (!state?.cleansed) return; this.cleansed = true; this.thanked = !!state.thanked; this.house.wake(true); this.calm(true); this.welcome(); if (this.thanked && this.power) this.game.player.grant(this.power); }
}
