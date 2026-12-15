// Game state, inventory helpers, crafting/building timers and saving.
import { ITEMS, HAND } from './data/items.js';
import { RECIPES } from './data/recipes.js';
import { BUILDINGS } from './data/buildings.js';
import { EVENT_ZONES, MAPS } from './data/maps.js';

const SAVE_KEY = 'scrapstead-save-v1';
export const BAG_SLOTS = 24;
export const RUSH_SECONDS_PER_COG = 20;

export function newState() {
  const inv = new Array(BAG_SLOTS).fill(null);
  return {
    v: 1, hp: 100, maxHp: 100, cogs: 10, hunger: 100, thirst: 100, xp: 0, level: 1, events: [], eventN: 0,
    horde: { on: false, every: 6 * 3600, next: 0, wave: 0 }, map: 'home', pos: null,
    inv, buildings: [], jobs: [], bags: [], nextId: 1, cut: {}, equip: { head: null, body: null, feet: null, ranged: null },
    stats: { kills: 0, gathered: 0, crafted: 0 }, seenIntro: false, created: Date.now(),
  };
}

export let S = load() || newState();
export function setState(s) { S = s; }

// ---------- inventory ----------
export function addItem(id, n = 1, store = S.inv) {
  if (id === 'cogs') { S.cogs += n; return 0; }
  const def = ITEMS[id]; if (!def) { console.warn('unknown item', id); return 0; }
  if (def.durability) {
    while (n > 0) { const i = store.indexOf(null); if (i < 0) break; store[i] = { id, n: 1, d: def.durability }; n--; }
    return n;
  }
  for (const s of store) if (s && s.id === id && s.n < def.stack && n > 0) { const k = Math.min(n, def.stack - s.n); s.n += k; n -= k; }
  while (n > 0) { const i = store.indexOf(null); if (i < 0) break; const k = Math.min(n, def.stack); store[i] = { id, n: k }; n -= k; }
  return n; // leftover that did not fit
}
export function canFit(id, n, store = S.inv) {
  if (id === 'cogs') return true;
  const def = ITEMS[id]; let room = 0;
  for (const s of store) { if (!s) room += def.durability ? 1 : def.stack; else if (s.id === id && !def.durability) room += def.stack - s.n; }
  return room >= n;
}
export function count(id, store = S.inv) { let t = 0; for (const s of store) if (s && s.id === id) t += s.n; return t; }
// At home, crafting and building also use what's stored in your chests.
function homeStores() { return S.map === 'home' ? S.buildings.filter(b => b.store && b.doneAt <= Date.now()).map(b => b.store) : []; }
export function avail(id) { return homeStores().reduce((t, st) => t + count(id, st), count(id)); }
export function has(needs) { for (const k in needs) if (avail(k) < needs[k]) return false; return true; }
export function take(needs) {
  const stores = [S.inv, ...homeStores()]; // backpack first, then chests
  for (const k in needs) {
    let n = needs[k];
    for (const store of stores) for (let i = store.length - 1; i >= 0 && n > 0; i--) { const s = store[i]; if (s && s.id === k) { const t = Math.min(n, s.n); s.n -= t; n -= t; if (s.n <= 0) store[i] = null; } }
  }
}
export function bestTool(kind) {
  // returns { slot, power, weapon } of the best item for 'axe' | 'pick' | 'weapon'
  let best = { slot: -1, power: HAND.power, weapon: HAND.weapon };
  S.inv.forEach((s, i) => {
    if (!s) return; const d = ITEMS[s.id];
    if (kind === 'weapon') { if (d.weapon && d.weapon > best.weapon) best = { slot: i, power: d.power || 1, weapon: d.weapon }; }
    else if (d.tool === kind && d.power > best.power) best = { slot: i, power: d.power, weapon: d.weapon || HAND.weapon };
  });
  return best;
}
export function wear(slot) {
  if (slot < 0) return null;
  const s = S.inv[slot]; if (!s || s.d == null) return null;
  s.d -= 1;
  if (s.d <= 0) { S.inv[slot] = null; return ITEMS[s.id].name; }
  return null;
}

// ---------- equipment (armor + ranged weapon) ----------
export const EQUIP_SLOTS = { head: 'Head', body: 'Body', feet: 'Feet', ranged: 'Ranged' };
export function slotFor(id) { const d = ITEMS[id]; return d.armor ? d.armor.slot : d.ranged ? 'ranged' : null; }
export function equip(i) {
  const s = S.inv[i]; if (!s) return false; const slot = slotFor(s.id); if (!slot) return false;
  const old = S.equip[slot]; S.equip[slot] = s; S.inv[i] = old || null; return true;
}
export function unequip(slot) {
  const s = S.equip[slot]; if (!s) return true; const k = S.inv.indexOf(null); if (k < 0) return false;
  S.inv[k] = s; S.equip[slot] = null; return true;
}
export function armorReduce() {
  let r = 0; for (const k of ['head', 'body', 'feet']) { const s = S.equip[k]; if (s) r += ITEMS[s.id].armor.reduce; }
  return Math.min(0.75, r);
}
// use up one point of durability on an equipped item; returns the name if it broke
export function wearEquip(slot) {
  const s = S.equip[slot]; if (!s || s.d == null) return null;
  s.d -= 1; if (s.d <= 0) { S.equip[slot] = null; return ITEMS[s.id].name; } return null;
}

// ---------- hunger, thirst and eating ----------
// Bars drain slowly while you play (half speed at home). An empty bar slowly costs health,
// but never below STARVE_FLOOR, so it can't kill you.
export const HUNGER_MIN = 50, THIRST_MIN = 40; // minutes of play from full to empty
export const STARVE_FLOOR = 10;
export function drainSurvival(sec, atHome) {
  const k = atHome ? 0.5 : 1;
  S.hunger = Math.max(0, S.hunger - sec * k * 100 / (HUNGER_MIN * 60));
  S.thirst = Math.max(0, S.thirst - sec * k * 100 / (THIRST_MIN * 60));
  const empty = (S.hunger <= 0 ? 1 : 0) + (S.thirst <= 0 ? 1 : 0);
  if (empty && S.hp > STARVE_FLOOR) S.hp = Math.max(STARVE_FLOOR, S.hp - empty * 0.25 * sec);
  return empty;
}
export function isConsumable(id) { const d = ITEMS[id]; return !!(d && (d.food || d.heal || d.hunger || d.thirst)); }
// how much good eating one of these does right now (used to pick the best snack)
export function eatValue(id) {
  const d = ITEMS[id]; const hp = d.food || d.heal || 0;
  return Math.min(hp, S.maxHp - S.hp) + Math.min(d.hunger || 0, 100 - S.hunger) + Math.min(d.thirst || 0, 100 - S.thirst);
}
// eat/drink the item in backpack slot i; returns a message or null if it would do nothing
export function consumeSlot(i) {
  const s = S.inv[i]; if (!s || !isConsumable(s.id)) return null;
  if (eatValue(s.id) <= 0) return null;
  const d = ITEMS[s.id]; const out = [];
  const hp = d.food || d.heal || 0;
  if (hp) { const g = Math.min(hp, S.maxHp - S.hp); S.hp += g; if (g > 0) out.push(`+${Math.round(g)} health`); }
  if (d.hunger) { const g = Math.min(d.hunger, 100 - S.hunger); S.hunger += g; if (g > 0) out.push(`+${Math.round(g)} food`); }
  if (d.thirst) { const g = Math.min(d.thirst, 100 - S.thirst); S.thirst += g; if (g > 0) out.push(`+${Math.round(g)} water`); }
  s.n--; if (s.n <= 0) S.inv[i] = null;
  return out.join(', ');
}

// ---------- survivor level (bonuses only, never locks anything) ----------
// (function declarations, not arrows: load() below uses them before this part of the file runs)
export function xpNeed(l) { return Math.round(60 * Math.pow(l, 1.5)); }
export function levelBonus(l = S.level) { return {
  hp: (l - 1) * 5,                          // +5 max health per level
  dmg: Math.min(0.5, (l - 1) * 0.02),       // +2% damage per level (max +50%)
  craft: Math.min(0.3, (l - 1) * 0.015),    // 1.5% faster crafting per level (max 30%)
  yield: Math.min(0.25, (l - 1) * 0.01),    // 1% chance per level of an extra item when gathering (max 25%)
}; }
export function applyLevel() { S.maxHp = 100 + levelBonus().hp; if (S.hp > S.maxHp) S.hp = S.maxHp; }
// returns the number of levels gained
export function addXp(n) {
  if (!(n > 0)) return 0;
  S.xp += Math.round(n); let ups = 0;
  while (S.xp >= xpNeed(S.level)) { S.xp -= xpNeed(S.level); S.level++; ups++; }
  if (ups) { applyLevel(); S.hp = S.maxHp; }
  return ups;
}

// ---------- temporary zones on the world map ----------
export const EVENT_COUNT = 3;
// Removes zones whose time is up (not the one you are standing in) and adds new ones.
// A death bag left in a zone that disappears is moved home, so nothing is ever lost.
export function refreshEvents() {
  const now = Date.now(); let changed = false;
  for (const ev of [...S.events]) {
    const id = 'ev:' + ev.id;
    if (ev.until > now || S.map === id) continue;
    S.events.splice(S.events.indexOf(ev), 1); delete S.cut[id]; changed = true;
    for (const b of S.bags) if (b.map === id) { b.map = 'home'; b.moved = true; b.x = null; b.y = null; }
  }
  const kinds = Object.keys(EVENT_ZONES);
  while (S.events.filter(e => e.until > now).length < EVENT_COUNT) {
    const free = kinds.filter(k => !S.events.some(e => e.kind === k));
    const kind = (free.length ? free : kinds)[Math.floor(Math.random() * (free.length || kinds.length))];
    const t = EVENT_ZONES[kind]; const hours = t.hours[0] + Math.random() * (t.hours[1] - t.hours[0]);
    // a spot on the world map that is not on top of another place
    const taken = [...Object.values(MAPS).map(m => m.pos), ...S.events.map(e => e.pos)];
    let pos = [0.5, 0.5];
    for (let k = 0; k < 60; k++) {
      const p = [0.08 + Math.random() * 0.84, 0.12 + Math.random() * 0.76];
      if (taken.every(q => Math.hypot(q[0] - p[0], (q[1] - p[1]) * 0.6) > 0.13)) { pos = p; break; }
    }
    S.events.push({ id: ++S.eventN, kind, seed: Math.floor(Math.random() * 1e9), pos, until: now + hours * 3600 * 1000 });
    changed = true;
  }
  return changed;
}
// food and water a trip costs (distance on the world map)
export function tripCost(fromPos, toPos) {
  const d = Math.hypot(toPos[0] - fromPos[0], (toPos[1] - fromPos[1]) * 0.6);
  const n = Math.max(2, Math.round(d * 28));
  return { hunger: n, thirst: n };
}

// ---------- zombie hordes (off until you switch them on) ----------
export function hordeSize(wave) {
  const n = Math.min(30, 6 + wave * 2);
  const list = [];
  for (let i = 0; i < n; i++) {
    const r = i / n;
    list.push(wave >= 5 && r > 0.85 ? 'armored' : wave >= 3 && r > 0.93 - wave * 0.01 ? 'brute' : wave >= 2 && i % 4 === 1 ? 'runner' : 'zombie');
  }
  return list;
}
export function setHorde(on, every) {
  S.horde.on = on; if (every) S.horde.every = every;
  if (on) S.horde.next = Date.now() + S.horde.every * 1000; // the first horde comes one full interval after switching on
}
export function buildingMaxHp(b) { return BUILDINGS[b.type].hp || 0; }
export function buildingHp(b) { return b.hp == null ? buildingMaxHp(b) : b.hp; }
export function repairCost(b) {
  const max = buildingMaxHp(b); const miss = max - buildingHp(b); if (!max || miss <= 0) return null;
  const cost = {}; const base = BUILDINGS[b.type].cost;
  for (const k in base) cost[k] = Math.max(1, Math.ceil(base[k] * 0.6 * miss / max));
  return cost;
}
export function repairBuilding(b) {
  const c = repairCost(b); if (!c || !has(c)) return false;
  take(c); b.hp = buildingMaxHp(b); b.broken = false; return true;
}

// ---------- crafting jobs ----------
const servesStation = (d, station) => d && (d.station === station || (d.also && d.also.includes(station)));
export function stationBuilt(station) {
  if (!station) return true;
  const now = Date.now();
  // a station that is being upgraded keeps working as the old one until the upgrade is done
  return S.buildings.some(b => b.doneAt <= now ? servesStation(BUILDINGS[b.type], station) : servesStation(BUILDINGS[b.prevType], station));
}
// how many of a building you have, counting upgraded versions of it (for 'max')
export function builtCount(type) { return S.buildings.filter(b => b.type === type || BUILDINGS[b.type].from === type).length; }

// ---------- upgrading buildings in place ----------
export function upgradeInfo(type) {
  const u = BUILDINGS[type].upgrade; if (!u) return null;
  if (typeof u !== 'string') return u;
  const t = BUILDINGS[u]; const cost = {};
  for (const k in t.cost) cost[k] = Math.ceil(t.cost[k] / 2); // the old wall is already there: half price
  return { to: u, cost, time: Math.ceil(t.time / 2) };
}
export function upgradeBuilding(b) {
  const u = upgradeInfo(b.type); if (!u || b.doneAt > Date.now() || !has(u.cost)) return false;
  take(u.cost);
  const paid = { ...(b.paid || BUILDINGS[b.type].cost) }; for (const k in u.cost) paid[k] = (paid[k] || 0) + u.cost[k];
  b.paid = paid; b.prevType = b.type; b.type = u.to; b.doneAt = Date.now() + u.time * 1000;
  return true;
}
// what you get back when you remove a building: everything you put into it
export function refundOf(b) { return b.paid || BUILDINGS[b.type].cost; }

// ---------- backpack upgrades ----------
export function useBagUpgrade(i) {
  const s = S.inv[i]; const size = s && ITEMS[s.id].bag; if (!size) return false;
  if (S.inv.length >= size) return 'Your backpack is already that big.';
  S.inv[i] = null; while (S.inv.length < size) S.inv.push(null);
  return true;
}
export function canCraft(r) { return has(r.needs) && (!r.station || (S.map === 'home' && stationBuilt(r.station))); }
export function queueCraft(ri) {
  const r = RECIPES[ri]; if (!canCraft(r)) return false;
  const st = r.station || 'hand';
  if (S.jobs.filter(j => j.station === st).length >= 20) return 'full';
  take(r.needs);
  const last = S.jobs.filter(j => j.station === st).reduce((m, j) => Math.max(m, j.endAt), Date.now());
  const time = r.time * (1 - levelBonus().craft);
  S.jobs.push({ ri, out: r.out, n: r.count, station: st, endAt: last + time * 1000, dur: time * 1000 });
  addXp(Math.max(1, Math.round(r.time / 12)));
  return true;
}
export function rushCost(endAt) { return Math.max(1, Math.ceil((endAt - Date.now()) / 1000 / RUSH_SECONDS_PER_COG)); }
export function rushJob(job) {
  const cost = rushCost(job.endAt); if (S.cogs < cost) return false;
  S.cogs -= cost; const saved = job.endAt - Date.now();
  for (const j of S.jobs) if (j !== job && j.station === job.station && j.endAt > job.endAt) j.endAt -= saved;
  job.endAt = Date.now(); return true;
}
// Finish a run of jobs at once; costs the same as rushing until the last one is done.
export function rushGroup(group) {
  const last = group.reduce((a, j) => (j.endAt > a.endAt ? j : a));
  const cost = rushCost(last.endAt); if (S.cogs < cost) return false;
  S.cogs -= cost; const now = Date.now(); const saved = last.endAt - now;
  for (const j of S.jobs) { if (group.includes(j)) j.endAt = now; else if (j.station === last.station && j.endAt > last.endAt) j.endAt -= saved; }
  return true;
}
// Collect finished jobs into the bag. Returns list of finished item names.
export function collectJobs() {
  const now = Date.now(); const got = [];
  for (const j of [...S.jobs]) {
    if (j.endAt > now) continue;
    if (!canFit(j.out, j.n)) continue;
    addItem(j.out, j.n); S.jobs.splice(S.jobs.indexOf(j), 1); S.stats.crafted++;
    got.push(`${ITEMS[j.out].name}${j.n > 1 ? ' x' + j.n : ''}`);
  }
  return got;
}

// ---------- saving ----------
export function save() { try { S.savedAt = Date.now(); localStorage.setItem(SAVE_KEY, JSON.stringify(S)); return true; } catch (e) { console.error(e); return false; } }
function migrate(s) {
  const d = newState();
  for (const k in d) if (s[k] === undefined) s[k] = d[k];
  s.maxHp = 100 + levelBonus(s.level || 1).hp;
  while (s.inv.length < BAG_SLOTS) s.inv.push(null);
  return s;
}
export function load() {
  let t = null;
  try { t = localStorage.getItem(SAVE_KEY); if (!t) return null; return migrate(JSON.parse(t)); }
  catch (e) { console.error(e); try { if (t) localStorage.setItem(SAVE_KEY + '-backup-' + Date.now(), t); } catch (e2) { /* ignore */ } return null; } // never silently lose a save
}
export function exportCode() {
  save();
  const json = JSON.stringify(S);
  return 'SCRAP1:' + btoa(unescape(encodeURIComponent(json)));
}
export function importCode(code) {
  code = (code || '').trim();
  let json;
  if (code.startsWith('SCRAP1:')) json = decodeURIComponent(escape(atob(code.slice(7))));
  else if (code.startsWith('{')) json = code;
  else throw new Error('This does not look like a save code.');
  const s = JSON.parse(json);
  if (!s || !Array.isArray(s.inv)) throw new Error('Save data is incomplete.');
  localStorage.setItem(SAVE_KEY, JSON.stringify(migrate(s)));
}
export function wipeSave() { localStorage.removeItem(SAVE_KEY); }
