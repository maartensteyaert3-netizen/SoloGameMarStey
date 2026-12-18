// The world scene: builds a map from data, runs the player, nodes, zombies and base.
import { R, TILE, T, generateTextures, wallTex, doorTex, CLUTTER, macroTexture, roofTexture, heldTex, heldKind } from './art.js';
import { ITEMS } from './data/items.js';
import { Atmosphere } from './atmos.js';
import { View3D, webglOK } from './view3d.js';
import { NODES } from './data/nodes.js';
import { ENEMIES } from './data/enemies.js';
import { MAPS, getMap } from './data/maps.js';
import { BUILDINGS } from './data/buildings.js';
import { S, save, addItem, bestTool, wear, collectJobs, take, has, count, armorReduce, wearEquip, builtCount, drainSurvival, addXp, levelBonus, refreshEvents, tripCost, hordeSize, buildingMaxHp, buildingHp } from './state.js';
import { UI } from './ui.js';

const SPEED = 230;
const SNEAK_SPEED = 0.55, SNEAK_AGGRO = 0.45; // sneaking: slower, but zombies notice you much later
const DROP_EVERY = [240, 480]; // seconds between supply drops on a dangerous map
const HORDE_WARN = 20; // seconds of warning before a horde arrives
const SWING = 420; // ms between hits
const REACH = 50;

function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function rollDrops(list, times = 1) {
  const out = {};
  for (let t = 0; t < times; t++) for (const [id, min, max, ch] of list) {
    if (ch != null && Math.random() > ch) continue;
    const n = min + Math.floor(Math.random() * (max - min + 1));
    if (n > 0) out[id] = (out[id] || 0) + n;
  }
  return out;
}
function rectDist(px, py, x, y, w, h) { // distance from point to rect (x,y = top-left)
  const dx = Math.max(x - px, 0, px - (x + w)), dy = Math.max(y - py, 0, py - (y + h));
  return Math.hypot(dx, dy);
}

const doorStyle = def => (typeof def.door === 'string' ? def.door : 'wood');

export class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  create() { generateTextures(this); this.scene.start('world'); }
}

export class WorldScene extends Phaser.Scene {
  constructor() { super('world'); }

  create() {
    window.SCENE = this;
    refreshEvents();
    this.mapId = getMap(S.map, S.events) ? S.map : 'home';
    S.map = this.mapId;
    this.def = getMap(this.mapId, S.events);
    const [W, H] = this.def.size;
    this.W = W; this.H = H;
    this.rng = mulberry(this.def.seed);
    this.drng = mulberry(this.def.seed + 991); // decoration only, so it never shifts the map layout
    this.occ = new Uint8Array(W * H);
    this.occluders = []; this.roofs = []; this.houseRects = []; this.loots = []; this.houseWalls = new Set(); this.nodes = []; this.enemies = []; this.bObjs = new Map(); this.bagObjs = []; this.respawns = [];
    this.lastSwing = 0; this.actionHeld = false; this.facing = { x: 0, y: 1 }; this.walkT = 0; this.held = null; this.heldSwing = { v: 0 }; this.heldUse = null; this._heldIdle = null; this.aim = null;
    this.placing = null; this.dead = false; this.edgeTrees = []; this.sneak = false; this.drops = []; this.horde = null;
    this.nextDrop = this.def.safe ? Infinity : Date.now() + (DROP_EVERY[0] + Math.random() * (DROP_EVERY[1] - DROP_EVERY[0])) * 1000;

    this.physics.world.setBounds(0, 0, W * TILE, H * TILE);
    this.solids = this.physics.add.staticGroup();
    this.buildGround();
    this.buildPlayer();
    this.renderBuildings();
    this.renderBags();
    this.spawnInitialEnemies();

    this.cameras.main.setBounds(0, 0, W * TILE, H * TILE);
    this.cameras.main.startFollow(this.player.spr, true, 0.15, 0.15);
    this.cameras.main.setBackgroundColor('#20241c');
    // real 3D world drawn underneath; Phaser keeps the logic and the overlays (?2d = old look)
    this.v3 = null;
    if (window.USE3D) {
      this.v3 = new View3D(this); this.v3.bakeGround();
      this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
      const onRender = () => this.v3 && this.v3.render(this.game.loop.delta);
      this.game.events.on('postrender', onRender);
      this.events.once('shutdown', () => { this.game.events.off('postrender', onRender); this.v3 = null; });
    } else this.addMood();
    this.atmos = new Atmosphere(this); this.atmos.no2dLight = !!this.v3;
    for (const n of this.nodes) if (n.type === 'tree' || n.type === 'deadtree') this.atmos.addSwayer(n.spr, n.type === 'tree' ? 1 : 0.5);
    for (const t of this.edgeTrees || []) this.atmos.addSwayer(t, 0.8);
    this.events.once('shutdown', () => this.atmos.destroy());
    this.onResize(); this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));
    this.cameras.main.fadeIn(350, 0, 0, 0);

    this.keys = this.input.keyboard ? this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,C,F') : null;
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.tick() });
    this.time.addEvent({ delay: 10000, loop: true, callback: () => this.savePos() });

    UI.enterMap(this.def);
    if (!S.seenIntro) { S.seenIntro = true; UI.showIntro(); }
  }

  // Camera-wide colour grade: slightly desaturated and warm, with darker screen edges.
  addMood() {
    const cam = this.cameras.main;
    if (this.game.renderer.type !== Phaser.WEBGL || !cam.postFX) return;
    const cm = cam.postFX.addColorMatrix();
    cm.saturate(-0.12);
    cam.postFX.addVignette(0.5, 0.5, 1.1, 0.16);
  }

  onResize() {
    const cam = this.cameras.main; const { width, height } = this.scale;
    cam.setSize(width, height);
    cam.setZoom(Math.max(0.5, Math.min(width, height) / (9 * TILE)));
  }

  // ---------------------------------------------------------------- map gen
  buildGround() {
    const { W, H, def, rng } = this;
    const r = n => Math.floor(rng() * n);
    const g = [];
    for (let y = 0; y < H; y++) { const row = []; for (let x = 0; x < W; x++) {
      let t;
      t = def.ground === 'dry' ? T.DRY + r(2) : (rng() < 0.06 ? 3 : r(3));
      row.push(t);
    } g.push(row); }
    const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y][x] = t; };
    const blob = (cx, cy, rad, t) => { for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) if (x * x + y * y <= rad * rad + rng() * 2) set(cx + x, cy + y, t); };
    const city = def.ground === 'city';
    for (let i = 0; i < (W * H) / (city ? 14 : 22); i++) {
      const k = rng(); const key = city ? (k < 0.55 ? 'patch_dry' : k < 0.8 ? 'patch_dirt' : 'patch_dark') : (k < 0.35 ? 'patch_dirt' : k < 0.6 ? 'patch_dry' : 'patch_dark');
      // (rng calls kept identical so map layouts stay the same; only a share of the patches is drawn)
      const px = rng() * W * TILE, py = rng() * H * TILE, ps = (0.6 + rng() * 0.9) / R, pa = rng() * 360;
      this.drng(); void key; void px; void py; void ps; void pa; // blotch decals replaced by addMacro()
    }
    void blob;

    // spawn + exit
    if (this.mapId === 'home') {
      const a = def.buildArea;
      this.spawn = { x: (a.x + a.w / 2) * TILE, y: (a.y + a.h / 2) * TILE };
      this.markRect(a.x - 1, a.y - 1, a.w + 2, a.h + 2, 3);
            const sx = a.x - 2, sy = a.y + a.h + 1;
      for (let x = sx; x < a.x + a.w / 2; x++) set(x, sy + 1, T.PATH);
      for (let y = a.y + a.h / 2; y <= sy + 1; y++) set(a.x + a.w / 2, y, T.PATH);
      this.sign = { x: sx * TILE + 32, y: (sy + 1) * TILE };
      this.markRect(sx - 1, sy - 1, 3, 3, 1);
    } else {
      const sy = Math.floor(H / 2);
      this.spawn = { x: 3.5 * TILE, y: (sy + 0.5) * TILE };
      this.sign = { x: 2 * TILE, y: (sy - 1) * TILE };
      this.markRect(0, sy - 3, 6, 7, 3);
      for (let x = 0; x < 6; x++) set(x, sy, T.PATH);
    }

    // roads
    this.roadTiles = [];
    if (def.roads > 0) {
      const hy = Math.floor(H * 0.42), vx = Math.floor(W * 0.58);
      for (let x = 0; x < W; x++) {
        for (let k = -2; k <= 2; k++) {
          const t = Math.abs(k) === 2 ? T.WALK : k === 0 ? T.ROAD_H : (rng() < 0.2 ? T.ASPH_CRACK : T.ASPH);
          set(x, hy + k, t); if (this.occ[(hy + k) * W + x] !== 3) this.occ[(hy + k) * W + x] = 2;
          if (Math.abs(k) < 2) this.roadTiles.push([x, hy + k]);
        }
      }
      if (def.roads > 1) for (let y = 0; y < H; y++) for (let k = -2; k <= 2; k++) {
        const x = vx + k; const onH = Math.abs(y - hy) <= 1;
        const t = Math.abs(k) === 2 ? (onH ? T.ASPH : T.WALK) : k === 0 ? (onH ? T.ASPH : T.ROAD_V) : (rng() < 0.2 ? T.ASPH_CRACK : T.ASPH);
        set(x, y, t); if (this.occ[y * W + x] !== 3) this.occ[y * W + x] = 2;
        if (Math.abs(k) < 2) this.roadTiles.push([x, y]);
      }
    }

    // railway tracks (Rail Yard): rows of track across the map; containers like to sit on them
    this.railRows = []; this.railTiles = [];
    for (let i = 0; i < (def.rails || 0); i++) {
      const y = Math.floor(H * (0.16 + i * 0.68 / Math.max(1, def.rails - 1))); this.railRows.push(y);
      for (let x = 0; x < W; x++) { if (this.occ[y * W + x] !== 3) { this.occ[y * W + x] = 2; this.railTiles.push([x, y]); } set(x, y, T.DIRT); }
    }

    // houses
    for (const hs of def.houses) for (let n = 0; n < hs.count; n++) this.placeHouse(hs, g, set);

    // ground layer
    const map = this.make.tilemap({ tileWidth: TILE * R, tileHeight: TILE * R, width: W, height: H });
    const ts = map.addTilesetImage('tiles', 'tiles', TILE * R, TILE * R, 0, 0);
    const layer = map.createBlankLayer('ground', ts, 0, 0);
    layer.putTilesAt(g, 0, 0);
    layer.setScale(1 / R).setDepth(-10);
    this.groundGrid = g;

    for (const y of this.railRows) for (let x = 0; x < W; x++) this.add.image(x * TILE, y * TILE + 32, 'rail').setOrigin(0, 0.5).setScale(1 / R).setDepth(-6);

    // decals
    for (let i = 0; i < (W * H) / 30; i++) {
      const x = rng() * W * TILE, y = rng() * H * TILE;
      const tile = g[Math.floor(y / TILE)][Math.floor(x / TILE)];
      const key = tile >= T.ASPH && tile <= T.WALK ? (rng() < 0.5 ? 'puddle' : 'debris') : (rng() < 0.7 ? 'leafdecal' : 'debris');
      this.add.image(x, y, key).setScale(1 / R).setDepth(-5).setAlpha(0.8).setAngle(rng() * 20 - 10);
    }

    this.softenGround(g);
    this.addMacro();
    this.addClutter(g);
    this.addRoofs();

    // exit sign
    this.add.image(this.sign.x, this.sign.y, 'sign').setOrigin(0.5, 1).setScale(1 / R).setDepth(this.sign.y);
    this.signGlow = this.add.image(this.sign.x, this.sign.y - 8, 'ring').setScale(1 / R * 1.2).setDepth(-4).setAlpha(0.7);
    this.tweens.add({ targets: this.signGlow, alpha: 0.2, duration: 900, yoyo: true, repeat: -1 });
    this.addSolid(this.sign.x, this.sign.y - 6, 12, 10);

    // scatter nodes
    this.scatterSpecs = def.scatter;
    for (const sc of def.scatter) for (let n = 0; n < sc.count; n++) this.placeNode(sc.node);

    if (def.ground === 'city') this.placeHoloPosts(g);

    // map edge: a ring of dense trees / rubble so it does not look cut off
    for (let x = 0; x < W; x += 1) { this.edgeDeco(x, -0.3); this.edgeDeco(x, H + 0.4); }
    for (let y = 0; y < H; y += 1) { this.edgeDeco(-0.4, y + 0.5); this.edgeDeco(W + 0.4, y + 0.5); }
  }

  // Big soft light/dark and colour variation over the whole map (one stretched image).
  addMacro() {
    const key = macroTexture(this, 'macro_' + this.mapId + '_' + this.def.seed, this.W, this.H, (this.def.seed | 0) % 100000, this.def.ground);
    this.add.image(0, 0, key).setOrigin(0).setDisplaySize(this.W * TILE, this.H * TILE).setDepth(-9).setAlpha(0.55);
  }
  // Grass clumps, flowers, leaves, stones, litter: hundreds of small details drawn with one Blitter.
  addClutter(g) {
    const { W, H } = this, r = this.drng;
    const bl = this.add.blitter(0, 0, 'clutter').setScale(1 / R).setDepth(-6);
    const kind = this.def.ground;
    const nat = kind === 'dry' ? CLUTTER.dry : CLUTTER.nature;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = g[y][x]; let list = null, n = 0;
      if (t <= 5) { list = nat; n = kind === 'city' ? 0.9 : 1.6; }
      else if (t === T.DIRT || t === T.PATH) { list = ['stones', 'stones2', 'leaves2', 'twig']; n = 0.5; }
      else if (t >= T.ASPH && t <= T.WALK) { list = CLUTTER.city; n = 0.35; }
      else if (t === T.FLOOR_WOOD || t === T.FLOOR_TILE || t === T.RUBBLE) { list = CLUTTER.floor; n = 0.6; }
      if (!list) continue;
      if (kind === 'city' && t <= 5 && r() < 0.25) list = CLUTTER.city;
      let k = Math.floor(n) + (r() < n % 1 ? 1 : 0);
      while (k-- > 0) {
        const name = list[Math.floor(r() * list.length)];
        const b = bl.create((x * TILE + r() * TILE) * R, (y * TILE + r() * TILE) * R, name);
        b.flipX = r() < 0.5;
        const fr = b.frame; b.x -= fr.width / 2; b.y -= fr.height * 0.85;
      }
    }
  }

  // Blend hard tile edges: soft dirt spill around paths, grass tufts creeping over borders.
  softenGround(g) {
    const { W, H } = this, r = this.drng;
    const soft = t => t === T.PATH || t === T.DIRT;
    const grassy = t => t <= 5;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = g[y][x];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = g[ny][nx];
        const ex = (x + 0.5 + dx * 0.5) * TILE, ey = (y + 0.5 + dy * 0.5) * TILE;
        if (soft(t) && grassy(n)) { // dirt spilling into the grass
          for (let k = 0; k < 2; k++) this.add.image(ex + (dy ? (r() - 0.5) * TILE : dx * 6), ey + (dx ? (r() - 0.5) * TILE : dy * 6), 'dirt_soft').setScale((0.5 + r() * 0.3) / R).setAngle(r() * 360).setDepth(-8).setAlpha(0.95);
        }
        if (grassy(t) && !grassy(n) && n !== T.WALK && r() < 0.6) { // grass creeping over the edge
          for (let k = 0; k < 2; k++) this.add.image(ex + (dy ? (r() - 0.5) * TILE : -dx * 2), ey + (dx ? (r() - 0.5) * TILE : -dy * 2) + 4, 'tuft').setScale((0.7 + r() * 0.5) / R).setFlipX(r() < 0.5).setDepth(-6);
        }
      }
    }
  }

  // Futuristic touch in the city: broken holo sign posts along the sidewalks.
  placeHoloPosts(g) {
    const { W, H } = this, r = this.drng;
    let placed = 0;
    for (let tries = 0; tries < 400 && placed < 7; tries++) {
      const x = 1 + Math.floor(r() * (W - 2)), y = 1 + Math.floor(r() * (H - 2));
      if (g[y][x] !== T.WALK) continue;
      const o = this.occ[y * W + x]; if (o === 1 || o === 3) continue;
      this.occ[y * W + x] = 1;
      const px = x * TILE + 20, py = (y + 1) * TILE - 10;
      this.add.image(px, py, 'holo_post').setOrigin(0.25, 0.94).setScale(1 / R).setDepth(py);
      const gl = this.add.image(px + 22, py - 52, 'glow').setScale(1.3).setTint(0x40e0e8).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.35).setDepth(py + 1);
      this.tweens.add({ targets: gl, alpha: 0.12, duration: 80 + r() * 120, yoyo: true, repeat: -1, repeatDelay: 1500 + r() * 4000 });
      this.addSolid(px, py - 4, 14, 10);
      placed++;
    }
  }

  edgeDeco(tx, ty) {
    const city = this.def.ground === 'city';
    const key = city ? (this.rng() < 0.5 ? 'tree_dead' : 'tree_pine') : (this.rng() < 0.5 ? 'tree_pine' : (this.rng() < 0.5 ? 'tree_oak' : 'tree_oak2'));
    (this.edgeTrees = this.edgeTrees || []).push(this.add.image(tx * TILE + (this.rng() - 0.5) * 20, ty * TILE + 40, key).setOrigin(0.5, 1).setScale(1 / R).setDepth(ty * TILE + 40).setTint(0xb8b8b8));
  }

  markRect(x, y, w, h, v) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.W && j < this.H) this.occ[j * this.W + i] = v; }
  rectFree(x, y, w, h, allowRoad = false) {
    if (x < 1 || y < 1 || x + w > this.W - 1 || y + h > this.H - 1) return false;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const o = this.occ[j * this.W + i]; if (o && !(allowRoad && o === 2)) return false; }
    return true;
  }

  placeHouse(hs, g, set) {
    const rng = this.rng; const r = n => Math.floor(rng() * n);
    const w = hs.w[0] + r(hs.w[1] - hs.w[0] + 1), h = hs.h[0] + r(hs.h[1] - hs.h[0] + 1);
    for (let tries = 0; tries < 300; tries++) {
      const x = 2 + r(this.W - w - 4), y = 2 + r(this.H - h - 4);
      if (!this.rectFree(x - 1, y - 1, w + 2, h + 3)) continue;
      this.markRect(x - 1, y - 1, w + 2, h + 3, 1);
      const floor = hs.style === 'concrete' ? T.FLOOR_TILE : T.FLOOR_WOOD;
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, rng() < 0.18 ? T.RUBBLE : floor);
      for (let i = x - 1; i <= x + w; i++) if (rng() < 0.5) set(i, y + h, T.DIRT);
      const door = x + 1 + r(w - 3);
      const style = hs.style;
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
        const edge = i === x || i === x + w - 1 || j === y || j === y + h - 1;
        if (!edge) continue;
        if (j === y + h - 1 && (i === door || i === door + 1)) continue; // doorway
        const roll = rng();
        if (roll < 0.1) { set(i, j, T.RUBBLE); continue; } // collapsed section
        const horiz = j === y || j === y + h - 1;
        const key = roll < 0.3 ? 'wallb_' + style : (horiz && roll > 0.78 ? 'wallw_' + style : 'wall_' + style);
        this.addWall(i, j, key);
      }
      // loot inside
      const inner = [];
      for (let j = y + 1; j < y + h - 1; j++) for (let i = x + 1; i < x + w - 1; i++) inner.push([i, j]);
      const nLoot = 1 + r(3);
      for (let k = 0; k < nLoot && inner.length; k++) {
        const [i, j] = inner.splice(r(inner.length), 1)[0];
        this.spawnNode(rng() < 0.7 ? 'crate' : 'barrel', i, j);
      }
      for (let k = 0; k < 3; k++) this.add.image((x + rng() * w) * TILE, (y + rng() * h) * TILE, 'debris').setScale(1 / R).setDepth(-5);
      this.houseRects.push({ x, y, w, h, style });
      return true;
    }
    return false;
  }

  // roofs over generated houses; they fade away while you are inside or right behind them
  addRoofs() {
    this.houseRects.forEach((hr, i) => {
      const sd = (this.def.seed | 0) % 100000; const key = roofTexture(this, 'roof_' + this.mapId + '_' + sd + '_' + i, hr.w, hr.h, hr.style, sd * 31 + i * 7 + 1);
      const img = this.add.image(hr.x * TILE - 8, hr.y * TILE - 48 - 26, key).setOrigin(0, 0).setDepth((hr.y + hr.h) * TILE + 2);
      img.hr = hr; this.roofs.push(img);
    });
  }
  updateRoofs(dt) {
    if (!this.roofs.length) return;
    const px = this.player.z.x, py = this.player.z.y, k = Math.min(1, dt / 120);
    for (const img of this.roofs) {
      const hr = img.hr, x0 = hr.x * TILE, x1 = (hr.x + hr.w) * TILE, y0 = hr.y * TILE, y1 = (hr.y + hr.h) * TILE;
      let target = 1;
      if (px > x0 + 6 && px < x1 - 6 && py > y0 + 6 && py < y1 - 2) target = 0; // inside
      else if (px > x0 - 20 && px < x1 + 20 && py > y0 - 80 && py <= y0 + 6) target = 0.35; // behind it
      if (img.alpha !== target) img.alpha = Math.abs(target - img.alpha) < 0.02 ? target : img.alpha + (target - img.alpha) * k;
    }
  }

  addWall(tx, ty, key) {
    const bottom = (ty + 1) * TILE;
    const img = this.add.image(tx * TILE + 32, bottom, key).setOrigin(0.5, 1).setScale(1 / R).setDepth(bottom);
    this.occluders.push(img); this.houseWalls.add(tx + ',' + ty);
    const z = this.addSolid(tx * TILE + 32, ty * TILE + 32, TILE, TILE);
    return { img, z };
  }

  addSolid(cx, cy, w, h) {
    const z = this.add.zone(cx, cy, w, h);
    this.solids.add(z);
    return z;
  }

  placeNode(type) {
    const def = NODES[type]; const rng = this.rng;
    const tw = def.tw || (type === 'car' || type === 'container' || type === 'fuselage' ? 3 : type === 'drone' ? 2 : 1);
    for (let tries = 0; tries < 40; tries++) {
      let x, y;
      if (type === 'car' && this.roadTiles.length && rng() < 0.75) { [x, y] = this.roadTiles[Math.floor(rng() * this.roadTiles.length)]; }
      else if (type === 'container' && this.railTiles.length && rng() < 0.6) { [x, y] = this.railTiles[Math.floor(rng() * this.railTiles.length)]; }
      else { x = 1 + Math.floor(rng() * (this.W - 2)); y = 1 + Math.floor(rng() * (this.H - 2)); }
      if (!this.rectFree(x, y, tw, 1, type === 'car' || type === 'barrel' || type === 'crate' || type === 'container' || type === 'mil_crate')) continue;
      this.markRect(x, y, tw, 1, 1);
      const key = `${type}:${x},${y}`;
      const until = this.def.regrow && S.cut[this.mapId] && S.cut[this.mapId][key];
      if (until && until > Date.now()) { // harvested earlier and still regrowing
        this.respawns.push({ n: { type, tx: x, ty: y, tw, x: (x + tw / 2) * TILE, y: (y + 1) * TILE, key }, at: until });
        return null;
      }
      const n = this.spawnNode(type, x, y, tw); n.key = key; return n;
    }
  }

  spawnNode(type, tx, ty, tw = 1) {
    const def = NODES[type];
    const x = (tx + tw / 2) * TILE + (tw === 1 ? (Math.random() - 0.5) * 18 : 0);
    const y = (ty + 1) * TILE - 12 + (Math.random() - 0.5) * 10;
    const key = def.textures[Math.floor(Math.random() * def.textures.length)];
    const flat = def.drink; // ponds lie flat on the ground
    const spr = this.add.image(x, y, key).setOrigin(0.5, type === 'car' ? 0.82 : type === 'container' ? 0.86 : type === 'fuselage' ? 0.84 : flat ? 0.7 : 0.92).setScale(1 / R).setDepth(flat ? -4 : y);
    if ((type === 'car' || type === 'container' || type === 'fuselage') && Math.random() < 0.5) spr.setFlipX(true);
    if (def.solid) this.occluders.push(spr);
    const n = { type, def, spr, x, y, tx, ty, tw, hp: def.hp };
    if (def.solid) { const [bw, bh] = def.body; n.z = this.addSolid(x, y - bh / 2 + 4, bw, bh); n.rect = [x - bw / 2, y - bh + 4, bw, bh]; }
    else n.rect = flat ? [x - 58, y - 30, 116, 40] : [x - 18, y - 22, 36, 26];
    if (type === 'drone') {
      n.glow = this.add.image(x, y - 22, 'glow').setScale(1.2).setTint(0x44e0e0).setBlendMode(Phaser.BlendModes.ADD).setDepth(y + 1).setAlpha(0.5);
      this.tweens.add({ targets: n.glow, alpha: 0.15, duration: 700 + Math.random() * 600, yoyo: true, repeat: -1 });
    }
    this.nodes.push(n);
    return n;
  }

  // ---------------------------------------------------------------- player
  buildPlayer() {
    const p = S.pos && S.posMap === this.mapId ? S.pos : this.spawn;
    const z = this.add.zone(p.x, p.y, 26, 14);
    this.physics.add.existing(z);
    z.body.setCollideWorldBounds(true);
    this.physics.add.collider(z, this.solids);
    const spr = this.add.sprite(p.x, p.y + 7, 'player0').setOrigin(0.5, 0.94).setScale(1 / R);
    this.player = { z, spr };
  }

  savePos() {
    if (this.dead) return;
    S.pos = { x: this.player.z.x, y: this.player.z.y }; S.posMap = this.mapId;
    save();
  }

  // ---------------------------------------------------------------- base buildings
  // rot: 0 = normal, 1 = turned (footprint w/h swapped), 2 = mirrored, 3 = turned + mirrored
  dims(def, rot) { return rot % 2 ? [def.h, def.w] : [def.w, def.h]; }
  nextRot(def, rot) {
    if (def.floor) return rot;
    if (def.wall || def.door) return (rot + 1) % 2;
    if (def.facing) return (rot + 1) % 4; // front, side, back, other side
    if (def.w === def.h) return rot === 0 ? 2 : 0;
    return (rot + 1) % 4;
  }
  texFor(type, rot, stage) {
    const def = BUILDINGS[type];
    if (def.floor) return def.tex || 'b_floor';
    if (def.garden) return 'b_garden' + (stage || 0);
    if (def.facing) { const k = 'b_' + type + ['', '_s', '_b', '_s'][rot % 4]; return this.textures.exists(k) ? k : 'b_' + type; }
    const v = 'b_' + type + '_v';
    return rot % 2 && this.textures.exists(v) ? v : 'b_' + type;
  }
  // which sides a wall at (tx,ty) connects to: neighbours, plus its own direction unless it is a corner/junction
  wallMask(tx, ty, rot, exclude) {
    const at = (x, y) => S.buildings.some(o => o !== exclude && (BUILDINGS[o.type].wall || BUILDINGS[o.type].door) && o.tx === x && o.ty === y);
    let m = (at(tx, ty - 1) ? 1 : 0) | (at(tx + 1, ty) ? 2 : 0) | (at(tx, ty + 1) ? 4 : 0) | (at(tx - 1, ty) ? 8 : 0);
    if (!((m & 10) && (m & 5))) m |= rot % 2 ? 5 : 10;
    return m;
  }
  wallRects(mask, x0, y0) { // collision boxes [cx, cy, w, h]
    const A = 21, B = 43, out = [];
    if (mask & 10) { const l = mask & 8 ? 0 : A, r = mask & 2 ? 64 : B; out.push([x0 + (l + r) / 2, y0 + 32, r - l, B - A]); }
    if (mask & 5) { const t = mask & 1 ? 0 : A, b = mask & 4 ? 64 : B; out.push([x0 + 32, y0 + (t + b) / 2, B - A, b - t]); }
    return out;
  }
  refreshWallsAround(tx, ty) {
    for (const o of S.buildings) {
      if (!(BUILDINGS[o.type].wall || BUILDINGS[o.type].door) || (this.placing && o === this.placing.move)) continue;
      if (Math.abs(o.tx - tx) + Math.abs(o.ty - ty) === 1) this.drawBuilding(o);
    }
  }
  buildingSprites(type, rot, x0, y0, w, h, stage, mask) {
    const def = BUILDINGS[type]; const flip = rot >= 2;
    if (def.door) return [this.add.image(x0 + 32, y0 + TILE, doorTex(this, rot % 2 ? 'v' : 'h', false, doorStyle(def))).setOrigin(0.5, 1).setScale(1 / R).setDepth(y0 + TILE)];
    if (def.wall) {
      const key = wallTex(this, def.wall.replace('wall_', ''), mask == null ? (rot % 2 ? 5 : 10) : mask);
      return [this.add.image(x0 + 32, y0 + TILE, key).setOrigin(0.5, 1).setScale(1 / R).setDepth(y0 + TILE)];
    }
    const key = this.texFor(type, rot, stage);
    if (def.floor) return [this.add.image(x0, y0, key).setOrigin(0).setScale(1 / R).setDepth(-3)];
    if (def.garden) return [this.add.image(x0, y0, key).setOrigin(0).setScale(1 / R).setDepth(-2).setFlipX(flip)];
    const bottom = y0 + h;
    return [this.add.image(x0 + w / 2, bottom - 2, key).setOrigin(0.5, 1).setScale(1 / R).setDepth(bottom).setFlipX(flip)];
  }
  solidRect(def, rot, x0, y0, w, h) {
    if (def.door) return rot % 2 ? [x0 + 32, y0 + 32, 22, 64] : [x0 + 32, y0 + 32, 64, 22];
    return [x0 + w / 2, y0 + h / 2 + 4, w - 6, h - 10];
  }
  renderBuildings() {
    if (this.mapId !== 'home') return;
    for (const b of S.buildings) this.drawBuilding(b);
  }
  drawBuilding(b) {
    this.removeBuilding(b);
    const def = BUILDINGS[b.type]; const now = Date.now(); const rot = b.rot || 0;
    const [tw, th] = this.dims(def, rot);
    const x0 = b.tx * TILE, y0 = b.ty * TILE, w = tw * TILE, h = th * TILE;
    const objs = [], zs = []; let label = null, stage;
    const done = b.doneAt <= now;
    if (!done) {
      for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) objs.push(this.add.image(x0 + i * TILE, y0 + j * TILE, 'b_scaffold').setOrigin(0).setScale(1 / R).setDepth(y0 + (j + 1) * TILE - 2));
      label = this.add.text(x0 + w / 2, y0 - 6, fmtTime((b.doneAt - now) / 1000), { fontFamily: 'system-ui, sans-serif', fontSize: '15px', color: '#f0e0b0', stroke: '#000', strokeThickness: 4, resolution: 2 }).setOrigin(0.5, 1).setDepth(1e6);
      objs.push(label);
    } else {
      if (def.garden) stage = !b.plantedAt ? 0 : (now - b.plantedAt >= def.garden.grow * 1000 ? 2 : 1);
      const mask = def.wall ? this.wallMask(b.tx, b.ty, rot, this.placing && this.placing.move) : null;
      objs.push(...this.buildingSprites(b.type, rot, x0, y0, w, h, stage, mask));
      if (b.broken) objs[0].setTint(0x6a5a50).setAlpha(0.55); // smashed by a horde: no longer blocks anything until repaired
      if (def.wall && !b.broken) zs.push(...this.wallRects(mask, x0, y0).map(([cx, cy, sw, sh]) => this.addSolid(cx, cy, sw, sh)));
      const bottom = y0 + h;
      if (b.type === 'campfire') {
        const f = this.add.image(x0 + w / 2, bottom - 18, 'flame').setOrigin(0.5, 1).setScale(1 / R).setDepth(bottom + 1);
        const gl = this.add.image(x0 + w / 2, bottom - 26, 'glow').setScale(3).setTint(0xff9040).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD).setDepth(bottom + 2);
        this.tweens.add({ targets: f, scaleY: { from: 1 / R, to: 1.25 / R }, scaleX: { from: 1 / R, to: 0.85 / R }, duration: 180, yoyo: true, repeat: -1 });
        this.tweens.add({ targets: gl, alpha: 0.25, duration: 260, yoyo: true, repeat: -1 });
        objs.push(f, gl);
      }
      if (def.light) {
        if (def.flame) {
          const f = this.add.image(x0 + w / 2, bottom - 50, 'flame').setOrigin(0.5, 1).setScale(0.5 / R).setDepth(bottom + 1);
          this.tweens.add({ targets: f, scaleY: { from: 0.5 / R, to: 0.65 / R }, duration: 170, yoyo: true, repeat: -1 }); objs.push(f);
        }
        const gl = this.add.image(x0 + w / 2, bottom - 46, 'glow').setScale(2.4).setTint(def.light).setAlpha(0.4).setBlendMode(Phaser.BlendModes.ADD).setDepth(bottom + 2);
        this.tweens.add({ targets: gl, alpha: def.flame ? 0.22 : 0.32, duration: def.flame ? 240 : 1400, yoyo: true, repeat: -1 }); objs.push(gl);
      }
      if (b.type === 'furnace' || b.type === 'blast_furnace') {
        const gl = this.add.image(x0 + w / 2, bottom - 14, 'glow').setScale(1.4).setTint(0xff7020).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(bottom + 2);
        this.tweens.add({ targets: gl, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 }); objs.push(gl);
      }
    }
    if (def.solid && !(def.wall && done) && !b.broken) { const [cx, cy, sw, sh] = this.solidRect(def, rot, x0, y0, w, h); zs.push(this.addSolid(cx, cy, sw, sh)); }
    if (done && def.solid) this.occluders.push(objs[0]);
    const door = def.door && done && !b.broken ? { open: false, img: objs[0], zone: zs[0], dir: rot % 2 ? 'v' : 'h', style: doorStyle(def), x: x0 + 32, y: y0 + 32 } : null;
    this.bObjs.set(b.id, { objs, zs, done, label, stage, door });
  }
  // if the player is inside walls on all four sides, returns that room's box (in world units)
  findRoom() {
    const isWall = (x, y) => this.houseWalls.has(x + ',' + y) || (this.mapId === 'home' && S.buildings.some(b => (BUILDINGS[b.type].wall || BUILDINGS[b.type].door) && b.tx === x && b.ty === y));
    const tx = Math.floor(this.player.z.x / TILE), ty = Math.floor(this.player.z.y / TILE);
    if (isWall(tx, ty)) return this.indoor; // standing in a doorway: keep the current state
    const scan = (dx, dy) => { for (let k = 1; k <= 10; k++) if (isWall(tx + dx * k, ty + dy * k)) return k; return 0; };
    const l = scan(-1, 0), r = scan(1, 0), u = scan(0, -1), d = scan(0, 1);
    if (!(l && r && u && d)) return null;
    return { x0: (tx - l) * TILE, x1: (tx + r + 1) * TILE, y0: (ty - u) * TILE, y1: (ty + d + 1) * TILE };
  }
  // walls, trees and wrecks in front of the player turn see-through so you can see yourself and inside rooms
  updateOcclusion(dt) {
    const pz = this.player.z; const px = pz.x, py = pz.y + 7;
    const L = px - 34, Rr = px + 34, T0 = py - 76, B0 = py + 6;
    if (this.occluders.length > 50 && Math.random() < 0.01) this.occluders = this.occluders.filter(o => o.active);
    const k = Math.min(1, dt / 90);
    for (const img of this.occluders) {
      if (!img.active || img.noOcc) continue;
      if (Math.abs(img.x - px) > 260 || Math.abs(img.y - py) > 300) { if (img.alpha < 1) img.alpha = 1; continue; }
      let target = 1;
      const room = this.indoor;
      if (room && img.depth > py && img.x > room.x0 && img.x < room.x1 && img.depth <= room.y1 + 2 && img.depth > room.y0) target = 0.35;
      else if (img.depth > py) {
        const w = img.displayWidth, h = img.displayHeight, x = img.x - w * img.originX, y = img.y - h * img.originY;
        if (x < Rr && x + w > L && y < B0 && y + h > T0) target = 0.35;
      }
      if (img.alpha !== target) img.alpha = Math.abs(target - img.alpha) < 0.02 ? target : img.alpha + (target - img.alpha) * k;
    }
  }
  // doors open when you are close and close again when you walk away (enemies never open them)
  updateDoors() {
    if (this.mapId !== 'home') return;
    const pz = this.player.z;
    for (const o of this.bObjs.values()) {
      const d = o.door; if (!d) continue;
      const near = Math.hypot(pz.x - d.x, pz.y - d.y) < 80;
      if (near === d.open) continue;
      if (!near && Math.hypot(pz.x - d.x, pz.y - d.y) < 36) continue; // don't close on top of the player
      d.open = near; d.img.setTexture(doorTex(this, d.dir, near, d.style)); d.zone.body.enable = !near;
    }
  }
  removeBuilding(b) {
    const o = this.bObjs.get(b.id);
    if (o) { o.objs.forEach(x => { this.tweens.killTweensOf(x); x.destroy(); }); o.zs.forEach(z => z.destroy()); this.bObjs.delete(b.id); }
  }
  footprint(b) { const d = BUILDINGS[b.type]; const [tw, th] = this.dims(d, b.rot || 0); return [b.tx * TILE, b.ty * TILE, tw * TILE, th * TILE]; }

  // ---- placing, moving, rotating
  startPlacement(type, move = null) {
    this.cancelPlacement();
    const def = BUILDINGS[type];
    const area = this.def.buildArea;
    const areaBox = this.add.rectangle(area.x * TILE, area.y * TILE, area.w * TILE, area.h * TILE).setOrigin(0).setStrokeStyle(2, 0xf0e0a0, 0.5).setDepth(-1);
    const box = this.add.rectangle(0, 0, TILE, TILE).setOrigin(0).setStrokeStyle(3, 0x80ff80).setDepth(1e6 - 2);
    this.placing = { type, def, rot: move ? (move.rot || 0) : (this.lastRot && this.lastRot[type]) || 0, move, objs: [], box, areaBox, ok: false };
    if (move) { this.removeBuilding(move); if (def.wall || def.door) this.refreshWallsAround(move.tx, move.ty); } // hide it while it is being moved
    this.refreshGhost();
    this.updatePlacement();
  }
  startMove(b) { this.startPlacement(b.type, b); }
  refreshGhost() {
    const P = this.placing;
    P.objs.forEach(o => o.destroy());
    const [tw, th] = this.dims(P.def, P.rot); P.tw = tw; P.th = th;
    P.objs = this.buildingSprites(P.type, P.rot, 0, 0, tw * TILE, th * TILE, 0);
    P.objs.forEach(o => { o.setAlpha(0.7).setDepth(1e6 - 1); o._bx = o.x; o._by = o.y; });
    P.box.setSize(tw * TILE, th * TILE);
  }
  rotatePlacement() {
    const P = this.placing; if (!P) return;
    const r = this.nextRot(P.def, P.rot);
    if (r === P.rot) { UI.toast('This one can\'t be rotated.'); return; }
    P.rot = r; this.lastRot = { ...(this.lastRot || {}), [P.type]: r };
    this.refreshGhost(); this.updatePlacement();
  }
  cancelPlacement() {
    const P = this.placing; if (!P) return;
    P.objs.forEach(o => o.destroy()); P.box.destroy(); P.areaBox.destroy(); this.placing = null;
    if (P.move) { this.drawBuilding(P.move); if (P.def.wall || P.def.door) this.refreshWallsAround(P.move.tx, P.move.ty); } // put it back where it was
  }
  updatePlacement() {
    const P = this.placing; if (!P) return;
    if (P.tx == null) { // first time: start in front of the player, then it stays put until you tap elsewhere
      const pz = this.player.z;
      const cx = pz.x + this.facing.x * (48 + P.tw * 32), cy = pz.y + this.facing.y * (48 + P.th * 32);
      P.tx = Math.round(cx / TILE - P.tw / 2); P.ty = Math.round(cy / TILE - P.th / 2);
      if (P.move) { P.tx = P.move.tx; P.ty = P.move.ty; }
    }
    const { tx, ty } = P;
    P.box.setPosition(tx * TILE, ty * TILE);
    P.objs.forEach(o => o.setPosition(o._bx + tx * TILE, o._by + ty * TILE));
    P.ok = this.spotFree(P.type, tx, ty, P.tw, P.th, P.move) === true;
    P.box.setStrokeStyle(3, P.ok ? 0x80ff80 : 0xff6060);
    P.objs.forEach(o => o.setTint(P.ok ? 0xffffff : 0xff8080));
  }
  // tap on the screen while placing: move the ghost to that tile
  placeAtScreen(clientX, clientY) {
    const P = this.placing; if (!P) return;
    const dpr = window.DPR || 1;
    const wp = this.cameras.main.getWorldPoint(clientX * dpr, clientY * dpr);
    P.tx = Math.floor(wp.x / TILE) - Math.floor((P.tw - 1) / 2);
    P.ty = Math.floor(wp.y / TILE) - Math.floor((P.th - 1) / 2);
    this.updatePlacement();
  }
  // after placing something solid on top of the player, step the player out of the way
  nudgePlayerOff(tx, ty, tw, th) {
    const pz = this.player.z;
    const x0 = tx * TILE, y0 = ty * TILE, w = tw * TILE, h = th * TILE;
    if (rectDist(pz.x, pz.y, x0, y0, w, h) > 14) return;
    const blocked = (x, y) => S.buildings.some(b => { const d = BUILDINGS[b.type]; if (!d.solid) return false; const [bx, by, bw, bh] = this.footprint(b); return rectDist(x, y, bx, by, bw, bh) < 14; });
    const spots = [[x0 + w / 2, y0 + h + 24], [x0 + w / 2, y0 - 24], [x0 - 24, y0 + h / 2], [x0 + w + 24, y0 + h / 2]];
    const spot = spots.find(([x, y]) => !blocked(x, y)) || spots[0];
    pz.body.reset(spot[0], spot[1]);
  }
  // returns true, or a reason string
  spotFree(type, tx, ty, tw, th, exclude) {
    const def = BUILDINGS[type]; const a = this.def.buildArea;
    if (tx < a.x || ty < a.y || tx + tw > a.x + a.w || ty + th > a.y + a.h) return 'Stay inside the base area.';
    for (const b of S.buildings) {
      if (b === exclude) continue;
      const d = BUILDINGS[b.type];
      if (!!d.floor !== !!def.floor) continue; // floors and objects may overlap
      const [bw, bh] = this.dims(d, b.rot || 0);
      if (tx < b.tx + bw && tx + tw > b.tx && ty < b.ty + bh && ty + th > b.ty) return 'Something is already there.';
    }
    if (!exclude && def.max && builtCount(type) >= def.max) return `You can only build ${def.max} ${def.name}.`;
    return true;
  }
  confirmPlacement() {
    const P = this.placing; if (!P) return;
    this.updatePlacement();
    const why = this.spotFree(P.type, P.tx, P.ty, P.tw, P.th, P.move);
    if (why !== true) { UI.toast('Can\'t place it there. ' + why); return; }
    if (P.move) {
      const b = P.move; const ox = b.tx, oy = b.ty; b.tx = P.tx; b.ty = P.ty; b.rot = P.rot; P.move = null;
      this.cancelPlacement(); this.drawBuilding(b);
      if (P.def.wall || P.def.door) { this.refreshWallsAround(ox, oy); this.refreshWallsAround(b.tx, b.ty); } if (P.def.solid) this.nudgePlayerOff(b.tx, b.ty, P.tw, P.th); save();
      this.burst(b.tx * TILE + P.tw * 32, b.ty * TILE + P.th * 32, 0xc8a060, 8);
      UI.placementEnded(); UI.toast(`${P.def.name} moved.`); return;
    }
    if (!has(P.def.cost)) { UI.toast('Not enough materials.'); this.cancelPlacement(); UI.placementEnded(); return; }
    take(P.def.cost);
    const b = { id: S.nextId++, type: P.type, tx: P.tx, ty: P.ty, rot: P.rot, doneAt: Date.now() + P.def.time * 1000 };
    if (P.def.storage) b.store = new Array(P.def.storage).fill(null);
    S.buildings.push(b); this.giveXp(Math.max(1, Math.round(P.def.time / 10))); save();
    this.drawBuilding(b);
    if (P.def.wall || P.def.door) this.refreshWallsAround(b.tx, b.ty);
    if (P.def.solid) this.nudgePlayerOff(P.tx, P.ty, P.tw, P.th);
    if (P.def.wall || P.def.floor) { if (P.rot % 2) P.ty += 1; else P.tx += 1; this.updatePlacement(); } // walls/floors: next one goes right next to it
    this.burst(P.tx * TILE + P.tw * 32, P.ty * TILE + P.th * 32, 0xc8a060, 10);
    if (!has(P.def.cost)) { this.cancelPlacement(); UI.placementEnded(); UI.toast('Out of materials for another one.'); }
    UI.refresh();
  }
  rotateBuilding(b) {
    const def = BUILDINGS[b.type]; const r = this.nextRot(def, b.rot || 0);
    if (r === (b.rot || 0)) return 'This one can\'t be rotated.';
    const [tw, th] = this.dims(def, r);
    const why = this.spotFree(b.type, b.tx, b.ty, tw, th, b);
    if (why !== true) return why + ' Use Move instead.';
    b.rot = r; this.drawBuilding(b); if (def.wall || def.door) this.refreshWallsAround(b.tx, b.ty); if (BUILDINGS[b.type].solid) this.nudgePlayerOff(b.tx, b.ty, tw, th); save(); return true;
  }
  removeBuildingForGood(b) {
    S.buildings.splice(S.buildings.indexOf(b), 1); this.removeBuilding(b); save();
    if (BUILDINGS[b.type].wall || BUILDINGS[b.type].door) this.refreshWallsAround(b.tx, b.ty);
    const [x, y, w, h] = this.footprint(b); this.burst(x + w / 2, y + h / 2, 0x8a6a44, 10);
  }

  // ---------------------------------------------------------------- horde damage to walls
  wallNear(x, y, max) {
    let best = null, bd = max;
    for (const b of S.buildings) {
      if (b.broken || b.doneAt > Date.now() || !buildingMaxHp(b)) continue;
      const d = rectDist(x, y, ...this.footprint(b)); if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  hitBuilding(b, dmg, from) {
    b.hp = Math.max(0, buildingHp(b) - dmg);
    const [x, y, w, h] = this.footprint(b);
    if (from) { from.spr.setAngle(from.spr.flipX ? -12 : 12); this.time.delayedCall(140, () => from.spr.active && from.spr.setAngle(0)); }
    this.burst(x + w / 2, y + h / 2, 0x8a7a64, 4);
    const o = this.bObjs.get(b.id); if (o && o.objs[0]) { o.objs[0].setTint(0xff9a8a); this.time.delayedCall(100, () => o.objs[0].active && !b.broken && o.objs[0].clearTint()); }
    if (b.hp <= 0) {
      b.broken = true; this.drawBuilding(b); this.refreshWallsAround(b.tx, b.ty);
      UI.toast(`Your ${BUILDINGS[b.type].name.toLowerCase()} was smashed! Repair it after the horde.`);
      this.cameras.main.shake(140, 0.004);
    } else if (!this._wallHitT || this.time.now - this._wallHitT > 4000) { this._wallHitT = this.time.now; this.floatText(x + w / 2, y - 6, `${BUILDINGS[b.type].name} ${Math.ceil(b.hp)}/${buildingMaxHp(b)}`, '#e0b070'); }
  }

  // ---------------------------------------------------------------- hordes
  // Off until you switch them on in the menu. When the timer runs out and you are at home,
  // you get a short warning, then a horde walks in from the edges of the map.
  checkHorde() {
    const H0 = S.horde;
    if (!H0.on || this.horde || this.dead || this.mapId !== 'home' || !H0.next || Date.now() < H0.next) return;
    this.startHorde();
  }
  startHorde() {
    const wave = S.horde.wave + 1;
    this.horde = { wave, warnAt: Date.now() + HORDE_WARN * 1000, list: hordeSize(wave), spawned: false, left: 0 };
    UI.toast(`A zombie horde is coming! Wave ${wave}. Get behind your walls.`);
    this.cameras.main.shake(300, 0.003);
  }
  updateHorde() {
    const H = this.horde; if (!H) return;
    const now = Date.now();
    if (!H.spawned) {
      const left = (H.warnAt - now) / 1000;
      UI.setHordeBanner(left > 0 ? `🧟 Horde (wave ${H.wave}) arrives in ${Math.ceil(left)}s` : '');
      if (left > 0) return;
      H.spawned = true; H.left = H.list.length;
      // they come in from all sides, in small groups
      const W = this.W * TILE, Hh = this.H * TILE; const groups = Math.max(2, Math.ceil(H.list.length / 5));
      H.list.forEach((type, i) => {
        const g = i % groups, side = g % 4, t = (g + 0.5) / groups;
        let x = side === 0 ? t * W : side === 1 ? W - 70 : side === 2 ? (1 - t) * W : 70;
        let y = side === 0 ? 70 : side === 1 ? t * Hh : side === 2 ? Hh - 70 : (1 - t) * Hh;
        x += (Math.random() - 0.5) * 120; y += (Math.random() - 0.5) * 120;
        const e = this.spawnEnemyAt(type, Math.max(40, Math.min(W - 40, x)), Math.max(40, Math.min(Hh - 40, y)));
        e.horde = true; e.angry = true;
      });
    }
    UI.setHordeBanner(`🧟 Horde wave ${H.wave}: ${H.left} left`);
  }
  hordeKill() {
    const H = this.horde; H.left = this.enemies.filter(e => e.horde).length;
    if (H.left > 0) return;
    // beaten! reward and schedule the next one
    S.horde.wave = H.wave; S.horde.next = Date.now() + S.horde.every * 1000; this.horde = null;
    UI.setHordeBanner('');
    const pz = this.player.z;
    const reward = { cogs: 10 + H.wave * 6, gunpowder: 2 + H.wave, cloth: 3 + H.wave, scrap: 4 + H.wave * 2, metal: 1 + Math.floor(H.wave / 2) };
    if (H.wave >= 3) reward.steel = Math.floor(H.wave / 3);
    if (H.wave >= 4) reward.parts = Math.floor(H.wave / 2);
    this.dropLoot(reward, pz.x + 40, pz.y + 10);
    this.giveXp(30 + H.wave * 15);
    UI.toast(`Horde beaten! A reward pile dropped next to you. Next horde in ${fmtTime(S.horde.every)}.`);
    save();
  }

  // ---------------------------------------------------------------- supply drops
  // Now and then a plane drops a crate somewhere on a dangerous map, with a few zombies around it.
  updateDrops() {
    const now = Date.now();
    if (now >= this.nextDrop && !this.dead && this.drops.length < 2) {
      this.nextDrop = now + (DROP_EVERY[0] + Math.random() * (DROP_EVERY[1] - DROP_EVERY[0])) * 1000;
      this.spawnDrop();
    }
    // keep the arrow pointing at the nearest unopened drop
    const pz = this.player.z; let best = null, bd = Infinity;
    this.drops = this.drops.filter(d => !d.node || this.nodes.includes(d.node));
    for (const d of this.drops) { const dd = Math.hypot(d.x - pz.x, d.y - pz.y); if (dd < bd) { bd = dd; best = d; } }
    const cam = this.cameras.main;
    if (!best || cam.worldView.contains(best.x, best.y - 30)) { UI.setDropArrow(null); return; }
    UI.setDropArrow(Math.atan2(best.y - pz.y, best.x - pz.x), Math.round(bd / TILE));
  }
  spawnDrop() {
    const pz = this.player.z;
    for (let tries = 0; tries < 80; tries++) {
      const tx = 3 + Math.floor(Math.random() * (this.W - 7)), ty = 3 + Math.floor(Math.random() * (this.H - 6));
      if (!this.rectFree(tx - 1, ty - 1, 3, 3, true)) continue;
      const x = (tx + 0.5) * TILE, y = (ty + 1) * TILE - 12, d = Math.hypot(x - pz.x, y - pz.y);
      if (d < 500 || d > 1800) continue;
      this.markRect(tx, ty, 1, 1, 1);
      const drop = { x, y, node: null }; this.drops.push(drop);
      UI.toast('A supply drop is coming down! Follow the arrow.');
      // the plane's shadow sweeps over the map, then the crate floats down on its parachute
      const sh = this.add.image(pz.x - 900, y - 300, 'plane_shadow').setScale(1 / R).setDepth(1e6 - 5).setAlpha(0.35);
      this.tweens.add({ targets: sh, x: pz.x + 1400, duration: 3200, onComplete: () => sh.destroy() });
      const para = this.add.image(x, y - 420, 'parachute').setOrigin(0.5, 1).setScale(1 / R).setDepth(1e6 - 4);
      this.tweens.add({ targets: para, y, duration: 5000, ease: 'Sine.out', onUpdate: () => { para.x = x + Math.sin(para.y / 40) * 8; }, onComplete: () => {
        para.destroy();
        const n = this.spawnNode('airdrop', tx, ty); drop.node = n;
        this.burst(x, y - 10, 0xc8b890, 14);
        const guards = 2 + Math.floor(Math.random() * 2) + (this.def.tier >= 2 ? 1 : 0);
        const pool = this.def.enemies.filter(e => !ENEMIES[e.type].passive).map(e => e.type);
        for (let k = 0; k < guards && pool.length; k++) { const a = Math.random() * Math.PI * 2; this.spawnEnemyAt(pool[Math.floor(Math.random() * pool.length)], x + Math.cos(a) * 110, y + Math.sin(a) * 80); }
      } });
      return;
    }
  }
  setSneak(on) {
    this.sneak = on; this.player.spr.setAlpha(on ? 0.78 : 1);
    UI.setSneak(on);
  }

  // ---------------------------------------------------------------- bags (dropped on death)
  renderBags() {
    this.bagObjs.forEach(o => { o.img.destroy(); o.gl.destroy(); });
    this.bagObjs = [];
    // a bag from a temporary zone that disappeared waits for you next to the signpost at home
    let k = 0;
    for (const bag of S.bags) if (bag.map === this.mapId && bag.x == null) { bag.x = this.sign.x + 60 + (k % 3) * 34; bag.y = this.sign.y + 10 + Math.floor(k / 3) * 30; k++; }
    for (const bag of S.bags) if (bag.map === this.mapId) {
      const img = this.add.image(bag.x, bag.y, 'bag').setOrigin(0.5, 0.9).setScale(1 / R).setDepth(bag.y);
      const gl = this.add.image(bag.x, bag.y - 10, 'glow').setScale(1.3).setTint(0xf0d060).setBlendMode(Phaser.BlendModes.ADD).setDepth(bag.y + 1);
      this.tweens.add({ targets: gl, alpha: 0.2, duration: 800, yoyo: true, repeat: -1 });
      this.bagObjs.push({ bag, img, gl });
    }
  }

  // ---------------------------------------------------------------- enemies
  spawnInitialEnemies() {
    if (this.def.safe) return;
    this.enemyQuota = {};
    for (const e of this.def.enemies) { this.enemyQuota[e.type] = e.count; for (let i = 0; i < e.count; i++) this.spawnEnemy(e.type, 500); }
    this.nextRespawn = this.time.now + (this.def.respawn || 60) * 1000;
    this.zGroupCollider = true;
  }
  spawnEnemy(type, minDist) {
    for (let tries = 0; tries < 60; tries++) {
      const tx = 2 + Math.floor(Math.random() * (this.W - 4)), ty = 2 + Math.floor(Math.random() * (this.H - 4));
      const o = this.occ[ty * this.W + tx]; if (o === 1 || o === 3) continue;
      const x = tx * TILE + 32, y = ty * TILE + 32;
      if (Math.hypot(x - this.player.z.x, y - this.player.z.y) < minDist) continue;
      return this.spawnEnemyAt(type, x, y);
    }
  }
  spawnEnemyAt(type, x, y) {
    {
      const def = ENEMIES[type];
      const z = this.add.zone(x, y, 24, 14);
      this.physics.add.existing(z);
      z.body.setCollideWorldBounds(true);
      this.physics.add.collider(z, this.solids);
      for (const other of this.enemies) this.physics.add.collider(z, other.z);
      const sc = (def.scale || 1) / R;
      const spr = this.add.sprite(x, y, def.texture + '0').setOrigin(0.5, 0.94).setScale(sc);
      const bar = this.add.rectangle(x, y - 70, 40, 5, 0xc04040).setOrigin(0, 0.5).setDepth(1e6).setVisible(false);
      const e = { type, def, z, spr, bar, hp: def.hp, lastHit: 0, wander: { x: 0, y: 0, t: 0 }, walkT: Math.random() * 1000, sc, groan: 0 };
      this.enemies.push(e);
      return e;
    }
  }
  updateEnemies(dt, now) {
    const pz = this.player.z;
    const aggroK = this.sneak ? SNEAK_AGGRO : 1;
    for (const e of this.enemies) {
      const dx = pz.x - e.z.x, dy = pz.y - e.z.y, d = Math.hypot(dx, dy);
      let vx = 0, vy = 0;
      // horde zombies always come for you; others when you get close, or when they heard a gunshot
      const chase = e.horde || (e.def.passive ? e.angry && d < 520 : d < e.def.aggro * aggroK || e.angry && d < e.def.aggro * 2 || (e.alertT && now < e.alertT));
      if (!this.dead && chase) {
        e.angry = true;
        if (d > 40) { vx = dx / d * e.def.speed; vy = dy / d * e.def.speed; }
        else if (now - e.lastHit > e.def.rate * 1000) { e.lastHit = now; if (this.v3) this.v3.charEvent(e.spr, 'attack'); this.hurtPlayer(e.def.dmg, e); }
        // a horde zombie stuck against your wall starts smashing it
        if (e.horde && d > 40 && now - e.lastHit > e.def.rate * 1000) {
          const bl = e.z.body.blocked, stuck = bl.left || bl.right || bl.up || bl.down || (e.lastPos && Math.hypot(e.z.x - e.lastPos.x, e.z.y - e.lastPos.y) < 0.6);
          if (stuck) { const w = this.wallNear(e.z.x, e.z.y, 70); if (w) { e.lastHit = now; this.hitBuilding(w, e.def.dmg, e); } }
        }
        e.lastPos = { x: e.z.x, y: e.z.y };
        // un-stick: slide sideways if blocked
        const b = e.z.body.blocked;
        if ((b.left || b.right) && Math.abs(vx) > Math.abs(vy) * 0.3) vy = (vy >= 0 ? 1 : -1) * e.def.speed;
        if ((b.up || b.down) && Math.abs(vy) > Math.abs(vx) * 0.3) vx = (vx >= 0 ? 1 : -1) * e.def.speed;
      } else {
        e.angry = false;
        if (now > e.wander.t) { const a = Math.random() * Math.PI * 2, m = Math.random() < 0.4 ? 0 : 30; e.wander = { x: Math.cos(a) * m, y: Math.sin(a) * m, t: now + 1500 + Math.random() * 2500 }; }
        vx = e.wander.x; vy = e.wander.y;
      }
      if (e.knock && now < e.knock.t) { vx = e.knock.x; vy = e.knock.y; }
      e.z.body.setVelocity(vx, vy);
      const moving = Math.abs(vx) + Math.abs(vy) > 5;
      if (e.dirOk === undefined) e.dirOk = this.textures.exists(e.def.texture + 's0');
      let ed = '';
      if (moving) {
        e.walkT += dt;
        if (e.dirOk) { e.fdir = this.dirOf({ x: vx, y: vy }); e.spr.setFlipX(e.fdir === 's' && vx < 0); }
        else e.spr.setFlipX(vx < 0);
      }
      if (e.dirOk) ed = e.fdir || '';
      const f = moving ? 1 + (Math.floor(e.walkT / 220) % 2) : 0;
      e.spr.setTexture(e.def.texture + ed + f);
      e.spr.setPosition(e.z.x, e.z.y + 7).setDepth(e.z.y + 7);
      e.bar.setPosition(e.z.x - 20, e.z.y - 64 * (e.def.scale || 1)).setVisible(e.hp < e.def.hp);
      e.bar.width = 40 * Math.max(0, e.hp / e.def.hp);
    }
    if (this.def.respawn && now > this.nextRespawn) {
      this.nextRespawn = now + this.def.respawn * 1000;
      for (const t in this.enemyQuota) if (this.enemies.filter(e => e.type === t).length < this.enemyQuota[t]) { this.spawnEnemy(t, 700); break; }
    }
  }
  hurtPlayer(dmg, from) {
    const red = armorReduce();
    if (red > 0) {
      dmg = Math.max(1, Math.round(dmg * (1 - red)));
      for (const k of ['head', 'body', 'feet']) { const broke = wearEquip(k); if (broke) UI.toast(`Your ${broke} broke!`); }
    }
    S.hp = Math.max(0, S.hp - dmg);
    this.player.spr.setTint(0xff7070); this.time.delayedCall(140, () => this.player.spr.clearTint());
    this.cameras.main.shake(120, 0.004);
    if (this.v3) this.v3.charEvent(this.player.spr, 'hit');
    this.floatText(this.player.z.x, this.player.z.y - 70, '-' + dmg, '#ff7060');
    UI.refresh();
    if (S.hp <= 0) this.die();
  }
  die() {
    if (this.dead) return; this.dead = true;
    if (this.horde) { S.horde.next = Date.now() + S.horde.every * 1000; this.horde = null; UI.setHordeBanner(''); } // the horde moves on; it comes back next time
    // armor and the ranged weapon you wear go into the bag too
    const items = [...S.inv.filter(Boolean), ...Object.values(S.equip).filter(Boolean)];
    for (const k in S.equip) S.equip[k] = null;
    if (items.length) S.bags.push({ map: this.mapId, x: this.player.z.x, y: this.player.z.y, items: items.map(s => ({ ...s })), at: Date.now() });
    S.inv = S.inv.map(() => null);
    S.hp = S.maxHp; S.map = 'home'; S.pos = null;
    save();
    this.player.spr.setAngle(90).setTint(0x888888);
    if (this.v3) this.v3.charEvent(this.player.spr, 'die');
    this.player.z.body.setVelocity(0, 0);
    UI.showDeath(items.length > 0, this.def.name);
  }

  // ---------------------------------------------------------------- actions
  findTarget() {
    const pz = this.player.z; const px = pz.x, py = pz.y;
    let best = null;
    const consider = (kind, obj, d, max) => { if (d <= max && (!best || d < best.d)) best = { kind, obj, d }; };
    for (const e of this.enemies) consider('enemy', e, Math.hypot(e.z.x - px, e.z.y - py) - 10, 62);
    if (best) return best;
    for (const b of this.bagObjs) consider('bag', b, Math.hypot(b.bag.x - px, b.bag.y - py), 60);
    for (const l of this.loots) consider('loot', l, Math.hypot(l.x - px, l.y - py), 60);
    consider('travel', null, Math.hypot(this.sign.x - px, this.sign.y - py), 72);
    if (this.mapId === 'home') for (const b of S.buildings) {
      const d = BUILDINGS[b.type];
      consider('building', b, rectDist(px, py, ...this.footprint(b)) + (d.floor ? 20 : 0), REACH - 8);
    }
    for (const n of this.nodes) consider('node', n, rectDist(px, py, ...n.rect), REACH);
    return best;
  }
  targetName(t) {
    if (!t) return '';
    if (t.kind === 'enemy') return t.obj.def.name;
    if (t.kind === 'bag') return 'Your lost backpack';
    if (t.kind === 'loot') return 'Loot';
    if (t.kind === 'travel') return 'Signpost';
    if (t.kind === 'building') return BUILDINGS[t.obj.type].name;
    return t.obj.def.name;
  }
  actionLabel(t) {
    if (!t) return null;
    if (t.kind === 'enemy') return ['Attack', 'weapon'];
    if (t.kind === 'bag') return ['Pick up', 'bag'];
    if (t.kind === 'loot') return ['Open', 'loot'];
    if (t.kind === 'travel') return ['Travel', 'travel'];
    if (t.kind === 'building') { const d = BUILDINGS[t.obj.type]; return [t.obj.doneAt > Date.now() ? 'Building…' : t.obj.broken ? 'Repair' : d.station ? 'Craft' : d.storage ? 'Open' : d.garden ? 'Garden' : d.well ? 'Drink' : d.rain ? 'Water' : 'Edit', 'building']; }
    const n = t.obj;
    if (n.def.drink) return ['Drink', 'drink'];
    const verb = n.def.tool === 'axe' ? 'Chop' : n.type === 'rock' ? 'Mine' : n.def.tool === 'pick' ? 'Salvage' : n.type === 'crate' ? 'Search' : 'Gather';
    return [verb, n.type];
  }
  actionPress() {
    if (this.dead) return;
    if (this.placing) { this.confirmPlacement(); return; }
    const t = this.findTarget(); if (!t) { this.swingAir(); return; }
    if (t.kind === 'bag') return UI.openBag(t.obj.bag);
    if (t.kind === 'loot') return this.openLootPile(t.obj);
    if (t.kind === 'node' && t.obj.def.container) return this.openContainer(t.obj);
    if (t.kind === 'node' && t.obj.def.drink) return this.drink();
    if (t.kind === 'travel') return UI.openTravel();
    if (t.kind === 'building') return UI.openBuilding(t.obj);
    this.actionHeld = true; this.doRepeatable(t);
  }
  actionRelease() { this.actionHeld = false; }
  swingAir() {
    const now = this.time.now; if (now - this.lastSwing < SWING) return; this.lastSwing = now;
    this.swingFx(this.player.z.x + this.facing.x * 30, this.player.z.y + this.facing.y * 30 - 20);
  }
  doRepeatable(t) {
    const now = this.time.now;
    if (now - this.lastSwing < SWING) return;
    this.lastSwing = now;
    if (t.kind === 'enemy') this.attack(t.obj);
    else if (t.kind === 'node') this.gather(t.obj);
  }
  faceTo(x, y) {
    const dx = x - this.player.z.x, dy = y - this.player.z.y;
    const l = Math.hypot(dx, dy) || 1; this.facing = { x: dx / l, y: dy / l };
  }
  swingFx(x, y) {
    const spr = this.player.spr;
    this.tweens.add({ targets: spr, angle: { from: spr.flipX ? 8 : -8, to: 0 }, duration: 180, ease: 'Quad.out' });
    if (this.v3) this.v3.charEvent(this.player.spr, 'attack');
    this.heldSwing.v = -1; this.tweens.add({ targets: this.heldSwing, v: 1, duration: 170, ease: 'Quad.out', onComplete: () => this.tweens.add({ targets: this.heldSwing, v: 0, duration: 160 }) });
    const s = this.add.image(x, y, 'ring').setScale(0.6 / R).setDepth(1e6).setAlpha(0.9).setTint(0xffffff);
    this.tweens.add({ targets: s, scale: 1.2 / R, alpha: 0, duration: 220, onComplete: () => s.destroy() });
  }
  attack(e) {
    this.faceTo(e.z.x, e.z.y);
    { const b = bestTool('weapon'); this.useHeld(b.slot >= 0 ? S.inv[b.slot] && S.inv[b.slot].id : null); }
    this.swingFx(e.z.x, e.z.y - 30);
    const w = bestTool('weapon');
    const broke = wear(w.slot); if (broke) UI.toast(`Your ${broke} broke!`);
    // sneaking up on a zombie that hasn't noticed you: double damage
    const sneaky = this.sneak && !e.angry && !e.def.passive;
    let dmg = Math.round(w.weapon * (1 + levelBonus().dmg) * (sneaky ? 2 : 1));
    if (sneaky) this.floatText(e.z.x, e.z.y - 92, 'Sneak attack!', '#f0d060');
    this.damageEnemy(e, dmg, 260);
  }
  // drink from a pond or the well: fills the water bar
  drink() {
    if (S.thirst >= 99.5) { UI.toast('You are not thirsty.'); return; }
    const g = Math.min(35, 100 - S.thirst); S.thirst += g;
    this.floatText(this.player.z.x, this.player.z.y - 80, `+${Math.round(g)} water`, '#8ac8f0');
    this.burst(this.player.z.x + this.facing.x * 30, this.player.z.y + this.facing.y * 20, 0x6aa0d0, 6);
    UI.refresh();
  }
  // XP with a little celebration when you level up
  giveXp(n) {
    const ups = addXp(n); if (!ups) return;
    const pz = this.player.z;
    this.floatText(pz.x, pz.y - 100, `Level ${S.level}!`, '#f0d060'); this.burst(pz.x, pz.y - 40, 0xf0d060, 18);
    UI.toast(`Survivor level ${S.level}! Max health ${S.maxHp}. Damage and crafting speed went up.`); save(); UI.refresh();
  }
  damageEnemy(e, dmg, knock = 0) {
    if (!this.enemies.includes(e)) return;
    e.hp -= dmg; e.angry = true;
    const dx = e.z.x - this.player.z.x, dy = e.z.y - this.player.z.y, l = Math.hypot(dx, dy) || 1;
    if (knock) e.knock = { x: dx / l * knock, y: dy / l * knock, t: this.time.now + 110 };
    e.spr.setTintFill(0xffffff); this.time.delayedCall(80, () => e.spr.active && e.spr.clearTint());
    if (this.v3 && e.hp > 0) this.v3.charEvent(e.spr, 'hit');
    this.floatText(e.z.x, e.z.y - 70, String(dmg), '#ffffff');
    this.burst(e.z.x, e.z.y - 30, 0x803030, 5);
    {
      const bl = this.add.image(e.z.x + (Math.random() - 0.5) * 24, e.z.y + 4 + (Math.random() - 0.5) * 10, 'blood').setScale((0.5 + Math.random() * 0.5) / R).setDepth(-4).setAngle(Math.random() * 360).setAlpha(0.9);
      this.tweens.add({ targets: bl, alpha: 0, delay: 20000, duration: 4000, onComplete: () => bl.destroy() });
    }
    if (e.hp <= 0) this.killEnemy(e);
    UI.refresh();
  }
  // which way a character faces: '' front, 'b' back, 's' side
  dirOf(v) { return Math.abs(v.y) > Math.abs(v.x) * 1.15 ? (v.y < 0 ? 'b' : '') : 's'; }
  useHeld(id, ms = 2500) { this.heldUse = { id, until: this.time.now + ms }; }
  // the tool, weapon or gun in the survivor's hand, following the body's facing and swing
  updateHeld(now) {
    if (!this.held) { this.held = this.add.image(0, 0, '__DEFAULT').setOrigin(0.5, 0.82).setScale(1 / R).setVisible(false); this.heldSwing = this.heldSwing || { v: 0 }; }
    let id = null;
    if (this.heldUse && now < this.heldUse.until) id = this.heldUse.id;
    else {
      if (!this._heldIdle || now > this._heldIdleT) {
        const r = S.equip.ranged, b = bestTool('weapon');
        this._heldIdle = r ? r.id : (b.slot >= 0 && S.inv[b.slot] ? S.inv[b.slot].id : null); this._heldIdleT = now + 600;
      }
      id = this._heldIdle;
    }
    const h = this.held, spr = this.player.spr;
    if (this.v3) { h.setVisible(false); this.v3.setHeld(id && !this.dead && ITEMS[id] ? heldKind(id) : null, id && ITEMS[id] ? parseInt(String(ITEMS[id].color || '#888888').slice(1), 16) : 0); return; }
    if (!id || this.dead || !spr.visible || !ITEMS[id]) { h.setVisible(false); return; }
    const key = heldTex(this, id, ITEMS[id].color); if (!key) { h.setVisible(false); return; }
    if (h.texture.key !== key) h.setTexture(key);
    const kind = heldKind(id), gun = /pistol|shotgun|rifle|bow|crossbow/.test(kind);
    const d = this.dirOf(this.facing), left = this.facing.x < 0, sw = this.heldSwing.v;
    const bob = Math.sin(this.walkT / 54) * 1.2;
    let ox, oy, ang, dep;
    if (d === 's') { ox = left ? -4 : 4; oy = -36 + bob; ang = gun ? 90 : 30 + sw * 70; dep = 0.2; if (left) ang = -ang; }
    else if (d === 'b') { ox = -13; oy = -38 + bob; ang = gun ? -10 : -20 - sw * 50; dep = -0.2; }
    else { ox = 13; oy = -36 + bob; ang = gun ? 165 : 25 + sw * 60; dep = 0.2; }
    if (gun && this.aim && now < this.aim.until) { // point the barrel at the target
      ang = Math.atan2(this.aim.y - (spr.y + oy), this.aim.x - (spr.x + ox)) * 180 / Math.PI + 90;
    }
    h.setVisible(true).setPosition(spr.x + ox, spr.y + oy).setAngle(ang).setFlipX(d === 's' && left).setDepth(spr.depth + dep).setAlpha(spr.alpha);
  }
  // Ranged weapons (bow now; guns later use the same data: dmg, range, rate, ammo, speed, proj).
  // Auto-aims at the nearest enemy in range.
  shoot() {
    if (this.dead || this.placing) return;
    const s = S.equip.ranged; if (!s) return;
    const r = ITEMS[s.id].ranged; const now = this.time.now;
    if (now - (this.lastShot || 0) < r.rate * 1000) return;
    const pz = this.player.z;
    let tgt = null, best = r.range;
    for (const e of this.enemies) { const d = Math.hypot(e.z.x - pz.x, e.z.y - pz.y); if (d < best) { best = d; tgt = e; } }
    if (!tgt) { if (!this._noTgtT || now - this._noTgtT > 1500) { this._noTgtT = now; UI.toast('Nothing in range.'); } return; }
    if (r.ammo && count(r.ammo) < 1) { if (!this._noAmmoT || now - this._noAmmoT > 1500) { this._noAmmoT = now; UI.toast(`Out of ${ITEMS[r.ammo].name.toLowerCase()}s.`); } return; }
    this.lastShot = now;
    if (r.ammo) take({ [r.ammo]: 1 });
    const broke = wearEquip('ranged'); if (broke) UI.toast(`Your ${broke} broke!`);
    this.faceTo(tgt.z.x, tgt.z.y);
    this.useHeld(s.id, 900); if (this.v3) this.v3.charEvent(this.player.spr, 'shoot'); this.aim = { x: tgt.z.x, y: tgt.z.y - 30, until: now + 900 };
    const sx = pz.x, sy = pz.y - 34, tx = tgt.z.x, ty = tgt.z.y - 30;
    const p = this.add.image(sx, sy, r.proj).setScale(1 / R).setDepth(1e6).setRotation(Math.atan2(ty - sy, tx - sx));
    const dmg = Math.round(r.dmg * (1 + levelBonus().dmg));
    this.tweens.add({ targets: p, x: tx, y: ty, duration: Math.max(60, Math.hypot(tx - sx, ty - sy) / r.speed * 1000),
      onComplete: () => {
        p.destroy();
        if (r.spread) for (const o of [...this.enemies]) if (o !== tgt && Math.hypot(o.z.x - tgt.z.x, o.z.y - tgt.z.y) < r.spread) this.damageEnemy(o, Math.round(dmg / 2), 80);
        this.damageEnemy(tgt, dmg, r.spread ? 200 : 120);
      } });
    if (r.noise) { // a gunshot: muzzle flash, and every zombie in earshot comes for you
      const a = Math.atan2(ty - sy, tx - sx);
      const tr = this.add.graphics().setDepth(1e6 - 1).setBlendMode(Phaser.BlendModes.ADD);
      tr.lineStyle(1.5, 0xffe0a0, 0.8).lineBetween(sx + Math.cos(a) * 30, sy + Math.sin(a) * 30, tx, ty);
      this.tweens.add({ targets: tr, alpha: 0, duration: 110, onComplete: () => tr.destroy() });
      const fl = this.add.image(sx + Math.cos(a) * 26, sy + Math.sin(a) * 26, 'glow').setScale(0.7).setTint(0xffd070).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e6);
      this.tweens.add({ targets: fl, alpha: 0, scale: 1.1, duration: 90, onComplete: () => fl.destroy() });
      this.cameras.main.shake(70, 0.0025);
      for (const e of this.enemies) if (!e.def.passive && Math.hypot(e.z.x - pz.x, e.z.y - pz.y) < r.noise) e.alertT = now + 9000;
    }
    UI.refresh();
  }
  killEnemy(e) {
    this.enemies.splice(this.enemies.indexOf(e), 1);
    this.add.image(e.z.x, e.z.y, 'blood').setScale(1.4 / R).setDepth(-4);
    const spr = e.spr; e.bar.destroy(); e.z.destroy();
    if (this.v3) { this.v3.charEvent(spr, 'die'); this.tweens.add({ targets: spr, alpha: 0, delay: 1300, duration: 600, onComplete: () => spr.destroy() }); }
    else this.tweens.add({ targets: spr, alpha: 0, angle: 90, duration: 500, onComplete: () => spr.destroy() });
    S.stats.kills++;
    this.giveXp(Math.max(2, Math.round(e.def.hp / 8)));
    if (e.horde && this.horde) this.hordeKill();
    if (e.def.direct) this.giveDrops(rollDrops(e.def.drops), e.z.x, e.z.y - 50);
    else this.dropLoot(rollDrops(e.def.drops), e.z.x, e.z.y);
  }
  gather(n) {
    const def = n.def;
    this.faceTo(n.x, n.y);
    if (def.tool) { const b = bestTool(def.tool); this.useHeld(b.slot >= 0 ? S.inv[b.slot] && S.inv[b.slot].id : null); }
    let power = 1, slot = -1;
    if (def.tool) { const t = bestTool(def.tool); if (t.slot >= 0) { power = t.power; slot = t.slot; } }
    const toolName = def.tool === 'pick' ? 'pickaxe' : 'axe';
    if (def.minPower && power < def.minPower) { UI.toast(`You need a ${def.minPower >= 6 ? 'steel' : 'metal'} ${toolName} or better for this.`); return; }
    if (def.handsOk === false && slot < 0) { UI.toast(`You need a ${toolName} for this.`); return; }
    this.swingFx(n.x, n.y - 25);
    const dmg = Math.min(power, n.hp);
    n.hp -= dmg;
    const broke = wear(slot); if (broke) UI.toast(`Your ${broke} broke!`);
    this.tweens.add({ targets: n.spr, x: { from: n.x + 3, to: n.x }, duration: 120, ease: 'Bounce.out' });
    this.burst(n.x, n.y - 20, def.tool === 'axe' ? 0x8a6a44 : def.tool === 'pick' ? 0x9a9890 : 0x6a8a40, 4);
    const drops = rollDrops(def.hit, dmg);
    // survivor level: a small chance of one extra item
    const keys = Object.keys(drops); if (keys.length && Math.random() < levelBonus().yield) { const k = keys[Math.floor(Math.random() * keys.length)]; drops[k]++; }
    this.giveXp(n.hp <= 0 ? 3 : 1);
    if (n.hp <= 0) {
      this.depleteNode(n);
      // gathering goes straight into the backpack; only nodes marked lootPile leave a pile to pick from
      if (def.lootPile) this.dropLoot(rollDrops(def.done), n.x, n.y + 4);
      else Object.entries(rollDrops(def.done)).forEach(([k, v]) => drops[k] = (drops[k] || 0) + v);
    }
    this.giveDrops(drops, n.x, n.y - 50);
    S.stats.gathered++;
  }
  depleteNode(n) {
    if (!this.nodes.includes(n)) return;
    this.nodes.splice(this.nodes.indexOf(n), 1);
    if (n.z) n.z.destroy(); if (n.glow) n.glow.destroy();
    const spr = n.spr; spr.noOcc = true;
    this.tweens.add({ targets: spr, alpha: 0, scaleY: 0.2 / R, duration: 300, onComplete: () => spr.destroy() });
    if (this.def.regrow && n.key) {
      // on the home map, harvested things regrow after a real-time delay, even while the game is closed
      const at = Date.now() + this.def.regrow * 1000;
      (S.cut[this.mapId] = S.cut[this.mapId] || {})[n.key] = at;
      this.respawns.push({ n, at });
    } else if (!this.def.event && n.type !== 'airdrop') this.respawns.push({ n, at: Date.now() + 240 * 1000 }); // temporary zones and supply drops don't refill
  }
  // turn a drop list into stacks; cogs go straight to the wallet
  toStacks(drops, x, y) {
    const items = [];
    for (const [id, n] of Object.entries(drops)) {
      if (id === 'cogs') { S.cogs += n; this.floatText(x, y - 50, `+${n} Cogs`, '#f0d060'); continue; }
      const d = ITEMS[id];
      if (d.durability) for (let k = 0; k < n; k++) items.push({ id, n: 1, d: d.durability });
      else { let left = n; while (left > 0) { const k = Math.min(left, d.stack); items.push({ id, n: k }); left -= k; } }
    }
    return items;
  }
  dropLoot(drops, x, y) {
    const items = this.toStacks(drops, x, y); UI.refresh();
    if (!items.length) return;
    const img = this.add.image(x, y, 'loot').setOrigin(0.5, 0.8).setScale(1 / R).setDepth(y);
    const gl = this.add.image(x, y - 6, 'glow').setScale(0.9).setTint(0xf0e0a0).setBlendMode(Phaser.BlendModes.ADD).setDepth(y + 1).setAlpha(0.5);
    this.tweens.add({ targets: gl, alpha: 0.15, duration: 700, yoyo: true, repeat: -1 });
    this.loots.push({ x, y, items, img, gl });
  }
  openLootPile(l) {
    UI.openLoot('Loot', l.items, store => { if (!store.length) { this.loots.splice(this.loots.indexOf(l), 1); l.img.destroy(); l.gl.destroy(); } });
  }
  openContainer(n) {
    if (!n.items) { n.items = this.toStacks(rollDrops(n.def.done), n.x, n.y); this.faceTo(n.x, n.y); this.giveXp(n.type === 'crate' ? 3 : 8); UI.refresh(); }
    if (!n.items.length) { UI.toast('Empty.'); this.depleteNode(n); return; }
    UI.openLoot(n.def.name, n.items, store => { if (!store.length) this.depleteNode(n); });
  }
  giveDrops(drops, x, y) {
    let dy = 0; let lost = false;
    for (const [id, n] of Object.entries(drops)) {
      const left = addItem(id, n);
      if (left > 0) lost = true;
      if (n - left > 0) { this.floatText(x, y - dy, `+${n - left} ${id === 'cogs' ? 'Cogs' : ITEMS[id].name}`, id === 'cogs' ? '#f0d060' : '#e8f0d0'); dy += 20; }
    }
    if (lost) UI.toast('Your bag is full! Store or drop items.');
    UI.refresh();
  }

  // ---------------------------------------------------------------- fx
  floatText(x, y, msg, color) {
    const t = this.add.text(x, y, msg, { fontFamily: 'system-ui, sans-serif', fontSize: '16px', fontStyle: 'bold', color, stroke: '#000', strokeThickness: 4, resolution: 2 }).setOrigin(0.5).setDepth(1e6);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 1100, ease: 'Quad.out', onComplete: () => t.destroy() });
  }
  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const c = this.add.image(x, y, 'chip').setTint(color).setScale((0.6 + Math.random() * 0.6) / R).setDepth(1e6);
      const a = Math.random() * Math.PI * 2, d = 15 + Math.random() * 25;
      this.tweens.add({ targets: c, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6 + 12, alpha: 0, duration: 380 + Math.random() * 200, onComplete: () => c.destroy() });
    }
  }

  // ---------------------------------------------------------------- travel
  travel(mapId) {
    if (this.dead) return;
    const to = getMap(mapId, S.events); if (!to) { UI.toast('That place is gone.'); return; }
    const c = tripCost(this.def.pos, to.pos); S.hunger = Math.max(0, S.hunger - c.hunger); S.thirst = Math.max(0, S.thirst - c.thirst);
    this.savePos();
    S.map = mapId; S.pos = null; save();
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart());
  }
  respawnHome() { this.scene.restart(); }

  // ---------------------------------------------------------------- loop
  tick() {
    const got = collectJobs();
    if (got.length) { UI.toast('Finished: ' + got.join(', ')); this.floatText(this.player.z.x, this.player.z.y - 80, 'Crafted!', '#f0d060'); }
    const now = Date.now();
    if (this.mapId === 'home') {
      for (const b of S.buildings) {
        const o = this.bObjs.get(b.id); if (!o) continue;
        const def = BUILDINGS[b.type];
        if (!o.done && b.doneAt <= now) { this.drawBuilding(b); const [x, y, w, h] = this.footprint(b); this.burst(x + w / 2, y + h / 2, 0xf0d060, 12); UI.toast(`${def.name} finished!`); }
        else if (!o.done && o.label) o.label.setText(fmtTime((b.doneAt - now) / 1000));
        if (def.garden && o.done) { const st = !b.plantedAt ? 0 : (now - b.plantedAt >= def.garden.grow * 1000 ? 2 : 1); if (o.stage !== st) this.drawBuilding(b); }
      }
      if (S.hp < S.maxHp && !this.dead && S.hunger > 0 && S.thirst > 0) {
        // a finished bed makes healing at home three times faster (you need some food and water in you)
        const bed = S.buildings.some(b => BUILDINGS[b.type].bed && b.doneAt <= now);
        S.hp = Math.min(S.maxHp, S.hp + (bed ? 1.5 : 0.5));
      }
    }
    if (!this.dead) {
      const was = [S.hunger, S.thirst];
      drainSurvival(0.5, this.mapId === 'home');
      if (was[0] > 20 && S.hunger <= 20) UI.toast('You are getting hungry. Eat something.');
      if (was[1] > 20 && S.thirst <= 20) UI.toast('You are getting thirsty. Drink water or tea, or find a pond.');
      if (was[0] > 0 && S.hunger <= 0) UI.toast('Starving! You slowly lose health until you eat.');
      if (was[1] > 0 && S.thirst <= 0) UI.toast('Parched! You slowly lose health until you drink.');
    }
    if (this.mapId === 'home') { this.checkHorde(); this.updateHorde(); }
    else this.updateDrops();
    if (this.def.event && Date.now() > this.def.event.until && !this._evGoneT) { this._evGoneT = 1; UI.toast('This place is about to disappear from the map. Leave when you are ready; your things are safe.'); }
    // respawn nodes when the player is not right next to the spot
    const t = Date.now();
    for (const r of [...this.respawns]) {
      if (t < r.at) continue;
      const n = r.n; if (Math.hypot(n.x - this.player.z.x, n.y - this.player.z.y) < 200) continue;
      this.respawns.splice(this.respawns.indexOf(r), 1);
      const nn = this.spawnNode(n.type, n.tx, n.ty, n.tw); nn.key = n.key;
      if (n.key && S.cut[this.mapId]) delete S.cut[this.mapId][n.key];
    }
    if (this.atmos) this.atmos.refreshLights();
    UI.refresh();
  }

  update(time, delta) {
    if (this.dead) return;
    const pz = this.player.z, spr = this.player.spr;
    let jx = window.JOY.x, jy = window.JOY.y;
    if (this.keys) {
      const k = this.keys;
      const kx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
      const ky = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
      if (kx || ky) { const l = Math.hypot(kx, ky); jx = kx / l; jy = ky / l; }
      if (Phaser.Input.Keyboard.JustDown(k.SPACE)) this.actionPress();
      if (Phaser.Input.Keyboard.JustDown(k.C)) this.setSneak(!this.sneak);
      if (Phaser.Input.Keyboard.JustDown(k.F)) { this.shootHeld = true; this.shoot(); }
      if (Phaser.Input.Keyboard.JustUp(k.F)) this.shootHeld = false;
      if (Phaser.Input.Keyboard.JustUp(k.SPACE)) this.actionRelease();
    }
    const mag = Math.min(1, Math.hypot(jx, jy));
    const spd = SPEED * (this.sneak ? SNEAK_SPEED : 1);
    pz.body.setVelocity(jx * spd, jy * spd);
    if (mag > 0.15) {
      this.walkT += delta * mag;
      const l = Math.hypot(jx, jy); this.facing = { x: jx / l, y: jy / l };
      spr.setTexture('player' + this.dirOf(this.facing) + (1 + (Math.floor(this.walkT / (this.sneak ? 260 : 170)) % 2)));
    } else spr.setTexture('player' + this.dirOf(this.facing) + '0');
    spr.setFlipX(this.dirOf(this.facing) === 's' && this.facing.x < 0);
    spr.setPosition(pz.x, pz.y + 7).setDepth(pz.y + 7);
    this.updateHeld(time);

    this.updateEnemies(delta, time);
    this.updateOcclusion(delta); this.updateRoofs(delta);
    this.atmos.update(time, delta);
    if (this.shootHeld) this.shoot();

    // action button context
    if (!this._ctxT || time - this._ctxT > 120) {
      this._ctxT = time;
      const t = this.placing ? null : this.findTarget();
      this.target = t;
      this.updateDoors();
      this.indoor = this.findRoom();
      if (this.placing) { UI.setAction('Place', 'place', true); UI.setTargetName(''); }
      else { const l = this.actionLabel(t); UI.setAction(l ? l[0] : 'Swing', l ? l[1] : 'none', !!l); UI.setTargetName(this.targetName(t)); }
      if (this.actionHeld && t && (t.kind === 'enemy' || t.kind === 'node')) this.doRepeatable(t);
    } else if (this.actionHeld && this.target && (this.target.kind === 'enemy' || this.target.kind === 'node') && time - this.lastSwing >= SWING) {
      const t = this.findTarget(); if (t && (t.kind === 'enemy' || t.kind === 'node')) this.doRepeatable(t);
    }
  }
}

export function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  if (s < 60) return s + 's';
  if (s < 3600) return Math.floor(s / 60) + 'm ' + (s % 60 ? (s % 60) + 's' : '');
  return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm';
}
