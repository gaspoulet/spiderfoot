import { Game } from './game.js';
import { CLASSES } from './classes/index.js';

const $ = (id) => document.getElementById(id);
let game;
try { game = new Game($('game')); } catch (e) { console.error(e); $('begin').textContent = 'Cannot start'; $('keys').textContent = `Dreamwick needs WebGL, and this browser would not provide it. (${e.message})`; throw e; }
window.dreamwick = game; // handy in the console: dreamwick.player, dreamwick.districts

let chosen = 'mage';
const cards = Object.entries(CLASSES).map(([id, c]) => {
  const b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('span'); b.className = 'cls'; b.setAttribute('role', 'radio'); n.textContent = c.name; t.textContent = c.blurb; b.append(n, t); b.disabled = !c.Kit; b.setAttribute('aria-checked', id === chosen);
  b.addEventListener('click', () => { chosen = id; cards.forEach((x) => x.setAttribute('aria-checked', x === b)); }); $('classes').append(b); return b;
});
const keys = () => { $('keys').textContent = game.input.touch ? 'Best in landscape, with sound on.' : game.input.pad ? 'Left stick to walk, right stick to look, A to jump, X to use. RT for bolts, hold for a lance, LT for a wave. Start to pause.' : 'WASD to walk, mouse to look, Space to jump, E to use. Click for bolts, hold for a lance, Q or right click for a wave. Esc to pause.'; };
keys(); game.onDevice = keys;

const title = $('title'), pause = $('pause'), cont = $('continue');
function refresh() { const s = game.savedGame(), ok = !!(s && CLASSES[s.cls]?.Kit); cont.classList.toggle('hidden', !ok); $('begin').textContent = ok ? 'New night' : 'Begin the watch'; $('begin').disabled = false; }
async function begin(save) {
  title.classList.add('hidden'); document.activeElement?.blur(); game.start(save ? save.cls : chosen, save);
  if (game.input.touch) { try { await document.documentElement.requestFullscreen?.(); await screen.orientation?.lock?.('landscape'); } catch { /* optional comfort, not every phone allows it */ } }
}
$('begin').addEventListener('click', () => begin(null)); cont.addEventListener('click', () => begin(game.savedGame()));
game.onPause = (on) => pause.classList.toggle('hidden', !on);
$('resume').addEventListener('click', () => { document.activeElement?.blur(); game.resume(); });
$('quit').addEventListener('click', () => { pause.classList.add('hidden'); game.quit(); title.classList.remove('hidden'); refresh(); });

const o = game.options, bind = (id, key, num) => { const el = $(id), box = el.type === 'checkbox'; if (box) el.checked = o[key]; else el.value = o[key]; el.addEventListener('input', () => { o[key] = box ? el.checked : num ? +el.value : el.value; game.applyOptions(); }); };
bind('sens', 'sens', true); bind('vol', 'vol', true); bind('res', 'res', true); bind('motion', 'calm');

// Menus from a controller: d-pad or stick moves the focus, A presses, B or Start leaves the pause screen.
game.input.onMenu = (b) => {
  const root = game.paused ? pause : title; if (root.classList.contains('hidden')) return;
  if (game.paused && (b === 1 || b === 9)) { game.resume(); return; }
  const items = [...root.querySelectorAll('button, input, select')].filter((e) => !e.disabled && e.offsetParent), i = items.indexOf(document.activeElement), el = items[i];
  if (b === 12 || b === 13) items[i < 0 ? 0 : (i + (b === 13 ? 1 : -1) + items.length) % items.length]?.focus();
  else if (b === 14 || b === 15) {
    const d = b === 15 ? 1 : -1;
    if (el?.type === 'range') { if (d > 0) el.stepUp(); else el.stepDown(); el.dispatchEvent(new Event('input')); }
    else if (el?.tagName === 'SELECT') { el.selectedIndex = Math.max(0, Math.min(el.length - 1, el.selectedIndex + d)); el.dispatchEvent(new Event('input')); }
    else items[(i + d + items.length) % items.length]?.focus();
  } else if (b === 0) (el || $(cont.classList.contains('hidden') ? 'begin' : 'continue')).click();
  else if (b === 9 && !game.paused) $('begin').click();
};

// Only the Steam build has a window to manage.
if (window.desktop) {
  $('exit').classList.remove('hidden'); $('exit').addEventListener('click', () => window.desktop.quit());
  $('fullRow').classList.remove('hidden'); window.desktop.onFullscreen((v) => { $('full').checked = v; }); $('full').addEventListener('input', () => window.desktop.setFullscreen($('full').checked));
}
refresh();
