// The world scene: builds a map from data, runs the player, nodes, zombies and base.
import { R, TILE, T, generateTextures } from './art.js';
import { ITEMS } from './data/items.js';
import { NODES } from './data/nodes.js';
import { ENEMIES } from './data/enemies.js';
import { MAPS } from './data/maps.js';
import { BUILDINGS } from './data/buildings.js';
import { S, save, addItem, bestTool, wear, collectJobs, take, has } from './state.js';
import { UI } from './ui.js';

const SPEED = 230;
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

export class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  create() { generateTextures(this); this.scene.start('world'); }
}

export class WorldScene extends Phaser.Scene {
  constructor() { super('world'); }

  create() {
    window.SCENE = this;
    this.mapId = MAPS[S.map] ? S.map : 'home';
    S.map = this.mapId;
    this.def = MAPS[this.mapId];
    const [W, H] = this.def.size;
    this.W = W; this.H = H;
    this.rng = mulberry(this.def.seed);
    this.occ = new Uint8Array(W * H);
    this.nodes = []; this.enemies = []; this.bObjs = new Map(); this.bagObjs = []; this.respawns = [];
    this.lastSwing = 0; this.actionHeld = false; this.facing = { x: 0, y: 1 }; this.walkT = 0;
    this.placing = null; this.dead = false;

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
    this.onResize(); this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));
    this.cameras.main.fadeIn(350, 0, 0, 0);

    this.keys = this.input.keyboard ? this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE') : null;
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.tick() });
    this.time.addEvent({ delay: 10000, loop: true, callback: () => this.savePos() });

    UI.enterMap(this.def);
    if (!S.seenIntro) { S.seenIntro = true; UI.showIntro(); }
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
      this.add.image(rng() * W * TILE, rng() * H * TILE, key).setScale((0.6 + rng() * 0.9) / R).setAngle(rng() * 360).setDepth(-8).setAlpha(0.9);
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

    // houses
    for (const hs of def.houses) for (let n = 0; n < hs.count; n++) this.placeHouse(hs, g, set);

    // ground layer
    const map = this.make.tilemap({ tileWidth: TILE * R, tileHeight: TILE * R, width: W, height: H });
    const ts = map.addTilesetImage('tiles', 'tiles', TILE * R, TILE * R, 0, 0);
    const layer = map.createBlankLayer('ground', ts, 0, 0);
    layer.putTilesAt(g, 0, 0);
    layer.setScale(1 / R).setDepth(-10);
    this.groundGrid = g;

    // decals
    for (let i = 0; i < (W * H) / 30; i++) {
      const x = rng() * W * TILE, y = rng() * H * TILE;
      const tile = g[Math.floor(y / TILE)][Math.floor(x / TILE)];
      const key = tile >= T.ASPH && tile <= T.WALK ? (rng() < 0.5 ? 'puddle' : 'debris') : (rng() < 0.7 ? 'leafdecal' : 'debris');
      this.add.image(x, y, key).setScale(1 / R).setDepth(-5).setAlpha(0.8).setAngle(rng() * 20 - 10);
    }

    // exit sign
    this.add.image(this.sign.x, this.sign.y, 'sign').setOrigin(0.5, 1).setScale(1 / R).setDepth(this.sign.y);
    this.signGlow = this.add.image(this.sign.x, this.sign.y - 8, 'ring').setScale(1 / R * 1.2).setDepth(-4).setAlpha(0.7);
    this.tweens.add({ targets: this.signGlow, alpha: 0.2, duration: 900, yoyo: true, repeat: -1 });
    this.addSolid(this.sign.x, this.sign.y - 6, 12, 10);

    // scatter nodes
    this.scatterSpecs = def.scatter;
    for (const sc of def.scatter) for (let n = 0; n < sc.count; n++) this.placeNode(sc.node);

    // map edge: a ring of dense trees / rubble so it does not look cut off
    for (let x = 0; x < W; x += 1) { this.edgeDeco(x, -0.3); this.edgeDeco(x, H + 0.4); }
    for (let y = 0; y < H; y += 1) { this.edgeDeco(-0.4, y + 0.5); this.edgeDeco(W + 0.4, y + 0.5); }
  }

  edgeDeco(tx, ty) {
    const city = this.def.ground === 'city';
    const key = city ? (this.rng() < 0.5 ? 'tree_dead' : 'tree_pine') : (this.rng() < 0.5 ? 'tree_pine' : (this.rng() < 0.5 ? 'tree_oak' : 'tree_oak2'));
    this.add.image(tx * TILE + (this.rng() - 0.5) * 20, ty * TILE + 40, key).setOrigin(0.5, 1).setScale(1 / R).setDepth(ty * TILE + 40).setTint(0xb8b8b8);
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
      return true;
    }
    return false;
  }

  addWall(tx, ty, key) {
    const bottom = (ty + 1) * TILE;
    const img = this.add.image(tx * TILE + 32, bottom, key).setOrigin(0.5, 1).setScale(1 / R).setDepth(bottom);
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
    const tw = type === 'car' ? 3 : type === 'drone' ? 2 : 1;
    for (let tries = 0; tries < 40; tries++) {
      let x, y;
      if (type === 'car' && this.roadTiles.length && rng() < 0.75) { [x, y] = this.roadTiles[Math.floor(rng() * this.roadTiles.length)]; }
      else { x = 1 + Math.floor(rng() * (this.W - 2)); y = 1 + Math.floor(rng() * (this.H - 2)); }
      if (!this.rectFree(x, y, tw, 1, type === 'car' || type === 'barrel' || type === 'crate')) continue;
      this.markRect(x, y, tw, 1, 1);
      return this.spawnNode(type, x, y, tw);
    }
  }

  spawnNode(type, tx, ty, tw = 1) {
    const def = NODES[type];
    const x = (tx + tw / 2) * TILE + (tw === 1 ? (Math.random() - 0.5) * 18 : 0);
    const y = (ty + 1) * TILE - 12 + (Math.random() - 0.5) * 10;
    const key = def.textures[Math.floor(Math.random() * def.textures.length)];
    const spr = this.add.image(x, y, key).setOrigin(0.5, type === 'car' ? 0.82 : 0.92).setScale(1 / R).setDepth(y);
    if (type === 'car' && Math.random() < 0.5) spr.setFlipX(true);
    const n = { type, def, spr, x, y, tx, ty, tw, hp: def.hp };
    if (def.solid) { const [bw, bh] = def.body; n.z = this.addSolid(x, y - bh / 2 + 4, bw, bh); n.rect = [x - bw / 2, y - bh + 4, bw, bh]; }
    else n.rect = [x - 18, y - 22, 36, 26];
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
  renderBuildings() {
    if (this.mapId !== 'home') return;
    for (const b of S.buildings) this.drawBuilding(b);
  }
  drawBuilding(b) {
    const old = this.bObjs.get(b.id);
    if (old) { old.objs.forEach(o => o.destroy()); if (old.z) old.z.destroy(); }
    const def = BUILDINGS[b.type]; const now = Date.now();
    const x0 = b.tx * TILE, y0 = b.ty * TILE, w = def.w * TILE, h = def.h * TILE;
    const objs = []; let z = null;
    const done = b.doneAt <= now;
    if (!done) {
      for (let j = 0; j < def.h; j++) for (let i = 0; i < def.w; i++) objs.push(this.add.image(x0 + i * TILE, y0 + j * TILE, 'b_scaffold').setOrigin(0).setScale(1 / R).setDepth(y0 + (j + 1) * TILE - 2));
      const t = this.add.text(x0 + w / 2, y0 - 6, '', { fontFamily: 'system-ui, sans-serif', fontSize: '15px', color: '#f0e0b0', stroke: '#000', strokeThickness: 4, resolution: 2 }).setOrigin(0.5, 1).setDepth(1e6);
      objs.push(t); b._label = t;
    } else if (def.floor) {
      objs.push(this.add.image(x0, y0, 'b_floor').setOrigin(0).setScale(1 / R).setDepth(-3));
    } else if (def.wall) {
      objs.push(this.add.image(x0 + 32, y0 + TILE, def.wall).setOrigin(0.5, 1).setScale(1 / R).setDepth(y0 + TILE));
    } else if (def.garden) {
      const stage = !b.plantedAt ? 0 : (now - b.plantedAt >= def.garden.grow * 1000 ? 2 : 1);
      objs.push(this.add.image(x0, y0, 'b_garden' + stage).setOrigin(0).setScale(1 / R).setDepth(-2));
    } else {
      const key = 'b_' + b.type; const bottom = y0 + h;
      objs.push(this.add.image(x0 + w / 2, bottom - 2, key).setOrigin(0.5, 1).setScale(1 / R).setDepth(bottom));
      if (b.type === 'campfire') {
        const f = this.add.image(x0 + w / 2, bottom - 18, 'flame').setOrigin(0.5, 1).setScale(1 / R).setDepth(bottom + 1);
        const gl = this.add.image(x0 + w / 2, bottom - 26, 'glow').setScale(3).setTint(0xff9040).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD).setDepth(bottom + 2);
        this.tweens.add({ targets: f, scaleY: { from: 1 / R, to: 1.25 / R }, scaleX: { from: 1 / R, to: 0.85 / R }, duration: 180, yoyo: true, repeat: -1 });
        this.tweens.add({ targets: gl, alpha: 0.25, duration: 260, yoyo: true, repeat: -1 });
        objs.push(f, gl);
      }
      if (b.type === 'furnace') {
        const gl = this.add.image(x0 + w / 2, bottom - 14, 'glow').setScale(1.4).setTint(0xff7020).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(bottom + 2);
        this.tweens.add({ targets: gl, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 }); objs.push(gl);
      }
    }
    if (def.solid) z = this.addSolid(x0 + w / 2, y0 + h / 2 + 4, w - 6, h - 10);
    this.bObjs.set(b.id, { objs, z, done });
  }
  removeBuilding(b) {
    const o = this.bObjs.get(b.id);
    if (o) { o.objs.forEach(x => x.destroy()); if (o.z) o.z.destroy(); this.bObjs.delete(b.id); }
  }

  // placement
  startPlacement(type) {
    this.cancelPlacement();
    const def = BUILDINGS[type];
    const key = def.floor ? 'b_floor' : def.wall ? def.wall : def.garden ? 'b_garden0' : 'b_' + type;
    const ghost = this.add.image(0, 0, key).setScale(1 / R).setAlpha(0.65).setDepth(1e6 - 1);
    const box = this.add.rectangle(0, 0, def.w * TILE, def.h * TILE).setOrigin(0).setStrokeStyle(3, 0x80ff80).setDepth(1e6 - 2);
    const area = this.def.buildArea;
    const areaBox = this.add.rectangle(area.x * TILE, area.y * TILE, area.w * TILE, area.h * TILE).setOrigin(0).setStrokeStyle(2, 0xf0e0a0, 0.5).setDepth(-1);
    this.placing = { type, def, ghost, box, areaBox, ok: false };
    this.updatePlacement();
  }
  cancelPlacement() {
    if (!this.placing) return;
    this.placing.ghost.destroy(); this.placing.box.destroy(); this.placing.areaBox.destroy(); this.placing = null;
  }
  updatePlacement() {
    const P = this.placing; if (!P) return;
    const { def } = P; const pz = this.player.z;
    const cx = pz.x + this.facing.x * (40 + def.w * 32), cy = pz.y + this.facing.y * (40 + def.h * 32);
    const tx = Math.round(cx / TILE - def.w / 2), ty = Math.round(cy / TILE - def.h / 2);
    P.tx = tx; P.ty = ty;
    const x0 = tx * TILE, y0 = ty * TILE, w = def.w * TILE, h = def.h * TILE;
    P.box.setPosition(x0, y0);
    if (def.floor || def.garden) P.ghost.setOrigin(0).setPosition(x0, y0);
    else if (def.wall) P.ghost.setOrigin(0.5, 1).setPosition(x0 + 32, y0 + TILE);
    else P.ghost.setOrigin(0.5, 1).setPosition(x0 + w / 2, y0 + h - 2);
    P.ok = this.placementValid(tx, ty, def);
    P.box.setStrokeStyle(3, P.ok ? 0x80ff80 : 0xff6060);
    P.ghost.setTint(P.ok ? 0xffffff : 0xff8080);
  }
  placementValid(tx, ty, def) {
    const a = this.def.buildArea;
    if (tx < a.x || ty < a.y || tx + def.w > a.x + a.w || ty + def.h > a.y + a.h) return false;
    for (const b of S.buildings) {
      const d = BUILDINGS[b.type];
      if (!!d.floor !== !!def.floor) continue; // floors and objects may overlap
      if (tx < b.tx + d.w && tx + def.w > b.tx && ty < b.ty + d.h && ty + def.h > b.ty) return false;
    }
    if (def.solid) {
      const pz = this.player.z;
      if (rectDist(pz.x, pz.y, tx * TILE, ty * TILE, def.w * TILE, def.h * TILE) < 16) return false;
    }
    if (def.max && S.buildings.filter(b => b.type === this.placing.type).length >= def.max) return false;
    return true;
  }
  confirmPlacement() {
    const P = this.placing; if (!P) return;
    this.updatePlacement();
    if (!P.ok) { UI.toast(P.def.max && S.buildings.filter(b => b.type === P.type).length >= P.def.max ? `You can only build ${P.def.max} ${P.def.name}.` : 'Can\'t build there. Stay inside the base area.'); return; }
    if (!has(P.def.cost)) { UI.toast('Not enough materials.'); this.cancelPlacement(); UI.placementEnded(); return; }
    take(P.def.cost);
    const b = { id: S.nextId++, type: P.type, tx: P.tx, ty: P.ty, doneAt: Date.now() + P.def.time * 1000 };
    if (P.def.storage) b.store = new Array(P.def.storage).fill(null);
    S.buildings.push(b); save();
    this.drawBuilding(b);
    this.burst(P.tx * TILE + P.def.w * 32, P.ty * TILE + P.def.h * 32, 0xc8a060, 10);
    if (!has(P.def.cost)) { this.cancelPlacement(); UI.placementEnded(); }
    UI.refresh();
  }

  // ---------------------------------------------------------------- bags (dropped on death)
  renderBags() {
    this.bagObjs.forEach(o => { o.img.destroy(); o.gl.destroy(); });
    this.bagObjs = [];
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
    const def = ENEMIES[type];
    for (let tries = 0; tries < 60; tries++) {
      const tx = 2 + Math.floor(Math.random() * (this.W - 4)), ty = 2 + Math.floor(Math.random() * (this.H - 4));
      const o = this.occ[ty * this.W + tx]; if (o === 1 || o === 3) continue;
      const x = tx * TILE + 32, y = ty * TILE + 32;
      if (Math.hypot(x - this.player.z.x, y - this.player.z.y) < minDist) continue;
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
    for (const e of this.enemies) {
      const dx = pz.x - e.z.x, dy = pz.y - e.z.y, d = Math.hypot(dx, dy);
      let vx = 0, vy = 0;
      if (!this.dead && (d < e.def.aggro || e.angry && d < e.def.aggro * 2)) {
        e.angry = true;
        if (d > 40) { vx = dx / d * e.def.speed; vy = dy / d * e.def.speed; }
        else if (now - e.lastHit > e.def.rate * 1000) { e.lastHit = now; this.hurtPlayer(e.def.dmg, e); }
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
      if (moving) { e.walkT += dt; e.spr.setFlipX(vx < 0); }
      const f = moving ? 1 + (Math.floor(e.walkT / 220) % 2) : 0;
      e.spr.setTexture(e.def.texture + f);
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
    S.hp = Math.max(0, S.hp - dmg);
    this.player.spr.setTint(0xff7070); this.time.delayedCall(140, () => this.player.spr.clearTint());
    this.cameras.main.shake(120, 0.004);
    this.floatText(this.player.z.x, this.player.z.y - 70, '-' + dmg, '#ff7060');
    UI.refresh();
    if (S.hp <= 0) this.die();
  }
  die() {
    if (this.dead) return; this.dead = true;
    const items = S.inv.filter(Boolean);
    if (items.length) S.bags.push({ map: this.mapId, x: this.player.z.x, y: this.player.z.y, items: items.map(s => ({ ...s })), at: Date.now() });
    S.inv = S.inv.map(() => null);
    S.hp = S.maxHp; S.map = 'home'; S.pos = null;
    save();
    this.player.spr.setAngle(90).setTint(0x888888);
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
    consider('travel', null, Math.hypot(this.sign.x - px, this.sign.y - py), 72);
    if (this.mapId === 'home') for (const b of S.buildings) {
      const d = BUILDINGS[b.type];
      consider('building', b, rectDist(px, py, b.tx * TILE, b.ty * TILE, d.w * TILE, d.h * TILE) + (d.floor ? 20 : 0), REACH - 8);
    }
    for (const n of this.nodes) consider('node', n, rectDist(px, py, ...n.rect), REACH);
    return best;
  }
  actionLabel(t) {
    if (!t) return null;
    if (t.kind === 'enemy') return ['Attack', 'weapon'];
    if (t.kind === 'bag') return ['Pick up', 'bag'];
    if (t.kind === 'travel') return ['Travel', 'travel'];
    if (t.kind === 'building') { const d = BUILDINGS[t.obj.type]; return [t.obj.doneAt > Date.now() ? 'Building…' : d.station ? 'Craft' : d.storage ? 'Open' : d.garden ? 'Garden' : 'Inspect', 'building']; }
    const n = t.obj;
    const verb = n.def.tool === 'axe' ? 'Chop' : n.type === 'rock' ? 'Mine' : n.def.tool === 'pick' ? 'Salvage' : n.type === 'crate' ? 'Search' : 'Gather';
    return [verb, n.type];
  }
  actionPress() {
    if (this.dead) return;
    if (this.placing) { this.confirmPlacement(); return; }
    const t = this.findTarget(); if (!t) { this.swingAir(); return; }
    if (t.kind === 'bag') return UI.openBag(t.obj.bag);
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
    if (Math.abs(dx) > 2) this.player.spr.setFlipX(dx < 0);
    const l = Math.hypot(dx, dy) || 1; this.facing = { x: dx / l, y: dy / l };
  }
  swingFx(x, y) {
    const spr = this.player.spr;
    this.tweens.add({ targets: spr, angle: { from: spr.flipX ? 14 : -14, to: 0 }, duration: 180, ease: 'Quad.out' });
    const s = this.add.image(x, y, 'ring').setScale(0.6 / R).setDepth(1e6).setAlpha(0.9).setTint(0xffffff);
    this.tweens.add({ targets: s, scale: 1.2 / R, alpha: 0, duration: 220, onComplete: () => s.destroy() });
  }
  attack(e) {
    this.faceTo(e.z.x, e.z.y);
    this.swingFx(e.z.x, e.z.y - 30);
    const w = bestTool('weapon');
    e.hp -= w.weapon; e.angry = true;
    const broke = wear(w.slot); if (broke) UI.toast(`Your ${broke} broke!`);
    const dx = e.z.x - this.player.z.x, dy = e.z.y - this.player.z.y, l = Math.hypot(dx, dy) || 1;
    e.knock = { x: dx / l * 260, y: dy / l * 260, t: this.time.now + 110 };
    e.spr.setTintFill(0xffffff); this.time.delayedCall(80, () => e.spr.active && e.spr.clearTint());
    this.floatText(e.z.x, e.z.y - 70, String(w.weapon), '#ffffff');
    this.burst(e.z.x, e.z.y - 30, 0x803030, 5);
    if (e.hp <= 0) this.killEnemy(e);
    UI.refresh();
  }
  killEnemy(e) {
    this.enemies.splice(this.enemies.indexOf(e), 1);
    this.add.image(e.z.x, e.z.y, 'blood').setScale(1.4 / R).setDepth(-4);
    const spr = e.spr; e.bar.destroy(); e.z.destroy();
    this.tweens.add({ targets: spr, alpha: 0, angle: 90, duration: 500, onComplete: () => spr.destroy() });
    S.stats.kills++;
    this.giveDrops(rollDrops(e.def.drops), e.z.x, e.z.y - 40);
  }
  gather(n) {
    const def = n.def;
    this.faceTo(n.x, n.y);
    let power = 1, slot = -1;
    if (def.tool) { const t = bestTool(def.tool); if (t.slot >= 0) { power = t.power; slot = t.slot; } }
    if (def.handsOk === false && slot < 0) { UI.toast(`You need a ${def.tool === 'pick' ? 'pickaxe' : 'axe'} for this.`); return; }
    this.swingFx(n.x, n.y - 25);
    const dmg = Math.min(power, n.hp);
    n.hp -= dmg;
    const broke = wear(slot); if (broke) UI.toast(`Your ${broke} broke!`);
    this.tweens.add({ targets: n.spr, x: { from: n.x + 3, to: n.x }, duration: 120, ease: 'Bounce.out' });
    this.burst(n.x, n.y - 20, def.tool === 'axe' ? 0x8a6a44 : def.tool === 'pick' ? 0x9a9890 : 0x6a8a40, 4);
    const drops = rollDrops(def.hit, dmg);
    if (n.hp <= 0) { Object.entries(rollDrops(def.done)).forEach(([k, v]) => drops[k] = (drops[k] || 0) + v); this.depleteNode(n); }
    this.giveDrops(drops, n.x, n.y - 50);
    S.stats.gathered++;
  }
  depleteNode(n) {
    this.nodes.splice(this.nodes.indexOf(n), 1);
    if (n.z) n.z.destroy(); if (n.glow) n.glow.destroy();
    const spr = n.spr;
    this.tweens.add({ targets: spr, alpha: 0, scaleY: 0.2 / R, duration: 300, onComplete: () => spr.destroy() });
    this.respawns.push({ n, at: this.time.now + (this.mapId === 'home' ? 90 : 240) * 1000 });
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
        if (!o.done && b.doneAt <= now) { this.drawBuilding(b); this.burst(b.tx * TILE + def.w * 32, b.ty * TILE + def.h * 32, 0xf0d060, 12); UI.toast(`${def.name} finished!`); }
        else if (!o.done && b._label) { const s = Math.ceil((b.doneAt - now) / 1000); b._label.setText(fmtTime(s)); }
        if (def.garden && o.done) { const st = !b.plantedAt ? 0 : (now - b.plantedAt >= def.garden.grow * 1000 ? 2 : 1); if (o.stage !== st) { if (o.stage !== undefined) this.drawBuilding(b); this.bObjs.get(b.id).stage = st; } }
      }
      if (S.hp < S.maxHp && !this.dead) { S.hp = Math.min(S.maxHp, S.hp + 0.5); }
    }
    // respawn nodes when the player is not right next to the spot
    const t = this.time.now;
    for (const r of [...this.respawns]) {
      if (t < r.at) continue;
      const n = r.n; if (Math.hypot(n.x - this.player.z.x, n.y - this.player.z.y) < 200) continue;
      this.respawns.splice(this.respawns.indexOf(r), 1);
      this.spawnNode(n.type, n.tx, n.ty, n.tw);
    }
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
      if (Phaser.Input.Keyboard.JustUp(k.SPACE)) this.actionRelease();
    }
    const mag = Math.min(1, Math.hypot(jx, jy));
    pz.body.setVelocity(jx * SPEED, jy * SPEED);
    if (mag > 0.15) {
      this.walkT += delta * mag;
      const l = Math.hypot(jx, jy); this.facing = { x: jx / l, y: jy / l };
      if (Math.abs(jx) > 0.1) spr.setFlipX(jx < 0);
      spr.setTexture('player' + (1 + (Math.floor(this.walkT / 170) % 2)));
    } else spr.setTexture('player0');
    spr.setPosition(pz.x, pz.y + 7).setDepth(pz.y + 7);

    this.updateEnemies(delta, time);
    if (this.placing) this.updatePlacement();

    // action button context
    if (!this._ctxT || time - this._ctxT > 120) {
      this._ctxT = time;
      const t = this.placing ? null : this.findTarget();
      this.target = t;
      if (this.placing) UI.setAction('Place', 'place', true);
      else { const l = this.actionLabel(t); UI.setAction(l ? l[0] : 'Swing', l ? l[1] : 'none', !!l); }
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
