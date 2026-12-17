// HTML menus and HUD drawn on top of the game canvas.
import { ITEMS } from './data/items.js';
import { RECIPES, STATIONS } from './data/recipes.js';
import { BUILDINGS } from './data/buildings.js';
import { MAPS, MAP_ORDER, getMap } from './data/maps.js';
import { S, save, addItem, count, avail, has, take, canCraft, queueCraft, rushCost, rushJob, rushGroup, stationBuilt, canFit, exportCode, importCode, wipeSave, RUSH_SECONDS_PER_COG, EQUIP_SLOTS, slotFor, equip, unequip, armorReduce, builtCount, upgradeInfo, upgradeBuilding, refundOf, useBagUpgrade,
  isConsumable, eatValue, consumeSlot, xpNeed, levelBonus, refreshEvents, tripCost, setHorde, buildingHp, buildingMaxHp, repairCost, repairBuilding } from './state.js';
import { itemIcon, textureIcon, wallTex, doorTex } from './art.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const scene = () => window.SCENE;
const icon = id => `<img class="ico" data-item="${id}" src="${itemIcon(id, ITEMS[id] && ITEMS[id].color)}" alt="">`;
const STATION_NAMES = STATIONS;
function buildingIcon(type) {
  const d = BUILDINGS[type];
  return d.floor ? (d.tex || 'b_floor') : d.door ? doorTex(scene(), 'h', false, typeof d.door === 'string' ? d.door : 'wood') : d.wall ? wallTex(scene(), d.wall.replace('wall_', ''), 10) : d.garden ? 'b_garden2' : 'b_' + type;
}
// the building that provides a station, and the stations a station page also shows (an upgraded station keeps the old recipes)
const stationBuilding = st => Object.values(BUILDINGS).find(d => d.station === st);
const stationsShown = st => { const d = stationBuilding(st); return [st, ...((d && d.also) || [])]; };
const tierTag = id => (ITEMS[id] && ITEMS[id].tier ? ` <small class="tier-tag t${ITEMS[id].tier}">T${ITEMS[id].tier}</small>` : '');

function fmt(s) {
  s = Math.max(0, Math.ceil(s));
  if (s < 60) return s + 's';
  if (s < 3600) return Math.floor(s / 60) + 'm' + (s % 60 ? ' ' + (s % 60) + 's' : '');
  return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm';
}
function needsHtml(needs, mult = 1) {
  return Object.entries(needs).map(([k, n]) => {
    const have = avail(k), ok = have >= n * mult;
    return `<span class="need ${ok ? 'ok' : 'no'}">${icon(k)}${have}/${n * mult}</span>`;
  }).join('');
}

// The world map background: drawn once in code (land, river, roads, forests, ruins).
let _wmapImg = null;
function worldMapImage() {
  if (_wmapImg) return _wmapImg;
  const W = 960, H = 540; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  c.fillStyle = '#3e4630'; c.fillRect(0, 0, W, H);
  // soft terrain blotches: greener in the west, dry in the east
  for (let i = 0; i < 260; i++) { const x = rnd() * W, y = rnd() * H, r = 20 + rnd() * 70; const east = x / W;
    const g = c.createRadialGradient(x, y, 0, x, y, r); const col = rnd() < 0.5 ? (east > 0.6 ? '110,100,66' : '70,84,48') : (east > 0.55 ? '96,90,70' : '58,70,40');
    g.addColorStop(0, `rgba(${col},0.45)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  // forests (west and north)
  for (let i = 0; i < 520; i++) { const x = rnd() * W * 0.62, y = rnd() * H; if (Math.hypot(x - W * 0.36, y - H * 0.34) > 230 && rnd() < 0.6) continue;
    const r = 4 + rnd() * 6; c.fillStyle = `rgba(${30 + rnd() * 20},${46 + rnd() * 20},${26 + rnd() * 10},0.85)`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  // river
  c.strokeStyle = 'rgba(70,104,124,0.9)'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(W * 0.48, -10);
  c.bezierCurveTo(W * 0.42, H * 0.3, W * 0.56, H * 0.45, W * 0.47, H * 0.7); c.bezierCurveTo(W * 0.42, H * 0.85, W * 0.5, H * 0.95, W * 0.46, H + 10); c.stroke();
  c.strokeStyle = 'rgba(150,180,190,0.25)'; c.lineWidth = 2; c.stroke();
  // ruined town blocks around the street
  for (let i = 0; i < 70; i++) { const x = W * 0.6 + (rnd() - 0.5) * 230, y = H * 0.62 + (rnd() - 0.5) * 150; c.fillStyle = `rgba(${90 + rnd() * 30},${86 + rnd() * 26},${80 + rnd() * 20},0.75)`; c.fillRect(x, y, 8 + rnd() * 16, 8 + rnd() * 12); }
  // roads
  c.strokeStyle = 'rgba(40,38,34,0.85)'; c.lineWidth = 5; c.setLineDash([]);
  const road = pts => { c.beginPath(); c.moveTo(pts[0][0] * W, pts[0][1] * H); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0] * W, pts[i][1] * H); c.stroke(); };
  road([[0, 0.7], [0.16, 0.66], [0.36, 0.56], [0.6, 0.64], [1, 0.58]]); road([[0.6, 0.64], [0.66, 1]]); road([[0.36, 0.56], [0.36, 0.34], [0.3, 0]]);
  c.strokeStyle = 'rgba(200,190,150,0.35)'; c.lineWidth = 1; c.setLineDash([6, 6]); road([[0, 0.7], [0.16, 0.66], [0.36, 0.56], [0.6, 0.64], [1, 0.58]]); c.setLineDash([]);
  // railway to the north east
  c.strokeStyle = 'rgba(60,50,40,0.9)'; c.lineWidth = 3; road([[0.5, 0.46], [0.84, 0.3], [1, 0.22]]);
  c.strokeStyle = 'rgba(30,24,20,0.8)'; c.lineWidth = 7; c.setLineDash([1.5, 5]); road([[0.5, 0.46], [0.84, 0.3], [1, 0.22]]); c.setLineDash([]);
  // paper grain + vignette
  for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '255,250,230' : '0,0,0'},${0.03 + rnd() * 0.05})`; c.fillRect(rnd() * W, rnd() * H, 1.5, 1.5); }
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  return (_wmapImg = cv.toDataURL('image/jpeg', 0.85));
}

export const UI = {
  panel: null, panelKind: null, panelData: null,

  init() {
    // joystick
    window.JOY = { x: 0, y: 0 };
    const zone = $('#joy-zone'), base = $('#joy-base'), knob = $('#joy-knob');
    let id = null, ox = 0, oy = 0, t0 = 0, moved = 0; const MAX = 50;
    zone.addEventListener('pointerdown', e => {
      if (id !== null) return; id = e.pointerId; zone.setPointerCapture(id);
      ox = e.clientX; oy = e.clientY; t0 = Date.now(); moved = 0; base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.classList.add('on');
      knob.style.transform = 'translate(-50%,-50%)';
    });
    const move = e => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - ox, dy = e.clientY - oy; const d = Math.hypot(dx, dy); moved = Math.max(moved, d);
      if (d > MAX) { dx = dx / d * MAX; dy = dy / d * MAX; }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      const m = Math.min(1, d / MAX); const l = d || 1;
      window.JOY = m < 0.12 ? { x: 0, y: 0 } : { x: dx / Math.hypot(dx, dy) * m, y: dy / Math.hypot(dx, dy) * m };
      void l;
    };
    const end = e => { if (e.pointerId !== id) return; id = null;
      if (document.body.classList.contains('placing') && moved < 12 && Date.now() - t0 < 400 && scene()) scene().placeAtScreen(e.clientX, e.clientY); window.JOY = { x: 0, y: 0 }; base.classList.remove('on'); };
    zone.addEventListener('pointermove', move); zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);

    // action button
    const act = $('#btn-action');
    act.addEventListener('pointerdown', e => { e.preventDefault(); act.setPointerCapture(e.pointerId); act.classList.add('down'); scene() && scene().actionPress(); });
    const rel = () => { act.classList.remove('down'); scene() && scene().actionRelease(); };
    act.addEventListener('pointerup', rel); act.addEventListener('pointercancel', rel);

    const sh = $('#btn-shoot');
    sh.addEventListener('pointerdown', e => { e.preventDefault(); sh.setPointerCapture(e.pointerId); sh.classList.add('down'); const s = scene(); if (s) { s.shootHeld = true; s.shoot(); } });
    const srel = () => { sh.classList.remove('down'); if (scene()) scene().shootHeld = false; };
    sh.addEventListener('pointerup', srel); sh.addEventListener('pointercancel', srel);

    $('#btn-bag').onclick = () => this.openInventory();
    $('#btn-craft').onclick = () => this.openCraft();
    $('#btn-build').onclick = () => this.openBuild();
    $('#btn-eat').onclick = () => this.quickEat();
    $('#btn-sneak').onclick = () => { const sc = scene(); if (sc) sc.setSneak(!sc.sneak); };
    $('#btn-menu').onclick = () => this.openMenu();
    $('#btn-cancel-place').onclick = () => { scene().cancelPlacement(); this.placementEnded(); };
    $('#place-layer').addEventListener('pointerdown', e => { e.preventDefault(); scene() && scene().placeAtScreen(e.clientX, e.clientY); });
    $('#btn-rotate-place').onclick = () => scene().rotatePlacement();
    // tap any item picture in a menu to see what it is
    $('#panel').addEventListener('click', e => {
      const img = e.target.closest('img[data-item]'); if (!img) return;
      if (img.closest('.slot') && (this.panelKind === 'inv' || this.panelKind === 'building' || this.panelKind === 'loot')) return; // those slots have their own tap action
      const d = ITEMS[img.dataset.item]; if (!d) return;
      this.showTip(img, `<b>${d.name}</b>${d.desc ? '<br><small>' + d.desc + '</small>' : ''}`);
    });
    $('#target-name').onclick = () => {};
    $('#btn-portrait-anyway').onclick = () => document.body.classList.add('portrait-ok');
    $('#overlay').addEventListener('pointerdown', e => { if (e.target.id === 'overlay' && this.panelKind !== 'death') this.close(); });
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('visibilitychange', () => { if (document.hidden && scene()) scene().savePos(); });
    window.addEventListener('pagehide', () => scene() && scene().savePos());
  },

  enterMap(def) {
    $('#map-name').textContent = def.name + (def.tier ? ` · Tier ${def.tier}` : '') + (def.event ? ' · temporary' : '');
    this.setHordeBanner(''); this.setDropArrow(null); this.setSneak(false);
    $('#btn-build').style.display = S.map === 'home' ? '' : 'none';
    this.close(); this.placementEnded(); this.refresh();
    this.toast(def.safe ? 'Home sweet home.' : `Entered ${def.name}. Watch out for the dead.`);
  },

  refresh() {
    const pct = Math.max(0, S.hp / S.maxHp * 100);
    $('#hp-fill').style.width = pct + '%';
    $('#hp-fill').style.background = pct > 50 ? '#7aa84a' : pct > 25 ? '#d0a040' : '#c04a3a';
    $('#hp-text').textContent = Math.ceil(S.hp);
    $('#cogs').textContent = S.cogs;
    const food = S.inv.reduce((t, s) => t + (s && isConsumable(s.id) ? s.n : 0), 0);
    for (const [id, v] of [['#need-food', S.hunger], ['#need-water', S.thirst]]) {
      const e = $(id); e.querySelector('i > i').style.width = Math.max(0, v) + '%'; e.classList.toggle('low', v <= 20);
    }
    $('#lvl-n').textContent = S.level; $('#xp-fill').style.width = Math.min(100, S.xp / xpNeed(S.level) * 100) + '%';
    if (S.horde.on && S.map === 'home' && !(scene() && scene().horde)) { const left = (S.horde.next - Date.now()) / 1000; this.setHordeBanner(left > 0 ? `🧟 Next horde in ${fmt(left)}` : '🧟 Horde coming…', true); }
    else if (!(scene() && scene().horde)) this.setHordeBanner('');
    $('#eat-count').textContent = food;
    $('#btn-eat').classList.toggle('dim', food === 0);
    const used = S.inv.filter(Boolean).length;
    $('#bag-count').textContent = `${used}/${S.inv.length}`;
    $('#bag-count').classList.toggle('full', used === S.inv.length);
    const rg = S.equip.ranged, rd = rg && ITEMS[rg.id].ranged;
    $('#btn-shoot').classList.toggle('on', !!rd);
    $('#shoot-ico').textContent = rd && rd.noise ? '🔫' : '🏹';
    if (rd) { const n = rd.ammo ? count(rd.ammo) : '∞'; const a = $('#ammo-count'); a.textContent = n; a.classList.toggle('out', n === 0); }
    const jobs = S.jobs.length;
    $('#craft-count').textContent = jobs || '';
    $('#craft-count').style.display = jobs ? '' : 'none';
    if (this.panel) this.updateTimers();
  },

  setAction(label, kind, enabled) {
    if (this._act === label + kind + enabled) return; this._act = label + kind + enabled;
    const b = $('#btn-action');
    b.querySelector('span').textContent = label;
    b.classList.toggle('idle', !enabled);
  },

  showTip(anchor, html) {
    const tip = $('#tip'); tip.innerHTML = html; tip.classList.add('on');
    const r = anchor.getBoundingClientRect(); const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.max(6, Math.min(window.innerWidth - tw - 6, r.left + r.width / 2 - tw / 2)) + 'px';
    tip.style.top = (r.top - th - 6 > 4 ? r.top - th - 6 : r.bottom + 6) + 'px';
    clearTimeout(this._tipT); this._tipT = setTimeout(() => tip.classList.remove('on'), 2500);
  },
  setTargetName(name) {
    if (this._tn === name) return; this._tn = name;
    const e = $('#target-name'); e.textContent = name || ''; e.classList.toggle('on', !!name);
  },
  toast(msg) {
    const box = $('#toasts'); const t = el('div', 'toast', msg); box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3200);
  },

  setHordeBanner(text, calm) {
    const e = $('#horde-banner'); if (e.textContent !== text) e.textContent = text;
    e.classList.toggle('on', !!text); e.classList.toggle('calm', !!calm);
  },
  setDropArrow(angle, tiles) {
    const e = $('#drop-arrow'); if (angle == null) { e.classList.remove('on'); return; }
    const r = Math.min(window.innerWidth, window.innerHeight) * 0.36;
    e.classList.add('on');
    e.style.transform = `translate(calc(-50% + ${Math.cos(angle) * r}px), calc(-50% + ${Math.sin(angle) * r}px))`;
    e.querySelector('.arr').style.transform = `rotate(${angle}rad)`;
    e.querySelector('small').textContent = `Supply drop · ${tiles}m`;
  },
  setSneak(on) { $('#btn-sneak').classList.toggle('on', !!on); },

  // ---------- generic panel ----------
  open(kind, title, data) {
    // Reopening the same window (after crafting, moving items into a chest...) keeps the scroll position.
    const same = this.panel && this.panelKind === kind && (!['building', 'loot', 'bag'].includes(kind) || this.panelData === data || (kind === 'loot' && this.panelData && this.panelData.store === (data && data.store)));
    const keep = same ? this.panel.scrollTop : 0;
    this.panelKind = kind; this.panelData = data;
    $('#overlay').classList.add('on');
    const p = $('#panel'); p.innerHTML = '';
    const head = el('div', 'phead', `<h2>${title}</h2>`);
    const x = el('button', 'close', '✕'); x.onclick = () => this.close(); head.appendChild(x);
    p.appendChild(head);
    const body = el('div', 'pbody'); p.appendChild(body);
    this.panel = body; window.JOY = { x: 0, y: 0 };
    if (keep) queueMicrotask(() => { if (this.panel === body) body.scrollTop = keep; });
    return body;
  },
  close() { $('#tip').classList.remove('on'); $('#overlay').classList.remove('on'); this.panel = null; this.panelKind = null; save(); },
  rerender() {
    const k = this.panelKind, d = this.panelData;
    if (!k) return;
    const fns = { inv: () => this.openInventory(d), craft: () => this.openCraft(d), build: () => this.openBuild(), building: () => this.openBuilding(d), bag: () => this.openBag(d), loot: () => this.openLoot(d.title, d.store, d.onChange, d.note), travel: () => this.openTravel(d) };
    const sc = this.panel && this.panel.scrollTop; fns[k] && fns[k](); if (this.panel) this.panel.scrollTop = sc;
  },
  updateTimers() {
    const now = Date.now();
    this.panel.querySelectorAll('[data-end]').forEach(e => {
      const end = +e.dataset.end, dur = +e.dataset.dur;
      const left = (end - now) / 1000;
      const t = e.querySelector('.tleft'); if (t) t.textContent = left > 0 ? fmt(left) : 'Done';
      const bar = e.querySelector('.bar i'); if (bar && dur) bar.style.width = Math.min(100, 100 - left * 1000 / dur * 100) + '%';
      const r = e.querySelector('.rush'); if (r) { const c = rushCost(end); r.textContent = `Finish now · ${c}`; r.disabled = S.cogs < c || left <= 0; r.prepend(Object.assign(document.createElement('img'), { className: 'ico', src: itemIcon('cogs') })); }
      if (left <= 0 && !e.dataset.doneFired) { e.dataset.doneFired = 1; setTimeout(() => this.rerender(), 600); }
    });
    if (this.panelKind === 'craft' && this._jobCount !== S.jobs.length) this.rerender();
  },

  // ---------- inventory ----------
  slotGrid(store, onTap, selected) {
    const g = el('div', 'grid');
    store.forEach((s, i) => {
      const c = el('button', 'slot' + (i === selected ? ' sel' : ''));
      if (s) {
        const d = ITEMS[s.id];
        c.innerHTML = icon(s.id) + (s.n > 1 ? `<b>${s.n}</b>` : '') + (s.d != null ? `<i class="dur"><i style="width:${s.d / d.durability * 100}%"></i></i>` : '');
      }
      c.onclick = () => onTap(i, s);
      g.appendChild(c);
    });
    return g;
  },
  openInventory(sel = -1) {
    const b = this.open('inv', `Backpack <small>${S.inv.filter(Boolean).length}/${S.inv.length}</small>`, sel);
    const eq = el('div', 'equip-row');
    for (const [k, name] of Object.entries(EQUIP_SLOTS)) {
      const s = S.equip[k]; const d = s && ITEMS[s.id];
      const c = el('button', 'slot eq' + (s ? '' : ' empty'));
      c.innerHTML = (s ? icon(s.id) + `<i class="dur"><i style="width:${s.d / d.durability * 100}%"></i></i>` : '') + `<small>${name}</small>`;
      c.onclick = () => { if (!s) { this.toast(`Nothing worn on ${name.toLowerCase()}. Tap gear in your backpack to equip it.`); return; }
        if (!unequip(k)) this.toast('Backpack full.'); else { this.toast(`${d.name} → backpack`); save(); this.refresh(); this.openInventory(-1); } };
      eq.appendChild(c);
    }
    const red = Math.round(armorReduce() * 100);
    eq.appendChild(el('div', 'eq-stat', `🛡 ${red}%<br><small>less damage</small>`));
    b.appendChild(eq);
    b.appendChild(this.slotGrid(S.inv, i => this.openInventory(S.inv[i] ? i : -1), sel));
    const s = S.inv[sel];
    const info = el('div', 'info');
    if (s) {
      const d = ITEMS[s.id];
      info.innerHTML = `<div class="ititle">${icon(s.id)}<div><b>${d.name}</b>${tierTag(s.id)}${s.n > 1 ? ' x' + s.n : ''}<br><small>${d.desc || ''}</small></div></div>` +
        (isConsumable(s.id) ? `<p>${[d.food || d.heal ? `♥ +${d.food || d.heal} health` : '', d.hunger ? `🍖 +${d.hunger} food` : '', d.thirst ? `💧 +${d.thirst} water` : ''].filter(Boolean).join(' · ')}</p>` : '') +
        (d.durability ? `<p>Durability: ${s.d} / ${d.durability} uses</p>` : '') +
        (d.armor ? `<p>Armor: ${Math.round(d.armor.reduce * 100)}% less damage (${EQUIP_SLOTS[d.armor.slot]})</p>` : '') +
        (d.ranged ? `<p>Ranged damage: ${d.ranged.dmg} · Range: ${Math.round(d.ranged.range / 64)} tiles${d.ranged.ammo ? ` · Ammo: ${ITEMS[d.ranged.ammo].name}` : ''}</p>` : '') +
        (d.weapon ? `<p>Damage: ${d.weapon}${d.tool ? ` · ${d.tool === 'axe' ? 'Chopping' : 'Mining'} power: ${d.power}x` : ''}</p>` : '');
      const row = el('div', 'row');
      if (slotFor(s.id)) { const q = el('button', 'btn', 'Equip'); q.onclick = () => { equip(sel); save(); this.toast(`Equipped ${d.name}.`); this.refresh(); this.openInventory(S.inv[sel] ? sel : -1); }; row.appendChild(q); }
      if (d.bag) { const e = el('button', 'btn', 'Use'); e.onclick = () => { const r = useBagUpgrade(sel); if (r === true) { save(); this.toast(`Backpack now has ${S.inv.length} slots!`); this.refresh(); this.openInventory(-1); } else this.toast(r || 'Cannot use that.'); }; row.appendChild(e); }
      if (isConsumable(s.id)) { const e = el('button', 'btn', d.heal ? 'Use' : d.thirst && !d.hunger ? 'Drink' : 'Eat'); e.onclick = () => { this.consume(sel); this.openInventory(S.inv[sel] ? sel : -1); }; row.appendChild(e); }
      const dr = el('button', 'btn ghost', 'Throw away'); dr.onclick = () => { if (confirm(`Throw away ${d.name}${s.n > 1 ? ' x' + s.n : ''}?`)) { S.inv[sel] = null; save(); this.openInventory(-1); this.refresh(); } };
      row.appendChild(dr); info.appendChild(row);
    } else info.innerHTML = `<p class="muted">Tap an item to see it. Armor and the bow need to be equipped (they show in the row above). Tools and melee weapons are used automatically: the best axe for trees, the best pickaxe for rocks and wrecks, the strongest weapon for zombies.</p>
      <p class="muted">Zombies slain: ${S.stats.kills} · Things crafted: ${S.stats.crafted}</p>`;
    if (!s) info.appendChild(this.levelBox());
    b.appendChild(info);
  },
  consume(i) {
    const msg = consumeSlot(i);
    if (msg == null) { this.toast('You don\'t need that right now.'); return; }
    this.toast(msg || 'Eaten.'); save(); this.refresh();
  },
  // the Eat button picks whatever helps most right now (food, drink or healing), wasting as little as possible
  quickEat() {
    let best = -1, bestV = 0;
    S.inv.forEach((s, i) => { if (!s || !isConsumable(s.id)) return; const d = ITEMS[s.id];
      const v = eatValue(s.id); if (v <= 0) return;
      const total = (d.food || d.heal || 0) + (d.hunger || 0) + (d.thirst || 0);
      const score = v * 2 - (total - v); if (best < 0 || score > bestV) { best = i; bestV = score; } });
    if (best < 0) { this.toast(S.inv.some(s => s && isConsumable(s.id)) ? 'You are full, watered and healthy.' : 'No food or water. Pick berries, cook, or drink at a pond.'); return; }
    this.consume(best);
  },
  levelBox() {
    const L = levelBonus(); const box = el('div', 'lvl-box');
    box.innerHTML = `<b>Survivor level ${S.level}</b> <small class="muted">${S.xp} / ${xpNeed(S.level)} XP</small><div class="bar"><i style="width:${Math.min(100, S.xp / xpNeed(S.level) * 100)}%"></i></div>
      <small>Bonuses: +${L.hp} max health · +${Math.round(L.dmg * 100)}% damage · ${Math.round(L.craft * 100)}% faster crafting · ${Math.round(L.yield * 100)}% chance of an extra item when gathering</small><br>
      <small class="muted">You earn XP by gathering, crafting, building, opening crates and fighting. Levels never lock anything.</small>`;
    return box;
  },

  // ---------- crafting ----------
  openCraft(filter = 'all') {
    const b = this.open('craft', 'Crafting', filter);
    this._jobCount = S.jobs.length;
    // each station has its own queue; a station's page shows only its own jobs
    const shown = filter === 'all' ? null : stationsShown(filter);
    const jobs = S.jobs.filter(j => !shown || shown.includes(j.station));
    const stations = [...new Set(jobs.map(j => j.station))];
    for (const st of stations) {
      const q = el('div', 'queue');
      q.appendChild(el('h3', null, `${STATION_NAMES[st]} queue`));
      const sorted = jobs.filter(j => j.station === st).sort((a, b) => a.endAt - b.endAt);
      // the same item queued several times in a row shows as one line with a counter
      const groups = [];
      for (const j of sorted) { const g = groups[groups.length - 1]; if (g && g[0].out === j.out) g.push(j); else groups.push([j]); }
      for (const g of groups) {
        const last = g[g.length - 1], n = g.reduce((t, j) => t + j.n, 0);
        const r = el('div', 'job'); r.dataset.end = last.endAt; r.dataset.dur = g.reduce((t, j) => t + j.dur, 0);
        r.innerHTML = `${icon(last.out)}<div class="grow"><b>${ITEMS[last.out].name}</b>${g.length > 1 ? ` <span class="count">×${g.length}</span>` : ''}${n > g.length ? ` <small>(${n} total)</small>` : ''}<div class="bar"><i></i></div></div><span class="tleft"></span>`;
        const rb = el('button', 'btn small rush'); rb.onclick = () => { if (rushGroup(g)) { save(); scene().tick(); this.openCraft(filter); } }; r.appendChild(rb);
        q.appendChild(r);
      }
      b.appendChild(q);
    }
    const tabs = el('div', 'tabs');
    for (const [k, n] of [['all', 'All'], ...Object.entries(STATIONS)]) {
      if (k !== 'all' && k !== 'hand' && k !== filter && !stationBuilt(k)) continue; // only stations you have
      const t = el('button', 'tab' + (k === filter ? ' on' : ''), n); t.onclick = () => this.openCraft(k); tabs.appendChild(t);
    }
    b.appendChild(tabs);
    RECIPES.forEach((r, ri) => {
      const st = r.station || 'hand'; if (shown && !shown.includes(st)) return;
      const d = ITEMS[r.out];
      const row = el('div', 'recipe');
      let why = '';
      if (r.station && !stationBuilt(r.station)) { const sb = stationBuilding(r.station); why = sb && sb.from ? `Upgrade your ${BUILDINGS[sb.from].name} to a ${sb.name}` : `Build a ${STATION_NAMES[r.station]} at home`; }
      else if (r.station && S.map !== 'home') why = 'Go home to use it';
      else if (!has(r.needs)) why = 'Missing materials';
      row.innerHTML = `${icon(r.out)}<div class="grow"><b>${d.name}${r.count > 1 ? ' x' + r.count : ''}</b>${tierTag(r.out)} <small class="tag">${STATION_NAMES[st]} · ${fmt(r.time)}</small><div class="needs">${needsHtml(r.needs)}</div>${why ? `<small class="why">${why}</small>` : ''}</div>`;
      const btn = el('button', 'btn', 'Craft'); btn.disabled = !canCraft(r);
      btn.onclick = () => { const ok = queueCraft(ri); if (ok === 'full') this.toast('That queue is full.'); else if (ok) { this.toast(`Started: ${d.name}`); save(); } this.openCraft(filter); this.refresh(); };
      row.appendChild(btn); b.appendChild(row);
    });
    this.updateTimers();
  },

  // ---------- building ----------
  openBuild() {
    if (S.map !== 'home') { this.toast('You can only build at home.'); return; }
    const b = this.open('build', 'Build');
    b.appendChild(el('p', 'muted', 'Pick something, tap the ground where you want it, then press Place. Construction takes real time and keeps going while the game is closed.'));
    for (const [type, d] of Object.entries(BUILDINGS)) {
      if (d.from) continue; // made by upgrading another building
      const key = buildingIcon(type);
      const built = builtCount(type);
      const row = el('div', 'recipe');
      row.innerHTML = `<img class="ico big" src="${textureIcon(scene(), key)}"><div class="grow"><b>${d.name}</b> <small class="tag">${fmt(d.time)}${d.max ? ` · ${built}/${d.max}` : ''}</small><br><small>${d.desc}</small><div class="needs">${needsHtml(d.cost)}</div></div>`;
      const btn = el('button', 'btn', 'Build'); btn.disabled = !has(d.cost) || (d.max && built >= d.max);
      btn.onclick = () => { this.close(); scene().startPlacement(type); this.showPlaceBar('Placing: ' + d.name, d); };
      row.appendChild(btn); b.appendChild(row);
    }
  },
  // upgrade section for a finished building that can be upgraded in place
  upgradeSection(bld, box) {
    const u = upgradeInfo(bld.type); if (!u) return;
    const t = BUILDINGS[u.to];
    box.appendChild(el('h3', null, 'Upgrade'));
    const row = el('div', 'recipe');
    row.innerHTML = `<img class="ico big" src="${textureIcon(scene(), buildingIcon(u.to))}"><div class="grow"><b>${t.name}</b> <small class="tag">${fmt(u.time)}</small><br><small>${t.desc}</small><div class="needs">${needsHtml(u.cost)}</div>${BUILDINGS[bld.type].station ? '<small class="muted">It keeps working while it is being upgraded.</small>' : ''}</div>`;
    const btn = el('button', 'btn', 'Upgrade'); btn.disabled = !has(u.cost);
    btn.onclick = () => {
      if (!upgradeBuilding(bld)) { this.toast('Not enough materials.'); return; }
      save(); const sc = scene(); sc.drawBuilding(bld); if (t.wall || t.door) sc.refreshWallsAround(bld.tx, bld.ty);
      this.toast(`Upgrading to ${t.name}.`); this.refresh(); this.openBuilding(bld);
    };
    row.appendChild(btn); box.appendChild(row);
  },
  showPlaceBar(text, def) {
    $('#place-bar').classList.add('on'); $('#place-name').textContent = text; document.body.classList.add('placing');
    $('#btn-rotate-place').style.display = def.floor ? 'none' : '';
    $('#btn-cancel-place').textContent = text.startsWith('Moving') ? 'Cancel' : 'Done';
  },
  placementEnded() { $('#place-bar').classList.remove('on'); document.body.classList.remove('placing'); },

  openBuilding(bld) {
    const d = BUILDINGS[bld.type];
    const b = this.open('building', d.name, bld);
    const now = Date.now();
    if (bld.doneAt > now) {
      const r = el('div', 'job'); r.dataset.end = bld.doneAt; r.dataset.dur = d.time * 1000;
      const dur = bld.prevType && upgradeInfo(bld.prevType) ? upgradeInfo(bld.prevType).time : d.time; r.dataset.dur = dur * 1000;
      r.innerHTML = `<div class="grow"><b>${bld.prevType ? 'Upgrading to ' + d.name : 'Under construction'}</b><div class="bar"><i></i></div></div><span class="tleft"></span>`;
      const rb = el('button', 'btn small rush'); rb.onclick = () => { const c = rushCost(bld.doneAt); if (S.cogs >= c) { S.cogs -= c; bld.doneAt = Date.now(); save(); scene().tick(); this.close(); } };
      r.appendChild(rb); b.appendChild(r);
      b.appendChild(el('p', 'muted', `Cogs finish timers instantly: 1 cog per ${RUSH_SECONDS_PER_COG} seconds left. Find them in crates, wrecks and on zombies.`));
      const pd = bld.prevType && BUILDINGS[bld.prevType];
      if (pd && pd.station) { const o = el('button', 'btn wide', `Open ${pd.name} recipes`); o.onclick = () => this.openCraft(pd.station); b.appendChild(o); }
    } else if (d.station) {
      b.appendChild(el('p', null, d.desc));
      const o = el('button', 'btn wide', `Open ${d.name} recipes`); o.onclick = () => this.openCraft(d.station); b.appendChild(o);
    } else if (d.storage) {
      b.appendChild(el('p', 'muted', 'Tap an item to move it between your backpack and the chest.'));
      b.appendChild(el('h3', null, 'Chest'));
      b.appendChild(this.slotGrid(bld.store, i => { const s = bld.store[i]; if (!s) return; const left = s.d != null ? (S.inv.indexOf(null) >= 0 ? (S.inv[S.inv.indexOf(null)] = s, 0) : 1) : addItem(s.id, s.n); if (s.d != null) { if (!left) bld.store[i] = null; } else if (left) s.n = left; else bld.store[i] = null; if (left) this.toast('Backpack full.'); else this.toast(`${ITEMS[s.id].name}${s.n > 1 ? ' x' + s.n : ''} → backpack`); save(); this.refresh(); this.openBuilding(bld); }));
      b.appendChild(el('h3', null, 'Backpack'));
      b.appendChild(this.slotGrid(S.inv, i => { const s = S.inv[i]; if (!s) return; let left; if (s.d != null) { const k = bld.store.indexOf(null); if (k >= 0) { bld.store[k] = s; left = 0; } else left = 1; } else left = addItem(s.id, s.n, bld.store); if (s.d != null) { if (!left) S.inv[i] = null; } else if (left) s.n = left; else S.inv[i] = null; if (left) this.toast('Chest full.'); else this.toast(`${ITEMS[s.id].name}${s.n > 1 ? ' x' + s.n : ''} → chest`); save(); this.refresh(); this.openBuilding(bld); }));
      const all = el('button', 'btn wide', 'Store all resources'); all.onclick = () => { S.inv.forEach((s, i) => { if (!s || s.d != null || ITEMS[s.id].food || ITEMS[s.id].heal) return; const left = addItem(s.id, s.n, bld.store); if (left) s.n = left; else S.inv[i] = null; }); save(); this.refresh(); this.openBuilding(bld); };
      b.appendChild(all);
    } else if (d.rain) {
      const R0 = d.rain; const since = bld.lastAt || bld.doneAt;
      const ready = Math.min(R0.cap, Math.floor((now - since) / 1000 / R0.every));
      b.appendChild(el('p', null, d.desc));
      if (d.well) {
        const dr = el('button', 'btn wide', `💧 Drink (water ${Math.round(S.thirst)}/100)`); dr.disabled = S.thirst >= 99.5;
        dr.onclick = () => { S.thirst = 100; this.toast('Ahh. Water bar full.'); save(); this.refresh(); this.openBuilding(bld); };
        b.appendChild(dr);
      }
      b.appendChild(el('p', null, `${icon('water')} <b>${ready}</b> / ${R0.cap} water ready`));
      if (ready < R0.cap) { const r = el('div', 'job'); const next = since + (ready + 1) * R0.every * 1000; r.dataset.end = next; r.dataset.dur = R0.every * 1000;
        r.innerHTML = `<div class="grow"><b>Next water</b><div class="bar"><i></i></div></div><span class="tleft"></span>`; b.appendChild(r); }
      const c = el('button', 'btn wide', `Collect ${ready} water`); c.disabled = ready < 1;
      c.onclick = () => { const left = addItem('water', ready); const got = ready - left;
        bld.lastAt = ready >= R0.cap ? now : since + got * R0.every * 1000;
        if (left) this.toast('Backpack full.'); if (got) this.toast(`+${got} Water`); save(); this.refresh(); this.openBuilding(bld); };
      b.appendChild(c);
    } else if (d.garden) {
      const G = d.garden;
      if (!bld.plantedAt) {
        b.appendChild(el('p', null, `Plant ${ITEMS[G.seed].name} (1) to grow food. Takes ${fmt(G.grow)}, even while the game is closed.`));
        const p = el('button', 'btn wide', `Plant ${ITEMS[G.seed].name} (you have ${avail(G.seed)})`); p.disabled = avail(G.seed) < 1;
        p.onclick = () => { take({ [G.seed]: 1 }); bld.plantedAt = Date.now(); save(); scene().drawBuilding(bld); this.refresh(); this.openBuilding(bld); };
        b.appendChild(p);
        if (avail(G.seed) < 1) b.appendChild(el('p', 'muted', 'Berry seeds sometimes drop from berry bushes.'));
      } else if (now - bld.plantedAt < G.grow * 1000) {
        const r = el('div', 'job'); r.dataset.end = bld.plantedAt + G.grow * 1000; r.dataset.dur = G.grow * 1000;
        r.innerHTML = `<div class="grow"><b>Growing</b><div class="bar"><i></i></div></div><span class="tleft"></span>`;
        const rb = el('button', 'btn small rush'); rb.onclick = () => { const c = rushCost(bld.plantedAt + G.grow * 1000); if (S.cogs >= c) { S.cogs -= c; bld.plantedAt = Date.now() - G.grow * 1000; save(); scene().drawBuilding(bld); this.openBuilding(bld); this.refresh(); } };
        r.appendChild(rb); b.appendChild(r);
      } else {
        const h = el('button', 'btn wide', 'Harvest'); h.onclick = () => {
          const got = [];
          for (const [k, [a, z]] of Object.entries(G.harvest)) { const n = a + Math.floor(Math.random() * (z - a + 1)); const left = addItem(k, n); got.push(`${n - left} ${ITEMS[k].name}`); }
          bld.plantedAt = null; save(); scene().drawBuilding(bld); this.toast('Harvested ' + got.join(', ')); this.refresh(); this.openBuilding(bld);
        };
        b.appendChild(h);
      }
    } else b.appendChild(el('p', null, d.desc));

    if (bld.doneAt <= now && buildingMaxHp(bld)) {
      const hp = buildingHp(bld), max = buildingMaxHp(bld);
      b.appendChild(el('h3', null, 'Condition'));
      b.appendChild(el('p', null, bld.broken ? '<b class="why">Smashed by the horde.</b> It no longer blocks anything until you repair it.' : `${Math.ceil(hp)} / ${max}. Zombie hordes have to break through this.`));
      const rc = repairCost(bld);
      if (rc) {
        const row = el('div', 'recipe'); row.innerHTML = `<div class="grow"><b>Repair</b><div class="needs">${needsHtml(rc)}</div></div>`;
        const btn = el('button', 'btn', 'Repair'); btn.disabled = !has(rc);
        btn.onclick = () => { if (!repairBuilding(bld)) { this.toast('Not enough materials.'); return; } save(); const sc = scene(); sc.drawBuilding(bld); sc.refreshWallsAround(bld.tx, bld.ty); this.toast('Repaired.'); this.refresh(); this.openBuilding(bld); };
        row.appendChild(btn); b.appendChild(row);
      }
    }
    if (bld.doneAt <= now && !bld.broken) this.upgradeSection(bld, b);
    b.appendChild(el('h3', null, 'Edit'));
    const row = el('div', 'row edit-row');
    const mv = el('button', 'btn', '✥ Move'); mv.onclick = () => { this.close(); scene().startMove(bld); this.showPlaceBar('Moving: ' + d.name, d); };
    const ro = el('button', 'btn', '⟳ Rotate'); ro.disabled = !!d.floor;
    ro.onclick = () => { const r = scene().rotateBuilding(bld); if (r !== true) this.toast(r); else this.toast(`${d.name} rotated.`); };
    const rm = el('button', 'btn danger', '✕ Remove');
    rm.onclick = () => {
      if (bld.store && bld.store.some(Boolean)) { this.toast('Empty the chest first.'); return; }
      const refund = Object.entries(refundOf(bld));
      const fits = refund.every(([k, n]) => canFit(k, n));
      if (!confirm(`Remove this ${d.name}? You get all materials back${fits ? '' : ' (your backpack is too full for some of them, they will be lost)'}.`)) return;
      for (const [k, n] of refund) addItem(k, n);
      scene().removeBuildingForGood(bld); this.close(); this.refresh(); this.toast(`${d.name} removed. Materials returned.`);
    };
    row.append(mv, ro, rm); b.appendChild(row);
    this.updateTimers();
  },

  // ---------- death bags ----------
  // Open a container (crate, loot pile, lost backpack): take single stacks or everything.
  openLoot(title, store, onChange, note) {
    const b = this.open('loot', title, { title, store, onChange, note });
    const takeOne = i => {
      const s = store[i]; if (!s) return false;
      if (s.d != null) { const k = S.inv.indexOf(null); if (k < 0) return false; S.inv[k] = s; store.splice(i, 1); return true; }
      const left = addItem(s.id, s.n); const took = s.n - left;
      if (left) s.n = left; else store.splice(i, 1);
      return took > 0 && !left;
    };
    const after = msg => { if (msg) this.toast(msg); save(); this.refresh(); onChange && onChange(store); if (store.length) this.openLoot(title, store, onChange, note); else this.close(); };
    if (note) b.appendChild(el('p', 'muted', note));
    b.appendChild(el('p', 'muted', `Tap an item to take it. Backpack: ${S.inv.filter(Boolean).length}/${S.inv.length}`));
    const shown = store.concat(new Array(Math.max(0, 8 - store.length)).fill(null));
    b.appendChild(this.slotGrid(shown, i => { const s = store[i]; if (!s) return; const name = `${ITEMS[s.id].name}${s.n > 1 ? ' x' + s.n : ''}`; after(takeOne(i) ? `Took ${name}` : 'Backpack full.'); }));
    const t = el('button', 'btn wide', 'Take all'); t.onclick = () => {
      let full = false; for (let i = store.length - 1; i >= 0; i--) if (!takeOne(i)) full = true;
      after(full ? 'Backpack full. The rest stays here.' : null);
    };
    b.appendChild(t);
  },
  openBag(bag) {
    this.openLoot('Your lost backpack', bag.items, store => { if (!store.length) { S.bags.splice(S.bags.indexOf(bag), 1); scene().renderBags(); this.toast('Got everything back!'); } });
  },

  // ---------- travel: the world map ----------
  openTravel(selId) {
    refreshEvents(); save();
    const here = getMap(S.map, S.events);
    const places = [...MAP_ORDER.map(id => ({ id, m: MAPS[id] })), ...S.events.filter(e => e.until > Date.now() || 'ev:' + e.id === S.map).map(e => ({ id: 'ev:' + e.id, m: getMap('ev:' + e.id, S.events) }))];
    if (!selId || !places.some(p => p.id === selId)) selId = (places.find(p => p.id !== S.map) || places[0]).id;
    const b = this.open('travel', 'World map', selId);
    const map = el('div', 'wmap'); map.style.backgroundImage = `url(${worldMapImage()})`;
    for (const { id, m } of places) {
      const pin = el('button', 'wpin' + (id === S.map ? ' here' : '') + (id === selId ? ' sel' : '') + (m.event ? ' ev' : ''));
      pin.style.left = m.pos[0] * 100 + '%'; pin.style.top = m.pos[1] * 100 + '%';
      const bag = S.bags.some(x => x.map === id);
      pin.innerHTML = `<span class="dot t${m.tier}">${m.tier ? 'T' + m.tier : '⌂'}</span><small>${id === S.map ? '📍 ' : ''}${m.name}</small>${bag ? '<span class="bagmark">🎒</span>' : ''}`;
      pin.onclick = () => this.openTravel(id);
      map.appendChild(pin);
    }
    b.appendChild(map);
    const sel = places.find(p => p.id === selId).m;
    const box = el('div', 'recipe wsel');
    const c = tripCost(here.pos, sel.pos);
    const ev = sel.event, left = ev ? (ev.until - Date.now()) / 1000 : 0;
    box.innerHTML = `<div class="tier t${sel.tier}">${sel.tier ? 'T' + sel.tier : '⌂'}</div><div class="grow"><b>${sel.name}</b>${ev ? ` <small class="why">${left > 0 ? 'gone in ' + fmt(left) : 'disappearing'}</small>` : ''}${S.bags.some(x => x.map === selId) ? ' <small class="why">your lost bag is here</small>' : ''}<br><small>${sel.desc}</small>` +
      (selId === S.map ? '<br><small class="trip">You are here.</small>' : `<br><small class="trip">Trip: 🍖 -${c.hunger} food · 💧 -${c.thirst} water</small>`) + '</div>';
    if (selId !== S.map) { const go = el('button', 'btn', 'Go'); go.onclick = () => { this.close(); scene().travel(selId); }; box.appendChild(go); }
    b.appendChild(box);
    b.appendChild(el('p', 'muted', 'Travelling costs a little food and water, nothing else. Places with a dashed ring are temporary: they have better loot and vanish after a few hours, and new ones show up. What you take there stays gone until the place disappears. A bag you lose in one is moved home when it vanishes.'));
  },

  // ---------- death ----------
  showDeath(hadItems, mapName) {
    const b = this.open('death', 'You went down');
    b.appendChild(el('p', null, hadItems ? `Everything you carried is in a bag where you fell in <b>${mapName}</b>. Nothing can take it. Go back and pick it up.` : 'You had nothing on you, so nothing was lost.'));
    b.appendChild(el('p', 'muted', 'You keep your cogs, your base, your chest and your crafting jobs.'));
    const w = el('button', 'btn wide', 'Wake up at home'); w.onclick = () => { this.close(); scene().respawnHome(); };
    b.appendChild(w);
    $('#panel .close').style.display = 'none';
  },

  // ---------- menu / saves ----------
  openMenu() {
    const b = this.open('menu', 'Menu');
    const sv = el('button', 'btn wide', 'Save now'); sv.onclick = () => { scene().savePos(); this.toast('Saved.'); }; b.appendChild(sv);
    b.appendChild(el('h3', null, 'Move your save to another phone'));
    b.appendChild(el('p', 'muted', 'Export makes a save code. Copy it (or download the file), send it to yourself, then use Import on the other phone.'));
    const ex = el('button', 'btn wide', 'Export save'); b.appendChild(ex);
    const ta = el('textarea'); ta.placeholder = 'Your save code appears here, or paste a code here to import.'; b.appendChild(ta);
    const row = el('div', 'row'); b.appendChild(row);
    const cp = el('button', 'btn', 'Copy'); const dl = el('button', 'btn', 'Download file'); const im = el('button', 'btn', 'Import pasted code'); const fl = el('button', 'btn', 'Import file');
    row.append(cp, dl, im, fl);
    ex.onclick = () => { scene().savePos(); ta.value = exportCode(); ta.select(); };
    cp.onclick = async () => { if (!ta.value) ta.value = exportCode(); try { await navigator.clipboard.writeText(ta.value); this.toast('Copied!'); } catch { ta.select(); document.execCommand('copy'); this.toast('Copied.'); } };
    dl.onclick = () => { const code = exportCode(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' })); a.download = `scrapstead-save-${new Date().toISOString().slice(0, 10)}.txt`; document.body.appendChild(a); a.click(); a.remove(); };
    const doImport = text => { try { if (!confirm('Replace your current progress with this save?')) return; importCode(text); location.reload(); } catch (e) { alert('Could not import: ' + e.message); } };
    im.onclick = () => doImport(ta.value);
    fl.onclick = () => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.txt,.json,text/plain'; f.onchange = async () => { const t = await f.files[0].text(); doImport(t); }; f.click(); };
    b.appendChild(el('h3', null, 'Survivor'));
    b.appendChild(this.levelBox());
    b.appendChild(el('h3', null, 'Zombie hordes'));
    b.appendChild(el('p', 'muted', 'When switched on, a horde attacks your base every so often while you are at home. They smash walls, doors and fences to get to you. Beat them for a reward pile and lots of XP. Each horde is a bit bigger than the last. If you are away when it is due, it waits until you come home.'));
    const hs = el('div', 'seg');
    const opts = [[0, 'Off'], [2 * 3600, 'Every 2h'], [6 * 3600, 'Every 6h'], [12 * 3600, 'Every 12h'], [24 * 3600, 'Every 24h']];
    for (const [sec, name] of opts) {
      const on = sec === 0 ? !S.horde.on : S.horde.on && S.horde.every === sec;
      const t = el('button', 'tab' + (on ? ' on' : ''), name);
      t.onclick = () => { setHorde(sec > 0, sec || null); save(); this.toast(sec ? `Hordes on. The first one comes in ${fmt(sec)}.` : 'Hordes off.'); this.refresh(); this.openMenu(); };
      hs.appendChild(t);
    }
    b.appendChild(hs);
    if (S.horde.on) {
      const left = (S.horde.next - Date.now()) / 1000;
      b.appendChild(el('p', null, `Next horde: <b>wave ${S.horde.wave + 1}</b>, ${left > 0 ? 'in ' + fmt(left) : 'as soon as you are home'}.`));
      const now = el('button', 'btn wide', '🧟 Bring the next horde now'); now.disabled = S.map !== 'home' || !!(scene() && scene().horde);
      now.onclick = () => { S.horde.next = Date.now(); save(); this.close(); scene().checkHorde(); };
      b.appendChild(now);
      if (S.map !== 'home') b.appendChild(el('p', 'muted', 'Go home to call a horde early.'));
    }
    b.appendChild(el('h3', null, 'Help'));
    const h = el('button', 'btn wide ghost', 'How to play'); h.onclick = () => this.showIntro(); b.appendChild(h);
    const inst = el('button', 'btn wide ghost', 'Install on your phone'); inst.onclick = () => this.showInstall(); b.appendChild(inst);
    b.appendChild(el('h3', null, 'Danger zone'));
    const rs = el('button', 'btn wide danger', 'Start over (delete progress)'); rs.onclick = () => { if (confirm('Delete ALL progress? Export first if unsure.') && confirm('Really delete everything?')) { wipeSave(); window.SCENE = null; location.reload(); } }; b.appendChild(rs);
    b.appendChild(el('p', 'muted small', 'Scrapstead · personal build, no ads, no purchases. All art drawn in code. Engine: Phaser (MIT license).'));
  },
  showIntro() {
    const b = this.open('intro', 'Welcome to Scrapstead');
    b.innerHTML += `<ul class="help">
      <li><b>Move</b> by dragging anywhere on the left side of the screen.</li>
      <li><b>Action button</b> (bottom right) chops, mines, gathers, attacks and opens things. Hold it to keep going.</li>
      <li><b>Craft</b> a stone axe and pickaxe first. They work twice as fast and last for hundreds of uses.</li>
      <li><b>Build</b> a workbench, campfire, furnace, chests and garden beds at home. Timers run in real time, even when the game is closed.</li>
      <li><b>Cogs</b> (top right) finish any timer instantly. You find them in crates, wrecks and on zombies.</li>
      <li><b>Food and water</b> bars (top left) drain slowly while you play. Eat with the Eat button, drink water or tea, or drink at a pond or your well. If a bar runs empty you slowly lose health, but it never kills you.</li>
      <li><b>Travel</b> from the signpost on the world map. A trip costs a little food and water. Pine Hollow is calm, Ashgrove Street is dangerous, the Rail Yard holds the best materials, and temporary places pop up with extra loot.</li>
      <li><b>Supply drops</b> fall on dangerous maps now and then. Follow the yellow arrow, but they are guarded.</li>
      <li><b>Sneak</b> (👣) to walk quietly: zombies notice you much later, and hitting one that hasn't seen you does double damage. Guns are loud and pull zombies to you.</li>
      <li><b>Survivor level</b> goes up as you play and gives more health, damage and faster crafting.</li>
      <li><b>Hordes</b> are off until you switch them on in the menu.</li>
      <li><b>Tiers</b>: better tools let you gather better materials (old oaks need a metal axe, ironwood and titanium need steel). Tap a station or wall at home to upgrade it.</li>
      <li><b>If you fall</b>, your backpack stays where you died. Nothing can take it. You keep your base and cogs.</li>
      <li>The game saves by itself. Use Menu → Export save to move to another phone.</li></ul>`;
    const ok = el('button', 'btn wide', "Let's go"); ok.onclick = () => this.close(); b.appendChild(ok);
  },
  showInstall() {
    const b = this.open('install', 'Install on your phone');
    b.innerHTML += `<h3>iPhone (Safari)</h3><ol class="help"><li>Open this page in Safari.</li><li>Tap the Share button.</li><li>Tap <b>Add to Home Screen</b>, then Add.</li><li>Start the game from the new icon. It runs fullscreen and works offline.</li></ol>
      <h3>Android (Chrome)</h3><ol class="help"><li>Open this page in Chrome.</li><li>Tap the ⋮ menu.</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li></ol>
      <p class="muted">Each phone keeps its own save. Use Export / Import in the menu to move your progress.</p>`;
  },
};
