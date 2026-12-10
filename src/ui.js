// HTML menus and HUD drawn on top of the game canvas.
import { ITEMS } from './data/items.js';
import { RECIPES, STATIONS } from './data/recipes.js';
import { BUILDINGS } from './data/buildings.js';
import { MAPS, MAP_ORDER } from './data/maps.js';
import { S, save, addItem, count, avail, has, take, canCraft, queueCraft, rushCost, rushJob, rushGroup, stationBuilt, canFit, exportCode, importCode, wipeSave, RUSH_SECONDS_PER_COG, EQUIP_SLOTS, slotFor, equip, unequip, armorReduce, builtCount, upgradeInfo, upgradeBuilding, refundOf, useBagUpgrade } from './state.js';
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
    $('#map-name').textContent = def.name + (def.tier ? ` · Tier ${def.tier}` : '');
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
    const food = S.inv.reduce((t, s) => t + (s && (ITEMS[s.id].food || ITEMS[s.id].heal) ? s.n : 0), 0);
    $('#eat-count').textContent = food;
    $('#btn-eat').classList.toggle('dim', food === 0);
    const used = S.inv.filter(Boolean).length;
    $('#bag-count').textContent = `${used}/${S.inv.length}`;
    $('#bag-count').classList.toggle('full', used === S.inv.length);
    const rg = S.equip.ranged, rd = rg && ITEMS[rg.id].ranged;
    $('#btn-shoot').classList.toggle('on', !!rd);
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

  // ---------- generic panel ----------
  open(kind, title, data) {
    this.panelKind = kind; this.panelData = data;
    $('#overlay').classList.add('on');
    const p = $('#panel'); p.innerHTML = '';
    const head = el('div', 'phead', `<h2>${title}</h2>`);
    const x = el('button', 'close', '✕'); x.onclick = () => this.close(); head.appendChild(x);
    p.appendChild(head);
    const body = el('div', 'pbody'); p.appendChild(body);
    this.panel = body; window.JOY = { x: 0, y: 0 };
    return body;
  },
  close() { $('#tip').classList.remove('on'); $('#overlay').classList.remove('on'); this.panel = null; this.panelKind = null; save(); },
  rerender() {
    const k = this.panelKind, d = this.panelData;
    if (!k) return;
    const fns = { inv: () => this.openInventory(d), craft: () => this.openCraft(d), build: () => this.openBuild(), building: () => this.openBuilding(d), bag: () => this.openBag(d), loot: () => this.openLoot(d.title, d.store, d.onChange, d.note), travel: () => this.openTravel() };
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
        (d.durability ? `<p>Durability: ${s.d} / ${d.durability} uses</p>` : '') +
        (d.armor ? `<p>Armor: ${Math.round(d.armor.reduce * 100)}% less damage (${EQUIP_SLOTS[d.armor.slot]})</p>` : '') +
        (d.ranged ? `<p>Ranged damage: ${d.ranged.dmg} · Range: ${Math.round(d.ranged.range / 64)} tiles${d.ranged.ammo ? ` · Ammo: ${ITEMS[d.ranged.ammo].name}` : ''}</p>` : '') +
        (d.weapon ? `<p>Damage: ${d.weapon}${d.tool ? ` · ${d.tool === 'axe' ? 'Chopping' : 'Mining'} power: ${d.power}x` : ''}</p>` : '');
      const row = el('div', 'row');
      if (slotFor(s.id)) { const q = el('button', 'btn', 'Equip'); q.onclick = () => { equip(sel); save(); this.toast(`Equipped ${d.name}.`); this.refresh(); this.openInventory(S.inv[sel] ? sel : -1); }; row.appendChild(q); }
      if (d.bag) { const e = el('button', 'btn', 'Use'); e.onclick = () => { const r = useBagUpgrade(sel); if (r === true) { save(); this.toast(`Backpack now has ${S.inv.length} slots!`); this.refresh(); this.openInventory(-1); } else this.toast(r || 'Cannot use that.'); }; row.appendChild(e); }
      if (d.food || d.heal) { const e = el('button', 'btn', d.food ? 'Eat' : 'Use'); e.onclick = () => { this.consume(sel); this.openInventory(S.inv[sel] ? sel : -1); }; row.appendChild(e); }
      const dr = el('button', 'btn ghost', 'Throw away'); dr.onclick = () => { if (confirm(`Throw away ${d.name}${s.n > 1 ? ' x' + s.n : ''}?`)) { S.inv[sel] = null; save(); this.openInventory(-1); this.refresh(); } };
      row.appendChild(dr); info.appendChild(row);
    } else info.innerHTML = `<p class="muted">Tap an item to see it. Armor and the bow need to be equipped (they show in the row above). Tools and melee weapons are used automatically: the best axe for trees, the best pickaxe for rocks and wrecks, the strongest weapon for zombies.</p>
      <p class="muted">Zombies slain: ${S.stats.kills} · Things crafted: ${S.stats.crafted}</p>`;
    b.appendChild(info);
  },
  consume(i) {
    const s = S.inv[i]; if (!s) return; const d = ITEMS[s.id]; const v = d.food || d.heal; if (!v) return;
    if (S.hp >= S.maxHp) { this.toast('You are already at full health.'); return; }
    S.hp = Math.min(S.maxHp, S.hp + v); s.n--; if (s.n <= 0) S.inv[i] = null;
    this.toast(`+${v} health`); save(); this.refresh();
  },
  quickEat() {
    const missing = S.maxHp - S.hp;
    if (missing <= 0) { this.toast('You are already at full health.'); return; }
    let best = -1, bestV = 0;
    S.inv.forEach((s, i) => { if (!s) return; const v = ITEMS[s.id].food || ITEMS[s.id].heal || 0; if (!v) return;
      const score = v <= missing ? v : -v; if (best < 0 || score > bestV) { best = i; bestV = score; } });
    if (best < 0) { this.toast('No food. Pick berries or cook mushrooms.'); return; }
    this.consume(best);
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

    if (bld.doneAt <= now) this.upgradeSection(bld, b);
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

  // ---------- travel ----------
  openTravel() {
    const b = this.open('travel', 'Travel');
    b.appendChild(el('p', 'muted', 'Travel is free. Resources and zombies come back each time you enter an area.'));
    for (const id of MAP_ORDER) {
      if (id === S.map) continue; const m = MAPS[id];
      const row = el('div', 'recipe');
      const bags = S.bags.filter(x => x.map === id).length;
      row.innerHTML = `<div class="tier t${m.tier}">${m.tier ? 'T' + m.tier : '⌂'}</div><div class="grow"><b>${m.name}</b>${bags ? ' <small class="why">your lost bag is here</small>' : ''}<br><small>${m.desc}</small></div>`;
      const go = el('button', 'btn', 'Go'); go.onclick = () => { this.close(); scene().travel(id); };
      row.appendChild(go); b.appendChild(row);
    }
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
      <li><b>Travel</b> from the signpost. Pine Hollow is calm, Ashgrove Street is dangerous but has scrap and tech, and the Rail Yard holds the best materials.</li>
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
