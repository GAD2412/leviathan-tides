import { commissions } from './sim/contracts.js';
// DOM overlay: reads game state, writes text and button state. It never changes the simulation.
import { BAITS, REGIONS, SPECIES, UPGRADES, tideAt, tideRising } from './sim/data.js';
import { baitUnlocked, catalogue, regionUnlocked } from './sim/ledger.js';
import { contextHint } from './sim/game.js';
import { drawFish, fishLen } from './render/fish.js';

const $ = (id) => document.getElementById(id);
const el = {
  app: $('app'), region: $('region-name'), tide: $('tide-text'), day: $('day-num'), count: $('catch-count'), value: $('day-value'),
  ribbon: $('ribbon'), result: $('result'), rr: $('result-rarity'), rn: $('result-name'), rw: $('result-weight'), resultFish: $('result-fish'), rt: $('result-tally'), rnote: $('result-note'),
  log: $('log-panel'), openLog: $('open-log'), logList: $('log-list'), logValue: $('log-value'), logPurse: $('log-purse'), logDay: $('log-day-num'),
  cat: $('catalogue'), catCount: $('cat-count'), up: $('upgrades'), waters: $('waters'), baits: [...document.querySelectorAll('#baits button')],
};
const thumbs = new Map();
let shown = '';

export function bindUi(actions) {
  el.baits.forEach((b) => b.addEventListener('click', () => actions.bait(b.dataset.bait)));
  el.openLog.addEventListener('click', () => actions.toggleLog(true));
  $('close-log').addEventListener('click', () => actions.toggleLog(false));
  $('end-day').addEventListener('click', actions.endDay);
  $('new-game').addEventListener('click', actions.newGame);
}

export const logOpen = () => !el.log.hidden;

export function setLog(g, open) {
  el.log.hidden = !open;
  el.openLog.setAttribute('aria-expanded', String(open));
  if (open) renderLog(g, null);
}

function thumb(sp) {
  if (thumbs.has(sp.id)) return thumbs.get(sp.id);
  const c = document.createElement('canvas');
  c.width = 220; c.height = 124;
  const ctx = c.getContext('2d');
  const len = fishLen(sp, (sp.kg[0] + sp.kg[1]) / 2);
  const k = Math.min(190 / len, 1);
  ctx.translate(110, 62);
  ctx.scale(k, k);
  drawFish(ctx, sp, { x: 0, y: 0, len, dir: 1, pitch: 0, ph: 1.2, amp: 0.45, bend: 0, mouth: 0, alpha: 1, hooked: false, light: 1 });
  const url = c.toDataURL('image/png');
  thumbs.set(sp.id, url);
  return url;
}

function renderLog(g, actions) {
  const p = g.progress;
  el.logDay.textContent = g.day;
  el.logList.innerHTML = '';
  g.log.catches.forEach((c) => {
    const sp = SPECIES.find((s) => s.id === c.id);
    const li = document.createElement('li');
    li.innerHTML = `${sp.name} ${c.kg.toFixed(1)} kg<span>${c.value}</span>`;
    el.logList.appendChild(li);
  });
  if (!g.log.catches.length) el.logList.innerHTML = '<li style="list-style:none;opacity:.6">Nothing landed yet.</li>';
  el.logValue.textContent = g.log.value;
  el.logPurse.textContent = p.coins;
  const board = $('commissions');
  board.replaceChildren();
  for (const c of commissions(p)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.claim = c.id;
    b.disabled = c.paid || c.progress < c.target;
    b.innerHTML = `<b>${c.name}</b> <strong>${c.paid ? 'Paid' : c.progress === c.target ? 'Claim +' + c.reward : c.progress + '/' + c.target}</strong><small>${c.detail}</small>`;
    board.appendChild(b);
  }
  const cat = catalogue(p);
  el.catCount.textContent = `${cat.filter((c) => c.found).length}/${cat.length}`;
  el.cat.innerHTML = '';
  for (const { sp, found } of cat) {
    const d = document.createElement('div');
    d.className = 'card' + (found ? '' : ' unknown') + (sp.legend ? ' legend' : '');
    d.dataset.species = sp.id;
    d.innerHTML = found
      ? `<img alt="${sp.name}" width="110" height="62" src="${thumb(sp)}"><b>${sp.name}</b><small>${sp.rarity} &middot; best <em>${found.best.toFixed(1)} kg</em></small><small>${found.count} caught &middot; ${found.value}</small>`
      : `<img alt="" width="110" height="62" src="${thumb(sp)}" style="filter:brightness(0) opacity(.35)"><b>Unknown</b><small class="hint">${sp.hint}</small>`;
    el.cat.appendChild(d);
  }
  el.up.innerHTML = '';
  for (const u of Object.values(UPGRADES)) {
    const b = document.createElement('button');
    const own = !!p.upgrades[u.id];
    b.type = 'button'; b.id = 'buy-' + u.id; b.dataset.upgrade = u.id;
    b.className = own ? 'owned' : '';
    b.disabled = own || p.coins < u.cost;
    b.innerHTML = `${u.name} <b>${own ? 'owned' : u.cost}</b><small>${u.tip}</small>`;
    el.up.appendChild(b);
  }
  el.waters.innerHTML = '';
  for (const r of Object.values(REGIONS)) {
    const b = document.createElement('button');
    const ok = regionUnlocked(p, r.id);
    b.type = 'button'; b.id = 'go-' + r.id; b.dataset.region = r.id;
    b.className = r.id === g.regionId ? 'here' : '';
    b.disabled = !ok || r.id === g.regionId || g.phase !== 'ready';
    b.innerHTML = `${r.name}<small>${ok ? r.blurb : `Discover ${r.unlockAt} species to sail here (${Object.keys(p.discovered).length}/${r.unlockAt}).`}</small>`;
    el.waters.appendChild(b);
  }
}

export function wireLog(actions) {
  $('commissions').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) actions.claim(b.dataset.claim); });
  el.up.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) actions.buy(b.dataset.upgrade); });
  el.waters.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) actions.travel(b.dataset.region); });
}

export function refreshLog(g) { if (!el.log.hidden) renderLog(g); }

export function syncUi(g) {
  const p = g.progress;
  el.region.textContent = g.region.name;
  const tide = tideAt(g.region, g.t);
  const tideName = tide > .66 ? 'high' : tide < .34 ? 'low' : 'mid';
  el.tide.textContent = g.regionId === 'abyss' ? `${tideRising(g.region, g.t) ? 'Flood' : 'Ebb'} · Tide ${tideName}` : `Tide ${tideName}`;
  el.day.textContent = g.day;
  el.count.textContent = g.log.catches.length;
  el.value.textContent = g.log.value;
  el.baits.forEach((b) => {
    const id = b.dataset.bait;
    b.classList.toggle('on', g.bait === id);
    b.disabled = !baitUnlocked(p, id);
    b.title = baitUnlocked(p, id) ? BAITS[id].tip : `Discover ${BAITS[id].unlockAt} species to unlock.`;
    b.setAttribute('aria-pressed', String(g.bait === id));
  });
  const hint = g.noteT > 0 && g.note ? g.note : g.regionId === 'abyss' && g.phase === 'ready'
    ? 'Ebb brings the Monarch out. Cast Scent Pearl over the vent shelf, then let it sink.'
    : contextHint(g);
  if (hint !== el.ribbon.textContent) el.ribbon.textContent = hint;
  syncFightReadouts(g);
  el.app.dataset.state = g.phase;
  el.app.dataset.region = g.regionId;
  const r = g.result;
  const key = r ? r.kind + (r.entry?.number ?? '') + g.log.catches.length + r.species : '';
  if (key !== shown) {
    shown = key;
    if (!r) el.result.hidden = true;
    else {
      el.result.hidden = false;
      el.result.className = r.kind === 'lost' ? 'lost' : r.entry.rarity === 'Legendary' ? 'legend' : '';
      el.resultFish.hidden = r.kind === 'lost';
      if (r.kind === 'lost') {
        const sp = SPECIES.find((s) => s.id === r.species);
        el.rr.textContent = r.reason === 'break' ? 'Line snapped' : r.reason === 'slack' ? 'Hook spat' : 'Line spooled';
        el.rn.textContent = `${sp.name} escaped`;
        el.rw.textContent = '';
        el.rt.textContent = r.text;
        el.rnote.textContent = '';
      } else {
        const e = r.entry;
        const species = SPECIES.find(sp => sp.id === e.id);
        const art = el.resultFish.getContext('2d');
        art.clearRect(0, 0, el.resultFish.width, el.resultFish.height);
        const halo = art.createRadialGradient(220, 53, 8, 220, 53, 170);
        halo.addColorStop(0, e.rarity === 'Legendary' ? '#d2a86e61' : '#68baba50');
        halo.addColorStop(1, '#254b5400');
        art.fillStyle = halo;
        art.fillRect(0, 0, 440, 108);
        drawFish(art, species, { x: 305, y: species.legend ? 68 : 53, face: 1, len: species.legend ? 146 : 122, pitch: -.06, amp: .4, ph: .4, bend: 0, mouth: 0 });
        el.rr.textContent = e.rarity;
        el.rn.textContent = e.name;
        el.rw.textContent = `${e.kg.toFixed(1)} kg  ·  +${e.value}`;
        el.rt.textContent = `Catch #${e.number} today  ·  day's value ${e.dayValue}`;
        const bits = [];
        if (e.isNew) bits.push('New catalogue entry');
        else if (e.record) bits.push('Personal best');
        if (e.unlocked?.length) bits.push(`Unlocked: ${e.unlocked.join(', ')}`);
        el.rnote.textContent = bits.join('  ·  ');
      }
    }
  }
}

const tensionWord = (r, slack) => (slack > 0.2 ? 'slack, line going loose' : r > 0.88 ? 'critical, line near breaking' : r > 0.65 ? 'high' : r < 0.18 ? 'low' : 'safe');
const BEHAVIOUR = { run: 'running sideways', turn: 'turning toward the boat', dive: 'diving', leap: 'leaping', surge: 'riding a tide surge', rest: 'tiring', fresh: 'fighting' };

// Authoritative fight state mirrored into DOM meters and a short behaviour phrase for assistive tech.
function syncFightReadouts(g) {
  const f = g.fight;
  const t = document.getElementById('tension'), s = document.getElementById('stamina'), n = document.getElementById('phase-note');
  const pausedEl = document.getElementById('pause-note');
  pausedEl.hidden = el.app.dataset.paused !== 'true';
  t.hidden = s.hidden = !f;
  if (!f) { n.textContent = g.phase === 'bite' ? 'Bite. Strike now.' : ''; return; }
  const pct = Math.round(Math.max(0, Math.min(1, f.r)) * 100);
  t.setAttribute('aria-valuenow', String(pct));
  t.setAttribute('aria-valuetext', `Line tension ${pct} percent, ${tensionWord(f.r, f.slack)}`);
  const sp = Math.round(Math.max(0, Math.min(1, f.stamina / f.max)) * 100);
  s.setAttribute('aria-valuenow', String(sp));
  s.setAttribute('aria-valuetext', `${f.sp.name} stamina ${sp} percent`);
  const verb = f.air ? BEHAVIOUR.leap : BEHAVIOUR[f.act.kind] ?? BEHAVIOUR.fresh;
  const text = `${f.sp.name}, ${f.fish.kg.toFixed(1)} kilograms, ${verb}`;
  if (n.textContent !== text) n.textContent = text;
}
