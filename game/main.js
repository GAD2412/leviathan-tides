import { claimCommission } from './sim/contracts.js';
// Entry point: real keyboard/mouse input -> fixed-step simulation -> canvas + DOM. Saves progress locally.
import { createGame, step, STEP, selectBait, travel, endDay, purchase, recall } from './sim/game.js';
import { SAVE_KEY, freshProgress } from './sim/ledger.js';
import { makeView, stepView, render } from './render/view.js';
import { makeFx, consume, stepFx } from './render/fx.js';
import { tipScreen, W, H } from './render/space.js';
import { makeAudio } from './audio.js';
import { bindUi, wireLog, syncUi, setLog, refreshLog, logOpen } from './ui.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const app = document.getElementById('app');

function load() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}
function save(g) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ progress: g.progress, log: g.log })); } catch { /* storage unavailable */ }
}
const seedOf = () => (Date.now() >>> 0) % 100000 + 1;

let saved = load();
if (saved && !saved.progress?.discovered) saved = null;
let g = createGame({ seed: seedOf(), saved });
const view = makeView();
const fx = makeFx();
const audio = makeAudio();

const keys = new Set();
const mouse = { x: 0, y: 0, down: false, inside: false, moved: false };
let strikeQueued = false;
let paused = false;
const setPaused = (v) => { paused = v; keys.clear(); mouse.down = false; app.dataset.paused = String(v); };

const actions = {
  bait: (id) => { selectBait(g, id); },
  toggleLog: (open) => { setLog(g, open); },
  endDay: () => { if (endDay(g)) { save(g); refreshLog(g); } },
  newGame: () => {
    localStorage.removeItem(SAVE_KEY);
    g = createGame({ seed: seedOf(), saved: null });
    setLog(g, false);
  },
  buy: (id) => { if (purchase(g, id)) { save(g); refreshLog(g); } },
  claim: (id) => { if (claimCommission(g.progress, id)) { save(g); refreshLog(g); } },
  travel: (id) => { if (travel(g, id)) { save(g); setLog(g, false); } },
};
bindUi(actions);
wireLog(actions);

function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  app.style.transform = `scale(${s}) translate(-50%, -50%)`;
  app.style.left = '50%'; app.style.top = '50%';
  app.style.transformOrigin = '0 0';
  app.dataset.scale = s.toFixed(3);
}
addEventListener('resize', fit);
fit();

function toCanvas(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}
canvas.addEventListener('mousemove', (e) => { const p = toCanvas(e); mouse.x = p.x; mouse.y = p.y; mouse.moved = true; });
canvas.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || paused) return;
  audio.unlock();
  const p = toCanvas(e); mouse.x = p.x; mouse.y = p.y; mouse.down = true; mouse.moved = true;
  if (g.phase === 'bite' || g.phase === 'fishing') strikeQueued = true;
});
addEventListener('mouseup', () => { mouse.down = false; });
addEventListener('keydown', (e) => {
  audio.unlock();
  const k = e.key.toLowerCase();
  if (e.target.tagName === 'BUTTON' && (k === ' ' || k === 'enter')) return;
  if (k === 'escape') { actions.toggleLog(false); return; }
  if (logOpen()) { if (k === 'l') actions.toggleLog(false); return; }
  if (k === 'l') { actions.toggleLog(true); return; }
  if (k === 'm') { audio.toggle(); return; }
  if (k === 'p') { setPaused(!paused); return; }
  if (paused) return;
  if (k === 'r') { recall(g); return; }
  if (['1', '2', '3', '4'].includes(k)) { selectBait(g, ['krill', 'spoon', 'jig', 'pearl'][+k - 1]); return; }
  if (k === ' ' || k === 'a' || k === 'd' || k === 'w' || k === 's' || k.startsWith('arrow')) e.preventDefault();
  if (!e.repeat && k === ' ' && (g.phase === 'bite' || g.phase === 'fishing')) strikeQueued = true;
  keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => { keys.clear(); mouse.down = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
document.getElementById('pause-note').addEventListener('click', () => setPaused(false));

function readInput() {
  const hold = keys.has(' ') || mouse.down;
  const lean = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  const inp = { aimTo: null, aimDelta: 0, charge: false, reel: false, strike: false, lean };
  if (g.phase === 'ready' || g.phase === 'charge') {
    inp.charge = hold && !logOpen();
    const tip = tipScreen();
    if (mouse.moved && !keys.has('w') && !keys.has('s') && !keys.has('arrowup') && !keys.has('arrowdown')) {
      // aim angle from rod tip toward the cursor, measured above the horizontal
      inp.aimTo = Math.atan2(tip.y - mouse.y, Math.max(20, mouse.x - tip.x));
    }
    const up = keys.has('w') || keys.has('arrowup'), dn = keys.has('s') || keys.has('arrowdown');
    if (up || dn) { inp.aimDelta = (up ? 1 : 0) - (dn ? 1 : 0); mouse.moved = false; }
  } else {
    inp.reel = hold;
    inp.strike = strikeQueued;
    if (g.phase === 'result') inp.charge = hold;
  }
  strikeQueued = false;
  return inp;
}

let last = performance.now(), acc = 0, saveT = 0, lastCaught = g.progress.totalCaught;
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  if (paused || logOpen()) acc = 0; // a real pause: the simulation clock stands still
  while (acc >= STEP) {
    const inp = readInput();
    step(g, inp);
    if (g.events.length) {
      consume(fx, g, g.events);
      audio.play(g.events);
      g.events.length = 0;
    }
    stepView(view, g, inp, STEP);
    stepFx(fx, g, STEP);
    acc -= STEP;
  }
  if (g.progress.totalCaught !== lastCaught) {
    lastCaught = g.progress.totalCaught;
    save(g);
    refreshLog(g);
  }
  audio.tension(g.fight?.r ?? 0, !!g.fight);
  render(ctx, g, view, fx);
  syncUi(g);
  saveT += 1;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
