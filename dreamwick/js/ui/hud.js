const $ = (id) => document.getElementById(id);
const padName = { fire: 'RT', lance: 'Hold RT', wave: 'LT', dash: 'B' };
const touchName = { fire: 'Tap', lance: 'Hold', wave: 'Wave', dash: 'Dash' };

/** All on-screen text and meters. Plain DOM, so it stays sharp above the chunky picture. */
export class Hud {
  constructor(game) {
    this.game = game; this.root = $('hud'); this.lines = null; this.last = {};
    this.talk = $('dialogue'); this.talk.addEventListener('pointerdown', (e) => { e.preventDefault(); this.advance(); });
    this.timers = {};
  }
  show(on) { this.root.classList.toggle('hidden', !on); $('touch').classList.toggle('hidden', !on || !this.game.input.touch); }
  set(key, el, prop, v) { if (this.last[key] === v) return; this.last[key] = v; if (prop === 'text') el.textContent = v; else el.style[prop] = v; }
  flashClass(el, c, ms) { el.classList.add(c); clearTimeout(this.timers[el.id]); this.timers[el.id] = setTimeout(() => el.classList.remove(c), ms); }
  hitmark() { this.flashClass($('cross'), 'hit', 90); }
  toast(t) { $('toast').textContent = t; this.flashClass($('toast'), 'on', 3400); }
  card(h, p) { const c = $('titlecard'); c.children[0].textContent = h; c.children[1].textContent = p; this.flashClass(c, 'on', 3600); }
  hurt(n) { this.hurting = Math.min(1, (this.hurting || 0) + 0.45 + n / 60); }
  charge(c) { const v = `${Math.round(c * 100)} 100`; this.set('ring', $('chargeRing'), 'strokeDasharray', v); $('cross').classList.toggle('full', c >= 1); }
  objective(t) { this.set('obj', $('objective'), 'text', t || ''); }

  buildAbilities(player) {
    const root = $('abilities'); root.replaceChildren(); this.slots = player.abilities.map((a) => {
      const d = document.createElement('div'); d.className = 'abl'; const k = document.createElement('small'), i = document.createElement('i'); k.textContent = this.game.input.touch ? touchName[a.id] : this.game.input.pad ? padName[a.id] : a.key; d.append(k, a.name, i); root.append(d); return { a, d, i };
    });
    document.querySelector('[data-act=dash]').classList.toggle('hidden', !player.powers.has('moonstep'));
  }
  update(dt) {
    const { game } = this, p = game.player; if (!p) return;
    this.set('hp', $('hpFill'), 'transform', `scaleX(${(p.hp / p.maxHp).toFixed(3)})`); this.set('mp', $('mpFill'), 'transform', `scaleX(${(p.mana / p.maxMana).toFixed(3)})`);
    for (const { a, d, i } of this.slots) { const s = a.state(); i.style.transform = `scaleY(${s.cool.toFixed(2)})`; d.classList.toggle('poor', !!s.poor); }
    this.hurting = Math.max(0, (this.hurting || 0) - dt * 1.7); this.set('hurt', $('hurt'), 'opacity', Math.min(1, this.hurting + (p.hp < 30 ? 0.35 : 0)).toFixed(2));
    const b = game.boss; $('boss').classList.toggle('hidden', !b); if (b) { this.set('bn', $('bossName'), 'text', b.name); this.set('bh', $('bossFill'), 'transform', `scaleX(${Math.max(0, b.hp / 1000).toFixed(3)})`); }
    const t = game.mode === 'play' ? game.near : null, lost = game.mode === 'play' && !game.input.loose && !game.input.locked && !game.input.dragLook, text = lost ? 'Click the view to look around' : t ? t.label : ''; const el = $('prompt');
    const seen = text && text + game.input.pad; if (this.last.prompt !== seen) { this.last.prompt = seen; el.classList.toggle('hidden', !text || (game.input.touch && !lost)); el.replaceChildren(); if (t && !lost) { const k = document.createElement('kbd'); k.textContent = game.input.pad ? 'X  ' : 'E  '; el.append(k); } el.append(text); const u = document.querySelector('[data-act=use]'); u.classList.toggle('hidden', !t); u.textContent = t ? t.label.split(' ')[0] : 'Use'; }
    if (this.lines) this.type(dt);
  }

  /** lines: [[speaker, text], ...]. The world waits while someone is speaking. */
  say(lines, done) { this.lines = lines; this.done = done; this.i = -1; this.game.setMode('talk'); this.talk.classList.remove('hidden'); this.advance(true); }
  advance(first) {
    if (!this.lines) return; if (!first && this.n < this.text.length) { this.n = this.text.length; this.talk.children[1].textContent = this.text; return; }
    this.i++; if (this.i >= this.lines.length) { const d = this.done; this.lines = null; this.talk.classList.add('hidden'); this.game.input.clear(); this.game.setMode('play'); d?.(); return; }
    const [who, text] = this.lines[this.i]; this.text = text; this.n = 0; this.talk.children[0].textContent = who; this.talk.children[1].textContent = ''; this.talk.children[2].textContent = this.game.input.touch ? 'Tap to go on' : this.game.input.pad ? 'A to go on' : 'E or click to go on';
  }
  type(dt) { if (this.n >= this.text.length) return; const was = Math.floor(this.n); this.n = Math.min(this.text.length, this.n + dt * 52); const now = Math.floor(this.n); if (now === was) return; this.talk.children[1].textContent = this.text.slice(0, now); if (now % 3 === 0) this.game.audio.play('talk'); }
  hush() { this.lines = null; this.talk.classList.add('hidden'); }
}
