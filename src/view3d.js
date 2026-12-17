// Real-time 3D view of the world (three.js). Phaser still runs the game: physics, logic,
// input and the on-screen overlays (damage numbers, health bars, rings, particles). This
// module mirrors every world object into a 3D scene drawn on a canvas underneath Phaser's.
//
// The mapping is chosen so the 3D ground lines up with Phaser's 2D world pixel for pixel:
// an orthographic camera tilted PITCH degrees looks at the ground, and the world's depth
// axis is stretched by 1/sin(PITCH), which the tilt squeezes back. So a point (px, py) on
// the 2D map lands on exactly the same screen spot in 3D, and the 2D overlays stay aligned.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TILE, R } from './art.js';
import { darkness, dayTime } from './atmos.js';

export const PITCH = 50 * Math.PI / 180;
const SIN = Math.sin(PITCH), COS = Math.cos(PITCH);
export const S = 48;                       // world pixels per 3D unit (horizontal)
const X = px => px / S, Z = py => py / (S * SIN);
const HPX = 1 / (COS * S);                 // 3D height for one screen pixel of height

// ---------------------------------------------------------------- models
const MODEL_FILES = ['adventurer', 'worker', 'wolf', 'tree_oak', 'tree_fat', 'tree_pine_tall', 'tree_pine', 'tree_dark', 'rock_large', 'rock_tall', 'rock_small',
  'bush', 'bush_large', 'mushroom_red', 'sedan', 'suv', 'hatchback_sports', 'campfire', 'chest', 'stump', 'log', 'axe', 'sword', 'crate', 'barrel'];
const lib = {}; let libReady = null;
function loadModels() {
  if (libReady) return libReady;
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  libReady = Promise.all(MODEL_FILES.map(n => new Promise(res => L.load('assets/models/' + n + '.glb', g => { lib[n] = g; prepModel(n, g.scene); res(); }, undefined, e => { console.warn('model', n, e); res(); }))));
  return libReady;
}
// Tone the bright low-poly packs down to the game's muted, gritty palette.
const RECOLOR = {
  leafsGreen: 0x6a8a3a, leafsDark: 0x4e6a2e, leafsFall: 0x8a6a2e, woodBark: 0x5a4330, woodBarkDark: 0x4a382a, wood: 0x6a5038, dirt: 0x8a8578, grass: 0x56693a, stone: 0x77746c, metalRed: 0x6e3c28, metal: 0x5a5e62, DarkWood: 0x3a2a1e, Wood: 0x5a4230,
};
function prepModel(name, root) {
  root.traverse(m => {
    if (!m.isMesh) return;
    m.castShadow = true; m.receiveShadow = true;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    // foliage: break up the flat facets with per-vertex light/dark variation (reads as leaf clusters)
    if (mats.length === 1 && /leaf|leafs/i.test(mats[0].name) && !m.geometry.userData.leafy) {
      const g = m.geometry, n = g.attributes.position.count, c = new Float32Array(n * 3), p = g.attributes.position;
      for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const v = 0.78 + 0.32 * (0.5 + 0.5 * Math.sin(x * 9.1 + y * 7.3) * Math.cos(z * 8.7 - y * 5.1)) + (y * 0.04); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.userData.leafy = true; mats[0].vertexColors = true;
    }
    for (const mt of mats) {
      if (!mt || mt.userData.prepped) continue; mt.userData.prepped = true;
      if (RECOLOR[mt.name] != null) mt.color.setHex(RECOLOR[mt.name]);
      else if (mt.color) {
        const hsl = {}; mt.color.getHSL(hsl);
        if (hsl.h > 0.4 && hsl.h < 0.55) hsl.h = 0.25; // teal greens -> natural greens
        mt.color.setHSL(hsl.h, hsl.s * 0.75, hsl.l * 0.95);
      }
      if (mt.map && /sedan|suv|hatch/.test(name)) mt.color.setHex(0x9a9288); // dull, dusty paint on wrecks
      if (name === 'crate') { mt.map = null; mt.color.setHex(0x6e5a3e); } // plain weathered wood, not the bright atlas
      mt.roughness = Math.max(mt.roughness ?? 0.9, 0.85); mt.metalness = Math.min(mt.metalness ?? 0, 0.15);
    }
  });
}
function cloneModel(name) {
  const g = lib[name]; if (!g) return null;
  const o = SkeletonUtils.clone(g.scene);
  o.traverse(m => { if (m.isMesh) { m.material = Array.isArray(m.material) ? m.material.map(x => x.clone()) : m.material.clone(); } });
  return o;
}

// texture key -> model. `fit` scales the model to fill this share of the 2D sprite's box.
const MODEL_OF = {
  rock: { m: 'rock_large', fit: 0.95 }, rock2: { m: 'rock_tall', fit: 0.95 }, ore: { m: 'rock_large', fit: 0.95, col: { dirt: 0x8a5a3e } },
  coal: { m: 'rock_large', fit: 0.95, col: { dirt: 0x3a3a3c, grass: 0x2a2a2a } }, rock_ti: { m: 'rock_tall', fit: 0.95, col: { dirt: 0x7a8a9a } },
  bush: { m: 'bush_large', fit: 0.95 }, shrub: { m: 'bush', fit: 0.9 }, mushrooms: { m: 'mushroom_red', fit: 0.6 },
  car_blue: { m: 'sedan', fit: 0.92, tint: 0x6a7a8a }, car_red: { m: 'suv', fit: 0.92, tint: 0x9a6a5a }, car_white: { m: 'hatchback_sports', fit: 0.92, tint: 0xa8a49a },
  b_chest: { m: 'chest', fit: 0.85 }, b_big_chest: { m: 'chest', fit: 0.95, col: {} },
  crate: { m: 'crate', fit: 0.9 }, barrel: { m: 'barrel', fit: 0.85 }, b_campfire: { m: 'campfire', fit: 0.85 },
};
const CHAR_OF = {
  player: { m: 'adventurer', h: 92 },
  zombie: { m: 'worker', h: 88, col: { Skin: 0x7e8a6a, Shirt: 0x3e4a52, Pants: 0x2e2a26, Hair: 0x1e1c18 }, zombie: 1 },
  zombie2: { m: 'worker', h: 88, col: { Skin: 0x8a947a, Shirt: 0x6a2e26, Pants: 0x2a3440, Hair: 0x3a2e22 }, zombie: 1 },
  zombie3: { m: 'worker', h: 100, col: { Skin: 0x6e7a62, Shirt: 0x3a3830, Pants: 0x262626, Hair: 0x1a1a1a }, zombie: 1, bulk: 1.2 },
  zombie4: { m: 'worker', h: 96, col: { Skin: 0x76826a, Shirt: 0x5a6068, Pants: 0x2a2e30, Hair: 0x2a2a2a }, zombie: 1, bulk: 1.1 },
  boar: { m: 'wolf', h: 44, col: { Main: 0x4a3426, Main_Light: 0x6a5040 } },
};
const HELD_OFF = 0.12;
const HELD_POSE = { axe: [0, 0, 2.1], pick: [0, 0, 2.1], club: [0, 0, 2.1], baton: [0, 0, 2.1], bar: [0, 0, 2.1], blade: [0, 0, 2.1], spear: [0, 0, 1.9],
  bow: [0, 0, 0], crossbow: [-1.57, 0, 1.6], pistol: [-1.57, 0, 1.6], shotgun: [-1.57, 0, 1.6], rifle: [-1.57, 0, 1.6] };
const OVERLAY_KEYS = new Set(['ring', 'glow', 'chip', 'proj_arrow', 'proj_bullet', 'leafp', 'dustp', 'fogcloud', 'flame', '__DEFAULT', '__MISSING']);
const WALL_STYLE = { concrete: 0x7e7a70, brick: 0x8a5a48, cabin: 0x6e5840, wood: 0x7a5e40, hardwood: 0x5e4630, stone: 0x86827a, metal: 0x7a8088, alloy: 0x9aa4ae, fence: 0x7a5e40 };


// ---------------------------------------------------------------- procedural props
// Things no free model covers, built from simple shapes with the game's own wall textures.
// Geometry is shared between copies; materials are cloned per copy (they fade separately).
const PGEO = {};
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// bare, dead tree: tapering trunk and forked branches, merged into one mesh
function deadTreeGeo(v) {
  const k = 'deadtree' + v; if (PGEO[k]) return PGEO[k];
  const r = rng(91 + v * 17), parts = [];
  const limb = (from, dir, len, rad, depth) => {
    const g = new THREE.CylinderGeometry(rad * 0.62, rad, len, 5, 1); g.translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    g.applyQuaternion(q); g.translate(from.x, from.y, from.z); parts.push(g);
    if (depth <= 0) return;
    const end = from.clone().add(dir.clone().normalize().multiplyScalar(len));
    const n = depth === 3 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, tilt = 0.5 + r() * 0.6;
      const d = dir.clone().normalize().multiplyScalar(1 - tilt * 0.5).add(new THREE.Vector3(Math.cos(a) * tilt, 0.15, Math.sin(a) * tilt));
      const at = depth === 3 && i > 0 ? from.clone().add(dir.clone().normalize().multiplyScalar(len * (0.55 + r() * 0.3))) : end;
      limb(at, d, len * (0.55 + r() * 0.2), rad * 0.6, depth - 1);
    }
  };
  limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3((r() - 0.5) * 0.2, 1, (r() - 0.5) * 0.2), 2.2, 0.26, 3);
  // root flare
  const fl = new THREE.CylinderGeometry(0.26, 0.42, 0.3, 6); fl.translate(0, 0.15, 0); parts.push(fl);
  return (PGEO[k] = mergeGeometries(parts.map(g => g.toNonIndexed())));
}
const PMAT = {};
function pmat(name, make) { return PMAT[name] || (PMAT[name] = make()); }
function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; }
function pbox(w, h, d) { const k = 'box' + [w, h, d]; return PGEO[k] || (PGEO[k] = worldBox(w, h, d)); }
// broadleaf tree: tapered trunk with a few limbs, canopy of jittered leaf clumps with
// light tops and dark undersides (vertex colours), so it reads as foliage, not one blob
function leafTreeGeo(v, spread = 1) {
  const k = 'leaftree' + v + '_' + spread; if (PGEO[k]) return PGEO[k];
  const r = rng(311 + v * 29), wood = [], leaves = [];
  const tr = new THREE.CylinderGeometry(0.16, 0.28, 2.0, 7); tr.translate(0, 1.0, 0); wood.push(tr);
  const fl = new THREE.CylinderGeometry(0.28, 0.45, 0.25, 7); fl.translate(0, 0.12, 0); wood.push(fl);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + r(), len = 0.9 + r() * 0.4, g = new THREE.CylinderGeometry(0.05, 0.11, len, 5); g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), 1.1, Math.sin(a)).normalize()));
    g.translate(0, 1.5 + r() * 0.3, 0); wood.push(g);
  }
  const N = 13, cy = 2.75;
  for (let i = 0; i < N; i++) {
    const a = r() * Math.PI * 2, d = (i === 0 ? 0 : 0.45 + r() * 0.75) * spread, y = cy + (r() - 0.35) * 1.0 + (i === 0 ? 0.3 : 0);
    const rad = (0.55 + r() * 0.35) * (i === 0 ? 1.3 : 1);
    const g = new THREE.IcosahedronGeometry(rad, 1), p = g.attributes.position, c = new Float32Array(p.count * 3);
    const ox = Math.cos(a) * d, oz = Math.sin(a) * d;
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j), yy = p.getY(j), z = p.getZ(j), jit = 1 + Math.sin(x * 13 + yy * 7 + z * 11 + i) * 0.13;
      p.setXYZ(j, x * jit + ox, yy * 0.82 * jit + y, z * jit + oz);
    }
    for (let f = 0; f < p.count; f += 3) { // one shade per facet: top lit, underside dark, random speckle
      const ny = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3 - y;
      const sh = Math.max(0.45, Math.min(1.25, 0.82 + ny / rad * 0.35 + (r() - 0.5) * 0.22 + (y - cy) * 0.08));
      for (let q = 0; q < 3; q++) c.set([sh, sh * (1 + (r() - 0.5) * 0.06), sh], (f + q) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); leaves.push(g);
  }
  const w = mergeGeometries(wood.map(g => { g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; })), l = mergeGeometries(leaves);
  l.computeVertexNormals();
  return (PGEO[k] = [w, l]);
}
function leafTree(o, leafCol, barkCol, spread) {
  const v = Math.floor(Math.abs(Math.sin(o.x * 1.7 + o.y * 3.3)) * 5), [wg, lg] = leafTreeGeo(v, spread);
  const bark = pmat('lbark' + barkCol, () => new THREE.MeshStandardMaterial({ color: barkCol, roughness: 1, flatShading: true }));
  const leaf = pmat('leaf' + leafCol, () => new THREE.MeshStandardMaterial({ color: leafCol, vertexColors: true, roughness: 0.95, flatShading: true }));
  const g = new THREE.Group(); g.add(mesh(wg, bark)); g.add(mesh(lg, leaf)); return g;
}
// conifer: tall trunk and 5-6 drooping, ragged tiers of needles
function pineGeo(v) {
  const k = 'pine' + v; if (PGEO[k]) return PGEO[k];
  const r = rng(733 + v * 41), leaves = [];
  const tr = new THREE.CylinderGeometry(0.1, 0.24, 3.6, 6); tr.translate(0, 1.8, 0);
  const n = 5 + (v % 2);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), rad = 1.25 - t * 0.85 + r() * 0.12, h = 0.95 - t * 0.25, y = 0.9 + t * 2.7;
    const g = new THREE.ConeGeometry(rad, h, 9, 2, true).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j), yy = p.getY(j), z = p.getZ(j), rim = yy < -h * 0.4;
      const jit = 1 + Math.sin(x * 17 + z * 13 + i * 3) * 0.12;
      p.setXYZ(j, x * jit, yy + y + (rim ? -Math.abs(Math.sin(x * 9 + z * 7)) * 0.18 : 0), z * jit);
    }
    for (let f = 0; f < p.count; f += 3) { const sh = 0.72 + t * 0.25 + (r() - 0.5) * 0.25; for (let q = 0; q < 3; q++) c.set([sh, sh, sh], (f + q) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); leaves.push(g);
  }
  const l = mergeGeometries(leaves); l.computeVertexNormals();
  const w = tr.toNonIndexed(); w.deleteAttribute('uv');
  return (PGEO[k] = [w, l]);
}
const PROC = {
  tree_pine(o) {
    const v = Math.floor(Math.abs(Math.sin(o.x * 2.3 + o.y * 1.9)) * 4), [wg, lg] = pineGeo(v);
    const bark = pmat('pbark', () => new THREE.MeshStandardMaterial({ color: 0x4a382a, roughness: 1, flatShading: true }));
    const leaf = pmat('pleaf', () => new THREE.MeshStandardMaterial({ color: 0x3e5a30, vertexColors: true, roughness: 0.95, flatShading: true, side: THREE.DoubleSide }));
    const g = new THREE.Group(); g.add(mesh(wg, bark)); g.add(mesh(lg, leaf)); return g;
  },
  tree_oak: o => leafTree(o, 0x56702e, 0x4e3c2c, 1),
  tree_oak2: o => leafTree(o, 0x627a34, 0x56422e, 0.8),
  tree_bigoak: o => leafTree(o, 0x4a6428, 0x3e3024, 1.2),
  tree_ironwood: o => leafTree(o, 0x6a4430, 0x2e2420, 0.9),
  tree_dead(o) {
    const v = Math.floor(Math.abs(Math.sin(o.x * 3.1 + o.y * 7.7)) * 4);
    const bark = pmat('bark', () => new THREE.MeshStandardMaterial({ color: 0x55473a, roughness: 1, flatShading: true }));
    return mesh(deadTreeGeo(v), bark);
  },
  container(o, key) {
    const col = { container: 0x6e3c2e, container2: 0x3a5452, container3: 0x4a5464 }[key] || 0x6e3c2e;
    const side = pmat('ct' + col, () => new THREE.MeshStandardMaterial({ map: wallTexture(col, 'metal'), roughness: 0.8, metalness: 0.2 }));
    const frame = pmat('ctframe' + col, () => new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(0.6), roughness: 0.7, metalness: 0.3 }));
    const g = new THREE.Group(), L = 6, H = 2.6, D = 2.45;
    g.add(mesh(pbox(L, H, D), side, 0, H / 2, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(pbox(0.16, H + 0.02, 0.16), frame, sx * (L / 2 - 0.06), H / 2, sz * (D / 2 - 0.06)));
    for (const sy of [0.06, H - 0.06]) for (const sz of [-1, 1]) g.add(mesh(pbox(L, 0.14, 0.14), frame, 0, sy, sz * (D / 2 - 0.05)));
    for (let i = 0; i < 4; i++) g.add(mesh(pbox(0.06, H * 0.9, 0.06), frame, L / 2 + 0.04, H / 2, -D / 2 + 0.35 + i * (D - 0.7) / 3)); // door bars
    return g;
  },
  mil_crate() {
    const ol = pmat('milcrate', () => new THREE.MeshStandardMaterial({ map: wallTexture(0x4e5636, 'wood'), roughness: 0.9 }));
    const band = pmat('milband', () => new THREE.MeshStandardMaterial({ color: 0x2c2e26, roughness: 0.6, metalness: 0.4 }));
    const g = new THREE.Group(); g.add(mesh(pbox(1.7, 0.85, 1.0), ol, 0, 0.425, 0));
    g.add(mesh(pbox(1.74, 0.07, 1.04), band, 0, 0.66, 0));
    for (const x of [-0.55, 0.55]) g.add(mesh(pbox(0.12, 0.87, 1.04), band, x, 0.43, 0));
    return g;
  },
};
PROC.container2 = PROC.container3 = PROC.container;
const PROC_FIT = { tree_pine: 1.1, tree_oak: 1.05, tree_oak2: 1.0, tree_bigoak: 1.12, tree_ironwood: 1.08, tree_dead: 1.0, container: 0.95, container2: 0.95, container3: 0.95, mil_crate: 0.9 };

// ---------------------------------------------------------------- held tools and guns
// Built along +Y (grip at 0, tip at +1), length 1, so the hand code can treat them all alike.
const HMAT = {};
function hmat(c, metal = 0) { const k = c + ':' + metal; return HMAT[k] || (HMAT[k] = new THREE.MeshStandardMaterial({ color: c, roughness: metal ? 0.5 : 0.9, metalness: metal })); }
function hbox(g, w, h, d, x, y, z, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; }
function hcyl(g, r, h, y, mat) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 6), mat); m.position.y = y; m.castShadow = true; g.add(m); return m; }
// Built in metres: grip at the origin, the weapon pointing along +Y, its top (blade edge,
// sights, pick head) toward +Z. Shapes are bevel-free low-poly but with real proportions.
function hwedge(g, w0, w1, h, d, x, y, z, mat) { // a tapered slab (axe head, blade)
  const geo = new THREE.BoxGeometry(1, h, d), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h + 0.5; p.setX(i, p.getX(i) * (w0 + (w1 - w0) * t)); }
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m;
}
function buildHeld(kind, color) {
  const g = new THREE.Group();
  const wood = hmat(0x5a3e28), darkWood = hmat(0x3e2c20), steel = hmat(0x9aa0a4, 0.7), dark = hmat(0x2e3032, 0.6), grip = hmat(0x2a2420), tint = hmat(color || 0x8a8e92, 0.4);
  const handle = (len, r = 0.016, mat = wood) => { const m = hcyl(g, r, len, len / 2 - 0.12, mat); return m; };
  const box = (w, h, d, x, y, z, mat, rx = 0) => { const m = hbox(g, w, h, d, x, y, z, mat); m.rotation.x = rx; return m; };
  switch (kind) {
    case 'axe': {
      handle(0.62);
      const head = hwedge(g, 0.05, 0.03, 0.09, 0.022, 0, 0.44, 0.06, tint); head.rotation.x = Math.PI / 2; // body of the head
      const bit = hwedge(g, 0.03, 0.15, 0.1, 0.008, 0, 0.44, 0.14, steel); bit.rotation.x = Math.PI / 2; // flaring cutting edge
      box(0.04, 0.06, 0.04, 0, 0.44, -0.02, tint); // poll
      break;
    }
    case 'pick': {
      handle(0.68);
      for (const sd of [1, -1]) { const w = hwedge(g, 0.045, 0.008, 0.26, 0.045, 0, 0.53 + 0.0, sd * 0.12, tint); w.rotation.x = sd * (Math.PI / 2 + 0.25); w.position.y = 0.5; }
      box(0.04, 0.06, 0.04, 0, 0.53, 0, dark);
      break;
    }
    case 'blade': {
      hcyl(g, 0.018, 0.13, -0.05, grip);
      box(0.012, 0.02, 0.07, 0, 0.025, 0, dark); // guard
      hwedge(g, 0.006, 0.004, 0.45, 0.05, 0, 0.26, 0.004, steel); // long flat blade
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 4), steel); tip.scale.set(0.15, 1, 1); tip.position.set(0, 0.52, 0.01); g.add(tip);
      break;
    }
    case 'spear': {
      handle(1.6, 0.018);
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 4), steel); t.scale.set(0.35, 1, 1); t.position.y = 1.58; t.castShadow = true; g.add(t);
      hcyl(g, 0.022, 0.06, 1.45, grip);
      break;
    }
    case 'club': case 'baton': {
      const len = kind === 'club' ? 0.62 : 0.55;
      const geo = new THREE.CylinderGeometry(kind === 'club' ? 0.045 : 0.02, 0.018, len, 7); geo.translate(0, len / 2 - 0.1, 0);
      const m = new THREE.Mesh(geo, kind === 'club' ? tint : dark); m.castShadow = true; g.add(m);
      hcyl(g, 0.021, 0.12, -0.04, grip);
      break;
    }
    case 'bar': {
      hcyl(g, 0.013, 0.7, 0.23, dark);
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.013, 4, 8, Math.PI), dark); hook.rotation.y = Math.PI / 2; hook.position.set(0, 0.58, 0.04); g.add(hook);
      break;
    }
    case 'bow': case 'crossbow': {
      if (kind === 'crossbow') { box(0.04, 0.6, 0.05, 0, 0.18, 0, darkWood); }
      const V = (x, y, z) => new THREE.Vector3(x, y, z);
      const tube = (a, m, b, r, mat) => { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 12, r, 4), mat); t.castShadow = true; g.add(t); };
      const str = hmat(0xcfc6b0);
      if (kind === 'bow') { tube(V(0, -0.65, -0.1), V(0, 0, 0.22), V(0, 0.65, -0.1), 0.014, wood); tube(V(0, -0.65, -0.1), V(0, 0, -0.1), V(0, 0.65, -0.1), 0.003, str); hcyl(g, 0.02, 0.12, 0, grip); }
      else { tube(V(-0.3, 0.36, 0), V(0, 0.5, 0), V(0.3, 0.36, 0), 0.012, dark); tube(V(-0.3, 0.36, 0), V(0, 0.2, 0.02), V(0.3, 0.36, 0), 0.003, str); }
      break;
    }
    default: { // guns: barrel along +Y, sights on +Z, grip at the origin
      const pistol = kind === 'pistol', shot = kind === 'shotgun';
      if (pistol) {
        box(0.035, 0.24, 0.045, 0, 0.1, 0.075, dark); // slide, sticking out past the fist
        hcyl(g, 0.008, 0.03, 0.235, steel).position.z = 0.075; // muzzle
        box(0.032, 0.035, 0.12, 0, 0.0, 0.01, grip, 0.25); // grip
        box(0.02, 0.06, 0.02, 0, 0.04, 0.04, dark); // trigger guard
      } else {
        const barrel = shot ? 0.5 : 0.56;
        box(0.045, 0.3, 0.06, 0, 0.1, 0.05, dark); // receiver
        hcyl(g, shot ? 0.014 : 0.01, barrel, 0.25 + barrel / 2, steel).position.z = 0.065;
        if (shot) hcyl(g, 0.012, barrel * 0.8, 0.25 + barrel * 0.4, dark).position.z = 0.04; // magazine tube
        box(0.04, 0.32, 0.045, 0, 0.32, 0.035, kind === 'rifle' ? wood : darkWood); // forend
        const stock = hwedge(g, 0.04, 0.035, 0.36, 0.06, 0, -0.2, 0.0, kind === 'rifle' ? wood : darkWood); stock.rotation.x = 0.12;
        box(0.03, 0.04, 0.09, 0, 0.02, -0.02, grip, 0.4); // pistol grip
        if (kind === 'rifle') { hcyl(g, 0.016, 0.16, 0.12, dark).position.z = 0.1; } // scope
      }
    }
  }
  return g;
}

// ---------------------------------------------------------------- shared renderer
let renderer = null, canvas = null;
function getRenderer() {
  if (renderer) return renderer;
  canvas = document.createElement('canvas'); canvas.id = 'view3d';
  const host = document.getElementById('game'); host.insertBefore(canvas, host.firstChild);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}
export function webglOK() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }

const texCache = new Map();
function phaserTex(scene, key) {
  if (texCache.has(key)) return texCache.get(key);
  const src = scene.textures.exists(key) && scene.textures.get(key).getSourceImage();
  if (!src || !src.width) return null;
  const t = new THREE.CanvasTexture(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(key, t); return t;
}
// wall surfaces in world scale: one texture repeat = 1 unit (about 48 screen pixels)
function wallTexture(hex, style) {
  const key = 'wall3d_' + hex + style; if (texCache.has(key)) return texCache.get(key);
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  const col = new THREE.Color(hex), css = k => { const q = col.clone().multiplyScalar(k); return '#' + q.getHexString(); };
  x.fillStyle = css(1); x.fillRect(0, 0, N, N);
  if (style === 'brick') {
    const bh = N / 8, bw = N / 4;
    for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) { const ox = (r % 2) * bw / 2; x.fillStyle = css(0.85 + Math.random() * 0.3); x.fillRect(k * bw + ox + 1, r * bh + 1, bw - 2, bh - 2); }
    x.fillStyle = 'rgba(40,34,28,0.5)'; for (let r = 0; r <= 8; r++) x.fillRect(0, r * bh - 1, N, 2);
  } else if (style === 'cabin' || style === 'wood' || style === 'hardwood' || style === 'fence') {
    const ph = N / 6; for (let r = 0; r < 6; r++) { x.fillStyle = css(0.85 + Math.random() * 0.3); x.fillRect(0, r * ph, N, ph - 2); x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, r * ph + ph - 2, N, 2); x.fillStyle = 'rgba(255,240,220,0.12)'; x.fillRect(0, r * ph, N, 1.5);
      for (let k = 0; k < 6; k++) { x.fillStyle = 'rgba(30,20,10,0.25)'; x.fillRect(Math.random() * N, r * ph + Math.random() * ph, 10 + Math.random() * 30, 1); } }
  } else if (style === 'metal' || style === 'alloy') {
    for (let k = 0; k < N; k += 8) { x.fillStyle = css(0.78); x.fillRect(k, 0, 2, N); x.fillStyle = css(1.12); x.fillRect(k + 3, 0, 2, N); }
    for (let i = 0; i < 14; i++) { const px = Math.random() * N, py = Math.random() * N, r = 4 + Math.random() * 14; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(110,58,30,0.45)'); g.addColorStop(1, 'rgba(110,58,30,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); } // rust
  } else { // concrete / stone: big panels, pores and streaks
    for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) { x.fillStyle = css(0.88 + Math.random() * 0.2); x.fillRect(k * N / 2, r * N / 2, N / 2, N / 2); }
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, N / 2 - 1, N, 2); x.fillRect(N / 2 - 1, 0, 2, N);
    for (let i = 0; i < 9; i++) { const px = Math.random() * N, w = 2 + Math.random() * 6, h = 20 + Math.random() * 70; const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(40,36,28,0.3)'); g.addColorStop(1, 'rgba(40,36,28,0)'); x.fillStyle = g; x.fillRect(px, 0, w, h); }
    x.strokeStyle = 'rgba(20,18,14,0.45)'; x.lineWidth = 1;
    for (let i = 0; i < 3; i++) { let px = Math.random() * N, py = Math.random() * N; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (Math.random() - 0.5) * 14; py += 4 + Math.random() * 8; x.lineTo(px, py); } x.stroke(); }
    for (let i = 0; i < 160; i++) { x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(Math.random() * N, Math.random() * N, 1.5, 1.5); }
  }
  for (let i = 0; i < 2600; i++) { const v = Math.random() - 0.5; x.fillStyle = `rgba(${v > 0 ? '255,255,255' : '0,0,0'},${Math.abs(v) * 0.14})`; x.fillRect(Math.random() * N, Math.random() * N, 2, 2); }
  for (let i = 0; i < 4; i++) { const px = Math.random() * N, py = Math.random() * N, r = 10 + Math.random() * 25; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(30,26,20,0.25)'); g.addColorStop(1, 'rgba(30,26,20,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(key, t); return t;
}
// box with UVs in world units, so textures keep their scale on every face
function worldBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // +x -x +y -y +z -z
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]); }
  return g;
}

// ---------------------------------------------------------------- the view
export class View3D {
  constructor(scene) {
    this.scene = scene; this.r = getRenderer(); this.items = []; this.pending = []; this.dead = false;
    const sc = this.s3 = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-10, 10, 10, -10, -200, 400);
    this.hemi = new THREE.HemisphereLight(0xdfe8ff, 0x4a4030, 1.1); sc.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 2.4); this.sun.castShadow = true;
    const sh = this.sun.shadow; sh.mapSize.set(1024, 1024); sh.bias = -0.0006; sh.normalBias = 0.02; sh.radius = 3;
    sc.add(this.sun); sc.add(this.sun.target);
    this.playerLight = new THREE.PointLight(0xffd8a0, 0, 9, 1.6); sc.add(this.playerLight);
    this.lightPool = []; for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xff9a40, 0, 10, 1.6); l.visible = false; sc.add(l); this.lightPool.push(l); }
    this.playerLight.visible = false;
    this.glows = [];
    sc.background = new THREE.Color(0x20241c);
    this.buildGroundTiles();
    this.buildGrass();
    // everything Phaser adds from now on gets classified on the next frame
    this.onAdded = go => { if (!this.dead) this.pending.push(go); };
    scene.events.on('addedtoscene', this.onAdded);
    scene.events.once('shutdown', () => this.destroy());
    this.ready = false;
    loadModels().then(() => { if (!this.dead) { this.ready = true; } });
  }
  destroy() {
    this.dead = true; this.scene.events.off('addedtoscene', this.onAdded);
    this.s3.traverse(o => { if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map && !texCache.has(m.map.userData.key)) m.map.dispose(); m.dispose(); }); } });
    if (this.decalTex) this.decalTex.dispose();
  }

  // crisp ground: one quad per map tile, textured from the game's own tile atlas
  buildGroundTiles() {
    const s = this.scene, g = s.groundGrid; if (!g) return;
    const tex = phaserTex(s, 'tiles'); if (!tex) return;
    const img = tex.image, n = Math.round(img.width / (TILE * R));
    const W = s.W, H = s.H, pos = [], uv = [], idx = [];
    let v = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = g[y][x], u0 = t / n + 0.5 / img.width, u1 = (t + 1) / n - 0.5 / img.width;
      const x0 = X(x * TILE), x1 = X((x + 1) * TILE), z0 = Z(y * TILE), z1 = Z((y + 1) * TILE);
      pos.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1);
      uv.push(u0, 1, u1, 1, u1, 0, u0, 0);
      idx.push(v, v + 2, v + 1, v, v + 3, v + 2); v += 4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })); m.receiveShadow = true;
    this.s3.add(m);
    // dark surroundings beyond the map edge
    const out = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: 0x1c2016, roughness: 1 }));
    out.rotation.x = -Math.PI / 2; out.position.y = -0.05; out.receiveShadow = true; this.s3.add(out);
  }
  // Real grass: thousands of small blade clumps in one instanced mesh, swaying in the wind.
  buildGrass() {
    const s = this.scene, g = s.groundGrid; if (!g) return;
    const r = rng(1234 + s.W * 7 + s.H), blades = [], col = [];
    for (let b = 0; b < 9; b++) {
      const a = b / 9 * Math.PI * 2 + r(), d = 0.04 + r() * 0.12, h = 0.11 + r() * 0.15, w = 0.018 + r() * 0.014, lean = (r() - 0.5) * 0.1;
      const cx = Math.cos(a) * d, cz = Math.sin(a) * d, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
      blades.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, cx * 2.2 + lean, h, cz * 2.2);
      col.push(0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 1.0, 1.0, 0.85);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(blades.map((v, i) => i % 3 === 1 ? 1 : 0), 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
    this.windU = { value: 0 };
    mat.onBeforeCompile = sh => {
      sh.uniforms.uWind = this.windU;
      sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        #else
        vec3 ip = vec3(0.0);
        #endif
        float sway = sin(uWind * 1.6 + ip.x * 0.7 + ip.z * 0.45) * 0.5 + sin(uWind * 2.7 + ip.x * 1.9) * 0.2;
        transformed.x += sway * position.y * 0.35;`);
    };
    const spots = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) {
      const t = g[y][x]; if (t > 5) continue;
      if (s.houseWalls && s.houseWalls.has(x + ',' + y)) continue;
      const n = t >= 4 ? 3 : 6;
      for (let k = 0; k < n; k++) spots.push([x + r(), y + r(), t]);
    }
    if (!spots.length) return;
    // one instanced mesh per 8x8-tile chunk, so only chunks on screen get drawn
    const chunks = new Map();
    for (const sp of spots) { const k = (sp[0] >> 3) + ',' + (sp[1] >> 3); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(sp); }
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    this.grass = new THREE.Group();
    for (const list of chunks.values()) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([gx, gy, t], i) => {
        const sc = 0.7 + r() * 0.7;
        q.setFromAxisAngle(up, r() * 6.28);
        M.compose(new THREE.Vector3(X(gx * TILE), 0, Z(gy * TILE)), q, new THREE.Vector3(sc, sc * (0.8 + r() * 0.5), sc));
        im.setMatrixAt(i, M);
        if (t >= 4) c.setHSL(0.13 + r() * 0.03, 0.4, 0.24 + r() * 0.06); else c.setHSL(0.22 + r() * 0.04, 0.42 + r() * 0.1, 0.17 + r() * 0.05);
        im.setColorAt(i, c);
      });
      im.computeBoundingSphere(); im.receiveShadow = true; this.grass.add(im);
    }
    this.s3.add(this.grass);
  }
  // Everything flat that the map generator put on the ground (dirt, grass clumps, leaves,
  // puddles, rails, colour variation) is drawn once by Phaser into a texture and laid on
  // the 3D ground. Called after the map is built.
  bakeGround() {
    const s = this.scene, W = s.W * TILE, H = s.H * TILE;
    const q = Math.min(0.5, 4096 / Math.max(W, H));
    const list = s.children.list.filter(o => o.depth < 0 && o.visible && o.type !== 'TilemapLayer' && !(o.texture && OVERLAY_KEYS.has(o.texture.key)) && !o.noBake);
    const rt = s.make.renderTexture({ x: 0, y: 0, width: Math.ceil(W * q), height: Math.ceil(H * q) }, false);
    const cw = rt.width, ch = rt.height;
    rt.camera.setZoom(q); rt.camera.setScroll(cw / (2 * q) - cw / 2, ch / (2 * q) - ch / 2);
    rt.draw(list);
    const tl = s.children.list.find(o => o.type === 'TilemapLayer'); if (tl) s.cameras.main.ignore(tl);
    for (const o of list) { s.cameras.main.ignore(o); o.baked = true; }
    rt.snapshot(img => {
      if (this.dead) { rt.destroy(); return; }
      const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.anisotropy = 4; this.decalTex = t;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(X(W), Z(H)), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(X(W) / 2, 0.01, Z(H) / 2); m.receiveShadow = true; m.renderOrder = -1;
      this.s3.add(m); rt.destroy();
    });
    // classify everything else that exists now
    for (const o of s.children.list) if (!o.baked && o.type !== 'TilemapLayer') this.pending.push(o);
  }

  // ---------------------------------------------------------------- per-object mirroring
  classify(o) {
    if (!o.active || o.baked || o.m3 !== undefined) return;
    const s = this.scene;
    if (o.type !== 'Image' && o.type !== 'Sprite') { o.m3 = null; return; } // text, shapes, particles: Phaser overlay
    const key = o.texture.key;
    if (key === 'glow' && o.blendMode === Phaser.BlendModes.ADD) { this.glows.push(o); o.m3 = null; return; }
    if (OVERLAY_KEYS.has(key) || o.depth >= 1e5 || o.noMirror) { o.m3 = null; return; }
    if (key === 'roof' || key.startsWith('roof_')) { s.cameras.main.ignore(o); o.m3 = null; return; }
    let it = null;
    const base = key.replace(/[bs]?\d$/, '');
    if (o.type === 'Sprite' && CHAR_OF[base]) it = this.makeChar(o, base);
    else if (/^(wall_|wallb_|wallw_|wallv_)/.test(key)) it = this.makeHouseWall(o, key);
    else if (key.startsWith('wallm_')) it = this.makeBuiltWall(o, key);
    else if (MODEL_OF[key]) it = this.makeModel(o, key);
    else if (PROC[key]) it = this.makeProc(o, key);
    else if (key.startsWith('door_')) it = this.makeDoor(o, key);
    else if (o.depth < 0) it = this.makeDecal(o, key);
    else it = this.makeBillboard(o, key);
    if (!it) { if (MODEL_OF[key] || (o.type === 'Sprite' && CHAR_OF[base])) { o.m3 = undefined; this.retry.push(o); } else o.m3 = null; return; }
    s.cameras.main.ignore(o);
    o.m3 = it; it.o = o; this.items.push(it);
    this.s3.add(it.root);
  }
  makeModel(o, key) {
    const spec = MODEL_OF[key]; const m = cloneModel(spec.m); if (!m) return null;
    if (spec.col) m.traverse(x => { if (x.isMesh) { const ms = Array.isArray(x.material) ? x.material : [x.material]; ms.forEach(mt => { if (spec.col[mt.name] != null) mt.color.setHex(spec.col[mt.name]); }); } });
    if (spec.tint) m.traverse(x => { if (x.isMesh && x.material.map) x.material.color.setHex(spec.tint); });
    const root = new THREE.Group(); root.add(m);
    // random but stable yaw from the position, then fit inside the 2D sprite's box
    const h = Math.sin(o.x * 12.9898 + o.y * 78.233) * 43758.5453; m.rotation.y = (h - Math.floor(h)) * Math.PI * 2;
    if (/car_/.test(key)) m.rotation.y = (o.flipX ? Math.PI : 0) + Math.PI / 2 + ((h * 7) % 1 - 0.5) * 0.6;
    this.fit(m, o.displayWidth * spec.fit, o.displayHeight * spec.fit);
    return { kind: 'model', root, m, key };
  }
  makeProc(o, key) {
    const m = PROC[key](o, key), root = new THREE.Group(), mats = [];
    m.traverse(x => { if (x.isMesh) { x.material = x.material.clone(); mats.push(x.material); } });
    root.add(m);
    const h = Math.sin(o.x * 12.9898 + o.y * 78.233) * 43758.5453, f = h - Math.floor(h);
    m.rotation.y = /container|crate/.test(key) ? (o.flipX ? Math.PI : 0) + (f - 0.5) * 0.25 : f * Math.PI * 2;
    this.fit(m, o.displayWidth * PROC_FIT[key], o.displayHeight * PROC_FIT[key]);
    return { kind: 'model', root, m, key, mats };
  }
  // a door in a wall line: a plank panel that swings open when you are near
  makeDoor(o, key) {
    const [, style, dir, open] = key.split('_');
    const tx = Math.floor(o.x / TILE), ty = Math.floor((o.y - 1) / TILE);
    const col = WALL_STYLE[style] || (style === 'reinforced' ? 0x5e4630 : 0x7a5e40);
    const mat = new THREE.MeshStandardMaterial({ map: wallTexture(col, style === 'alloy' ? 'alloy' : 'wood'), roughness: 0.9 });
    const fr = new THREE.MeshStandardMaterial({ color: 0x3a2e22, roughness: 0.9 });
    const root = new THREE.Group(), tile = X(TILE), tileZ = Z(TILE), hy = 60 * HPX, th = X(TILE) * 22 / 64;
    const cx = X((tx + 0.5) * TILE), cz = Z((ty + 0.5) * TILE), v = dir === 'v';
    const hinge = new THREE.Group(); root.add(hinge);
    const w = v ? tileZ : tile;
    const panel = mesh(worldBox(v ? th * 0.5 : w * 0.92, hy * 0.92, v ? w * 0.92 : th * 0.5 / SIN), mat);
    // hinge at one side, so the door swings like a real one
    if (v) { hinge.position.set(cx, 0, cz - w / 2); panel.position.set(0, hy * 0.46, w * 0.46); }
    else { hinge.position.set(cx - w / 2, 0, cz); panel.position.set(w * 0.46, hy * 0.46, 0); }
    hinge.add(panel);
    if (open === '1') hinge.rotation.y = v ? -1.4 : 1.4;
    const lintel = mesh(worldBox(v ? th : w, hy * 0.12, v ? w : th / SIN), fr, cx, hy * 0.98, cz); root.add(lintel);
    return { kind: 'static', abs: true, root, mats: [mat, fr], door: { hinge, v, key } };
  }
  // scale a model so it covers about the same screen area as the 2D sprite did
  fit(m, wpx, hpx) {
    m.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(m), sz = b.getSize(new THREE.Vector3());
    const scrW = sz.x * S, scrH = (sz.y * COS + sz.z * SIN) * S;
    const k = Math.min(wpx / scrW, hpx / scrH);
    m.scale.multiplyScalar(k); m.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(m), c = b2.getCenter(new THREE.Vector3());
    m.position.x -= c.x; m.position.z -= c.z; m.position.y -= b2.min.y;
  }
  makeChar(o, base) {
    const spec = CHAR_OF[base]; const m = cloneModel(spec.m); if (!m) return null;
    if (spec.col) m.traverse(x => { if (x.isMesh) { const ms = Array.isArray(x.material) ? x.material : [x.material]; ms.forEach(mt => { if (spec.col[mt.name] != null) mt.color.setHex(spec.col[mt.name]); }); } });
    const root = new THREE.Group(), pivot = new THREE.Group(); root.add(pivot); pivot.add(m);
    m.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(m), sz = b.getSize(new THREE.Vector3());
    const sc = (o.scaleY * R) || 1; // enemies with a size scale
    const k = spec.h * sc * HPX / sz.y; m.scale.multiplyScalar(k);
    if (spec.bulk) m.scale.x *= spec.bulk, m.scale.z *= spec.bulk;
    m.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(m); m.position.y -= b2.min.y;
    const mixer = new THREE.AnimationMixer(m), acts = {};
    for (const c of lib[spec.m].animations) { const n = c.name.replace(/^.*\|/, '').replace(/^Man_/, ''); if (!acts[n]) acts[n] = mixer.clipAction(c); }
    const it = { kind: 'char', root, pivot, m, mixer, acts, cur: null, spec, base, lastX: o.x, lastY: o.y, yaw: 0, speed: 0, oneShot: 0, dead: false };
    this.play(it, 'Idle');
    if (base === 'player') this.player = it;
    return it;
  }
  play(it, name, once = false, fade = 0.15) {
    const a = it.acts[name] || (name === 'Run' && it.acts.Walk) || (name === 'Sword_Slash' && (it.acts.SwordSlash || it.acts.Punch || it.acts.Attack)) || (name === 'Punch' && (it.acts.Attack || it.acts.Punch)) || (name === 'HitReact' && (it.acts.HitRecieve || it.acts.HitReact || it.acts.Idle_HitReact_Left)) || (name === 'Shoot' && (it.acts.Gun_Shoot || it.acts.Idle_Gun_Shoot)) || null;
    if (!a || it.cur === a && !once) return;
    if (once) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; it.oneShot = a.getClip().duration * 0.9; }
    else a.setLoop(THREE.LoopRepeat, Infinity);
    a.enabled = true; a.setEffectiveWeight(1); a.play();
    if (it.cur && it.cur !== a) it.cur.crossFadeTo(a, fade, false);
    it.cur = a;
  }
  // the tool or gun in the survivor's right hand (kind from art.js heldKind)
  setHeld(kind, color) {
    const it = this.player; if (!it) return;
    const key = kind ? kind + ':' + (color || 0) : null;
    if (it.heldKey === key) return; it.heldKey = key;
    if (it.held) { it.held.parent && it.held.parent.remove(it.held); it.held = null; }
    if (!kind) return;
    const hand = it.m.getObjectByName('WristR') || it.m.getObjectByName('Wrist.R'); if (!hand) return;
    const g = buildHeld(kind, color), outer = new THREE.Group(); outer.add(g);
    it.m.updateMatrixWorld(true); const ws = hand.getWorldScale(new THREE.Vector3());
    // metres -> world units: the survivor (about 1.8 m) is it.spec.h screen pixels tall
    const k = it.spec.h * HPX / 1.8;
    outer.scale.setScalar(k / ws.y);
    // how each kind is carried: tools angled forward and up, guns pointed forward at the ready
    const pose = window.HELD_POSE || HELD_POSE[kind] || HELD_POSE.club;
    outer.rotation.set(pose[0], pose[1], pose[2]); outer.position.set(0, HELD_OFF / ws.y, 0);
    hand.add(outer); it.held = outer;
  }
  // events from the game
  charEvent(spr, ev) {
    const it = spr && spr.m3; if (!it || it.kind !== 'char' || it.dead) return;
    if (ev === 'die') { it.dead = true; this.play(it, 'Death', true, 0.1); it.oneShot = 99; return; }
    if (ev === 'attack') this.play(it, it.base === 'player' ? 'Sword_Slash' : 'Punch', true, 0.08);
    else if (ev === 'shoot') this.play(it, 'Shoot', true, 0.05);
    else if (ev === 'hit' && !it.oneShot) this.play(it, 'HitReact', true, 0.05);
  }
  // walls of ruined houses: real 3D boxes, joined to their neighbours
  makeHouseWall(o, key) {
    const s = this.scene, tx = Math.floor(o.x / TILE), ty = Math.floor((o.y - 1) / TILE);
    const has = (x, y) => s.houseWalls.has(x + ',' + y);
    const style = key.replace(/^wall[bwv]?_/, ''); const col = WALL_STYLE[style] || 0x888078;
    const broken = key.startsWith('wallb_'), win = key.startsWith('wallw_');
    const mask = (has(tx, ty - 1) ? 1 : 0) | (has(tx + 1, ty) ? 2 : 0) | (has(tx, ty + 1) ? 4 : 0) | (has(tx - 1, ty) ? 8 : 0);
    return this.wallBoxes(tx, ty, mask, col, broken ? 50 : 74, 0.5, win, false, style, broken);
  }
  makeBuiltWall(o, key) {
    const [, style, maskS] = key.split('_'); const mask = +maskS;
    const tx = Math.floor(o.x / TILE), ty = Math.floor((o.y + 1) / TILE) - 1;
    const it = this.wallBoxes(Math.floor((o.x + 1) / TILE), ty, mask, WALL_STYLE[style] || 0x7a5e40, style === 'fence' ? 40 : 60, 22 / 64, false, style === 'fence', style);
    void tx; return it;
  }
  wallBoxes(tx, ty, mask, col, hpx, thick, win, fence, style, broken = false) {
    const root = new THREE.Group(), side = new THREE.MeshStandardMaterial({ map: wallTexture(col, style), roughness: 0.95 });
    const top = new THREE.MeshStandardMaterial({ map: wallTexture(col, style), color: 0x9a968e, roughness: 1 }); // weathered, shaded caps
    const mat = [side, side, top, side, side, side];
    const trim = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(0.62), roughness: 0.95 });
    const rr = rng(tx * 7919 + ty * 104729);
    const hy = hpx * HPX, cx = X((tx + 0.5) * TILE), cz = Z((ty + 0.5) * TILE), T0 = X(TILE) * thick, tile = X(TILE), tileZ = Z(TILE);
    const box = (x, z, w, d, y0, y1) => { const m = new THREE.Mesh(worldBox(w, y1 - y0, d), mat); m.position.set(x, (y0 + y1) / 2, z); m.castShadow = m.receiveShadow = true; root.add(m); };
    const seg = (x, z, w, d) => {
      if (fence) { box(x, z, w * (w > d ? 1 : 0.5), d * (d > w ? 1 : 0.5), hy * 0.45, hy * 0.6); box(x, z, w * (w > d ? 1 : 0.5), d * (d > w ? 1 : 0.5), hy * 0.8, hy * 0.95); return; }
      const long = w > d;
      if (broken) { // ragged top: the segment crumbles into blocks of different heights
        const n = 3, L = long ? w : d;
        for (let i = 0; i < n; i++) { const o2 = -L / 2 + L * (i + 0.5) / n, hh = hy * (0.35 + rr() * 0.75);
          box(long ? x + o2 : x, long ? z : z + o2, long ? L / n : w, long ? d : L / n, 0, hh); }
        return;
      }
      const capT = (y, ww, dd) => { const m = new THREE.Mesh(worldBox(ww, hy * 0.06, dd), trim); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; root.add(m); };
      if (win) { box(x, z, w, d, 0, hy * 0.38); box(x, z, w, d, hy * 0.78, hy); capT(hy * 0.38 + hy * 0.03, w + (long ? 0 : 0.1), d + (long ? 0.1 : 0)); }
      else box(x, z, w, d, 0, hy);
      if (!fence) capT(hy + hy * 0.03, w + (long ? 0 : 0.06), d + (long ? 0.06 : 0));
    };
    const tz = T0 / SIN;
    if (fence) box(cx, cz, T0 * 0.7, tz * 0.7, 0, hy); // post
    else seg(cx, cz, T0, tz);
    if (mask & 1) seg(cx, cz - tileZ / 4 - tz / 4, T0, tileZ / 2 - tz / 2);
    if (mask & 4) seg(cx, cz + tileZ / 4 + tz / 4, T0, tileZ / 2 - tz / 2);
    if (mask & 8) seg(cx - tile / 4 - T0 / 4, cz, tile / 2 - T0 / 2, tz);
    if (mask & 2) seg(cx + tile / 4 + T0 / 4, cz, tile / 2 - T0 / 2, tz);
    if (!mask && !fence) { seg(cx - tile / 4, cz, tile / 2, tz); seg(cx + tile / 4, cz, tile / 2, tz); }
    return { kind: 'static', abs: true, root, mats: [side, top, trim] };
  }
  // anything without a 3D model yet: the 2D art on an upright card facing the camera
  makeBillboard(o, key) {
    const t = phaserTex(this.scene, key); if (!t) return null;
    const mat = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.04, roughness: 1, depthWrite: true, side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0);
    const mesh = new THREE.Mesh(geo, mat); mesh.rotation.x = -PITCH; mesh.castShadow = false; mesh.receiveShadow = true;
    const root = new THREE.Group(); root.add(mesh);
    return { kind: 'card', root, mesh, mat, key };
  }
  // flat things added later (garden beds, blood): a card lying on the ground
  makeDecal(o, key) {
    const t = phaserTex(this.scene, key); if (!t) return null;
    const mat = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.rotation.x = -Math.PI / 2; mesh.receiveShadow = true; mesh.renderOrder = 1;
    const root = new THREE.Group(); root.add(mesh);
    return { kind: 'decal', root, mesh, mat, key };
  }

  // ---------------------------------------------------------------- per frame
  sync(dt) {
    if (this.pending.length && (this.ready || this.pending.length)) {
      const p = this.pending; this.pending = []; this.retry = [];
      for (const o of p) this.classify(o);
      if (!this.ready) this.pending.push(...this.retry); else for (const o of this.retry) o.m3 = null;
    }
    const keep = [];
    for (const it of this.items) {
      const o = it.o;
      if (!o.active) { this.s3.remove(it.root); this.disposeItem(it); continue; }
      keep.push(it);
      const vis = o.visible && o.alpha > 0.01; it.root.visible = vis; if (!vis) continue;
      if (it.kind === 'card') this.syncCard(it, o);
      else if (it.kind === 'decal') this.syncDecal(it, o);
      else if (it.kind === 'char') this.syncChar(it, o, dt);
      else {
        if (it.door) { const k = o.texture.key, d = it.door; d.target = k.endsWith('_1') ? (d.v ? -1.4 : 1.4) : 0; d.hinge.rotation.y += (d.target - d.hinge.rotation.y) * Math.min(1, dt / 120); }
        if (!it.abs) it.root.position.set(X(o.x), 0, Z(o.y));
        if (it.kind === 'model') it.m.parent.rotation.z = -(o.angle || 0) * Math.PI / 180 * 0.6; // tree sway
        this.setAlpha(it, o.alpha);
      }
    }
    this.items = keep;
  }
  setAlpha(it, a) {
    if (it.alpha === a) return; it.alpha = a;
    const apply = mt => { mt.transparent = a < 0.99; mt.opacity = a; mt.depthWrite = a > 0.6; };
    if (it.mats) it.mats.forEach(apply); else it.root.traverse(x => { if (x.isMesh) (Array.isArray(x.material) ? x.material : [x.material]).forEach(apply); });
  }
  syncCard(it, o) {
    if (o.texture.key !== it.key) { const t = phaserTex(this.scene, o.texture.key); if (t) { it.mat.map = t; it.mat.needsUpdate = true; it.key = o.texture.key; } }
    const w = o.displayWidth, h = o.displayHeight;
    const bx = o.x + (0.5 - o.originX) * w, by = o.y + (1 - o.originY) * h; // bottom centre of the sprite
    it.root.position.set(X(bx), 0, Z(by));
    it.mesh.scale.set((o.flipX ? -1 : 1) * w / S, h / S, 1);
    it.mesh.rotation.z = 0; it.root.rotation.z = 0;
    const tint = o.tintTopLeft; if (tint !== it.tint) { it.tint = tint; it.mat.color.setHex(o.isTinted ? tint : 0xffffff); }
    it.mat.opacity = o.alpha; it.mat.transparent = true;
  }
  syncDecal(it, o) {
    const w = o.displayWidth, h = o.displayHeight;
    const cx = o.x + (0.5 - o.originX) * w, cy = o.y + (0.5 - o.originY) * h;
    it.root.position.set(X(cx), 0.02, Z(cy)); it.mesh.scale.set(w / S, Z(h), 1);
    it.mesh.rotation.z = -(o.angle || 0) * Math.PI / 180; it.mat.opacity = o.alpha;
  }
  syncChar(it, o, dt) {
    const s = this.scene;
    it.root.position.set(X(o.x), 0, Z(o.y));
    const dx = o.x - it.lastX, dy = o.y - it.lastY; it.lastX = o.x; it.lastY = o.y;
    const sp = Math.hypot(dx, dy) / Math.max(1, dt) * 1000; it.speed = it.speed * 0.7 + sp * 0.3;
    // facing: the direction of travel, or where the game says the survivor is facing
    let fx = dx, fy = dy;
    if (it.base === 'player' && s.facing) { fx = s.facing.x; fy = s.facing.y; }
    if (Math.hypot(fx, fy) > 0.01 && (it.base === 'player' || sp > 8)) {
      const target = Math.atan2(X(fx), Z(fy));
      let d = target - it.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      it.yaw += d * Math.min(1, dt / 90);
    }
    it.pivot.rotation.y = it.yaw;
    if (it.oneShot > 0) it.oneShot -= dt / 1000;
    if (!it.dead && it.oneShot <= 0) {
      const sneak = it.base === 'player' && s.sneak;
      if (it.speed > 120 && !sneak) this.play(it, 'Run'); else if (it.speed > 12) this.play(it, 'Walk'); else this.play(it, 'Idle');
    }
    const rate = it.cur && /Walk|Run/.test(it.cur.getClip().name) ? Math.min(1.6, Math.max(0.6, it.speed / (/Run/.test(it.cur.getClip().name) ? 190 : 90))) : 1;
    it.mixer.update(dt / 1000 * rate);
    this.setAlpha(it, o.alpha);
  }
  disposeItem(it) { if (it.mats) it.mats.forEach(m => m.dispose()); else it.root.traverse(x => { if (x.isMesh) { (Array.isArray(x.material) ? x.material : [x.material]).forEach(m => m.dispose()); if (it.kind !== 'model' && it.kind !== 'char') x.geometry.dispose(); } }); }

  // ---------------------------------------------------------------- lights + render
  render(dt) {
    if (this.dead) return;
    const s = this.scene, cam = s.cameras.main, r = this.r;
    const w = window.innerWidth, h = window.innerHeight, pr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (this._w !== w || this._h !== h || this._pr !== pr) { this._w = w; this._h = h; this._pr = pr; r.setPixelRatio(pr); r.setSize(w, h, true); }
    this.sync(dt);
    // camera: centred on Phaser's camera, same scale
    const mid = cam.midPoint, zoom = cam.zoom;
    const hw = cam.width / zoom / S / 2, hh = cam.height / zoom / S / 2;
    const c = this.cam; c.left = -hw; c.right = hw; c.top = hh; c.bottom = -hh; c.updateProjectionMatrix();
    const tx = X(mid.x), tz = Z(mid.y), D = 100;
    c.position.set(tx, D * SIN, tz + D * COS); c.lookAt(tx, 0, tz);
    // sun follows the view so its shadow map covers what you see
    const sun = this.sun; sun.position.set(tx - 14, 26, tz + 8); sun.target.position.set(tx, 0, tz);
    const sc = sun.shadow.camera, ext = Math.max(hw, hh) * 1.35; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 80; sc.updateProjectionMatrix();
    if (this.windU) this.windU.value += dt / 1000;
    this.lighting();
    r.render(this.s3, c);
  }
  lighting() {
    const s = this.scene, { night, dusk } = darkness(dayTime());
    const H = s.horde, red = H ? (Date.now() < H.warnAt ? 0.5 : 1) * (0.75 + 0.25 * Math.sin(Date.now() / 260)) : 0;
    const day = 1 - night;
    this.sun.intensity = 0.25 + 2.3 * day;
    this.sun.color.setRGB(1, 0.94 - dusk * 0.25, 0.85 - dusk * 0.4).lerp(new THREE.Color(0x8aa0ff), night * 0.8);
    this.hemi.intensity = 0.55 + 0.55 * day;
    this.hemi.color.setHex(0xdfe8ff).lerp(new THREE.Color(0x5a6aa0), night).lerp(new THREE.Color(0xff5a3a), red * 0.35);
    this.hemi.groundColor.setHex(0x4a4030).lerp(new THREE.Color(0x0a0a10), night);
    this.s3.background.setHex(0x20241c).lerp(new THREE.Color(0x05070c), night);
    this.r.toneMappingExposure = 1.05 - night * 0.15;
    // the survivor's own light and the nearest lamps/fires
    const p = s.player && s.player.z;
    // point lights only exist at night (each one costs on every pixel); switching happens rarely
    const lit = night > 0.03 || dusk > 0.3;
    if (lit !== this.lit) { this.lit = lit; this.playerLight.visible = lit; this.lightPool.forEach(l => l.visible = lit); }
    if (!lit) return;
    if (p) { this.playerLight.position.set(X(p.x) - 0.3, 2.0, Z(p.y) + 1.2); this.playerLight.intensity = night * 20; }
    this.glows = this.glows.filter(g => g.active);
    const mid = s.cameras.main.midPoint;
    const near = this.glows.filter(g => g.visible).map(g => [g, (g.x - mid.x) ** 2 + (g.y - mid.y) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, this.lightPool.length);
    this.lightPool.forEach((l, i) => {
      const e = near[i]; if (!e) { l.intensity = 0; return; }
      const g = e[0]; l.position.set(X(g.x), 1.4, Z(g.y + 20)); l.color.setHex(g.tintTopLeft || 0xff9a40);
      l.distance = Math.max(5, g.displayWidth / S * 2.2); l.intensity = (4 + night * 26) * Math.min(1, g.alpha * 2.2);
    });
  }
}
