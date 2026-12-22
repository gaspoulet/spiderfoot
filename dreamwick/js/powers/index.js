import { rand } from '../core/util.js';

/** Gift from Orrin: a short burst of speed that nothing can touch. */
class Moonstep {
  constructor(game, player) {
    Object.assign(this, { game, player, cool: 0, t: 0 });
    this.abilities = [{ id: 'dash', key: 'Shift', name: 'Moonstep', state: () => ({ cool: this.cool / 1.1 }) }];
  }
  update(dt) {
    const { game, player: p } = this; this.cool = Math.max(0, this.cool - dt);
    if (game.input.pressed('dash') && this.cool <= 0) { this.cool = 1.1; this.t = 0.17; this.dir = p.heading(); p.safe = Math.max(p.safe, 0.36); game.audio.play('dash'); game.punchFov(14); }
    if (this.t > 0) {
      this.t -= dt; p.vel.x = this.dir.x * 27; p.vel.z = this.dir.z * 27; p.vel.y = Math.max(p.vel.y, 0);
      for (let i = 0; i < 5; i++) game.fx.light.emit({ x: p.pos.x + rand(-0.4, 0.4), y: p.pos.y + rand(0.1, 1.7), z: p.pos.z + rand(-0.4, 0.4), size: 0.22, life: 0.5, color: 0xf3e2b0 });
    }
  }
}

/** Powers carried back from cleansed dreams. Any class can hold any of them. */
export const POWERS = {
  moonstep: { name: 'Moonstep', hint: 'Shift, in any direction. Nothing can touch you mid-step.', padHint: 'B, in any direction. Nothing can touch you mid-step.', touchHint: 'Tap Dash. Nothing can touch you mid-step.', Power: Moonstep },
};
