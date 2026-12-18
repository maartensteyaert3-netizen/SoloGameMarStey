// All game art is drawn here with code (no external image files), so it is
// 100% original and free to use. Textures are drawn at 2x resolution (R) so
// they stay sharp on phone screens; sprites are shown at scale 1/R.
//
// Style: grounded and fairly realistic. One light source from the upper left,
// soft shadows falling to the lower right, muted colours, no cartoon outlines,
// and a pixel "finish" pass that adds material grain and light falloff.

export const R = 2;
export const TILE = 64;

let seed = 1;
function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
function rr(a, b) { return a + rnd() * (b - a); }
function pick(a) { return a[Math.floor(rnd() * a.length)]; }

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = Math.max(0, Math.min(255, Math.round(r + amt)));
  g = Math.max(0, Math.min(255, Math.round(g + amt)));
  b = Math.max(0, Math.min(255, Math.round(b + amt)));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }

function rrect(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}
function ell(c, x, y, rx, ry, fill) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); }
function lin(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }
function poly(c, pts, fill) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fillStyle = fill; c.fill(); }
// Soft shadow: a blurred-looking ellipse made from a radial gradient, nudged to the lower right
// (the light comes from the upper left).
function shadow(c, x, y, rx, ry, a = 0.42) {
  x += rx * 0.12; y += ry * 0.15;
  c.save(); c.translate(x, y); c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx * 1.15);
  g.addColorStop(0, `rgba(8,6,4,${a})`); g.addColorStop(0.55, `rgba(8,6,4,${a * 0.75})`); g.addColorStop(1, 'rgba(8,6,4,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx * 1.15, 0, Math.PI * 2); c.fill(); c.restore();
}
function speckle(c, x, y, w, h, n, colors, size = [0.6, 1.6]) {
  for (let i = 0; i < n; i++) { c.fillStyle = pick(colors); const s = rr(size[0], size[1]); c.fillRect(x + rnd() * w, y + rnd() * h, s, s); }
}
function stains(c, x, y, w, h, n, col, a = [0.08, 0.22], sz = [3, 10]) {
  for (let i = 0; i < n; i++) { const px = x + rnd() * w, py = y + rnd() * h, r = rr(sz[0], sz[1]);
    const g = c.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, rgba(col, rr(a[0], a[1]))); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(px - r, py - r, r * 2, r * 2); }
}
// vertical drips / streaks (rust, water stains)
function streaks(c, x, y, w, h, n, col, a = 0.25) {
  for (let i = 0; i < n; i++) { const px = x + rnd() * w, len = rr(h * 0.3, h), wd = rr(0.6, 2.2);
    c.fillStyle = lin(c, 0, y, 0, y + len, [rgba(col, a), rgba(col, 0)]); c.fillRect(px, y, wd, len); }
}

// ---------- hashed value noise (used for material grain) ----------
function hash(ix, iy, s) { let h = (ix * 374761393 + iy * 668265263 + s * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, cell, s, period = 0) {
  const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const P = period ? Math.round(period / cell) : 0;
  const L = (i, j) => { if (P) { i = ((i % P) + P) % P; j = ((j % P) + P) % P; } return hash(i, j, s); };
  const a = L(ix, iy), b = L(ix + 1, iy), c2 = L(ix, iy + 1), d = L(ix + 1, iy + 1);
  return a + (b - a) * sx + (c2 - a) * sy + (a - b - c2 + d) * sx * sy;
}
// Pixel pass over the whole canvas: material grain plus a gentle light falloff (bright upper left,
// darker lower right). Works on the raw pixels, so transparent areas stay transparent.
function finish(c, grain = 0.09, light = 0.1, s = 7) {
  const cv = c.canvas, w = cv.width, h = cv.height;
  const id = c.getImageData(0, 0, w, h), d = id.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4; if (d[k + 3] === 0) continue;
    const n = vnoise(x, y, 10, s) * 0.45 + vnoise(x, y, 3, s + 1) * 0.3 + hash(x, y, s + 2) * 0.25;
    const f = 1 + (n - 0.5) * grain * 2 + light * (0.5 - (x / w) * 0.45 - (y / h) * 0.55);
    d[k] = Math.min(255, d[k] * f); d[k + 1] = Math.min(255, d[k + 1] * f); d[k + 2] = Math.min(255, d[k + 2] * f);
  }
  c.putImageData(id, 0, 0);
}

function makeTex(scene, key, w, h, draw, opt = {}) {
  const k = R * (opt.scale || 1); // opt.scale draws the texture bigger at the same detail (shown at 1/R)
  const t = scene.textures.createCanvas(key, Math.ceil(w * k), Math.ceil(h * k));
  const c = t.getContext();
  c.save(); c.scale(k, k); draw(c, w, h); c.restore();
  if (opt.finish !== false) finish(c, opt.grain ?? 0.09, opt.light ?? 0.1, opt.seed ?? (key.length * 31 + 7));
  t.refresh();
  return t;
}

// ---------- ground tiles ----------
export const T = { GRASS: 0, DRY: 4, DIRT: 6, ASPH: 7, ASPH_CRACK: 8, ROAD_H: 9, ROAD_V: 10, WALK: 11, FLOOR_WOOD: 12, FLOOR_TILE: 13, RUBBLE: 14, PATH: 15 };

// Draw something so it wraps around the tile edges (keeps tiles seamless).
function wrap(S, fn) { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) fn(ox, oy); }
function blades(c, S, n, cols, len = [3, 7], wid = [0.5, 1]) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * S, y = rnd() * S, l = rr(len[0], len[1]), bend = rr(-2.5, 2.5), col = pick(cols), lw = rr(wid[0], wid[1]);
    wrap(S, (ox, oy) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + bend * 0.3, y + oy - l * 0.6, x + ox + bend, y + oy - l); c.stroke(); });
  }
}
function pebbles(c, S, n, cols, sz = [0.6, 1.8]) {
  for (let i = 0; i < n; i++) { const x = rnd() * S, y = rnd() * S, rx = rr(sz[0], sz[1]), ry = rx * rr(0.6, 0.9), col = pick(cols);
    wrap(S, (ox, oy) => { ell(c, x + ox + rx * 0.3, y + oy + ry * 0.4, rx, ry, 'rgba(0,0,0,0.25)'); ell(c, x + ox, y + oy, rx, ry, col); ell(c, x + ox - rx * 0.3, y + oy - ry * 0.35, rx * 0.4, ry * 0.35, 'rgba(255,255,255,0.18)'); }); }
}
function blots(c, S, n, cols, sz = [4, 12], a = [0.15, 0.35]) {
  for (let i = 0; i < n; i++) { const x = rnd() * S, y = rnd() * S, r = rr(sz[0], sz[1]), col = pick(cols), al = rr(a[0], a[1]);
    wrap(S, (ox, oy) => { const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); g.addColorStop(0, rgba(col, al)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); }); }
}
// Seamless pixel noise for a tile: lattice points on the tile border are shared by every tile
// variant, so different tiles still meet without a visible seam.
function tileNoise(c, x0, variant, amt, cells = [24, 8, 2]) {
  const P = TILE * R, id = c.getImageData(x0, 0, P, P), d = id.data;
  const wts = [0.5, 0.32, 0.18];
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) {
    let n = 0;
    cells.forEach((cell, i) => {
      const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy), Pn = Math.round(P / cell);
      const tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const L = (a, b) => { a = ((a % Pn) + Pn) % Pn; b = ((b % Pn) + Pn) % Pn; return hash(a, b, (a === 0 || b === 0) ? 900 + i : 100 + variant * 7 + i); };
      const A = L(ix, iy), B = L(ix + 1, iy), C = L(ix, iy + 1), D = L(ix + 1, iy + 1);
      n += (A + (B - A) * sx + (C - A) * sy + (A - B - C + D) * sx * sy) * wts[i];
    });
    const f = 1 + (n - 0.5) * amt * 2, k = (y * P + x) * 4;
    d[k] = Math.min(255, d[k] * f); d[k + 1] = Math.min(255, d[k + 1] * f); d[k + 2] = Math.min(255, d[k + 2] * f);
  }
  c.putImageData(id, x0, 0);
}

function drawTile(c, i) {
  const S = TILE;
  const fill = col => { c.fillStyle = col; c.fillRect(0, 0, S, S); };
  if (i <= 3) { // grass
    fill(['#536039', '#54613a', '#525f38', '#55623a'][i]);
    blots(c, S, 8, ['#56643a', '#3e4a2a', '#5a5f38', '#44522e'], [8, 18], [0.25, 0.45]);
    blots(c, S, 3, ['#5e5638', '#4e4630'], [3, 6], [0.25, 0.4]); // bits of bare soil
    blades(c, S, 340, ['#404d2b', '#4a5831', '#566639', '#617240', '#6a7844', '#737746', '#5c683e'], [2.5, 6], [0.45, 0.85]);
    blades(c, S, 50, ['#7c8450', '#868c58', '#74804a'], [3, 6], [0.4, 0.7]); // sunlit tips
    if (i === 3) { for (let k = 0; k < 5; k++) { const x = rr(4, S - 4), y = rr(4, S - 4); ell(c, x, y, 1.1, 1.1, pick(['#c8bc7a', '#d8d4c0', '#a88a5a'])); } }
    if (i === 2) pebbles(c, S, 4, ['#7a766a', '#6a665c']);
  } else if (i <= 5) { // dry grass
    fill(i === 4 ? '#5e5a3a' : '#615c3c');
    blots(c, S, 8, ['#6e6844', '#4e4a30', '#6a5e40'], [8, 18], [0.25, 0.45]);
    blades(c, S, 300, ['#6e6844', '#7c7450', '#857c56', '#5a5636', '#8e845c', '#6a6040'], [2.5, 6], [0.45, 0.8]);
    pebbles(c, S, 3, ['#7a766a', '#6a665c']);
  } else if (i === 6 || i === 15) { // dirt / trodden path
    fill(i === 6 ? '#5f4f3a' : '#655540');
    blots(c, S, 10, ['#6e5c44', '#4e402e', '#74624a', '#5a4a36'], [6, 16], [0.3, 0.5]);
    pebbles(c, S, i === 15 ? 30 : 18, ['#7e7464', '#6a6052', '#8a8070', '#5a5044', '#968a78'], [0.5, 1.6]);
    speckle(c, 0, 0, S, S, 200, ['#4e4030', '#7a6a52', '#6a5a44', '#3e3226'], [0.4, 1]);
    if (i === 6) blades(c, S, 25, ['#4a5832', '#56643a'], [2, 4], [0.4, 0.7]);
  } else if (i >= 7 && i <= 10) { // asphalt
    fill('#38393a');
    blots(c, S, 10, ['#2c2d2e', '#444546', '#3a3b38', '#303234'], [8, 20], [0.3, 0.5]);
    speckle(c, 0, 0, S, S, 900, ['#2a2b2c', '#4a4a49', '#525250', '#303132', '#5c5a56', '#262728'], [0.4, 1.1]);
    blots(c, S, 2, ['#24292c'], [6, 12], [0.35, 0.5]); // oil/damp stains
    if (i === 8) { // cracks with weeds
      c.lineCap = 'round';
      for (let k = 0; k < 2; k++) { let x = rr(4, S - 4), y = rr(4, S - 4); const pts = [[x, y]]; for (let s = 0; s < 7; s++) { x += rr(-7, 7); y += rr(-7, 7); pts.push([x, y]); }
        c.strokeStyle = 'rgba(14,14,14,0.85)'; c.lineWidth = 1.1; c.beginPath(); pts.forEach(([px, py], j) => j ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke();
        c.strokeStyle = 'rgba(120,120,116,0.25)'; c.lineWidth = 0.5; c.beginPath(); pts.forEach(([px, py], j) => j ? c.lineTo(px - 0.6, py - 0.6) : c.moveTo(px - 0.6, py - 0.6)); c.stroke();
        for (const [px, py] of pts) if (rnd() < 0.35) { for (let b = 0; b < 4; b++) { c.strokeStyle = pick(['#4f5e35', '#5e6c3c']); c.lineWidth = 0.6; c.beginPath(); c.moveTo(px, py); c.lineTo(px + rr(-2, 2), py - rr(2, 4)); c.stroke(); } } }
    }
    const paint = (x, y, w, h) => { c.fillStyle = 'rgba(190,172,108,0.62)'; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(56,57,58,0.5)'; for (let k = 0; k < 10; k++) c.fillRect(x + rnd() * w, y + rnd() * h, rr(0.5, 1.2), rr(0.5, 1)); };
    if (i === 9) for (let x = 6; x < S; x += 32) paint(x, S / 2 - 1.6, 20, 3.2);
    if (i === 10) for (let y = 6; y < S; y += 32) paint(S / 2 - 1.6, y, 3.2, 20);
  } else if (i === 11) { // concrete sidewalk slabs
    fill('#77746b');
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const sx = x * 32, sy = y * 32, v = rr(-8, 8);
      c.fillStyle = shade('#7a776e', v); c.fillRect(sx + 0.8, sy + 0.8, 30.4, 30.4);
      c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(sx + 0.8, sy + 0.8, 30.4, 1);
      c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(sx + 0.8, sy + 30.2, 30.4, 1);
    }
    c.fillStyle = '#4e4c46'; c.fillRect(0, 0, S, 0.8); c.fillRect(0, 31.6, S, 0.8); c.fillRect(0, 0, 0.8, S); c.fillRect(31.6, 0, 0.8, S);
    speckle(c, 0, 0, S, S, 500, ['#6a675e', '#858178', '#5e5b54', '#8e8a80', '#706c64'], [0.4, 1]);
    blots(c, S, 6, ['#4e4c44', '#5a5a4a', '#3e463a'], [4, 12], [0.15, 0.3]);
    // weeds in the joints
    for (let k = 0; k < 6; k++) { const along = rnd() < 0.5, p = rr(0, S), q = pick([0.4, 32]); const x = along ? p : q, y = along ? q : p; for (let b = 0; b < 4; b++) { c.strokeStyle = pick(['#4f5e35', '#5e6c3c', '#3e4a2a']); c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rr(-2.5, 2.5), y - rr(1.5, 4)); c.stroke(); } }
  } else if (i === 12) { // worn wooden floor
    fill('#3a2a1c');
    for (let y = 0, r = 0; y < S; y += 8, r++) {
      const off = (r * 23) % 64;
      for (let x = -off; x < S; x += 64) {
        const col = pick(['#6a5038', '#5e472f', '#73573b', '#634a32', '#58422c']);
        c.fillStyle = lin(c, 0, y, 0, y + 7.4, [shade(col, 8), col, shade(col, -10)]); c.fillRect(x + 0.4, y + 0.4, 63.2, 7.2);
        for (let g = 0; g < 4; g++) { c.strokeStyle = rgba(shade(col, -22), 0.6); c.lineWidth = 0.35; c.beginPath(); const gy = y + rr(1.5, 6); c.moveTo(x, gy); c.bezierCurveTo(x + 20, gy + rr(-1, 1), x + 40, gy + rr(-1, 1), x + 64, gy); c.stroke(); }
        ell(c, x + rr(8, 56), y + 4, 0.6, 0.6, '#2a1e14'); // nail
      }
    }
    blots(c, S, 6, ['#2a2018', '#4a4434'], [5, 14], [0.2, 0.4]); // grime
    speckle(c, 0, 0, S, S, 80, ['#3a2c1e', '#8a6c4c'], [0.4, 0.9]);
  } else if (i === 13) { // dirty ceramic tile floor
    fill('#5e5a52');
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = rr(-10, 8), col = shade(((x + y) % 2) ? '#8c867a' : '#7e786c', v);
      c.fillStyle = lin(c, x * 16, y * 16, x * 16 + 16, y * 16 + 16, [shade(col, 8), col, shade(col, -6)]); c.fillRect(x * 16 + 0.6, y * 16 + 0.6, 14.8, 14.8);
      if (rnd() < 0.2) { c.strokeStyle = 'rgba(30,28,24,0.6)'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(x * 16 + rr(1, 15), y * 16 + 1); c.lineTo(x * 16 + rr(4, 12), y * 16 + rr(6, 10)); c.lineTo(x * 16 + rr(1, 15), y * 16 + 15); c.stroke(); }
    }
    blots(c, S, 8, ['#3e3a30', '#4a4a3a', '#2e2c26'], [5, 14], [0.2, 0.45]);
    speckle(c, 0, 0, S, S, 150, ['#4a463e', '#6a665c', '#9a9488'], [0.4, 1]);
  } else if (i === 14) { // rubble
    fill('#57534b');
    blots(c, S, 8, ['#4a463e', '#68645a', '#5e4a3a'], [6, 14], [0.3, 0.5]);
    speckle(c, 0, 0, S, S, 300, ['#46423c', '#6e6a62', '#7a766c'], [0.4, 1.2]);
    for (let k = 0; k < 16; k++) { const x = rnd() * S, y = rnd() * S, s = rr(2, 6), col = pick(['#7a7468', '#6a645a', '#8a8478', '#7a4a3a', '#8a5a48', '#9a9488']);
      wrap(S, (ox, oy) => { poly(c, [[x + ox + 1, y + oy + 1.2], [x + ox + s + 1, y + oy + 1], [x + ox + s * 0.8 + 1, y + oy + s * 0.8 + 1], [x + ox + 1, y + oy + s * 0.6 + 1]], 'rgba(0,0,0,0.35)');
        poly(c, [[x + ox, y + oy], [x + ox + s, y + oy - 0.4], [x + ox + s * 0.8, y + oy + s * 0.75], [x + ox, y + oy + s * 0.6]], col);
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x + ox, y + oy - 0.2, s * 0.8, 0.7); }); }
  }
}

// ---------- characters ----------
// A person in a grounded, realistic style: about 7 heads tall, muted clothes, soft shading.
// Canvas 56 x 88, feet at y = 83. f: 0 idle, 1 step A, 2 step B.
export const CHAR_W = 56, CHAR_H = 88;
// Back and side views of a person (side faces right; flip for left). Same proportions,
// palette and light as drawPerson so the three views read as one character.
function drawPersonDir(c, f, o, dir) {
  const cx = 28, fy = 83, bw = o.bulk || 1;
  const step = f === 1 ? 1 : f === 2 ? -1 : 0;
  shadow(c, cx + 2, fy, (dir === 's' ? 12 : 15) * bw, 4.5, 0.5);
  const pantsG = (x, d = 0) => lin(c, x - 4, 0, x + 4, 0, [shade(o.pants, 14 + d), shade(o.pants, d), shade(o.pants, -28 + d)]);
  const leg = (x, lift, d = 0, boot = 1) => {
    c.fillStyle = pantsG(x, d); rrect(c, x - 3.8 * bw, fy - 34, 7.6 * bw, 31 - Math.max(0, lift), 3); c.fill();
    c.fillStyle = lin(c, 0, fy - 6 - lift, 0, fy + 1 - lift, [shade(o.boots, 16 + d), shade(o.boots, d), shade(o.boots, -18 + d)]);
    rrect(c, x - 4.6 * bw + (boot > 1 ? 1.5 : 0), fy - 6.5 - Math.max(0, lift), (9.4 + (boot > 1 ? 2 : 0)) * bw, 7, 2.6); c.fill();
  };
  const arm = (ax, ay, ang, len, sleeve, d = 0) => {
    c.save(); c.translate(ax, ay); c.rotate(ang);
    c.fillStyle = lin(c, -3.6, 0, 3.6, 0, [shade(sleeve, 12 + d), shade(sleeve, d), shade(sleeve, -28 + d)]); rrect(c, -3.6 * bw, 0, 7.2 * bw, len, 3.4); c.fill();
    c.fillStyle = lin(c, 0, len - 1, 0, len + 7, [shade(o.skin, d), shade(o.skin, -34 + d)]); rrect(c, -3, len - 1.5, 6, 7.5, 3); c.fill();
    c.restore();
  };
  const sleeve = o.sleeve || o.top, hy = fy - 76.5;
  if (dir === 'b') {
    leg(cx - 4.4 * bw, step > 0 ? 2.2 : 0); leg(cx + 4.4 * bw, step < 0 ? 2.2 : 0);
    if (o.zombie) { arm(cx - 9 * bw, fy - 60, Math.PI - 0.35, 10, sleeve, -14); arm(cx + 9 * bw, fy - 60, Math.PI + 0.35, 10, sleeve, -14); }
    const tw = 23 * bw, tx = cx - tw / 2;
    c.fillStyle = lin(c, tx, fy - 66, tx + tw, fy - 34, [shade(o.top, 10), shade(o.top, -6), shade(o.top, -36)]);
    rrect(c, tx, fy - 66, tw, 33, 5.5); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(cx - 0.5, fy - 62, 1, 26);
    if (o.vest) { c.fillStyle = lin(c, tx, 0, tx + tw, 0, [shade(o.vest, 8), shade(o.vest, -30)]); rrect(c, tx + 1.5, fy - 63, tw - 3, 24, 4); c.fill(); }
    c.fillStyle = '#251d15'; c.fillRect(tx, fy - 36, tw, 3);
    if (o.zombie) stains(c, tx, fy - 64, tw, 30, 6, '#4a120e', [0.3, 0.55], [1.5, 4]);
    if (!o.zombie) { const sw = step * 0.22; arm(cx - 12.2 * bw, fy - 63, 0.1 - sw, 24, sleeve); arm(cx + 12.2 * bw, fy - 63, -0.1 + sw, 24, sleeve); }
    if (o.pack) { // the backpack is the main thing you see from behind
      c.fillStyle = 'rgba(0,0,0,0.3)'; rrect(c, cx - 10, fy - 62, 22, 27, 5); c.fill();
      c.fillStyle = lin(c, cx - 11, fy - 64, cx + 11, fy - 36, [shade(o.pack, 14), o.pack, shade(o.pack, -30)]); rrect(c, cx - 11, fy - 65, 22, 27, 5); c.fill();
      c.fillStyle = shade(o.pack, -22); rrect(c, cx - 8, fy - 50, 16, 10, 3); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(cx - 9, fy - 64, 18, 1.2);
      c.fillStyle = '#8a7a52'; c.fillRect(cx - 1, fy - 51, 2, 2.4);
    }
    c.fillStyle = shade(o.skin, -36); c.fillRect(cx - 2.8, fy - 71, 5.6, 6);
    c.fillStyle = lin(c, cx - 7, hy - 8, cx + 7, hy + 8, [shade(o.skin, 6), shade(o.skin, -10), shade(o.skin, -40)]);
    c.beginPath(); c.ellipse(cx, hy, 6.7, 7.8, 0, 0, Math.PI * 2); c.fill();
    ell(c, cx - 6.6, hy + 0.5, 1.3, 2, shade(o.skin, -18)); ell(c, cx + 6.6, hy + 0.5, 1.3, 2, shade(o.skin, -34));
    if (o.hair) { c.fillStyle = lin(c, 0, hy - 8, 0, hy + 6, [shade(o.hair, 12), o.hair, shade(o.hair, -16)]); c.beginPath(); c.ellipse(cx, hy - 0.6, 6.9, 7.4, 0, Math.PI * 0.98, Math.PI * 2.02); c.fill(); c.fillRect(cx - 6.6, hy - 1, 13.2, 4.5); }
    if (o.zombie) stains(c, cx - 6, hy - 6, 12, 12, 3, '#4a120e', [0.35, 0.6], [1, 2.5]);
    if (o.cap) { c.fillStyle = lin(c, 0, hy - 9, 0, hy, [shade(o.cap, 12), shade(o.cap, -20)]); c.beginPath(); c.ellipse(cx, hy - 2.6, 7.3, 6.2, 0, Math.PI, 0); c.fill(); c.fillRect(cx - 7.3, hy - 3, 14.6, 2.2); c.fillStyle = shade(o.cap, -34); c.fillRect(cx - 3, hy - 1.2, 6, 1.6); }
    if (o.hood) { c.fillStyle = lin(c, cx - 8, 0, cx + 8, 0, [shade(o.hood, 8), shade(o.hood, -26)]); c.beginPath(); c.ellipse(cx, hy, 8.4, 9, 0, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = 'rgba(255,236,200,0.22)'; c.lineWidth = 0.8; c.beginPath(); c.arc(cx, hy, 6.4, Math.PI * 1.05, Math.PI * 1.5); c.stroke();
    return;
  }
  // side view, facing right
  const st = step * 5;
  leg(cx - 1 - st * 0.8, step < 0 ? 1.6 : 0, -16, 2); // far leg, in shade
  if (o.pack) { c.fillStyle = lin(c, cx - 15, 0, cx - 5, 0, [shade(o.pack, 12), o.pack, shade(o.pack, -24)]); rrect(c, cx - 15.5, fy - 66, 11, 26, 4); c.fill(); c.fillStyle = shade(o.pack, -30); c.fillRect(cx - 15.5, fy - 50, 11, 2); }
  if (o.zombie) arm(cx + 1, fy - 61, -1.5, 20, sleeve, -18); // far arm reaching forward
  else arm(cx, fy - 63, -step * 0.4, 23, sleeve, -18);
  const tw = 15 * bw, tx = cx - tw / 2;
  leg(cx + 1 + st * 0.8, step > 0 ? 1.6 : 0, 0, 2);
  c.fillStyle = lin(c, tx, fy - 66, tx + tw, fy - 34, [shade(o.top, 16), o.top, shade(o.top, -30)]);
  rrect(c, tx, fy - 66, tw, 33, 5.5); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(tx + 2, fy - 65, tw - 4, 1.4);
  if (o.vest) { c.fillStyle = lin(c, tx, 0, tx + tw, 0, [shade(o.vest, 12), o.vest, shade(o.vest, -26)]); rrect(c, tx + 1, fy - 63, tw - 2, 24, 4); c.fill(); }
  if (o.pack) { c.fillStyle = shade(o.pack, -38); poly(c, [[tx + 3, fy - 66], [tx + 6, fy - 66], [tx + 5, fy - 44], [tx + 2, fy - 44]], c.fillStyle); }
  c.fillStyle = '#251d15'; c.fillRect(tx, fy - 36, tw, 3);
  if (o.zombie) { stains(c, tx, fy - 64, tw, 30, 6, '#4a120e', [0.35, 0.6], [1.5, 4]); arm(cx + 3, fy - 62, -1.42 + step * 0.06, 21, sleeve); }
  else arm(cx + 1, fy - 63, step * 0.4, 24, sleeve);
  // neck + head in profile
  c.fillStyle = shade(o.skin, -30); c.fillRect(cx - 1.5, fy - 71, 5, 6);
  const hx = cx + 1;
  c.fillStyle = lin(c, hx - 7, hy - 8, hx + 7, hy + 8, [shade(o.skin, 16), o.skin, shade(o.skin, -38)]);
  c.beginPath(); c.ellipse(hx, hy, 6.4, 7.8, 0, 0, Math.PI * 2); c.fill();
  poly(c, [[hx + 5.6, hy - 1], [hx + 8, hy + 2.2], [hx + 5.8, hy + 2.8]], shade(o.skin, -6)); // nose
  ell(c, hx - 1.4, hy + 0.6, 1.5, 2.1, shade(o.skin, -24)); // ear
  const eye = o.eyes || '#1a1410';
  if (o.zombie) { ell(c, hx + 3.6, hy + 0.3, 1.2, 1, '#d8d0a0'); ell(c, hx + 3.9, hy + 0.3, 0.5, 0.5, eye); }
  else { ell(c, hx + 3.8, hy + 0.3, 0.8, 0.75, eye); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(hx + 2.6, hy - 1.4, 2.6, 0.7); }
  c.fillStyle = o.zombie ? '#2a0e0a' : 'rgba(70,36,26,0.55)'; c.fillRect(hx + 3.4, hy + 4.2, 2.6, o.zombie ? 1.4 : 0.7);
  if (o.hair) { c.fillStyle = lin(c, 0, hy - 8, 0, hy + 2, [shade(o.hair, 14), o.hair]); c.beginPath(); c.ellipse(hx - 1, hy - 2.4, 6.6, 5.6, 0, Math.PI * 0.6, Math.PI * 1.95); c.fill(); }
  if (o.beard) { c.fillStyle = rgba(o.beard, 0.75); c.beginPath(); c.ellipse(hx + 2.6, hy + 3.8, 4, 3.4, 0, -0.3, Math.PI * 0.9); c.fill(); }
  if (o.zombie) stains(c, hx - 5, hy - 5, 11, 12, 3, '#4a120e', [0.4, 0.7], [1, 2.5]);
  if (o.cap) { c.fillStyle = lin(c, 0, hy - 9, 0, hy - 2, [shade(o.cap, 14), shade(o.cap, -16)]); c.beginPath(); c.ellipse(hx, hy - 3.4, 7, 5.8, 0, Math.PI, 0); c.fill(); c.fillRect(hx - 7, hy - 4.4, 13, 2.4); c.fillStyle = shade(o.cap, -22); c.fillRect(hx + 4, hy - 3.6, 6, 1.8); }
  if (o.hood) { c.fillStyle = lin(c, hx - 8, 0, hx + 8, 0, [shade(o.hood, 10), shade(o.hood, -24)]); c.beginPath(); c.ellipse(hx - 1, hy - 1, 8, 9, 0, Math.PI * 0.55, Math.PI * 1.95); c.fill(); }
  c.strokeStyle = 'rgba(255,236,200,0.25)'; c.lineWidth = 0.8; c.beginPath(); c.arc(hx, hy, 6.2, Math.PI * 1.05, Math.PI * 1.5); c.stroke();
}

function drawPerson(c, f, o) {
  const cx = 28, fy = 83;
  const step = f === 1 ? 1 : f === 2 ? -1 : 0;
  // ground shadow, stretched toward the lower right
  shadow(c, cx + 2, fy, 15 * (o.bulk || 1), 4.5, 0.5);
  const legL = step * 3, legR = -step * 3;
  const pantsG = x => lin(c, x - 4, 0, x + 4, 0, [shade(o.pants, 14), o.pants, shade(o.pants, -28)]);
  const bw = o.bulk || 1;
  // legs
  const leg = (x, lift) => {
    c.fillStyle = pantsG(x); rrect(c, x - 3.8 * bw, fy - 34, 7.6 * bw, 31 - Math.max(0, lift), 3); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(x - 3.8 * bw, fy - 18 - lift * 0.5, 7.6 * bw, 1.4); // knee crease
    // boot
    c.fillStyle = lin(c, 0, fy - 6 - lift, 0, fy + 1 - lift, [shade(o.boots, 16), o.boots, shade(o.boots, -18)]);
    rrect(c, x - 4.6 * bw, fy - 6.5 - Math.max(0, lift), 9.4 * bw, 7, 2.6); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(x - 3.6 * bw, fy - 6 - Math.max(0, lift), 6 * bw, 1);
  };
  leg(cx - 4.4 * bw, legL > 0 ? 2.2 : 0); leg(cx + 4.4 * bw, legR > 0 ? 2.2 : 0);
  // backpack peeking out behind shoulders
  if (o.pack) { c.fillStyle = lin(c, cx - 13, 0, cx + 13, 0, [shade(o.pack, 10), o.pack, shade(o.pack, -26)]); rrect(c, cx - 12.5, fy - 66, 25, 25, 5); c.fill(); c.fillStyle = shade(o.pack, -30); c.fillRect(cx - 12.5, fy - 50, 25, 2); }
  // torso
  const tw = 23 * bw, tx = cx - tw / 2;
  c.fillStyle = lin(c, tx, fy - 66, tx + tw, fy - 34, [shade(o.top, 16), o.top, shade(o.top, -32)]);
  rrect(c, tx, fy - 66, tw, 33, 5.5); c.fill();
  // folds + zip/seam
  c.strokeStyle = 'rgba(0,0,0,0.22)'; c.lineWidth = 0.7; c.beginPath();
  c.moveTo(tx + 4, fy - 52); c.quadraticCurveTo(tx + 7, fy - 47, tx + 4, fy - 41);
  c.moveTo(tx + tw - 4, fy - 56); c.quadraticCurveTo(tx + tw - 7, fy - 50, tx + tw - 4, fy - 43); c.stroke();
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(cx - 0.6, fy - 64, 1.2, 30);
  c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(tx + 2, fy - 65, tw - 4, 1.4);
  if (o.vest) { c.fillStyle = lin(c, tx, 0, tx + tw, 0, [shade(o.vest, 12), o.vest, shade(o.vest, -26)]); rrect(c, tx + 1.5, fy - 63, tw - 3, 24, 4); c.fill(); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(tx + 1.5, fy - 52, tw - 3, 1); c.fillRect(cx - 0.5, fy - 63, 1, 24); }
  if (o.pack) { c.fillStyle = shade(o.pack, -38); c.fillRect(cx - 8.5, fy - 66, 2.6, 26); c.fillRect(cx + 5.9, fy - 66, 2.6, 26); }
  // belt
  c.fillStyle = '#251d15'; c.fillRect(tx, fy - 36, tw, 3); c.fillStyle = '#8a7a52'; c.fillRect(cx - 1.6, fy - 36, 3.2, 3);
  // grime, tears and blood for the dead
  if (o.zombie) {
    for (let k = 0; k < 6; k++) { c.fillStyle = shade(o.top, -48); const x = tx + rr(2, tw - 5), y = fy - rr(38, 62); poly(c, [[x, y], [x + rr(2, 4), y + rr(-1, 1)], [x + rr(1, 3), y + rr(2, 4)]], c.fillStyle); }
    stains(c, tx, fy - 64, tw, 30, 7, '#4a120e', [0.35, 0.6], [1.5, 4]);
    stains(c, tx, fy - 64, tw, 30, 4, '#3a3a22', [0.2, 0.4], [3, 6]);
  } else stains(c, tx, fy - 64, tw, 30, 3, '#2a2218', [0.1, 0.2], [3, 7]);
  // arms
  const arm = (ax, ay, ang, len, sleeve) => {
    c.save(); c.translate(ax, ay); c.rotate(ang);
    c.fillStyle = lin(c, -3.6, 0, 3.6, 0, [shade(sleeve, 12), sleeve, shade(sleeve, -28)]); rrect(c, -3.6 * bw, 0, 7.2 * bw, len, 3.4); c.fill();
    c.fillStyle = lin(c, 0, len - 1, 0, len + 7, [o.skin, shade(o.skin, -34)]); rrect(c, -3, len - 1.5, 6, 7.5, 3); c.fill();
    c.restore();
  };
  const sleeve = o.sleeve || o.top;
  if (o.zombie) {
    const sway = step * 0.08;
    arm(cx + 9 * bw, fy - 62, -1.28 + sway, 21, sleeve);
    arm(cx - 9 * bw, fy - 60, -1.42 - sway, 22, sleeve);
  } else {
    const sw = step * 0.22;
    arm(cx - 12.2 * bw, fy - 63, 0.1 + sw, 24, sleeve);
    arm(cx + 12.2 * bw, fy - 63, -0.1 - sw, 24, sleeve);
  }
  // neck + head
  c.fillStyle = shade(o.skin, -30); c.fillRect(cx - 2.8, fy - 71, 5.6, 6);
  const hy = fy - 76.5;
  c.fillStyle = lin(c, cx - 7, hy - 8, cx + 7, hy + 8, [shade(o.skin, 16), o.skin, shade(o.skin, -38)]);
  c.beginPath(); c.ellipse(cx, hy, 6.7, 7.8, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.ellipse(cx + 3, hy + 1, 3.4, 6.4, 0, -1.3, 1.7); c.fill();
  // ears
  ell(c, cx - 6.6, hy + 0.5, 1.3, 2, shade(o.skin, -12)); ell(c, cx + 6.6, hy + 0.5, 1.3, 2, shade(o.skin, -30));
  // hair
  if (o.hair) { c.fillStyle = lin(c, 0, hy - 8, 0, hy - 1, [shade(o.hair, 14), o.hair]); c.beginPath(); c.ellipse(cx, hy - 3.2, 7, 5.2, 0, Math.PI * 0.92, Math.PI * 2.08); c.fill(); c.fillRect(cx - 7, hy - 3.6, 2, 4); c.fillRect(cx + 5, hy - 3.6, 2, 3.4); }
  // face
  const eye = o.eyes || '#1a1410';
  if (o.zombie) { ell(c, cx - 2.5, hy + 0.4, 1.3, 1, '#d8d0a0'); ell(c, cx + 2.5, hy + 0.6, 1.3, 1, '#d8d0a0'); ell(c, cx - 2.5, hy + 0.4, 0.5, 0.5, eye); ell(c, cx + 2.5, hy + 0.6, 0.5, 0.5, eye); }
  else { ell(c, cx - 2.4, hy + 0.4, 0.95, 0.75, eye); ell(c, cx + 2.4, hy + 0.4, 0.95, 0.75, eye); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(cx - 3.6, hy - 1.4, 2.6, 0.7); c.fillRect(cx + 1, hy - 1.4, 2.6, 0.7); }
  c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(cx - 0.5, hy + 0.8, 1, 2.6); // nose shadow
  c.fillStyle = o.zombie ? '#2a0e0a' : 'rgba(70,36,26,0.55)'; c.fillRect(cx - 1.9, hy + 4, 3.8, o.zombie ? 1.6 : 0.8);
  if (o.beard) { c.fillStyle = rgba(o.beard, 0.75); c.beginPath(); c.ellipse(cx, hy + 3.6, 5.4, 3.6, 0, 0.05, Math.PI - 0.05); c.fill(); }
  if (o.zombie) { stains(c, cx - 6, hy - 6, 12, 14, 4, '#4a120e', [0.4, 0.7], [1, 2.5]); stains(c, cx - 6, hy - 6, 12, 14, 3, '#3a4a2a', [0.3, 0.5], [1.5, 3]); }
  // headwear
  if (o.cap) { c.fillStyle = lin(c, 0, hy - 9, 0, hy - 2, [shade(o.cap, 14), shade(o.cap, -16)]); c.beginPath(); c.ellipse(cx, hy - 3.4, 7.3, 5.8, 0, Math.PI, 0); c.fill(); c.fillRect(cx - 7.3, hy - 4.4, 14.6, 2.4); c.fillStyle = shade(o.cap, -30); c.fillRect(cx - 7.3, hy - 2.4, 14.6, 1); }
  if (o.hood) { c.fillStyle = lin(c, cx - 8, 0, cx + 8, 0, [shade(o.hood, 10), shade(o.hood, -24)]); c.beginPath(); c.ellipse(cx, hy - 1, 8.4, 9, 0, Math.PI * 0.85, Math.PI * 2.15); c.fill(); }
  // rim light from the upper left
  c.strokeStyle = 'rgba(255,236,200,0.25)'; c.lineWidth = 0.8; c.beginPath(); c.arc(cx, hy, 6.4, Math.PI * 1.05, Math.PI * 1.5); c.stroke();
}

function drawBoar(c, f) {
  // 64 x 48, side view facing right, feet at ~43
  const leg = f === 1 ? 1.8 : f === 2 ? -1.8 : 0;
  shadow(c, 32, 43, 25, 4.5, 0.5);
  const legC = (x, o, far) => { c.fillStyle = lin(c, x, 0, x + 5, 0, far ? ['#22180f', '#2e2016'] : ['#3a2a1c', '#22180f']); rrect(c, x + o, 30, 5, 13, 2); c.fill(); c.fillStyle = '#16100a'; c.fillRect(x + o, 41, 5, 2.2); };
  legC(17, -leg, true); legC(41, leg, true);
  // body
  c.fillStyle = lin(c, 0, 12, 0, 38, ['#5a4634', '#3e2e20', '#2a1e14']);
  c.beginPath(); c.moveTo(8, 26); c.bezierCurveTo(6, 14, 18, 10, 30, 11); c.bezierCurveTo(42, 10, 50, 14, 52, 22); c.bezierCurveTo(53, 30, 48, 36, 38, 37); c.lineTo(16, 37); c.bezierCurveTo(10, 36, 8, 32, 8, 26); c.fill();
  // bristly back ridge
  c.strokeStyle = '#1e160e'; c.lineWidth = 0.7; for (let x = 12; x < 48; x += 1.6) { c.beginPath(); c.moveTo(x, 13 + Math.abs(x - 30) * 0.08); c.lineTo(x + rr(-1, 1), 9 + Math.abs(x - 30) * 0.08 - rr(0, 2)); c.stroke(); }
  for (let k = 0; k < 90; k++) { c.strokeStyle = pick(['rgba(20,14,8,0.5)', 'rgba(110,90,66,0.35)']); c.lineWidth = 0.5; const x = rr(10, 50), y = rr(13, 35); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 1.6, y + rr(1, 2.4)); c.stroke(); }
  legC(13, leg, false); legC(37, -leg, false);
  // head
  c.fillStyle = lin(c, 46, 12, 60, 30, ['#4e3c2c', '#33251a']);
  c.beginPath(); c.moveTo(44, 14); c.bezierCurveTo(52, 12, 58, 18, 61, 24); c.lineTo(61, 29); c.bezierCurveTo(56, 31, 49, 31, 45, 28); c.fill();
  rrect(c, 58.5, 23, 4.2, 6.5, 1.6); c.fillStyle = '#6a4a3c'; c.fill(); ell(c, 60.8, 25.2, 0.6, 0.6, '#1a100a'); ell(c, 60.8, 27.6, 0.6, 0.6, '#1a100a');
  c.fillStyle = '#e8dcc0'; c.beginPath(); c.moveTo(56, 28); c.quadraticCurveTo(59, 26, 58.6, 22.4); c.lineTo(57.4, 27); c.fill(); // tusk
  ell(c, 52, 19, 1, 0.9, '#0e0a06'); ell(c, 51.7, 18.7, 0.35, 0.35, 'rgba(255,255,255,0.6)');
  c.fillStyle = '#2a1e14'; c.beginPath(); c.moveTo(46, 15); c.lineTo(48.5, 8.5); c.lineTo(50.5, 15.5); c.fill(); // ear
  c.strokeStyle = '#1e160e'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(8.5, 22); c.quadraticCurveTo(4, 22, 5, 27); c.stroke(); // tail
}

// ---------- trees, rocks, plants ----------
// A leafy clump lit from the upper left.
function leafClump(c, x, y, r, base) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, shade(base, 26)); g.addColorStop(0.6, base); g.addColorStop(1, shade(base, -26));
  c.fillStyle = g; c.beginPath();
  const n = 14; for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, rad = r * (0.86 + rnd() * 0.22); const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad * 0.92; k ? c.lineTo(px, py) : c.moveTo(px, py); }
  c.closePath(); c.fill();
  // individual leaf highlights
  for (let k = 0; k < r * 2.2; k++) { const a = rr(Math.PI * 0.9, Math.PI * 1.9), d = rr(0.2, 0.9) * r; ell(c, x + Math.cos(a) * d, y + Math.sin(a) * d, rr(0.8, 1.7), rr(0.6, 1.2), rgba(shade(base, rr(18, 40)), rr(0.4, 0.8))); }
  for (let k = 0; k < r * 1.5; k++) { const a = rr(-0.3, 1.6), d = rr(0.3, 0.95) * r; ell(c, x + Math.cos(a) * d, y + Math.sin(a) * d, rr(0.8, 1.6), rr(0.6, 1.1), rgba(shade(base, -36), rr(0.3, 0.6))); }
}
function trunk(c, x, top, bot, w0, w1) {
  c.fillStyle = lin(c, x - w1, 0, x + w1, 0, ['#5a4632', '#463626', '#2a2016']);
  c.beginPath(); c.moveTo(x - w0, top); c.lineTo(x + w0, top); c.lineTo(x + w1, bot); c.quadraticCurveTo(x + w1 + 3, bot + 1, x + w1 + 4, bot + 2); c.lineTo(x - w1 - 4, bot + 2); c.quadraticCurveTo(x - w1 - 2, bot + 1, x - w1, bot); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(20,14,8,0.5)'; c.lineWidth = 0.5;
  for (let k = 0; k < 8; k++) { const px = x + rr(-w1 + 1, w1 - 1); c.beginPath(); c.moveTo(px, top + rr(0, 4)); c.lineTo(px + rr(-1, 1), bot - rr(0, 4)); c.stroke(); }
}
function drawOak(c, w, h, variant) {
  const cx = w / 2;
  // canopy shadow cast on the ground to the lower right
  shadow(c, cx + 8, h - 10, 34, 11, 0.4);
  trunk(c, cx, h - 46, h - 8, 3.5, 5.5);
  const base = variant ? '#3f5230' : '#445a32';
  const clumps = [];
  for (let k = 0; k < 13; k++) { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 22; clumps.push([cx + Math.cos(a) * d * 1.15, 44 + Math.sin(a) * d * 0.9, rr(11, 16)]); }
  clumps.sort((a, b) => a[1] - b[1]);
  // dark underside mass first
  ell(c, cx + 2, 52, 36, 28, '#26321c');
  for (const [x, y, r] of clumps) leafClump(c, x, y, r, shade(base, rr(-8, 8)));
  // sunlit top clumps
  for (let k = 0; k < 5; k++) leafClump(c, cx - 12 + rr(-6, 14), 28 + rr(-4, 10), rr(7, 10), shade(base, 16));
}
function drawPine(c, w, h) {
  const cx = w / 2;
  shadow(c, cx + 7, h - 9, 26, 9, 0.4);
  trunk(c, cx, h - 34, h - 8, 2.5, 4.5);
  const tiers = 6;
  for (let t = 0; t < tiers; t++) {
    const y = 14 + t * 14, rad = 9 + t * 4.6, bot = y + 20;
    // tier body
    c.fillStyle = lin(c, cx - rad, 0, cx + rad, 0, ['#3a5032', '#2a3c26', '#1a2618']);
    c.beginPath(); c.moveTo(cx, y - 6); for (let k = 0; k <= 10; k++) { const px = cx - rad + (k / 10) * rad * 2; c.lineTo(px, bot + (k % 2 ? 2.5 : -1) + rr(-1, 1)); } c.closePath(); c.fill();
    // needles
    for (let k = 0; k < 40 + t * 8; k++) { const px = cx + rr(-rad, rad) * 0.95, py = rr(y, bot); if (Math.abs(px - cx) > (py - y + 6) / 26 * rad) continue;
      c.strokeStyle = px < cx ? pick(['#4e6a40', '#5a7448', '#46603a']) : pick(['#1e2c1a', '#26361e', '#2e4026']); c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(px, py); c.lineTo(px + (px < cx ? -1.6 : 1.6), py + 2.2); c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(cx - rad * 0.9, bot - 1, rad * 1.8, 1.2);
  }
}
function drawDeadTree(c, w, h) {
  const cx = w / 2;
  shadow(c, cx + 5, h - 7, 18, 5, 0.38);
  const branch = (x, y, ang, len, wd, depth) => {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    c.strokeStyle = lin(c, x, y, x2, y2, ['#4a3a2c', '#3a2e22']); c.lineWidth = wd; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2 + rr(-3, 3), (y + y2) / 2 + rr(-3, 3), x2, y2); c.stroke();
    c.strokeStyle = 'rgba(160,140,110,0.25)'; c.lineWidth = wd * 0.3; c.beginPath(); c.moveTo(x - wd * 0.25, y); c.lineTo(x2 - wd * 0.25, y2); c.stroke();
    if (depth > 0) { const n = depth > 2 ? 2 : pick([1, 2, 2, 3]); for (let k = 0; k < n; k++) branch(x2, y2, ang + rr(-0.75, 0.75), len * rr(0.55, 0.78), wd * 0.62, depth - 1); }
  };
  // trunk
  c.fillStyle = lin(c, cx - 6, 0, cx + 6, 0, ['#5a4a3a', '#3e3226', '#2a2018']);
  c.beginPath(); c.moveTo(cx - 3, 40); c.lineTo(cx + 3, 40); c.lineTo(cx + 5.5, h - 8); c.lineTo(cx + 8, h - 6); c.lineTo(cx - 8, h - 6); c.lineTo(cx - 5.5, h - 8); c.closePath(); c.fill();
  branch(cx, 44, -Math.PI / 2 - 0.15, 18, 5, 4);
  branch(cx, 58, -Math.PI / 2 - 0.9, 14, 3.4, 3);
  branch(cx, 52, -Math.PI / 2 + 0.85, 15, 3.4, 3);
}
function drawBigOak(c, w, h) {
  // a huge old oak: thick furrowed trunk, roots, wide dark canopy
  const cx = w / 2;
  shadow(c, cx + 10, h - 12, 46, 14, 0.45);
  c.fillStyle = lin(c, cx - 14, 0, cx + 14, 0, ['#5e4a36', '#463626', '#261c12']);
  c.beginPath(); c.moveTo(cx - 7, h - 62); c.lineTo(cx + 7, h - 62); c.lineTo(cx + 10, h - 16); c.quadraticCurveTo(cx + 18, h - 9, cx + 22, h - 7); c.lineTo(cx - 22, h - 7); c.quadraticCurveTo(cx - 16, h - 9, cx - 10, h - 16); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(18,12,6,0.55)'; c.lineWidth = 0.7;
  for (let k = 0; k < 12; k++) { const px = cx + rr(-9, 9); c.beginPath(); c.moveTo(px, h - 60 + rr(0, 6)); c.quadraticCurveTo(px + rr(-2, 2), h - 36, px + rr(-1.5, 1.5) * 2, h - 12); c.stroke(); }
  c.strokeStyle = 'rgba(200,180,150,0.18)'; c.lineWidth = 0.6; for (let k = 0; k < 5; k++) { const px = cx - rr(3, 8); c.beginPath(); c.moveTo(px, h - 58); c.lineTo(px - 1, h - 16); c.stroke(); }
  for (const [dx, l] of [[-1, 16], [1, 14], [-1, 9]]) { c.fillStyle = '#3a2c1e'; c.beginPath(); c.moveTo(cx + dx * 8, h - 12); c.quadraticCurveTo(cx + dx * (8 + l * 0.6), h - 9, cx + dx * (8 + l), h - 5); c.lineTo(cx + dx * (6 + l), h - 4); c.quadraticCurveTo(cx + dx * 8, h - 6, cx + dx * 4, h - 8); c.fill(); }
  stains(c, cx - 10, h - 40, 20, 30, 4, '#4a5a30', [0.3, 0.5], [2, 4]);
  const base = '#36482a';
  ell(c, cx + 3, 58, 52, 38, '#1e2816');
  const clumps = [];
  for (let k = 0; k < 22; k++) { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 34; clumps.push([cx + Math.cos(a) * d * 1.2, 56 + Math.sin(a) * d * 0.85, rr(13, 19)]); }
  clumps.sort((a, b) => a[1] - b[1]);
  for (const [x, y, r] of clumps) leafClump(c, x, y, r, shade(base, rr(-8, 8)));
  for (let k = 0; k < 7; k++) leafClump(c, cx - 16 + rr(-10, 18), 34 + rr(-6, 12), rr(8, 12), shade(base, 18));
}
function drawIronwood(c, w, h) {
  // tall, dark, almost black-red trunk with sparse blue-green crown
  const cx = w / 2;
  shadow(c, cx + 8, h - 10, 30, 10, 0.45);
  c.fillStyle = lin(c, cx - 8, 0, cx + 8, 0, ['#4a3230', '#2e1e1c', '#160e0c']);
  c.beginPath(); c.moveTo(cx - 3.5, 30); c.lineTo(cx + 3.5, 30); c.lineTo(cx + 6.5, h - 10); c.lineTo(cx + 11, h - 6); c.lineTo(cx - 11, h - 6); c.lineTo(cx - 6.5, h - 10); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(160,90,70,0.3)'; c.lineWidth = 0.5; for (let k = 0; k < 9; k++) { const px = cx + rr(-5, 5); c.beginPath(); c.moveTo(px, 34); c.lineTo(px + rr(-1, 1), h - 10); c.stroke(); }
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 0.6; for (let k = 0; k < 10; k++) { const y = rr(40, h - 14); c.beginPath(); c.moveTo(cx - 5, y); c.lineTo(cx + 5, y + rr(-1, 1)); c.stroke(); }
  // a few branches
  for (const [y, d] of [[60, -1], [52, 1], [44, -1]]) { c.strokeStyle = '#2a1a18'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx, y); c.quadraticCurveTo(cx + d * 10, y - 6, cx + d * 18, y - 14); c.stroke(); }
  const base = '#2a3c38';
  const cl = []; for (let k = 0; k < 20; k++) { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 30; cl.push([cx + Math.cos(a) * d * 1.15, 52 + Math.sin(a) * d * 1.1, rr(10, 14)]); }
  cl.sort((a, b) => a[1] - b[1]);
  ell(c, cx + 2, 56, 38, 40, '#141e1c');
  for (const [x, y, r] of cl) leafClump(c, x, y, r, shade(base, rr(-6, 8)));
  for (let k = 0; k < 6; k++) leafClump(c, cx - 12 + rr(-8, 14), 32 + rr(-6, 12), rr(7, 10), shade(base, 22));
}
function drawContainer(c, w, h, col) {
  // a rusty shipping container, long side facing us; roof (top) + side face
  const x0 = 6, x1 = w - 6, roofY = 10, faceY = 42, bot = h - 12;
  shadow(c, w / 2 + 8, bot + 2, w / 2 - 6, 9, 0.5);
  c.fillStyle = lin(c, 0, roofY, 0, faceY, [shade(col, 26), shade(col, 10)]); c.fillRect(x0, roofY, x1 - x0, faceY - roofY);
  for (let x = x0 + 8; x < x1; x += 10) { c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x, roofY, 1.4, faceY - roofY); c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(x + 1.4, roofY, 1, faceY - roofY); }
  stains(c, x0, roofY, x1 - x0, faceY - roofY, 10, '#6a3a1a', [0.2, 0.4], [3, 9]);
  stains(c, x0 + 20, roofY + 4, 40, 20, 3, '#3a4a2a', [0.2, 0.4], [3, 6]); // leaves and grime on the roof
  speckle(c, x0, roofY, x1 - x0, faceY - roofY, 30, ['#7a6a3a', '#5a4a2a'], [0.6, 1.4]);
  // side face with corrugation
  c.fillStyle = lin(c, 0, faceY, 0, bot, [col, shade(col, -18), shade(col, -34)]); c.fillRect(x0, faceY, x1 - x0, bot - faceY);
  for (let x = x0 + 3; x < x1 - 3; x += 6) { c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x, faceY + 2, 1.6, bot - faceY - 4); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 3, faceY + 2, 1.6, bot - faceY - 4); }
  // frame rails and corner posts
  c.fillStyle = lin(c, 0, faceY, 0, faceY + 4, [shade(col, -10), shade(col, -40)]); c.fillRect(x0, faceY, x1 - x0, 4); c.fillRect(x0, bot - 5, x1 - x0, 5);
  for (const x of [x0, x1 - 6]) { c.fillStyle = lin(c, x, 0, x + 6, 0, [shade(col, -6), shade(col, -44)]); c.fillRect(x, roofY, 6, bot - roofY); c.fillStyle = '#2a2420'; c.fillRect(x + 1.5, faceY + 2, 3, 3); c.fillRect(x + 1.5, bot - 6, 3, 3); }
  // rust streaks running down
  streaks(c, x0 + 6, faceY + 4, x1 - x0 - 12, bot - faceY - 8, 14, '#5a2a10', 0.35);
  stains(c, x0, bot - 14, x1 - x0, 12, 10, '#6a3a1a', [0.25, 0.45], [3, 8]);
  // faded stencil
  c.fillStyle = 'rgba(230,224,210,0.35)'; c.font = 'bold 9px sans-serif'; c.fillText('SRX 4471 2', x0 + 20, faceY + 18);
  c.fillRect(x0 + 20, faceY + 22, 46, 1.2);
  // moss/grass at the base
  stains(c, x0, bot - 4, x1 - x0, 6, 12, '#3e5228', [0.4, 0.6], [2, 5]);
}
function drawRock(c, w, h, v) {
  shadow(c, w / 2 + 4, h - 9, w / 2 - 4, 9, 0.45);
  const cx = w / 2, by = h - 10;
  const pts = v ? [[6, by], [10, by - 18], [22, by - 30], [40, by - 34], [56, by - 28], [68, by - 16], [70, by - 2], [60, by + 3], [16, by + 3]]
                : [[5, by], [12, by - 22], [30, by - 32], [48, by - 30], [64, by - 22], [71, by - 6], [64, by + 3], [14, by + 3]];
  // main mass
  poly(c, pts, lin(c, 0, by - 34, 0, by + 3, ['#8e8b84', '#77746c', '#58564f']));
  // top facet (lit)
  poly(c, [[pts[1][0] + 3, pts[1][1] + 2], [pts[2][0], pts[2][1] + 1], [pts[3][0], pts[3][1] + 2], [pts[4][0] - 2, pts[4][1] + 3], [cx + 6, by - 14], [cx - 12, by - 12]], lin(c, 10, by - 34, 50, by - 10, ['#b0ada4', '#949088']));
  // right shadow facet
  poly(c, [[pts[pts.length - 4][0] - 2, pts[pts.length - 4][1] + 2], [pts[pts.length - 3][0], pts[pts.length - 3][1]], [pts[pts.length - 2][0], pts[pts.length - 2][1]], [cx + 10, by + 2], [cx + 6, by - 12]], 'rgba(30,28,24,0.4)');
  // cracks
  c.strokeStyle = 'rgba(30,28,24,0.6)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(cx - 4, by - 24); c.lineTo(cx, by - 14); c.lineTo(cx - 3, by - 4); c.moveTo(cx + 14, by - 20); c.lineTo(cx + 18, by - 8); c.stroke();
  c.strokeStyle = 'rgba(220,216,206,0.35)'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(cx - 5, by - 24); c.lineTo(cx - 1, by - 14); c.stroke();
  // lichen + moss at base
  stains(c, 10, by - 30, w - 20, 26, 6, '#8a9a5a', [0.25, 0.5], [2, 5]);
  stains(c, 8, by - 6, w - 16, 8, 6, '#3e4e2a', [0.4, 0.6], [3, 6]);
  speckle(c, 10, by - 30, w - 20, 30, 120, ['#5a5852', '#a8a49a', '#6a685f', '#c0bcb0'], [0.4, 1]);
}
function drawBush(c, w, h, berries) {
  shadow(c, w / 2 + 3, h - 6, w / 2 - 4, 6, 0.42);
  const base = berries ? '#3e5430' : '#4a5a32';
  const cl = []; for (let k = 0; k < 7; k++) cl.push([w / 2 + rr(-w * 0.3, w * 0.3), h * 0.55 + rr(-h * 0.22, h * 0.12), rr(7, 10)]);
  cl.sort((a, b) => a[1] - b[1]);
  ell(c, w / 2 + 1, h * 0.62, w / 2 - 4, h * 0.3, '#22301a');
  for (const [x, y, r] of cl) leafClump(c, x, y, r, shade(base, rr(-6, 6)));
  if (berries) for (let k = 0; k < 14; k++) { const x = rr(8, w - 8), y = rr(8, h - 12); ell(c, x + 0.4, y + 0.5, 1.6, 1.6, 'rgba(0,0,0,0.35)'); ell(c, x, y, 1.6, 1.6, pick(['#7a1a2a', '#8e2232', '#6a1626'])); ell(c, x - 0.5, y - 0.5, 0.5, 0.5, 'rgba(255,220,220,0.7)'); }
  else for (let k = 0; k < 10; k++) { c.strokeStyle = pick(['#6a7a44', '#56663a']); c.lineWidth = 0.7; const x = rr(8, w - 8); c.beginPath(); c.moveTo(x, h - 8); c.lineTo(x + rr(-4, 4), h - rr(14, 24)); c.stroke(); }
}
function drawMushrooms(c) {
  shadow(c, 20, 25, 15, 3.5, 0.32);
  for (const [x, y, s] of [[13, 24, 1], [25, 22, 1.25], [31, 26, 0.8], [20, 27, 0.7]]) {
    c.fillStyle = lin(c, x - 2 * s, 0, x + 2 * s, 0, ['#e8dcc4', '#b8ac94']); rrect(c, x - 2 * s, y - 7 * s, 4 * s, 7 * s, 1.5); c.fill();
    c.fillStyle = lin(c, x - 7 * s, y - 13 * s, x + 7 * s, y - 6 * s, ['#b07a52', '#8a5a3a', '#5a3a24']);
    c.beginPath(); c.ellipse(x, y - 7 * s, 7 * s, 5 * s, 0, Math.PI, 0); c.quadraticCurveTo(x, y - 5.5 * s, x - 7 * s, y - 7 * s); c.fill();
    for (let k = 0; k < 3; k++) ell(c, x + rr(-4, 4) * s, y - rr(8, 10.5) * s, 0.8 * s, 0.6 * s, 'rgba(240,226,200,0.7)');
  }
  for (let k = 0; k < 8; k++) { c.strokeStyle = pick(['#4f5e35', '#5e6c3c']); c.lineWidth = 0.6; const x = rr(4, 36); c.beginPath(); c.moveTo(x, 28); c.lineTo(x + rr(-2, 2), 28 - rr(3, 6)); c.stroke(); }
}

// ---------- props ----------
function woodPlank(c, x, y, w, h, col, vertical) {
  c.fillStyle = vertical ? lin(c, x, 0, x + w, 0, [shade(col, 10), col, shade(col, -14)]) : lin(c, 0, y, 0, y + h, [shade(col, 10), col, shade(col, -14)]);
  c.fillRect(x, y, w, h);
  c.strokeStyle = rgba(shade(col, -30), 0.55); c.lineWidth = 0.35;
  for (let g = 0; g < 3; g++) { c.beginPath(); if (vertical) { const gx = x + rr(1, w - 1); c.moveTo(gx, y); c.bezierCurveTo(gx + rr(-1, 1), y + h * 0.3, gx + rr(-1, 1), y + h * 0.7, gx, y + h); } else { const gy = y + rr(1, h - 1); c.moveTo(x, gy); c.bezierCurveTo(x + w * 0.3, gy + rr(-1, 1), x + w * 0.7, gy + rr(-1, 1), x + w, gy); } c.stroke(); }
}
function drawCrate(c, w, h) {
  shadow(c, w / 2 + 3, h - 6, w / 2 - 2, 7, 0.5);
  const x = 8, top = 6, tw = w - 16, depth = 14, fh = h - top - depth - 6;
  // top face (lit), planks running left-right
  for (let k = 0; k < 3; k++) woodPlank(c, x, top + k * (depth / 3), tw, depth / 3 - 0.4, pick(['#a07c50', '#94704a', '#a88454']));
  // front face
  for (let k = 0; k < 4; k++) woodPlank(c, x, top + depth + k * (fh / 4), tw, fh / 4 - 0.5, pick(['#7a5a38', '#6e5032', '#82603c']));
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x, top + depth, tw, 1.2);
  // frame + diagonal brace
  c.fillStyle = '#5a4028'; c.fillRect(x, top + depth, 4, fh); c.fillRect(x + tw - 4, top + depth, 4, fh);
  c.save(); c.beginPath(); c.rect(x + 4, top + depth, tw - 8, fh); c.clip(); c.translate(x + tw / 2, top + depth + fh / 2); c.rotate(Math.atan2(fh, tw - 8)); c.fillStyle = '#5e432a'; c.fillRect(-tw, -2, tw * 2, 4); c.restore();
  // metal corners + nails
  c.fillStyle = '#5a5e62'; for (const [cx, cy] of [[x, top + depth], [x + tw - 5, top + depth], [x, top + depth + fh - 5], [x + tw - 5, top + depth + fh - 5]]) c.fillRect(cx, cy, 5, 5);
  speckle(c, x, top + depth, tw, fh, 20, ['#8a5a32', '#6a3a1a'], [0.5, 1.2]);
  // faded stencil
  c.fillStyle = 'rgba(30,24,16,0.45)'; c.font = 'bold 6px sans-serif'; c.fillText('SUPPLY', x + tw / 2 - 11, top + depth + fh / 2 + 2);
  stains(c, x, top, tw, depth + fh, 5, '#2a2016', [0.15, 0.3], [3, 7]);
}
function drawBarrel(c, w, h) {
  shadow(c, w / 2 + 3, h - 6, 17, 5, 0.5);
  const x = 6, bw = w - 12, top = 10, bot = h - 7;
  c.fillStyle = lin(c, x, 0, x + bw, 0, ['#3a2416', '#8a4a26', '#a65e30', '#7a3e1e', '#3a1e10']);
  rrect(c, x, top, bw, bot - top, 3); c.fill();
  // ribs
  for (const ry of [top + 9, bot - 10]) { c.fillStyle = lin(c, x, 0, x + bw, 0, ['#2a1a10', '#9a5a30', '#5a3218']); c.fillRect(x - 0.5, ry, bw + 1, 2.4); c.fillStyle = 'rgba(255,220,180,0.18)'; c.fillRect(x, ry, bw, 0.6); }
  streaks(c, x + 2, top + 4, bw - 4, bot - top - 6, 10, '#3a1a0a', 0.45);
  stains(c, x, top, bw, bot - top, 10, '#c86a2a', [0.2, 0.45], [2, 5]);
  stains(c, x, top, bw, bot - top, 6, '#2a1a10', [0.3, 0.5], [2, 6]);
  // lid
  ell(c, w / 2, top, bw / 2, 4.6, '#6a3a1e'); ell(c, w / 2, top + 0.4, bw / 2 - 2, 3.4, '#4a2814');
  ell(c, w / 2 + 6, top, 2.2, 1.2, '#2a1a10'); // bung
  c.strokeStyle = 'rgba(255,210,170,0.25)'; c.lineWidth = 0.6; c.beginPath(); c.ellipse(w / 2, top, bw / 2, 4.6, 0, Math.PI, Math.PI * 1.6); c.stroke();
}
function drawCar(c, w, h, col) {
  // 200 x 96: a wrecked sedan seen from the side and above. Ground line ~ h - 12.
  const g = h - 12;
  shadow(c, w / 2 + 6, g, w / 2 - 6, 11, 0.55);
  // tyres (one flat)
  const tyre = (x, flat) => { c.fillStyle = '#141414'; rrect(c, x, g - 16 + (flat ? 4 : 0), 22, 16 - (flat ? 4 : 0) + 1, flat ? 3 : 6); c.fill(); c.fillStyle = '#2a2a2a'; c.fillRect(x + 2, g - 14 + (flat ? 4 : 0), 18, 2); if (!flat) { ell(c, x + 11, g - 7, 5, 4.5, '#5a5a58'); ell(c, x + 11, g - 7, 2, 1.8, '#2a2a2a'); } };
  tyre(24, false); tyre(w - 48, true);
  // lower body (side panel)
  const bodyTop = 34, sill = g - 8;
  c.fillStyle = lin(c, 0, bodyTop, 0, sill, [shade(col, 18), col, shade(col, -26), shade(col, -46)]);
  c.beginPath(); c.moveTo(8, bodyTop + 14); c.quadraticCurveTo(8, bodyTop, 22, bodyTop); c.lineTo(w - 18, bodyTop); c.quadraticCurveTo(w - 6, bodyTop, w - 6, bodyTop + 12); c.lineTo(w - 6, sill - 4); c.quadraticCurveTo(w - 6, sill, w - 12, sill); c.lineTo(14, sill); c.quadraticCurveTo(8, sill, 8, sill - 4); c.closePath(); c.fill();
  // wheel arches
  for (const x of [35, w - 37]) { c.fillStyle = '#0e0e0e'; c.beginPath(); c.ellipse(x, sill + 1, 14, 11, 0, Math.PI, 0); c.fill(); }
  // body crease + door lines
  c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(12, bodyTop + 13, w - 22, 1);
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(12, bodyTop + 14, w - 22, 1);
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(w * 0.42, bodyTop + 4, 0.8, sill - bodyTop - 8); c.fillRect(w * 0.64, bodyTop + 4, 0.8, sill - bodyTop - 8);
  c.fillStyle = '#2a2a2a'; c.fillRect(w * 0.47, bodyTop + 18, 6, 1.6); c.fillRect(w * 0.68, bodyTop + 18, 6, 1.6); // handles
  // hood + trunk tops seen from above
  c.fillStyle = lin(c, 0, 18, 0, bodyTop + 2, [shade(col, 30), shade(col, 8)]);
  c.beginPath(); c.moveTo(10, bodyTop + 2); c.quadraticCurveTo(12, 22, 28, 20); c.lineTo(w * 0.3, 19); c.lineTo(w * 0.3, bodyTop + 2); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(w * 0.74, 20); c.lineTo(w - 22, 21); c.quadraticCurveTo(w - 8, 22, w - 7, bodyTop + 2); c.lineTo(w * 0.74, bodyTop + 2); c.closePath(); c.fill();
  // cabin: roof and windows
  c.fillStyle = '#1c2226';
  c.beginPath(); c.moveTo(w * 0.28, bodyTop + 1); c.lineTo(w * 0.36, 8); c.lineTo(w * 0.7, 8); c.lineTo(w * 0.77, bodyTop + 1); c.closePath(); c.fill();
  c.fillStyle = lin(c, 0, 4, 0, 16, [shade(col, 34), shade(col, 6)]); rrect(c, w * 0.37, 4, w * 0.32, 11, 4); c.fill(); // roof
  // window glass reflections
  c.fillStyle = 'rgba(170,200,214,0.22)'; poly(c, [[w * 0.33, bodyTop - 2], [w * 0.38, 17], [w * 0.42, 17], [w * 0.37, bodyTop - 2]], 'rgba(170,200,214,0.22)');
  poly(c, [[w * 0.55, bodyTop - 2], [w * 0.58, 17], [w * 0.6, 17], [w * 0.57, bodyTop - 2]], 'rgba(170,200,214,0.14)');
  c.fillStyle = shade(col, -30); c.fillRect(w * 0.52, 15, 2.4, bodyTop - 14); // B-pillar
  // smashed window
  c.strokeStyle = 'rgba(200,220,228,0.6)'; c.lineWidth = 0.5; const sx = w * 0.62, sy = 24;
  c.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; c.moveTo(sx, sy); c.lineTo(sx + Math.cos(a) * rr(4, 9), sy + Math.sin(a) * rr(3, 7)); } c.stroke();
  // lights
  rrect(c, w - 10, bodyTop + 4, 5, 6, 1.5); c.fillStyle = '#c8c0a0'; c.fill();
  rrect(c, 8, bodyTop + 4, 4, 6, 1.5); c.fillStyle = '#6a1a18'; c.fill();
  // bumpers
  c.fillStyle = lin(c, 0, sill - 8, 0, sill, ['#6a6c6e', '#2e3032']); c.fillRect(4, sill - 8, 6, 7); c.fillRect(w - 10, sill - 8, 6, 7);
  // rust: patches around arches and sills, drips down panels
  c.save(); c.beginPath(); c.rect(8, 18, w - 14, sill - 18); c.clip();
  stains(c, 14, sill - 14, w - 28, 14, 18, '#7a3a16', [0.35, 0.6], [3, 8]);
  stains(c, 14, bodyTop, w - 28, sill - bodyTop, 10, '#8a4a1e', [0.2, 0.4], [2, 6]);
  streaks(c, 14, bodyTop + 14, w - 28, sill - bodyTop - 14, 14, '#5a2a10', 0.35);
  stains(c, 20, 18, w - 40, 16, 8, '#5a5a46', [0.2, 0.35], [4, 9]); // dust on hood/trunk
  c.restore();
  // dents/scratches
  c.strokeStyle = 'rgba(230,230,220,0.25)'; c.lineWidth = 0.5; for (let k = 0; k < 5; k++) { const x = rr(20, w - 30), y = rr(bodyTop + 4, sill - 6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + rr(4, 12), y + rr(-2, 2)); c.stroke(); }
  // leaves on the roof and hood
  for (let k = 0; k < 14; k++) { const x = rr(14, w - 14), y = rr(6, bodyTop); c.save(); c.translate(x, y); c.rotate(rr(0, 6)); ell(c, 0, 0, 1.8, 0.9, pick(['#8a6a2c', '#7a4a1e', '#6a6a30'])); c.restore(); }
}
function drawDrone(c, w, h) {
  // a large crashed hover-drone, half buried, sparking
  shadow(c, w / 2 + 6, h - 14, w / 2 - 8, 13, 0.55);
  // scorched crater
  const g = c.createRadialGradient(w / 2, h - 18, 4, w / 2, h - 18, w / 2 - 6); g.addColorStop(0, 'rgba(20,16,12,0.7)'); g.addColorStop(1, 'rgba(20,16,12,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(w / 2, h - 18, w / 2 - 6, 16, 0, 0, Math.PI * 2); c.fill();
  // arms + rotor pods
  c.save(); c.translate(w / 2, h / 2); for (const a of [0.48, 2.66, -0.5, -2.64]) { c.save(); c.rotate(a); c.fillStyle = lin(c, 0, -4, 0, 4, ['#5a646a', '#2a3034']); c.fillRect(0, -3.5, 54, 7); c.restore(); } c.restore();
  for (const [x, y, broken] of [[18, 17, 0], [w - 18, 17, 0], [17, h - 24, 1], [w - 16, h - 22, 0]]) {
    c.fillStyle = lin(c, x - 13, y - 6, x + 13, y + 6, ['#6a7478', '#3a4246', '#22282a']); c.beginPath(); c.ellipse(x, y, 13, 6.5, 0, 0, Math.PI * 2); c.fill();
    ell(c, x, y - 0.5, 10.5, 4.6, '#161a1c'); ell(c, x, y, 2.4, 1.6, '#5a646a');
    c.fillStyle = 'rgba(150,160,166,0.6)'; if (!broken) c.fillRect(x - 10, y - 0.6, 20, 1.2); else { c.save(); c.translate(x, y); c.rotate(0.6); c.fillRect(-2, -0.6, 8, 1.2); c.restore(); }
  }
  // hull
  c.fillStyle = lin(c, w / 2 - 30, h / 2 - 18, w / 2 + 30, h / 2 + 14, ['#8a969c', '#5a666c', '#323a3e']);
  rrect(c, w / 2 - 30, h / 2 - 18, 60, 32, 11); c.fill();
  c.fillStyle = lin(c, 0, h / 2 - 18, 0, h / 2, ['#a8b2b6', '#6a767c']); rrect(c, w / 2 - 25, h / 2 - 17, 50, 15, 8); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(w / 2 - 28, h / 2 + 1, 56, 1); c.fillRect(w / 2 - 6, h / 2 - 16, 0.8, 30);
  // panel lines, warning stripes
  c.save(); c.beginPath(); rrect(c, w / 2 + 14, h / 2 + 3, 14, 8, 2); c.clip(); for (let k = -2; k < 6; k++) { c.fillStyle = k % 2 ? '#c8a020' : '#222'; c.fillRect(w / 2 + 14 + k * 4, h / 2 + 3, 2, 8); } c.restore();
  // sensor eye (flickering cyan)
  ell(c, w / 2, h / 2 + 3, 7, 5, '#0a1c1e'); ell(c, w / 2, h / 2 + 3, 4.2, 3, '#2ab8bc'); ell(c, w / 2 - 1, h / 2 + 2, 1.6, 1.1, '#d8ffff');
  for (const x of [w / 2 - 20, w / 2 + 20]) { ell(c, x, h / 2 + 6, 1.8, 1.8, '#2ab8bc'); }
  // damage: dent, scorch, torn plating
  stains(c, w / 2 - 30, h / 2 - 18, 60, 32, 6, '#1a1410', [0.35, 0.6], [3, 8]);
  c.strokeStyle = '#141618'; c.lineWidth = 1; c.beginPath(); c.moveTo(w / 2 + 10, h / 2 - 14); c.lineTo(w / 2 + 15, h / 2 - 4); c.lineTo(w / 2 + 11, h / 2 + 8); c.stroke();
  poly(c, [[w / 2 - 28, h / 2 - 8], [w / 2 - 36, h / 2 - 14], [w / 2 - 30, h / 2 - 2]], '#4a5458');
  // scattered debris
  for (let k = 0; k < 10; k++) { c.fillStyle = pick(['#5a646a', '#3a4246', '#7a8488', '#2ab8bc']); c.fillRect(rr(6, w - 10), rr(h - 26, h - 8), rr(1.5, 4), rr(1, 2.5)); }
}
// A futuristic street post with a cracked holographic panel (decoration in the city).
function drawHoloPost(c, w, h) {
  shadow(c, w / 2 + 4, h - 5, 10, 3.5, 0.5);
  const x = 14;
  c.fillStyle = lin(c, x - 2.5, 0, x + 2.5, 0, ['#7a8a90', '#3a4448', '#1e2428']); c.fillRect(x - 2.5, 14, 5, h - 18);
  c.fillStyle = '#22292c'; rrect(c, x - 6, h - 8, 12, 5, 1.5); c.fill();
  c.fillStyle = lin(c, 0, 6, 0, 16, ['#4a5458', '#1e2428']); rrect(c, x - 4, 6, w - 14, 9, 2); c.fill();
  // holo panel
  const px = x + 4, py = 16, pw = w - x - 8, ph = 26;
  c.fillStyle = 'rgba(60,220,226,0.22)'; c.fillRect(px, py, pw, ph);
  c.strokeStyle = 'rgba(140,250,255,0.85)'; c.lineWidth = 0.7; c.strokeRect(px + 0.4, py + 0.4, pw - 0.8, ph - 0.8);
  for (let y = py + 1; y < py + ph; y += 2) { c.fillStyle = 'rgba(0,30,34,0.25)'; c.fillRect(px, y, pw, 0.7); }
  c.fillStyle = 'rgba(190,255,255,0.95)'; c.font = 'bold 6px monospace'; c.fillText('SECTOR 7', px + 2.5, py + 9); c.fillText('NO POWER', px + 2.5, py + 19);
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(px + pw - 9, py + 4, 9, 6); c.fillRect(px + pw - 5, py + 10, 5, 4); // glitched gap
}

// ---------- walls ----------
const WALL_STYLES = { fence: ['#8a6a44', '#6a5034', '#503a24'], concrete: ['#8a857a', '#6e695f', '#5c574e'], brick: ['#8a6a5a', '#7a4a3a', '#5e3a2e'], cabin: ['#7a6248', '#5e4630', '#4a3624'],
  wood: ['#8a6a44', '#6a5034', '#503a24'], stone: ['#8a8a84', '#6a6a64', '#54544e'],
  hardwood: ['#6e5034', '#54382a', '#3e2a1e'], alloy: ['#a2acb6', '#7a848e', '#5e6670'] };
// Paint a wall face texture into the rectangle (x1..x2, y0..y1).
function wallFace(c, style, x1, x2, y0, y1) {
  const S = WALL_STYLES[style], w = x2 - x1, h = y1 - y0;
  c.save(); c.beginPath(); c.rect(x1, y0, w, h); c.clip();
  c.fillStyle = S[2]; c.fillRect(x1, y0, w, h);
  if (style === 'brick') {
    for (let y = y0, r = 0; y < y1; y += 5.6, r++) for (let x = x1 - ((r % 2) ? 6 : 0) - ((x1 * 7) % 12); x < x2; x += 12) {
      const col = pick(['#7a4636', '#86503c', '#6e3e30', '#8e5a44', '#744232', '#5e362a']);
      c.fillStyle = lin(c, 0, y, 0, y + 5, [shade(col, 10), col, shade(col, -12)]); c.fillRect(x + 0.6, y + 0.6, 10.8, 4.4);
    }
    c.fillStyle = 'rgba(160,150,130,0.12)'; c.fillRect(x1, y0, w, h);
  } else if (style === 'concrete') {
    c.fillStyle = lin(c, 0, y0, 0, y1, ['#7e796e', '#6e695f', '#5e594f']); c.fillRect(x1, y0, w, h);
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x1, y0 + h * 0.45, w, 0.8);
    for (let x = x1 + 32 - (x1 % 32); x < x2; x += 32) c.fillRect(x, y0, 0.8, h);
    speckle(c, x1, y0, w, h, w * h / 6, ['#5a564c', '#86817a', '#4e4a42'], [0.4, 1]);
    streaks(c, x1, y0, w, h, 6, '#2e2a22', 0.3);
  } else if (style === 'stone') {
    for (let y = y0, r = 0; y < y1; y += 9, r++) for (let x = x1 - ((r % 2) ? 7 : 0) - (x1 % 14); x < x2; x += 14) {
      const col = pick(['#7a7a74', '#86867e', '#6a6a64', '#8e8c84', '#5e5e58']); const ww = rr(12, 13.4);
      c.fillStyle = lin(c, x, y, x + ww, y + 8, [shade(col, 14), col, shade(col, -16)]); rrect(c, x + 0.7, y + 0.7, ww, 7.8, 2); c.fill();
    }
  } else if (style === 'hardwood') {
    // heavy upright timbers banded with steel, on a stone footing
    const foot = Math.min(12, h * 0.25);
    for (let x = x1 - (x1 % 9); x < x2; x += 9) woodPlank(c, x + 0.4, y0, 8.4, h - foot, pick(['#5e4028', '#6a4a2e', '#54381f', '#62442a']), true);
    for (const yy of [y0 + 9, y1 - foot - 11]) {
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x1, yy + 3, w, 1.2);
      c.fillStyle = lin(c, 0, yy, 0, yy + 3.2, ['#9aa0a6', '#5a6066', '#3a3e42']); c.fillRect(x1, yy, w, 3.2);
      for (let x = x1 + 4.5 - (x1 % 9); x < x2; x += 9) { ell(c, x, yy + 1.6, 0.9, 0.9, '#2a2e32'); ell(c, x - 0.3, yy + 1.2, 0.35, 0.35, 'rgba(255,255,255,0.5)'); }
    }
    for (let x = x1 - (x1 % 12); x < x2; x += 12) { const col = pick(['#7a7872', '#6a6862', '#86847c', '#5e5c56']); c.fillStyle = lin(c, x, y1 - foot, x + 11, y1, [shade(col, 14), col, shade(col, -18)]); rrect(c, x + 0.6, y1 - foot + 0.6, 11, foot - 1.2, 2); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x1, y1 - foot, w, 1.2);
  } else if (style === 'alloy') {
    // riveted brushed panels with a darker kick plate
    c.fillStyle = lin(c, 0, y0, 0, y1, ['#b2bcc6', '#949ea8', '#727c86']); c.fillRect(x1, y0, w, h);
    for (let k = 0; k < w * h / 10; k++) { const x = rr(x1, x2), y = rr(y0, y1); c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)'; c.fillRect(x, y, rr(3, 9), 0.4); }
    const seam = (x, y, ww, hh) => { c.fillStyle = 'rgba(20,24,28,0.5)'; c.fillRect(x, y, ww, hh); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(x + (ww < hh ? 0.9 : 0), y + (ww < hh ? 0 : 0.9), ww < hh ? 0.6 : ww, ww < hh ? hh : 0.6); };
    for (let x = x1 + 16 - (x1 % 16); x < x2; x += 16) seam(x, y0, 0.9, h);
    seam(x1, y0 + h * 0.45, w, 0.9);
    c.fillStyle = lin(c, 0, y1 - 10, 0, y1, ['#5a626a', '#3e444a']); c.fillRect(x1, y1 - 10, w, 10);
    for (let x = x1 + 3 - (x1 % 8); x < x2; x += 8) for (const y of [y0 + 3, y0 + h * 0.45 - 2.5, y0 + h * 0.45 + 3.5, y1 - 5]) { ell(c, x, y, 0.9, 0.9, '#4a525a'); ell(c, x - 0.3, y - 0.3, 0.4, 0.4, 'rgba(255,255,255,0.6)'); }
    stains(c, x1, y0, w, h, Math.ceil(w / 12), '#7a5a3a', [0.08, 0.18], [2, 6]);
  } else { // wood, cabin, fence: horizontal boards/logs
    const log = style === 'cabin';
    for (let y = y0, r = 0; y < y1; y += log ? 9 : 7.5, r++) {
      const col = pick(log ? ['#6a5034', '#5e4630', '#735838'] : ['#7a5c3a', '#6a5034', '#826240', '#6e5232']);
      if (log) { c.fillStyle = lin(c, 0, y, 0, y + 9, [shade(col, -18), shade(col, 16), col, shade(col, -30)]); c.fillRect(x1, y, w, 9); }
      else woodPlank(c, x1, y + 0.4, w, 6.8, col);
    }
  }
  // grime at the base, damp streaks, moss
  c.fillStyle = lin(c, 0, y1 - 14, 0, y1, ['rgba(20,18,12,0)', 'rgba(20,18,12,0.45)']); c.fillRect(x1, y1 - 14, w, 14);
  stains(c, x1, y1 - 8, w, 8, Math.ceil(w / 10), '#3e5228', [0.35, 0.6], [2, 5]);
  stains(c, x1, y0, w, h, Math.ceil(w / 14), '#1e1a14', [0.12, 0.28], [3, 9]);
  c.restore();
}
function wallCap(c, style, x1, x2, y0, y1) {
  const S = WALL_STYLES[style], w = x2 - x1, h = y1 - y0;
  c.save(); c.beginPath(); c.rect(x1, y0, w, h); c.clip();
  c.fillStyle = lin(c, x1, y0, x2, y1, [shade(S[0], 12), S[0], shade(S[0], -8)]); c.fillRect(x1, y0, w, h);
  if (style === 'wood' || style === 'cabin' || style === 'fence') { for (let x = x1 + 0.5; x < x2; x += 7) woodPlank(c, x, y0, 6.4, h, pick(['#8a6a44', '#7e6040', '#946f48']), true); }
  else if (style === 'hardwood') { for (let y = y0 + 0.5; y < y1; y += 9) woodPlank(c, x1, y, w, 8.4, pick(['#6e5034', '#62462e', '#76563a'])); }
  else if (style === 'alloy') {
    c.fillStyle = lin(c, x1, y0, x2, y1, ['#b8c2cc', '#9aa4ae', '#7e8892']); c.fillRect(x1, y0, w, h);
    for (let y = y0 + 2; y < y1; y += 4) for (let x = x1 + ((y - y0) % 8 ? 2 : 0); x < x2; x += 4) { c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(x, y, 1.6, 0.6); c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x, y + 0.6, 1.6, 0.4); }
    c.restore(); c.fillStyle = 'rgba(255,245,225,0.2)'; c.fillRect(x1, y0, w, 1); c.fillRect(x1, y0, 1, h); return;
  }
  else if (style === 'brick') { for (let y = y0, r = 0; y < y1; y += 6, r++) for (let x = x1 - (r % 2) * 6; x < x2; x += 12) { c.fillStyle = pick(['#8a5a48', '#7a4a3a', '#946452']); c.fillRect(x + 0.5, y + 0.5, 11, 5); } }
  else speckle(c, x1, y0, w, h, w * h / 5, [shade(S[0], -16), shade(S[0], 14), shade(S[0], -26)], [0.4, 1.1]);
  stains(c, x1, y0, w, h, Math.ceil(w * h / 300), '#3e4a2a', [0.2, 0.4], [2, 6]); // moss on top
  speckle(c, x1, y0, w, h, Math.ceil(w * h / 90), ['#7a6a3a', '#6a5a2a'], [0.6, 1.4]); // fallen leaves
  c.restore();
  c.fillStyle = 'rgba(255,245,225,0.16)'; c.fillRect(x1, y0, w, 1); c.fillRect(x1, y0, 1, h);
}
function drawWall(c, w, h, style) {
  // block: cap (top) 0..52, face 52..112 (logical 64x112)
  const faceY = 52;
  wallCap(c, style, 0, w, 0, faceY);
  wallFace(c, style, 0, w, faceY, h);
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, faceY, w, 1.6);
  c.fillStyle = 'rgba(255,240,220,0.12)'; c.fillRect(0, faceY - 1.5, w, 1.5);
}
function drawBrokenWall(c, w, h, style) {
  drawWall(c, w, h, style);
  // knock out a jagged chunk from the top and expose broken material
  const edge = []; for (let x = w; x >= -8; x -= 6) edge.push([x, rr(44, 64)]);
  c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); edge.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); c.restore();
  // broken edge highlight + shadow beneath
  c.strokeStyle = 'rgba(220,210,190,0.45)'; c.lineWidth = 0.8; c.beginPath(); edge.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.2; c.beginPath(); edge.forEach(([x, y], i) => i ? c.lineTo(x, y + 1.4) : c.moveTo(x, y + 1.4)); c.stroke();
  // rubble at the foot
  for (let k = 0; k < 7; k++) { const x = rr(2, w - 8), y = h - rr(2, 7), s = rr(2.5, 5); poly(c, [[x + 1, y + 1], [x + s + 1, y + 0.6], [x + s, y + s * 0.6 + 1], [x + 1, y + s * 0.5 + 1]], 'rgba(0,0,0,0.35)'); poly(c, [[x, y], [x + s, y - 0.4], [x + s * 0.8, y + s * 0.6], [x, y + s * 0.5]], pick([WALL_STYLES[style][0], WALL_STYLES[style][1], '#7a766c'])); }
}
function drawVWall(c, w, h, style) {
  // a wall running up/down the screen: a narrow strip of cap with a small face at the bottom
  const x0 = 21, ww = 22;
  c.save(); c.beginPath(); c.rect(x0, 0, ww, h); c.clip(); drawWall(c, w, h, style); c.restore();
  c.fillStyle = lin(c, x0 + ww - 5, 0, x0 + ww, 0, ['rgba(0,0,0,0)', 'rgba(0,0,0,0.35)']); c.fillRect(x0 + ww - 5, 0, 5, 52);
  c.fillStyle = 'rgba(255,240,220,0.16)'; c.fillRect(x0, 0, 1.4, 52);
}
// Player-built walls connect to their neighbours. mask bits: 1 = north, 2 = east, 4 = south, 8 = west.
// The texture is 64 x 124 with its bottom on the tile's bottom edge; the wall is 22 wide and 60 tall.
export function wallTex(scene, style, mask) {
  const key = `wallm_${style}_${mask}`;
  if (scene.textures.exists(key)) return key;
  const HT = 60, A = 21, B = 43;
  seed = 500 + mask * 7 + style.length;
  if (style === 'fence') { makeTex(scene, key, 64, 124, c => drawFence(c, mask)); return key; }
  makeTex(scene, key, 64, 124, c => {
    // contact shadow along the base of every face, falling to the lower right
    const piece = (x1, x2, g1, g2, face, lip = true) => {
      wallCap(c, style, x1, x2, g1, g2);
      if (!face) return;
      const y0 = g2, y1 = g2 + HT;
      wallFace(c, style, x1, x2, y0, y1);
      if (lip) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x1, y0, x2 - x1, 1.4); c.fillStyle = 'rgba(255,240,220,0.14)'; c.fillRect(x1, y0 - 1.2, x2 - x1, 1.2); }
    };
    if (mask & 1) piece(A, B, 0, A, false);
    if (mask & 8) piece(0, A, A, B, true);
    if (mask & 2) piece(B, 64, A, B, true);
    piece(A, B, A, B, !(mask & 4));
    if (mask & 4) piece(A, B, B, 64, true, false); // no dark edge here: the wall below continues the line
    // side shading on vertical runs (the right side faces away from the light)
    if (mask & 5) { const y1 = (mask & 1) ? 0 : A, y2 = (mask & 4) ? 64 : B; c.fillStyle = lin(c, B - 5, 0, B, 0, ['rgba(0,0,0,0)', 'rgba(0,0,0,0.3)']); c.fillRect(B - 5, y1, 5, y2 - y1); c.fillStyle = 'rgba(255,240,220,0.14)'; c.fillRect(A, y1, 1.2, y2 - y1); }
  });
  return key;
}
function drawFence(c, mask) {
  // ground point (x, g) sits at texture y = g + 60; rails at two heights above it
  const post = (x, g) => { shadow(c, x + 3, g + 61, 6, 2.2, 0.4); c.fillStyle = lin(c, x - 3, 0, x + 3, 0, ['#7a5c3a', '#5a4028', '#3e2c1a']); c.fillRect(x - 3, g + 60 - 30, 6, 30); c.fillStyle = '#8e7050'; poly(c, [[x - 3, g + 30], [x, g + 27], [x + 3, g + 30]], '#8e7050'); };
  const railH = (x1, x2, g) => { for (const hgt of [24, 12]) { shadow(c, (x1 + x2) / 2 + 2, g + 61, (x2 - x1) / 2, 1.5, 0.2); woodPlank(c, x1, g + 60 - hgt, x2 - x1, 4, '#7a5a38'); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x1, g + 60 - hgt + 4, x2 - x1, 0.8); } };
  const railV = (g1, g2, x) => { for (const hgt of [24, 12]) woodPlank(c, x - 2, g1 + 60 - hgt, 4, g2 - g1, '#7a5a38', true); };
  if (mask & 1) railV(0, 32, 32);
  if (mask & 8) railH(0, 32, 32);
  if (mask & 2) railH(32, 64, 32);
  post(32, 32);
  if (mask & 4) railV(32, 64, 32);
}
// Doors sit in a wall line. dir 'h' = in a left-right wall, 'v' = in an up-down wall.
// style: 'wood' | 'reinforced' (hardwood + steel bands) | 'alloy' (metal gate)
const DOOR_WALL = { wood: 'wood', reinforced: 'hardwood', alloy: 'alloy' };
function doorPanel(c, x, y, w, h, style, vertical) {
  if (style === 'alloy') {
    c.fillStyle = lin(c, x, y, x + w, y + h, ['#aab4be', '#8a949e', '#6a747e']); c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(0,0,0,0.25)'; if (vertical) for (let xx = x + 6; xx < x + w; xx += 6) c.fillRect(xx, y, 0.8, h); else for (let yy = y + 6; yy < y + h; yy += 6) c.fillRect(x, yy, w, 0.8);
    c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(x, y, w, 0.8);
    return;
  }
  const cols = style === 'reinforced' ? ['#5a3c24', '#62442a', '#4e3420'] : ['#6a4a2c', '#74522f', '#5e4228'];
  if (vertical) for (let xx = x; xx < x + w; xx += 6.8) woodPlank(c, xx, y, Math.min(6.4, x + w - xx), h, pick(cols), true);
  else for (let yy = y; yy < y + h; yy += 6.8) woodPlank(c, x, yy, w, Math.min(6.4, y + h - yy), pick(cols));
}
function doorBand(c, x, y, w, style) {
  if (style === 'wood') { c.fillStyle = '#4a3420'; c.fillRect(x, y, w, 3); c.fillStyle = '#3a3e42'; c.fillRect(x + 1, y + 0.5, 6, 2); return; }
  if (style === 'reinforced') { c.fillStyle = lin(c, 0, y, 0, y + 3.4, ['#a0a6ac', '#5a6066', '#3a3e42']); c.fillRect(x, y, w, 3.4); for (let xx = x + 3; xx < x + w; xx += 7) ell(c, xx, y + 1.7, 0.8, 0.8, '#22262a'); return; }
  // alloy: yellow and black hazard strip
  c.save(); c.beginPath(); c.rect(x, y, w, 4); c.clip(); c.fillStyle = '#c8a030'; c.fillRect(x, y, w, 4); c.fillStyle = '#22262a';
  for (let xx = x - 4; xx < x + w; xx += 6) { c.beginPath(); c.moveTo(xx, y + 4); c.lineTo(xx + 3, y + 4); c.lineTo(xx + 7, y); c.lineTo(xx + 4, y); c.fill(); }
  c.restore();
}
export function doorTex(scene, dir, open, style = 'wood') {
  const key = `door_${style}_${dir}_${open ? 1 : 0}`;
  if (scene.textures.exists(key)) return key;
  const HT = 60, A = 21, B = 43, ws = DOOR_WALL[style] || 'wood';
  seed = 700 + style.length * 13 + (open ? 1 : 0);
  makeTex(scene, key, 64, 124, c => {
    const post = (x1, x2, g1, g2) => { wallCap(c, ws, x1, x2, g1, g2); wallFace(c, ws, x1, x2, g2, g2 + HT); };
    const leaf = (x1, x2, y1, y2) => {
      doorPanel(c, x1, y1, x2 - x1, y2 - y1, style, true);
      doorBand(c, x1, y1 + 8, x2 - x1, style); doorBand(c, x1, y2 - 12, x2 - x1, style);
      if (style === 'alloy') for (const y of [y1 + 20, y1 + 32]) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(x1 + 4, y, Math.max(0, x2 - x1 - 8), 1.4); }
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x1, y2 - 6, x2 - x1, 6);
    };
    const handle = (x, y) => { if (style === 'alloy') { c.fillStyle = lin(c, x - 1, 0, x + 2, 0, ['#d8dce0', '#6a7076']); c.fillRect(x - 1, y - 5, 2.4, 10); } else ell(c, x, y, 1.8, 1.8, style === 'reinforced' ? '#9aa0a6' : '#b8a060'); };
    if (dir === 'h') {
      post(0, 8, A, B); post(56, 64, A, B);
      if (style === 'alloy') { c.fillStyle = lin(c, 0, A, 0, A + 6, ['#9aa4ae', '#5e6670']); c.fillRect(0, A, 64, 6); } else woodPlank(c, 0, A, 64, 6, style === 'reinforced' ? '#54382a' : '#6a5034'); // lintel beam
      if (!open) { leaf(8, 56, B, B + HT); handle(49, B + 31); doorPanel(c, 8, A + 6, 48, B - A - 6, style, false); }
      else { c.fillStyle = '#1a140e'; c.fillRect(8, A + 6, 48, B + HT - A - 6); leaf(8, 14, A + 4, B + HT - 4); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(14, A + 6, 3, B + HT - A - 10); }
    } else {
      post(A, B, 0, 8); post(A, B, 56, 64);
      if (!open) { doorPanel(c, A, 8, B - A, 48, style, false); if (style !== 'wood') { doorBand(c, A, 18, B - A, style); doorBand(c, A, 42, B - A, style); }
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(A, 56, B - A, 2); }
      else { doorPanel(c, B, 8, 6, 40, style, true); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(B + 6, 8, 2, 40); }
    }
  });
  return key;
}
function drawWindowWall(c, w, h, style) {
  drawWall(c, w, h, style);
  const y = 66;
  // dark interior + broken glass shards
  c.fillStyle = '#121416'; c.fillRect(14, y, 36, 26);
  poly(c, [[14, y], [30, y], [20, y + 12], [14, y + 20]], 'rgba(120,140,150,0.35)');
  poly(c, [[50, y + 26], [42, y + 26], [50, y + 14]], 'rgba(120,140,150,0.25)');
  c.strokeStyle = 'rgba(200,220,228,0.5)'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(14, y); c.lineTo(30, y); c.lineTo(20, y + 12); c.stroke();
  woodPlank(c, 12, y - 2.5, 40, 3, '#5a4630'); woodPlank(c, 11, y + 25, 42, 3.5, '#6a5236');
  // boarded plank across
  c.save(); c.translate(32, y + 13); c.rotate(-0.18); shadow(c, 2, 4, 22, 2, 0.4); woodPlank(c, -23, -3, 46, 6, '#8a6a44'); ell(c, -19, 0, 0.7, 0.7, '#222'); ell(c, 19, 0, 0.7, 0.7, '#222'); c.restore();
}

// ---------- base buildings ----------
function tableTop(c, x, y, w, h, col) { for (let yy = y; yy < y + h - 0.5; yy += 6) woodPlank(c, x, yy, w, Math.min(5.6, y + h - yy), pick([col, shade(col, 8), shade(col, -8)])); c.fillStyle = 'rgba(255,240,220,0.14)'; c.fillRect(x, y, w, 0.8); }
function legs(c, xs, y, h, col = '#3e2c1c') { for (const x of xs) { c.fillStyle = lin(c, x, 0, x + 6, 0, [shade(col, 12), col, shade(col, -14)]); c.fillRect(x, y, 6, h); } }
function drawBuildingTex(c, key, w, h) {
  if (key === 'b_workbench') {
    shadow(c, w / 2 + 3, h - 6, w / 2 - 4, 8, 0.5);
    legs(c, [10, w - 16], 30, h - 36);
    tableTop(c, 4, 14, w - 8, 18, '#8a6a44');
    c.fillStyle = lin(c, 0, 32, 0, 40, ['#5a4028', '#3e2c1a']); c.fillRect(4, 32, w - 8, 8); // apron
    // vice, hand saw, hammer, scattered nails, sawdust
    c.fillStyle = lin(c, 0, 16, 0, 26, ['#7a8086', '#3e4246']); c.fillRect(w - 34, 16, 14, 9); c.fillStyle = '#2a2e32'; c.fillRect(w - 32, 25, 10, 6);
    c.save(); c.translate(30, 22); c.rotate(-0.12); c.fillStyle = lin(c, 0, -3, 0, 3, ['#c8ccd0', '#7a8086']); poly(c, [[0, -3], [24, -2], [24, 2], [0, 3]], c.fillStyle); c.fillStyle = '#6a3a1e'; rrect(c, -8, -4, 9, 8, 2); c.fill(); c.restore();
    c.save(); c.translate(70, 24); c.rotate(0.5); c.fillStyle = '#6a4a2c'; c.fillRect(-1.2, -8, 2.4, 14); c.fillStyle = '#4a4e52'; c.fillRect(-4, -10, 8, 3.5); c.restore();
    speckle(c, 8, 16, w - 16, 14, 30, ['#c8a878', '#b89868'], [0.4, 1]);
    speckle(c, 50, 18, 12, 8, 8, ['#8a8e92'], [0.6, 1.2]);
  } else if (key === 'b_workbench_v') {
    shadow(c, w / 2 + 3, h - 6, w / 2 - 6, 10, 0.5);
    for (const y of [40, h - 14]) legs(c, [12, w - 18], y, 14);
    c.fillStyle = lin(c, 0, h - 30, 0, h - 18, ['#5a4028', '#3e2c1a']); c.fillRect(8, h - 30, w - 16, 12);
    for (let x = 8; x < w - 8.5; x += 6.6) woodPlank(c, x, 14, 6.2, h - 44, pick(['#8a6a44', '#94724a', '#7e6040']), true);
    c.fillStyle = lin(c, 18, 0, 26, 0, ['#c8ccd0', '#7a8086']); c.fillRect(20, 24, 4, 20); c.fillStyle = '#6a3a1e'; rrect(c, 18.5, 42, 7, 10, 2); c.fill();
    c.fillStyle = lin(c, 0, 56, 0, 70, ['#7a8086', '#3e4246']); c.fillRect(32, 58, 14, 8);
    speckle(c, 10, 16, w - 20, h - 50, 40, ['#c8a878', '#b89868'], [0.4, 1]);
  } else if (key === 'b_campfire') {
    shadow(c, w / 2 + 2, h - 14, 24, 7, 0.4);
    // ash bed + stones
    ell(c, w / 2, h - 22, 15, 7, '#2a2420'); speckle(c, w / 2 - 12, h - 27, 24, 10, 40, ['#4a4440', '#6a625a', '#1a1614'], [0.5, 1.2]);
    for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2; const x = w / 2 + Math.cos(a) * 20, y = h - 22 + Math.sin(a) * 9; const col = pick(['#8a8882', '#7a7872', '#6a6862', '#96948c']);
      shadow(c, x + 1, y + 2.5, 5, 2.4, 0.35); c.fillStyle = lin(c, x - 5, y - 4, x + 5, y + 4, [shade(col, 20), col, shade(col, -30)]); c.beginPath(); c.ellipse(x, y, 5.6, 4.2, rr(-0.4, 0.4), 0, Math.PI * 2); c.fill(); }
    // charred logs
    c.save(); c.translate(w / 2, h - 23); for (const a of [0.45, -0.45, 1.6]) { c.save(); c.rotate(a); c.fillStyle = lin(c, 0, -3, 0, 3, ['#4a3624', '#2a1c12', '#140e08']); rrect(c, -14, -3, 28, 6, 2.5); c.fill(); c.fillStyle = '#d8703a'; c.fillRect(-3, -1, 4, 1.2); c.restore(); } c.restore();
    ell(c, w / 2, h - 23, 6, 3, '#7a2a10');
  } else if (key === 'b_furnace') {
    shadow(c, w / 2 + 3, h - 6, w / 2 - 4, 7, 0.5);
    // stacked stone body
    for (let y = 12, r = 0; y < h - 8; y += 8, r++) for (let x = 6 - (r % 2) * 6; x < w - 6; x += 12) { const col = pick(['#7a7872', '#6a6862', '#86847c', '#5e5c56']); const x1 = Math.max(6, x), x2 = Math.min(w - 6, x + 11.4); if (x2 <= x1) continue;
      c.fillStyle = lin(c, x1, y, x2, y + 7.6, [shade(col, 14), col, shade(col, -18)]); rrect(c, x1, y, x2 - x1, 7.6, 2); c.fill(); }
    c.fillStyle = lin(c, 0, 8, 0, 14, ['#9a9890', '#6a6862']); rrect(c, 4, 8, w - 8, 6, 2); c.fill();
    // firebox glow
    c.fillStyle = '#140c08'; rrect(c, w / 2 - 12, h - 34, 24, 20, 8); c.fill();
    const g = c.createRadialGradient(w / 2, h - 22, 1, w / 2, h - 22, 12); g.addColorStop(0, '#ffe08a'); g.addColorStop(0.4, '#f08a2a'); g.addColorStop(1, 'rgba(120,30,10,0.2)'); c.fillStyle = g; rrect(c, w / 2 - 10, h - 30, 20, 14, 6); c.fill();
    c.fillStyle = lin(c, w / 2 - 4, 0, w / 2 + 4, 0, ['#4a4a4a', '#1e1e1e']); c.fillRect(w / 2 - 4, 0, 8, 10); // chimney
    stains(c, 6, 10, w - 12, h - 20, 6, '#1a1410', [0.2, 0.4], [3, 7]);
  } else if (key === 'b_chest') {
    shadow(c, w / 2 + 3, h - 5, w / 2 - 4, 6, 0.5);
    for (let y = 10; y < 22; y += 4) woodPlank(c, 6, y, w - 12, 3.8, pick(['#8a6a40', '#7e6038'])); // lid top
    for (let y = 22; y < h - 7; y += 6) woodPlank(c, 6, y, w - 12, 5.6, pick(['#6a4c2c', '#5e4428']));
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(6, 22, w - 12, 1.2);
    c.fillStyle = lin(c, 0, 0, 0, h, ['#6a6e72', '#3a3e42']); c.fillRect(6, 21, w - 12, 2.5); c.fillRect(12, 10, 3.5, h - 17); c.fillRect(w - 15.5, 10, 3.5, h - 17);
    c.fillStyle = lin(c, 0, 22, 0, 30, ['#d8b860', '#8a6a2a']); rrect(c, w / 2 - 3, 21, 6, 8, 1.5); c.fill(); ell(c, w / 2, 26, 0.8, 1, '#2a2010');
  } else if (key.startsWith('b_garden')) {
    const stage = +key.slice(-1);
    shadow(c, w / 2 + 3, h - 2, w / 2 - 4, 6, 0.35);
    // raised bed frame
    for (const [x, y, ww, hh, v] of [[0, 6, w, 6, 0], [0, h - 6, w, 6, 0], [0, 6, 6, h - 6, 1], [w - 6, 6, 6, h - 6, 1]]) woodPlank(c, x, y, ww, hh, '#6a4c2e', v);
    c.fillStyle = '#2e2216'; c.fillRect(6, 12, w - 12, h - 18);
    for (let y = 18; y < h - 8; y += 14) { c.fillStyle = lin(c, 0, y - 3, 0, y + 4, ['#4a3828', '#2a1e14']); c.fillRect(8, y - 3, w - 16, 7); }
    speckle(c, 6, 12, w - 12, h - 18, 220, ['#241a10', '#4a3a2a', '#3a2c1e', '#5a4a36'], [0.4, 1.2]);
    if (stage >= 1) for (let y = 22; y < h - 8; y += 14) for (let x = 16; x < w - 10; x += 16) {
      if (stage === 1) { for (let k = 0; k < 4; k++) { c.strokeStyle = pick(['#6a8a3a', '#5a7a32']); c.lineWidth = 0.9; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + rr(-2, 2), y - 3, x + rr(-3, 3), y - rr(4, 6)); c.stroke(); } }
      else { shadow(c, x + 1, y + 1, 7, 3, 0.4); leafClump(c, x, y - 4, 6.5, '#3e5a2a'); for (let b = 0; b < 4; b++) { const bx = x + rr(-4, 4), by = y - rr(2, 8); ell(c, bx, by, 1.6, 1.6, '#8a1e30'); ell(c, bx - 0.5, by - 0.5, 0.5, 0.5, 'rgba(255,220,220,0.7)'); } }
    }
  } else if (key === 'b_floor') {
    c.fillStyle = '#2a1e12'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { woodPlank(c, 0.6, y + 0.6, w - 1.2, 14.8, pick(['#86643e', '#7c5c38', '#8e6c44', '#745434'])); ell(c, rr(6, 12), y + 8, 0.7, 0.7, '#2a1e14'); ell(c, w - rr(6, 12), y + 8, 0.7, 0.7, '#2a1e14'); }
    stains(c, 0, 0, w, h, 4, '#2a2018', [0.15, 0.3], [5, 12]);
  } else if (key === 'b_scaffold') {
    c.fillStyle = 'rgba(200,170,90,0.18)'; c.fillRect(4, 8, w - 8, h - 14);
    c.strokeStyle = '#8a6a44'; c.lineWidth = 3;
    c.strokeRect(4, 8, w - 8, h - 14);
    c.beginPath(); c.moveTo(4, 8); c.lineTo(w - 4, h - 6); c.moveTo(w - 4, 8); c.lineTo(4, h - 6); c.stroke();
    c.strokeStyle = 'rgba(255,240,200,0.3)'; c.lineWidth = 0.8; c.strokeRect(3, 7, w - 8, h - 14);
    c.fillStyle = '#c8a84a'; for (let x = 4; x < w - 8; x += 16) { c.fillRect(x, h - 10, 8, 4); }
  }
}

function drawSign(c, w, h) {
  shadow(c, w / 2 + 3, h - 5, 14, 4.5, 0.45);
  c.fillStyle = lin(c, w / 2 - 3, 0, w / 2 + 3, 0, ['#6a5034', '#3e2c1a']); c.fillRect(w / 2 - 3, 20, 6, h - 24);
  c.fillStyle = '#3a2a1a'; c.beginPath(); c.moveTo(4, 10); c.lineTo(w - 14, 10); c.lineTo(w - 2, 20); c.lineTo(w - 14, 30); c.lineTo(4, 30); c.closePath(); c.fill();
  c.save(); c.clip(); for (let y = 10; y < 30; y += 6.8) woodPlank(c, 4, y, w - 6, 6.4, pick(['#8a6a44', '#7e6040'])); c.restore();
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(4, 29, w - 18, 1.4);
  c.fillStyle = 'rgba(236,224,190,0.88)'; c.font = 'bold 9px sans-serif'; c.fillText('TRAVEL', 8, 24);
  ell(c, 8, 20, 0.8, 0.8, '#222'); ell(c, w - 18, 20, 0.8, 0.8, '#222');
}
function drawBag(c, w, h) {
  shadow(c, w / 2 + 2, h - 4, 15, 4.5, 0.5);
  c.fillStyle = lin(c, 6, 10, w - 6, h - 6, ['#7a6044', '#5a4430', '#3a2c1e']); rrect(c, 6, 10, w - 12, h - 16, 7); c.fill();
  c.fillStyle = lin(c, 0, 8, 0, 20, ['#8a7050', '#6a5038']); rrect(c, 8, 8, w - 16, 12, 5); c.fill();
  c.fillStyle = '#3a2a1a'; c.fillRect(w / 2 - 2, 8, 4, h - 14);
  c.fillStyle = lin(c, 0, 20, 0, 25, ['#d8b860', '#8a6a2a']); c.fillRect(w / 2 - 3, 20, 6, 4);
  stains(c, 6, 10, w - 12, h - 16, 4, '#2a2016', [0.2, 0.35], [2, 5]);
}

// ---------- item icons (used by the HTML menus) ----------
function gear(c, x, y, r, col) {
  c.fillStyle = col; c.beginPath();
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, rr2 = k % 2 ? r * 0.78 : r; c.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
  c.closePath(); c.fill(); ell(c, x, y, r * 0.38, r * 0.38, shade(col, -60)); ell(c, x - r * 0.3, y - r * 0.35, r * 0.15, r * 0.12, shade(col, 50));
}
function toolIcon(c, head, headCol) {
  c.save(); c.translate(23, 25); c.rotate(-0.94); c.fillStyle = lin(c, 0, -2.4, 0, 2.4, ['#a07a4e', '#6a4a2c', '#4a321c']); rrect(c, -19, -2.4, 38, 4.8, 2.2); c.fill();
  c.strokeStyle = 'rgba(40,26,14,0.5)'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(-17, -0.6); c.lineTo(17, -0.4); c.stroke(); c.fillStyle = '#5a4a3a'; for (const x of [-16, -12]) c.fillRect(x, -2.6, 1.6, 5.2); c.restore();
  c.fillStyle = lin(c, 26, 4, 44, 22, [shade(headCol, 40), headCol, shade(headCol, -50)]);
  if (head === 'axe') { c.beginPath(); c.moveTo(29, 9); c.lineTo(38, 4); c.quadraticCurveTo(46, 10, 43, 22); c.lineTo(34, 17); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(38.5, 4.5); c.quadraticCurveTo(46, 10, 43, 21); c.stroke(); }
  else { c.beginPath(); c.moveTo(16, 9); c.quadraticCurveTo(32, 1, 46, 15); c.lineTo(43, 17); c.quadraticCurveTo(32, 8, 19, 13); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(18, 9); c.quadraticCurveTo(32, 2, 45, 14); c.stroke(); }
}
function logs(c, cols, endCol, ringCol) {
  for (const [y, l] of [[29, 30], [17, 27]]) { c.fillStyle = lin(c, 0, y, 0, y + 11, cols); rrect(c, 7, y, l, 11, 5); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 0.5; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(9, y + 3 + k * 2.5); c.lineTo(5 + l, y + 3 + k * 2.5 + rr(-0.6, 0.6)); c.stroke(); }
    ell(c, 7 + l, y + 5.5, 5.5, 5.5, endCol); c.strokeStyle = ringCol; c.lineWidth = 0.5; for (const r of [1.5, 3, 4.4]) { c.beginPath(); c.arc(7 + l, y + 5.5, r, 0, Math.PI * 2); c.stroke(); } }
}
function ingot(c, cols) {
  for (const [dx, dy] of [[0, 8], [4, 0]]) { c.fillStyle = cols[1]; c.beginPath(); c.moveTo(6 + dx, 32 + dy - 8); c.lineTo(14 + dx, 20 + dy - 8); c.lineTo(42 + dx - 4, 20 + dy - 8); c.lineTo(36 + dx - 4, 32 + dy - 8); c.fill();
    c.fillStyle = cols[0]; c.beginPath(); c.moveTo(14 + dx, 20 + dy - 8); c.lineTo(18 + dx, 14 + dy - 8); c.lineTo(44 + dx - 4, 14 + dy - 8); c.lineTo(42 + dx - 4, 20 + dy - 8); c.fill();
    c.fillStyle = cols[2]; c.beginPath(); c.moveTo(38 + dx, 20 + dy - 8); c.lineTo(40 + dx, 14 + dy - 8); c.lineTo(38 + dx, 20 + dy - 8); c.lineTo(32 + dx, 32 + dy - 8); c.fill(); }
}
function jacket(c, col, line) {
  c.fillStyle = lin(c, 8, 10, 40, 42, [shade(col, 20), col, shade(col, -30)]); c.beginPath(); c.moveTo(14, 10); c.lineTo(34, 10); c.lineTo(44, 20); c.lineTo(38, 24); c.lineTo(36, 42); c.lineTo(12, 42); c.lineTo(10, 24); c.lineTo(4, 20); c.closePath(); c.fill();
  c.fillStyle = line; poly(c, [[18, 10], [24, 18], [30, 10]], line); c.fillRect(12, 38, 24, 4);
}
function pack(c, col, dark, acc) {
  c.fillStyle = lin(c, 10, 8, 38, 42, [shade(col, 18), col, shade(col, -28)]); rrect(c, 10, 10, 28, 32, 7); c.fill();
  c.fillStyle = dark; rrect(c, 13, 24, 22, 14, 3); c.fill(); c.fillStyle = shade(col, 10); rrect(c, 12, 8, 24, 10, 5); c.fill();
  c.fillStyle = acc; c.fillRect(22, 14, 4, 4); c.fillRect(17, 30, 14, 1.4);
}
const ICON = {
  wood(c) { for (const [y, l] of [[29, 30], [17, 27]]) { c.fillStyle = lin(c, 0, y, 0, y + 11, ['#8a6a46', '#6a4a2c', '#4a321c']); rrect(c, 7, y, l, 11, 5); c.fill(); c.strokeStyle = 'rgba(30,20,10,0.5)'; c.lineWidth = 0.5; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(9, y + 3 + k * 2.5); c.lineTo(5 + l, y + 3 + k * 2.5 + rr(-0.6, 0.6)); c.stroke(); } ell(c, 7 + l, y + 5.5, 5.5, 5.5, '#c8a070'); c.strokeStyle = '#9a7448'; c.lineWidth = 0.5; for (const r of [1.5, 3, 4.4]) { c.beginPath(); c.arc(7 + l, y + 5.5, r, 0, Math.PI * 2); c.stroke(); } } },
  stone(c) { for (const [x, y, rx, ry, col] of [[18, 30, 11, 9, '#7a7872'], [31, 26, 10, 9, '#8e8c86']]) { c.fillStyle = lin(c, x - rx, y - ry, x + rx, y + ry, [shade(col, 34), col, shade(col, -40)]); c.beginPath(); c.moveTo(x - rx, y + 2); c.lineTo(x - rx * 0.6, y - ry); c.lineTo(x + rx * 0.5, y - ry * 0.9); c.lineTo(x + rx, y); c.lineTo(x + rx * 0.6, y + ry); c.lineTo(x - rx * 0.5, y + ry * 0.9); c.closePath(); c.fill(); } speckle(c, 10, 18, 30, 20, 30, ['#5a5852', '#b0aca4'], [0.4, 1]); },
  fiber(c) { c.strokeStyle = '#7c9a4a'; c.lineWidth = 2.5; for (let k = 0; k < 7; k++) { c.beginPath(); c.moveTo(16 + k * 2.5, 40); c.quadraticCurveTo(14 + k * 3, 20, 10 + k * 5, 8); c.stroke(); } c.fillStyle = '#8a6a44'; c.fillRect(14, 28, 20, 4); },
  scrap(c) { c.fillStyle = '#7a5236'; c.beginPath(); c.moveTo(8, 30); c.lineTo(22, 12); c.lineTo(34, 18); c.lineTo(40, 36); c.lineTo(20, 40); c.fill(); c.fillStyle = '#9aa0a6'; c.fillRect(18, 22, 16, 5); speckle(c, 10, 14, 28, 24, 20, ['#a0622e', '#5a3a20']); },
  cloth(c) { c.fillStyle = '#9a8f78'; c.beginPath(); c.moveTo(8, 14); c.lineTo(38, 10); c.lineTo(40, 36); c.lineTo(10, 40); c.fill(); c.strokeStyle = '#6e6450'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(12, 20); c.lineTo(36, 18); c.moveTo(12, 30); c.lineTo(37, 28); c.stroke(); },
  parts(c) { c.fillStyle = '#1e3a3a'; rrect(c, 8, 10, 32, 28, 4); c.fill(); c.strokeStyle = '#44e0e0'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(12, 16); c.lineTo(22, 16); c.lineTo(26, 24); c.lineTo(36, 24); c.moveTo(12, 32); c.lineTo(30, 32); c.stroke(); c.fillStyle = '#2a2e30'; c.fillRect(18, 20, 8, 8); ell(c, 36, 32, 2, 2, '#44e0e0'); },
  rope(c) { for (let k = 0; k < 3; k++) { c.strokeStyle = lin(c, 8, 8, 40, 40, ['#d0ba8a', '#a08a5a', '#6a5a3a']); c.lineWidth = 4; c.beginPath(); c.ellipse(24, 24, 15 - k * 4, 12 - k * 3, 0, 0, Math.PI * 2); c.stroke(); c.strokeStyle = 'rgba(60,46,26,0.6)'; c.lineWidth = 0.6; c.setLineDash([1.5, 2]); c.stroke(); c.setLineDash([]); } },
  metal(c) { c.fillStyle = '#8890a0'; c.beginPath(); c.moveTo(6, 32); c.lineTo(14, 20); c.lineTo(42, 20); c.lineTo(36, 32); c.fill(); c.fillStyle = '#b8c0c8'; c.beginPath(); c.moveTo(14, 20); c.lineTo(18, 14); c.lineTo(44, 14); c.lineTo(42, 20); c.fill(); },
  plank(c) { for (const y of [14, 26]) { c.fillStyle = '#a07a4a'; c.fillRect(6, y, 36, 9); c.fillStyle = '#7a5a34'; c.fillRect(6, y + 7, 36, 2); } },
  berries(c) { c.fillStyle = '#4a6030'; c.fillRect(22, 12, 3, 10); for (const [x, y] of [[18, 26], [28, 24], [23, 32], [30, 33], [16, 35]]) { ell(c, x, y, 6, 6, '#8a2232'); ell(c, x - 2, y - 2, 1.6, 1.6, '#e07a8a'); } },
  mushroom(c) { c.fillStyle = '#d8ccb0'; c.fillRect(20, 24, 8, 16); c.fillStyle = '#9a6a4a'; c.beginPath(); c.ellipse(24, 24, 16, 11, 0, Math.PI, 0); c.fill(); ell(c, 19, 18, 3, 2, '#e8d8c0'); },
  grilled_mushroom(c) { c.strokeStyle = '#8a6a44'; c.lineWidth = 2; c.beginPath(); c.moveTo(6, 40); c.lineTo(42, 8); c.stroke(); for (const [x, y] of [[18, 30], [30, 19]]) { ell(c, x, y, 8, 6, '#6a3a1a'); ell(c, x - 2, y - 2, 3, 2, '#9a5a2a'); } },
  stew(c) { ell(c, 24, 28, 17, 10, '#3a3a3a'); ell(c, 24, 25, 15, 7, '#7a4a2a'); ell(c, 19, 24, 3, 2, '#a02a3a'); ell(c, 28, 26, 3, 2, '#c8a070'); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(18, 8, 2, 8); c.fillRect(26, 6, 2, 9); },
  canned_food(c) { c.fillStyle = '#8a9098'; rrect(c, 12, 10, 24, 30, 4); c.fill(); c.fillStyle = '#a03a2a'; c.fillRect(12, 18, 24, 14); c.fillStyle = '#e8d8a8'; c.fillRect(17, 22, 14, 6); ell(c, 24, 11, 12, 3, '#b8c0c8'); },
  bandage(c) { c.fillStyle = '#e8e0d0'; rrect(c, 8, 16, 32, 16, 6); c.fill(); c.fillStyle = '#c83a3a'; c.fillRect(21, 18, 6, 12); c.fillRect(18, 21, 12, 6); },
  berry_seeds(c) { for (let k = 0; k < 9; k++) ell(c, 14 + (k % 3) * 9 + rr(-2, 2), 16 + Math.floor(k / 3) * 9 + rr(-2, 2), 3, 2.2, '#5a3a2a'); },
  cogs(c) { gear(c, 24, 24, 15, '#c8a84a'); },
  iron_ore(c) { ell(c, 24, 28, 16, 12, '#6e6c66'); for (const [x, y] of [[18, 24], [28, 30], [30, 22], [20, 33]]) ell(c, x, y, 3, 2.5, '#c8783a'); },
  leather(c) { c.fillStyle = '#8a5a3a'; c.beginPath(); c.moveTo(10, 12); c.quadraticCurveTo(24, 6, 38, 12); c.lineTo(42, 34); c.quadraticCurveTo(24, 42, 8, 34); c.closePath(); c.fill(); c.strokeStyle = '#5a3a20'; c.setLineDash([2, 2]); c.strokeRect(14, 15, 22, 18); c.setLineDash([]); },
  herbs(c) { c.strokeStyle = '#4a6030'; c.lineWidth = 2; c.beginPath(); c.moveTo(24, 42); c.lineTo(24, 14); c.stroke(); for (const [x, y, a] of [[18, 20, -0.6], [30, 18, 0.6], [17, 30, -0.6], [31, 28, 0.6]]) { c.save(); c.translate(x, y); c.rotate(a); ell(c, 0, 0, 7, 3.5, '#6a9a5a'); c.restore(); } },
  water(c) { c.fillStyle = '#8a9aa8'; rrect(c, 14, 10, 20, 32, 5); c.fill(); c.fillStyle = '#5a8ab8'; c.fillRect(16, 20, 16, 20); c.fillStyle = '#4a3624'; c.fillRect(18, 6, 12, 6); },
  power_cell(c) { c.fillStyle = '#2a2e30'; rrect(c, 12, 10, 24, 32, 4); c.fill(); c.fillStyle = '#44e0e0'; c.fillRect(16, 16, 16, 20); c.fillStyle = '#5a6066'; c.fillRect(19, 6, 10, 5); c.fillStyle = '#e0ffff'; c.fillRect(22, 20, 4, 12); },
  arrow(c) { for (const o of [-5, 0, 5]) { c.save(); c.translate(24 + o, 24); c.rotate(-0.8); c.fillStyle = '#8a6a44'; c.fillRect(-18, -1, 32, 2); c.fillStyle = '#c0c8d0'; c.beginPath(); c.moveTo(20, 0); c.lineTo(13, -4); c.lineTo(13, 4); c.fill(); c.fillStyle = '#e8e0d0'; c.fillRect(-20, -3, 6, 2); c.fillRect(-20, 1, 6, 2); c.restore(); } },
  raw_meat(c) { ell(c, 24, 26, 15, 11, '#b04a4a'); ell(c, 20, 23, 6, 4, '#d07070'); c.fillStyle = '#e8e0d0'; c.fillRect(34, 24, 9, 4); ell(c, 44, 26, 3, 3, '#e8e0d0'); },
  grilled_meat(c) { ell(c, 24, 26, 15, 11, '#7a3a1a'); c.strokeStyle = '#3a1a0a'; c.lineWidth = 2; for (const x of [16, 24, 32]) { c.beginPath(); c.moveTo(x - 4, 18); c.lineTo(x + 4, 34); c.stroke(); } c.fillStyle = '#e8e0d0'; c.fillRect(34, 24, 9, 4); },
  meat_stew(c) { ell(c, 24, 28, 17, 10, '#3a3a3a'); ell(c, 24, 25, 15, 7, '#6a3a1a'); ell(c, 19, 24, 3, 2, '#9a4a2a'); ell(c, 28, 26, 3, 2, '#c8a070'); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(18, 8, 2, 8); c.fillRect(26, 6, 2, 9); },
  berry_jam(c) { c.fillStyle = '#c8c0b0'; rrect(c, 14, 14, 20, 26, 4); c.fill(); c.fillStyle = '#a02a4a'; c.fillRect(16, 20, 16, 18); c.fillStyle = '#c8a84a'; c.fillRect(13, 10, 22, 6); },
  herbal_tea(c) { c.fillStyle = '#d8d0c0'; rrect(c, 12, 16, 22, 22, 5); c.fill(); c.strokeStyle = '#d8d0c0'; c.lineWidth = 3; c.beginPath(); c.arc(35, 26, 5, -1.2, 1.2); c.stroke(); ell(c, 23, 18, 10, 3, '#7a9a4a'); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(19, 4, 2, 9); c.fillRect(26, 6, 2, 8); },
  crowbar(c) { c.strokeStyle = '#a03a2a'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(12, 40); c.lineTo(34, 10); c.quadraticCurveTo(38, 4, 42, 10); c.stroke(); },
  spear(c) { c.strokeStyle = '#7a5a3a'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(8, 42); c.lineTo(36, 14); c.stroke(); c.fillStyle = '#8c8a84'; c.beginPath(); c.moveTo(44, 4); c.lineTo(32, 12); c.lineTo(38, 18); c.closePath(); c.fill(); c.fillStyle = '#b09a6a'; c.fillRect(31, 15, 5, 5); },
  bow(c) { c.strokeStyle = '#7a5a3a'; c.lineWidth = 3.5; c.beginPath(); c.arc(14, 24, 20, -1.2, 1.2); c.stroke(); c.strokeStyle = '#e8e0d0'; c.lineWidth = 1; c.beginPath(); c.moveTo(21.2, 5.4); c.lineTo(21.2, 42.6); c.stroke(); },
  cloth_hood(c) { c.fillStyle = '#9a8f78'; c.beginPath(); c.moveTo(10, 40); c.quadraticCurveTo(8, 8, 24, 8); c.quadraticCurveTo(40, 8, 38, 40); c.closePath(); c.fill(); ell(c, 24, 28, 8, 10, '#3a3228'); },
  padded_jacket(c) { c.fillStyle = '#7a7058'; c.beginPath(); c.moveTo(14, 10); c.lineTo(34, 10); c.lineTo(44, 20); c.lineTo(38, 24); c.lineTo(36, 42); c.lineTo(12, 42); c.lineTo(10, 24); c.lineTo(4, 20); c.closePath(); c.fill(); c.strokeStyle = '#5a5240'; c.lineWidth = 1.5; for (const y of [20, 28, 36]) { c.beginPath(); c.moveTo(12, y); c.lineTo(36, y); c.stroke(); } },
  leather_boots(c) { c.fillStyle = '#6a4a2a'; for (const x of [8, 26]) { c.fillRect(x + 2, 10, 10, 22); rrect(c, x, 28, 16, 10, 3); c.fill(); } c.fillStyle = '#3a2818'; c.fillRect(8, 36, 16, 3); c.fillRect(26, 36, 16, 3); },
  scrap_helmet(c) { c.fillStyle = '#8a8a84'; c.beginPath(); c.ellipse(24, 28, 17, 15, 0, Math.PI, 0); c.fill(); c.fillRect(6, 27, 36, 5); c.fillStyle = '#6a6a64'; c.fillRect(22, 13, 4, 15); speckle(c, 10, 14, 28, 16, 20, ['#a0622e', '#5a5852']); },
  scrap_vest(c) { c.fillStyle = '#7a7a74'; rrect(c, 10, 10, 28, 32, 5); c.fill(); c.fillStyle = '#5a5a54'; c.fillRect(10, 22, 28, 3); c.fillRect(22, 10, 4, 32); c.fillStyle = '#6a4a2a'; c.fillRect(12, 6, 6, 8); c.fillRect(30, 6, 6, 8); speckle(c, 12, 12, 24, 28, 20, ['#a0622e', '#9a9890']); },
  tech_visor(c) { c.fillStyle = '#2a2e30'; rrect(c, 6, 16, 36, 16, 7); c.fill(); c.fillStyle = '#44e0e0'; rrect(c, 10, 19, 28, 9, 4); c.fill(); c.fillStyle = '#e0ffff'; c.fillRect(14, 21, 8, 2); },
  stone_axe: c => toolIcon(c, 'axe', '#8c8a84'),
  steel_axe: c => toolIcon(c, 'axe', '#7a8a9a'),
  steel_pick: c => toolIcon(c, 'pick', '#7a8a9a'),
  alloy_axe: c => { toolIcon(c, 'axe', '#c8d8e8'); c.fillStyle = '#c8a030'; c.fillRect(30, 10, 3, 3); },
  alloy_pick: c => { toolIcon(c, 'pick', '#c8d8e8'); c.fillStyle = '#c8a030'; c.fillRect(28, 7, 3, 3); },
  hardwood(c) { logs(c, ['#6a4a2e', '#4e3420', '#30200f'], '#a0784a', '#6a4a2a'); },
  ironwood(c) { logs(c, ['#4a3230', '#2e1e1c', '#160e0c'], '#7a4a3a', '#3a2220'); },
  bark(c) { for (const [x, y, a] of [[16, 22, -0.3], [28, 28, 0.25]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = lin(c, -12, -6, 12, 6, ['#6a5440', '#4a3828', '#2e2218']); c.beginPath(); c.moveTo(-13, -7); c.quadraticCurveTo(0, -10, 13, -6); c.lineTo(12, 7); c.quadraticCurveTo(0, 9, -12, 6); c.closePath(); c.fill(); c.strokeStyle = 'rgba(20,14,8,0.6)'; c.lineWidth = 0.8; for (let k = -9; k < 10; k += 4) { c.beginPath(); c.moveTo(k, -7); c.lineTo(k + rr(-1, 1), 7); c.stroke(); } c.restore(); } },
  coal(c) { for (const [x, y, r] of [[17, 30, 10], [31, 27, 9], [24, 18, 8]]) { c.fillStyle = lin(c, x - r, y - r, x + r, y + r, ['#5a5a60', '#2a2a2e', '#101012']); c.beginPath(); c.moveTo(x - r, y); c.lineTo(x - r * 0.4, y - r); c.lineTo(x + r * 0.7, y - r * 0.7); c.lineTo(x + r, y + r * 0.3); c.lineTo(x + r * 0.2, y + r); c.lineTo(x - r * 0.7, y + r * 0.7); c.closePath(); c.fill(); ell(c, x - r * 0.3, y - r * 0.4, 1, 0.8, 'rgba(230,230,240,0.7)'); } },
  resin(c) { c.fillStyle = lin(c, 14, 8, 34, 40, ['#f0c060', '#c8902a', '#7a4a10']); c.beginPath(); c.moveTo(24, 6); c.quadraticCurveTo(38, 26, 34, 34); c.quadraticCurveTo(28, 44, 18, 40); c.quadraticCurveTo(10, 34, 14, 24); c.quadraticCurveTo(18, 14, 24, 6); c.fill(); ell(c, 20, 24, 3, 5, 'rgba(255,250,220,0.6)'); },
  titanium_ore(c) { ell(c, 24, 28, 16, 12, '#6a707a'); for (const [x, y] of [[17, 24], [28, 31], [31, 22], [20, 33], [24, 20]]) { ell(c, x, y, 3.4, 2.4, '#c8d4e0'); ell(c, x - 1, y - 0.8, 1.2, 0.8, '#ffffff'); } },
  synth_fiber(c) { for (let k = 0; k < 6; k++) { c.strokeStyle = pick(['#4a6a7a', '#5a7a8a', '#c8a030', '#3a5a6a']); c.lineWidth = 2; c.beginPath(); c.moveTo(8, 14 + k * 4); c.bezierCurveTo(18, 6 + k * 5, 30, 30 - k * 2, 40, 16 + k * 4); c.stroke(); } },
  beam(c) { for (const y of [12, 24]) { c.fillStyle = lin(c, 0, y, 0, y + 11, ['#7a5a38', '#5a4028', '#3e2c1a']); c.fillRect(4, y, 40, 11); c.fillStyle = '#a07a4a'; c.fillRect(40, y, 4, 11); c.strokeStyle = 'rgba(20,12,6,0.45)'; c.lineWidth = 0.5; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(5, y + 2.5 + k * 3); c.lineTo(39, y + 2.5 + k * 3 + rr(-0.6, 0.6)); c.stroke(); } } },
  steel(c) { ingot(c, ['#a8b4c0', '#7a8a9a', '#4a5866']); },
  alloy(c) { c.fillStyle = lin(c, 6, 10, 42, 38, ['#e0e8f0', '#a8b8c8', '#6a7a8a']); rrect(c, 6, 12, 36, 24, 3); c.fill(); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(6, 23.5, 36, 1); for (const [x, y] of [[10, 16], [38, 16], [10, 32], [38, 32]]) ell(c, x, y, 1.2, 1.2, '#4a5866'); c.fillStyle = '#c8a030'; c.fillRect(20, 15, 8, 2); },
  tanned_leather(c) { c.fillStyle = lin(c, 8, 8, 40, 40, ['#a06a3a', '#7a4a28', '#5a3418']); c.beginPath(); c.moveTo(10, 12); c.quadraticCurveTo(24, 6, 38, 12); c.lineTo(42, 34); c.quadraticCurveTo(24, 42, 8, 34); c.closePath(); c.fill(); c.strokeStyle = '#e0c89a'; c.lineWidth = 0.8; c.setLineDash([2, 1.6]); c.strokeRect(14, 15, 22, 18); c.setLineDash([]); ell(c, 18, 18, 4, 2, 'rgba(255,230,190,0.25)'); },
  laminate(c) { for (let k = 0; k < 5; k++) { c.fillStyle = k % 2 ? '#4a3226' : '#6a4a34'; c.fillRect(6, 14 + k * 4, 36, 4); } c.fillStyle = 'rgba(200,144,42,0.5)'; for (let k = 1; k < 5; k++) c.fillRect(6, 14 + k * 4 - 0.4, 36, 0.8); c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(6, 14, 36, 1); },
  weave(c) { c.fillStyle = '#2e3c30'; c.beginPath(); c.moveTo(8, 12); c.lineTo(40, 10); c.lineTo(42, 36); c.lineTo(10, 38); c.closePath(); c.fill(); c.save(); c.clip(); for (let x = 4; x < 46; x += 3) { c.fillStyle = 'rgba(120,150,120,0.35)'; c.fillRect(x, 0, 1.2, 48); } for (let y = 4; y < 46; y += 3) { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, y, 48, 1.2); } c.restore(); },
  bolt(c) { for (const o of [-5, 0, 5]) { c.save(); c.translate(24 + o, 24); c.rotate(-0.8); c.fillStyle = '#5a6066'; c.fillRect(-14, -1.2, 26, 2.4); c.fillStyle = '#c0c8d0'; c.beginPath(); c.moveTo(18, 0); c.lineTo(11, -3.4); c.lineTo(11, 3.4); c.fill(); c.fillStyle = '#3a3e42'; c.fillRect(-16, -3, 5, 2); c.fillRect(-16, 1, 5, 2); c.restore(); } },
  crossbow(c) { c.save(); c.translate(24, 24); c.rotate(-0.6); c.fillStyle = lin(c, 0, -3, 0, 3, ['#7a5a38', '#4a3420']); rrect(c, -20, -3, 36, 6, 2); c.fill(); c.strokeStyle = '#7a8a9a'; c.lineWidth = 3; c.beginPath(); c.arc(30, 0, 18, Math.PI * 0.72, Math.PI * 1.28); c.stroke(); c.strokeStyle = '#e8e0d0'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(15.5, -10.5); c.lineTo(6, 0); c.lineTo(15.5, 10.5); c.stroke(); c.fillStyle = '#3a3e42'; c.fillRect(-8, 3, 4, 6); c.restore(); },
  steel_cleaver(c) { c.save(); c.translate(24, 24); c.rotate(-0.8); c.fillStyle = '#3a2a1a'; rrect(c, -20, -2.6, 14, 5.2, 2); c.fill(); c.fillStyle = lin(c, 0, -10, 0, 4, ['#c0c8d0', '#7a8a9a', '#4a5866']); c.beginPath(); c.moveTo(-7, -4); c.lineTo(18, -10); c.lineTo(20, 2); c.lineTo(-7, 3); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(-6, 1.8, 26, 0.8); ell(c, 14, -5, 1.4, 1.4, '#22262a'); c.restore(); },
  alloy_sabre(c) { c.save(); c.translate(24, 24); c.rotate(-0.8); c.fillStyle = '#22262a'; rrect(c, -21, -2.2, 10, 4.4, 2); c.fill(); c.fillStyle = '#c8a030'; c.fillRect(-12, -5, 2.4, 10); c.fillStyle = lin(c, 0, -3, 0, 3, ['#f0f4f8', '#a8b8c8', '#6a7a8a']); c.beginPath(); c.moveTo(-10, -2.4); c.quadraticCurveTo(10, -4, 23, -6); c.quadraticCurveTo(14, 0, -10, 2.4); c.closePath(); c.fill(); c.restore(); },
  leather_cap(c) { c.fillStyle = lin(c, 8, 10, 40, 34, ['#a06a3a', '#7a4a28', '#4a2a14']); c.beginPath(); c.ellipse(24, 30, 16, 16, 0, Math.PI, 0); c.fill(); c.fillRect(6, 29, 36, 4); c.strokeStyle = '#e0c89a'; c.lineWidth = 0.7; c.setLineDash([1.6, 1.4]); c.beginPath(); c.moveTo(24, 14); c.lineTo(24, 29); c.stroke(); c.setLineDash([]); },
  leather_jacket(c) { jacket(c, '#7a4a28', '#4a2a14'); c.fillStyle = '#c8b48a'; c.fillRect(23, 12, 1.4, 28); },
  tanned_boots(c) { c.fillStyle = '#5a3a20'; for (const x of [8, 26]) { c.fillRect(x + 2, 8, 10, 24); rrect(c, x, 28, 16, 10, 3); c.fill(); c.fillStyle = '#c8b48a'; for (let y = 12; y < 28; y += 4) c.fillRect(x + 4, y, 6, 0.8); c.fillStyle = '#5a3a20'; } c.fillStyle = '#2a1a0e'; c.fillRect(8, 36, 16, 3); c.fillRect(26, 36, 16, 3); },
  plated_vest(c) { c.fillStyle = '#5a3a20'; rrect(c, 10, 10, 28, 32, 5); c.fill(); for (let k = 0; k < 3; k++) { c.fillStyle = lin(c, 0, 14 + k * 9, 0, 22 + k * 9, ['#b0bac4', '#6a7a8a']); rrect(c, 12, 13 + k * 9, 24, 8, 2); c.fill(); for (const x of [14, 34]) ell(c, x, 17 + k * 9, 0.9, 0.9, '#22262a'); } c.fillStyle = '#4a2a14'; c.fillRect(12, 6, 6, 8); c.fillRect(30, 6, 6, 8); },
  tactical_helmet(c) { c.fillStyle = lin(c, 8, 10, 40, 34, ['#6a7a6a', '#4a5a4a', '#2e3a2e']); c.beginPath(); c.ellipse(24, 30, 18, 17, 0, Math.PI, 0); c.fill(); c.fillRect(5, 28, 38, 4); c.fillStyle = '#22262a'; c.fillRect(30, 20, 10, 5); c.fillStyle = '#44e0e0'; c.fillRect(38, 21, 2, 3); c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(12, 16, 12, 2); },
  tactical_vest(c) { c.fillStyle = lin(c, 10, 10, 38, 42, ['#4a5a4a', '#3a4a3a', '#26302a']); rrect(c, 10, 10, 28, 32, 5); c.fill(); c.fillStyle = '#2e3a2e'; for (const [x, y] of [[12, 24], [25, 24], [12, 33], [25, 33]]) { rrect(c, x, y, 11, 7, 1.5); c.fill(); } c.fillStyle = '#22262a'; for (const [x, y] of [[12, 24], [25, 24], [12, 33], [25, 33]]) c.fillRect(x, y, 11, 1.4); c.fillStyle = '#3a4a3a'; c.fillRect(12, 6, 6, 8); c.fillRect(30, 6, 6, 8); },
  tactical_boots(c) { c.fillStyle = '#2a3a2a'; for (const x of [8, 26]) { c.fillRect(x + 2, 8, 10, 24); rrect(c, x, 28, 16, 10, 3); c.fill(); } c.fillStyle = '#111'; c.fillRect(8, 35, 16, 4); c.fillRect(26, 35, 16, 4); c.fillStyle = '#5a6066'; c.fillRect(10, 18, 10, 2); c.fillRect(28, 18, 10, 2); },
  leather_pack(c) { pack(c, '#7a4a28', '#4a2a14', '#c8b48a'); },
  tactical_pack(c) { pack(c, '#3a4a3a', '#22302a', '#c8a030'); },

  stone_pick: c => toolIcon(c, 'pick', '#8c8a84'),
  metal_axe: c => toolIcon(c, 'axe', '#c0c8d0'),
  metal_pick: c => toolIcon(c, 'pick', '#c0c8d0'),
  club(c) { c.save(); c.translate(24, 24); c.rotate(-0.8); c.fillStyle = lin(c, 0, -6, 0, 6, ['#9a7448', '#6a4a2c', '#3e2a18']); c.beginPath(); c.moveTo(-20, -2.6); c.lineTo(2, -4); c.quadraticCurveTo(22, -7, 22, 0); c.quadraticCurveTo(22, 7, 2, 4); c.lineTo(-20, 2.6); c.closePath(); c.fill(); c.fillStyle = '#4a3020'; for (const x of [-18, -14]) c.fillRect(x, -3, 1.6, 6); ell(c, 12, -2, 1.2, 0.8, '#3a2414'); c.restore(); },
  spiked_club(c) { ICON.club(c); c.fillStyle = '#c0c8d0'; for (const [x, y] of [[30, 12], [36, 16], [28, 20], [38, 8]]) c.fillRect(x, y, 3, 3); },
  machete(c) { c.save(); c.translate(24, 24); c.rotate(-0.8); c.fillStyle = '#3a2a1a'; rrect(c, -20, -3, 12, 6, 2); c.fill(); c.fillStyle = '#c0c8d0'; c.beginPath(); c.moveTo(-8, -4); c.lineTo(20, -6); c.quadraticCurveTo(24, 0, 18, 4); c.lineTo(-8, 3); c.fill(); c.restore(); },
  shock_baton(c) { c.save(); c.translate(24, 24); c.rotate(-0.8); c.fillStyle = '#2a2e30'; rrect(c, -20, -4, 40, 8, 3); c.fill(); c.fillStyle = '#44e0e0'; c.fillRect(8, -3, 12, 6); c.restore(); c.strokeStyle = '#a0ffff'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(36, 6); c.lineTo(40, 12); c.lineTo(36, 14); c.lineTo(42, 20); c.stroke(); },
};

const iconCache = {};
export function itemIcon(id, color) {
  if (iconCache[id]) return iconCache[id];
  const cv = document.createElement('canvas'); cv.width = 96; cv.height = 96;
  const c = cv.getContext('2d'); c.scale(2, 2); seed = 99 + id.length;
  if (ICON[id]) { c.save(); c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 3; c.shadowOffsetX = 1.5; c.shadowOffsetY = 2; ICON[id](c); c.restore(); finish(c, 0.07, 0.16, 11); }
  else { ell(c, 24, 24, 16, 16, color || '#888'); c.fillStyle = '#111'; c.font = 'bold 16px sans-serif'; c.textAlign = 'center'; c.fillText(id[0].toUpperCase(), 24, 30); }
  return (iconCache[id] = cv.toDataURL());
}
export function textureIcon(scene, key) {
  if (iconCache['tex:' + key]) return iconCache['tex:' + key];
  const src = scene.textures.get(key).getSourceImage();
  const cv = document.createElement('canvas'); cv.width = 96; cv.height = 96;
  const c = cv.getContext('2d'); const s = Math.min(96 / src.width, 96 / src.height);
  c.drawImage(src, (96 - src.width * s) / 2, (96 - src.height * s) / 2, src.width * s, src.height * s);
  return (iconCache['tex:' + key] = cv.toDataURL());
}


// ---------- generate everything ----------
export const CHARS = {
  player: { skin: '#c4977a', top: '#5a5640', pants: '#39424f', boots: '#3a2c20', pack: '#5e5438', hair: '#4a3222', cap: '#4a4a40', beard: '#4a3424' },
  zombie: { zombie: 1, skin: '#8a9478', top: '#4a5664', pants: '#3a3430', boots: '#2a2420', hair: '#2a2620', eyes: '#4a3a18' },
  zombie2: { zombie: 1, skin: '#94a07e', top: '#7a3a30', pants: '#2e3a4a', boots: '#1e1a18', hair: '#5a4a32', eyes: '#3a1a10' },
  zombie4: { zombie: 1, skin: '#7e8a70', top: '#3a4048', vest: '#5e666e', pants: '#2a2e30', boots: '#1a1a1a', cap: '#4e565e', eyes: '#5a2a10', bulk: 1.1 },
  zombie3: { zombie: 1, skin: '#76866a', top: '#5a5040', vest: '#3a3c36', pants: '#2e2e2e', boots: '#1e1a18', cap: '#33332f', eyes: '#5a2a10', bulk: 1.16 },
};
export function generateTextures(scene) {
  seed = 4242;
  makeTex(scene, 'tiles', TILE * 16, TILE, c => { for (let i = 0; i < 16; i++) { c.save(); c.translate(i * TILE, 0); c.beginPath(); c.rect(0, 0, TILE, TILE); c.clip(); seed = 4242 + i * 101; drawTile(c, i); c.restore(); } }, { finish: false });
  { const c = scene.textures.get('tiles').getContext(); const amt = [0.14, 0.14, 0.14, 0.14, 0.14, 0.14, 0.2, 0.12, 0.12, 0.12, 0.12, 0.12, 0.1, 0.1, 0.16, 0.2];
    for (let i = 0; i < 16; i++) tileNoise(c, i * TILE * R, i, amt[i]); scene.textures.get('tiles').refresh(); }

  for (const [k, o] of Object.entries(CHARS)) for (let f = 0; f < 3; f++) { seed = 77 + k.length; makeTex(scene, k + f, CHAR_W, CHAR_H, c => drawPerson(c, f, o), { seed: 5 + k.length }); }
  for (const [k, o] of Object.entries(CHARS)) for (const d of ['b', 's']) for (let f = 0; f < 3; f++) { seed = 77 + k.length; makeTex(scene, k + d + f, CHAR_W, CHAR_H, c => drawPersonDir(c, f, o, d), { seed: 5 + k.length }); }

  seed = 1300;
  makeTex(scene, 'tree_oak', 96, 120, (c, w, h) => drawOak(c, w, h, 0), { scale: 1.45 });
  makeTex(scene, 'tree_oak2', 96, 120, (c, w, h) => drawOak(c, w, h, 1), { scale: 1.45 });
  makeTex(scene, 'tree_pine', 80, 130, drawPine, { scale: 1.5 });
  makeTex(scene, 'tree_dead', 70, 100, drawDeadTree, { scale: 1.4 });
  makeTex(scene, 'rock', 76, 52, (c, w, h) => drawRock(c, w, h, 0), { grain: 0.14 });
  makeTex(scene, 'rock2', 76, 52, (c, w, h) => drawRock(c, w, h, 1), { grain: 0.14 });
  makeTex(scene, 'bush', 52, 42, (c, w, h) => drawBush(c, w, h, true));
  makeTex(scene, 'shrub', 46, 36, (c, w, h) => drawBush(c, w, h, false));
  makeTex(scene, 'mushrooms', 40, 30, drawMushrooms);
  makeTex(scene, 'crate', 60, 54, drawCrate);
  makeTex(scene, 'barrel', 42, 54, drawBarrel, { grain: 0.12 });
  makeTex(scene, 'car_blue', 200, 96, (c, w, h) => drawCar(c, w, h, '#4a5e6e'));
  makeTex(scene, 'car_red', 200, 96, (c, w, h) => drawCar(c, w, h, '#7a3a32'));
  makeTex(scene, 'car_white', 200, 96, (c, w, h) => drawCar(c, w, h, '#a8a498'));
  makeTex(scene, 'drone', 130, 90, drawDrone);
  makeTex(scene, 'holo_post', 60, 96, drawHoloPost, { light: 0.05 });
  for (const s of Object.keys(WALL_STYLES)) {
    makeTex(scene, 'wall_' + s, 64, 112, (c, w, h) => drawWall(c, w, h, s));
    makeTex(scene, 'wallb_' + s, 64, 112, (c, w, h) => drawBrokenWall(c, w, h, s));
    makeTex(scene, 'wallw_' + s, 64, 112, (c, w, h) => drawWindowWall(c, w, h, s));
    makeTex(scene, 'wallv_' + s, 64, 112, (c, w, h) => drawVWall(c, w, h, s));
  }
  makeTex(scene, 'b_workbench', 128, 64, (c, w, h) => drawBuildingTex(c, 'b_workbench', w, h));
  makeTex(scene, 'b_workbench_v', 64, 140, (c, w, h) => drawBuildingTex(c, 'b_workbench_v', w, h));
  makeTex(scene, 'b_campfire', 64, 64, (c, w, h) => drawBuildingTex(c, 'b_campfire', w, h));
  makeTex(scene, 'b_furnace', 64, 84, (c, w, h) => drawBuildingTex(c, 'b_furnace', w, h));
  makeTex(scene, 'b_chest', 60, 52, (c, w, h) => drawBuildingTex(c, 'b_chest', w, h));
  for (let s = 0; s < 3; s++) makeTex(scene, 'b_garden' + s, 128, 128, (c, w, h) => drawBuildingTex(c, 'b_garden' + s, w, h));
  makeTex(scene, 'b_floor', 64, 64, (c, w, h) => drawBuildingTex(c, 'b_floor', w, h));
  makeTex(scene, 'b_scaffold', 64, 64, (c, w, h) => drawBuildingTex(c, 'b_scaffold', w, h), { finish: false });
  makeTex(scene, 'sign', 60, 70, drawSign);
  makeTex(scene, 'ore', 76, 52, (c, w, h) => { drawRock(c, w, h, 1); for (let k = 0; k < 10; k++) { const x = rr(16, w - 16), y = rr(16, h - 18); c.strokeStyle = pick(['#b0683a', '#c8783a', '#8a4a2a']); c.lineWidth = rr(1, 2); c.beginPath(); c.moveTo(x, y); c.lineTo(x + rr(-5, 5), y + rr(-3, 3)); c.stroke(); ell(c, x, y, rr(1.2, 2.4), rr(1, 1.8), pick(['#c8783a', '#d8904a'])); } stains(c, 12, 14, w - 24, h - 28, 6, '#a0501e', [0.25, 0.45], [2, 5]); }, { grain: 0.14 });
  makeTex(scene, 'tree_bigoak', 132, 150, drawBigOak, { scale: 1.3 });
  makeTex(scene, 'tree_ironwood', 96, 150, drawIronwood, { grain: 0.1, scale: 1.3 });
  makeTex(scene, 'coal', 76, 52, (c, w, h) => { drawRock(c, w, h, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(30,30,32,0.25)'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(20,20,22,0.25)'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 5; k++) { const x = rr(14, w - 24), y = rr(18, h - 20); c.fillStyle = '#141416'; poly(c, [[x, y], [x + rr(8, 16), y - rr(1, 3)], [x + rr(10, 18), y + rr(2, 4)], [x + 2, y + rr(3, 5)]], '#141416'); for (let g = 0; g < 3; g++) ell(c, x + rr(2, 12), y + rr(0, 3), 0.5, 0.5, 'rgba(220,220,230,0.8)'); } }, { grain: 0.14 });
  makeTex(scene, 'rock_ti', 76, 52, (c, w, h) => { drawRock(c, w, h, 1); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(80,110,150,0.32)'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 16; k++) { const x = rr(14, w - 16), y = rr(14, h - 18); c.strokeStyle = pick(['#c8d4e0', '#9aa8b8', '#e0e8f0']); c.lineWidth = rr(0.8, 1.6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + rr(-6, 6), y + rr(-3, 3)); c.stroke(); ell(c, x, y, rr(1, 2), rr(0.8, 1.5), pick(['#dde6ee', '#b0bccc'])); } }, { grain: 0.14 });
  makeTex(scene, 'rail', 64, 48, c => { // one tile of track: gravel bed, sleepers, two rusty rails (tiles seamlessly left-right)
    c.fillStyle = 'rgba(70,64,56,0.75)'; c.fillRect(0, 6, 64, 36); speckle(c, 0, 6, 64, 36, 260, ['#5a5650', '#7a766c', '#4a463e', '#8a857a', '#3e3a34'], [0.6, 1.6]);
    c.fillStyle = 'rgba(40,36,30,0)'; for (let x = 4; x < 64; x += 16) { woodPlank(c, x, 4, 9, 40, pick(['#4a3a2a', '#54402e', '#3e3024']), true); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x + 9, 5, 1.5, 39); }
    for (const y of [13, 31]) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, y + 3, 64, 1.5); c.fillStyle = lin(c, 0, y, 0, y + 3.5, ['#a89a8a', '#6a4a34', '#3e2a1e']); c.fillRect(0, y, 64, 3.5); c.fillStyle = 'rgba(220,210,200,0.35)'; c.fillRect(0, y, 64, 0.7); }
    stains(c, 0, 6, 64, 36, 4, '#3e5228', [0.25, 0.5], [2, 5]); });
  makeTex(scene, 'container', 200, 110, (c, w, h) => drawContainer(c, w, h, '#7a3a2a'));
  makeTex(scene, 'container2', 200, 110, (c, w, h) => drawContainer(c, w, h, '#2e5a5e'));
  makeTex(scene, 'container3', 200, 110, (c, w, h) => drawContainer(c, w, h, '#4a5a7a'));
  for (let f = 0; f < 3; f++) { seed = 909; makeTex(scene, 'boar' + f, 64, 48, c => drawBoar(c, f), { seed: 9 }); }
  makeTex(scene, 'proj_arrow', 40, 8, c => { c.fillStyle = lin(c, 0, 3, 0, 5, ['#a08058', '#6a4a2c']); c.fillRect(4, 3, 30, 2); c.fillStyle = lin(c, 32, 0, 40, 8, ['#d8dce0', '#7a8086']); c.beginPath(); c.moveTo(40, 4); c.lineTo(32, 0.5); c.lineTo(32, 7.5); c.fill(); c.fillStyle = '#d8d0c0'; c.fillRect(0, 1, 6, 2); c.fillRect(0, 5, 6, 2); }, { finish: false });
  const B = (key, w, h, fn) => makeTex(scene, key, w, h, fn);
  B('b_sawmill', 128, 72, (c, w, h) => { shadow(c, w / 2 + 3, h - 6, w / 2 - 4, 8, 0.5); legs(c, [10, w - 16], 34, h - 40); tableTop(c, 4, 20, w - 8, 18, '#8a6a44'); c.fillStyle = lin(c, 0, 38, 0, 46, ['#5a4028', '#3e2c1a']); c.fillRect(4, 38, w - 8, 8);
    // log being cut
    c.fillStyle = lin(c, 0, 22, 0, 32, ['#9a7448', '#6a4a2c']); rrect(c, 10, 23, w / 2 - 22, 9, 3); c.fill(); ell(c, 10, 27.5, 3, 4.5, '#c8a070'); ell(c, 10, 27.5, 1.4, 2, '#9a7448');
    // circular blade with teeth + guard
    const bx = w / 2, by = 24; c.fillStyle = lin(c, bx - 16, by - 16, bx + 16, by + 16, ['#e0e4e8', '#9aa0a6', '#5a6066']); c.beginPath(); for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2, r = k % 2 ? 14.5 : 16.5; c.lineTo(bx + Math.cos(a) * r, by + Math.sin(a) * r); } c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 0.5; c.beginPath(); c.arc(bx, by, 10, Math.PI * 1.1, Math.PI * 1.6); c.stroke(); ell(c, bx, by, 3.5, 3.5, '#3a3e42'); ell(c, bx, by, 1.2, 1.2, '#8a9096');
    c.fillStyle = lin(c, 0, 4, 0, 12, ['#c89a2a', '#8a6a1a']); c.beginPath(); c.arc(bx, by, 18, Math.PI * 1.05, Math.PI * 1.95); c.lineTo(bx, by); c.fill(); c.fillStyle = '#1e1e1e'; for (let k = 0; k < 4; k++) c.fillRect(bx - 12 + k * 7, by - 15 + Math.abs(k - 1.5) * 2, 3, 2);
    for (let k = 0; k < 4; k++) woodPlank(c, w - 50 + k * 2, 22 + k * 3, 36, 3, pick(['#a07a4a', '#946e42'])); speckle(c, bx - 20, 30, 40, 10, 60, ['#d8b880', '#c8a870'], [0.4, 1]); });
  B('b_tailor', 128, 64, (c, w, h) => { shadow(c, w / 2 + 3, h - 6, w / 2 - 4, 8, 0.5); legs(c, [10, w - 16], 30, h - 36); tableTop(c, 4, 14, w - 8, 18, '#8a6a44'); c.fillStyle = lin(c, 0, 32, 0, 40, ['#5a4028', '#3e2c1a']); c.fillRect(4, 32, w - 8, 8);
    // folded cloth, a red roll, scissors, sewing machine
    for (let k = 0; k < 3; k++) { c.fillStyle = lin(c, 0, 13 + k * 3, 0, 17 + k * 3, [pick(['#a89c80', '#8a8070', '#7a8a8a']), '#6a6050']); rrect(c, 12 + k, 13 + k * 3.4, 32, 4, 1.5); c.fill(); }
    c.fillStyle = lin(c, 0, 16, 0, 26, ['#9a3a2a', '#5a1e14']); rrect(c, 52, 17, 24, 8, 4); c.fill(); ell(c, 52, 21, 2, 4, '#7a2a1e');
    c.fillStyle = lin(c, 0, 14, 0, 28, ['#3a3e42', '#1a1e20']); rrect(c, 86, 12, 24, 14, 3); c.fill(); c.fillRect(104, 10, 5, 16); c.fillStyle = '#c8a84a'; c.fillRect(88, 15, 12, 1.4); ell(c, 89, 24, 2, 2, '#8a9096');
    c.strokeStyle = '#9aa0a6'; c.lineWidth = 1; c.beginPath(); c.moveTo(60, 29); c.lineTo(74, 27); c.moveTo(60, 27); c.lineTo(74, 29.5); c.stroke(); });
  B('b_anvil', 64, 64, (c, w, h) => { shadow(c, w / 2 + 3, h - 6, 22, 7, 0.5);
    c.fillStyle = lin(c, 18, 0, 46, 0, ['#7a5a3a', '#5a4028', '#3a2a1a']); rrect(c, 18, 34, 28, h - 40, 3); c.fill(); for (let k = 0; k < 3; k++) { c.strokeStyle = 'rgba(30,20,10,0.5)'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(20 + k * 9, 36); c.lineTo(21 + k * 9, h - 8); c.stroke(); }
    c.fillStyle = lin(c, 0, 18, 0, 36, ['#6a7076', '#3a3e42', '#22262a']); c.beginPath(); c.moveTo(4, 20); c.quadraticCurveTo(10, 19, 14, 22); c.lineTo(52, 22); c.lineTo(58, 19); c.lineTo(58, 26); c.lineTo(48, 30); c.lineTo(44, 36); c.lineTo(20, 36); c.lineTo(16, 30); c.quadraticCurveTo(8, 28, 4, 20); c.fill();
    c.fillStyle = lin(c, 0, 16, 0, 22, ['#a8b0b6', '#6a7076']); c.beginPath(); c.moveTo(6, 19); c.quadraticCurveTo(12, 16, 16, 17); c.lineTo(56, 17); c.lineTo(58, 19); c.lineTo(14, 22); c.closePath(); c.fill();
    c.save(); c.translate(44, 13); c.rotate(-0.4); c.fillStyle = '#6a4a2c'; c.fillRect(-1.2, -2, 2.4, 14); c.fillStyle = lin(c, 0, -4, 0, 1, ['#8a9096', '#3a3e42']); c.fillRect(-4, -4, 8, 4); c.restore(); });
  B('b_workbench2', 128, 64, (c, w, h) => { drawBuildingTex(c, 'b_workbench', w, h);
    // steel top plate, bench grinder, drill press and a stack of alloy plates
    c.fillStyle = lin(c, 0, 14, 0, 20, ['#a8b0b8', '#6a7278']); c.fillRect(6, 14, 46, 5); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(6, 14, 46, 0.8);
    c.fillStyle = lin(c, 0, 2, 0, 20, ['#4a6a7a', '#2a3a44']); rrect(c, 84, 6, 12, 14, 2); c.fill(); c.fillStyle = '#3a3e42'; c.fillRect(88, 0, 4, 8); c.fillRect(78, 2, 22, 3);
    ell(c, 72, 16, 6, 6, '#5a6066'); ell(c, 72, 16, 4, 4, '#8a9096'); ell(c, 72, 16, 1.2, 1.2, '#2a2e32');
    for (let k = 0; k < 3; k++) { c.fillStyle = lin(c, 0, 20 - k * 2, 0, 23 - k * 2, ['#d0d8e0', '#8a949e']); c.fillRect(104 - k, 20 - k * 2.2, 16, 2.2); } });
  B('b_blast_furnace', 64, 110, (c, w, h) => { shadow(c, w / 2 + 4, h - 6, w / 2 - 2, 8, 0.55);
    // brick tower with steel bands, tapering up, tall chimney, big glowing mouth
    for (let y = 30, r = 0; y < h - 8; y += 7, r++) { const ins = Math.max(0, (60 - y) * 0.12); for (let x = 4 + ins - (r % 2) * 6; x < w - 4 - ins; x += 12) { const col = pick(['#7a4a3a', '#86503c', '#6e3e30', '#5e362a']); const x1 = Math.max(4 + ins, x), x2 = Math.min(w - 4 - ins, x + 11.4); if (x2 <= x1) continue;
      c.fillStyle = lin(c, x1, y, x2, y + 6.6, [shade(col, 12), col, shade(col, -16)]); rrect(c, x1, y, x2 - x1, 6.6, 1.5); c.fill(); } }
    for (const y of [40, 66, h - 20]) { c.fillStyle = lin(c, 0, y, 0, y + 3.5, ['#9aa0a6', '#4a4e52']); c.fillRect(3, y, w - 6, 3.5); for (let x = 7; x < w - 4; x += 9) ell(c, x, y + 1.7, 0.8, 0.8, '#22262a'); }
    c.fillStyle = lin(c, w / 2 - 7, 0, w / 2 + 7, 0, ['#5a5a5a', '#2a2a2a', '#1a1a1a']); c.fillRect(w / 2 - 7, 0, 14, 32); c.fillStyle = '#111'; ell(c, w / 2, 1.5, 7, 2, '#111');
    c.fillStyle = '#140c08'; rrect(c, w / 2 - 13, h - 42, 26, 24, 9); c.fill();
    const g = c.createRadialGradient(w / 2, h - 28, 1, w / 2, h - 28, 14); g.addColorStop(0, '#fff2b0'); g.addColorStop(0.35, '#ffa040'); g.addColorStop(1, 'rgba(140,30,10,0.2)'); c.fillStyle = g; rrect(c, w / 2 - 11, h - 38, 22, 18, 7); c.fill();
    c.fillStyle = lin(c, 0, 70, 0, 78, ['#6a7076', '#3a3e42']); c.fillRect(w - 6, 70, 6, 8); // bellows pipe
    stains(c, 6, 30, w - 12, h - 40, 8, '#1a1410', [0.2, 0.4], [3, 8]); });
  B('b_kiln', 72, 80, (c, w, h) => { shadow(c, w / 2 + 4, h - 7, w / 2 - 4, 8, 0.5);
    // beehive brick dome, small arched door, log pile beside it
    c.save(); c.beginPath(); c.ellipse(w / 2 - 4, h - 12, 26, 44, 0, Math.PI, 0); c.closePath(); c.clip();
    for (let y = h - 60, r = 0; y < h - 10; y += 6, r++) for (let x = 0 - (r % 2) * 5; x < w; x += 10) { const col = pick(['#8a5a44', '#7a4a3a', '#946452', '#6a4232']); c.fillStyle = lin(c, x, y, x + 9.5, y + 5.6, [shade(col, 14), col, shade(col, -16)]); c.fillRect(x + 0.4, y + 0.4, 9.2, 5.4); }
    c.fillStyle = lin(c, 0, 0, w, 0, ['rgba(255,240,220,0.12)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.35)']); c.fillRect(0, 0, w, h); c.restore();
    c.fillStyle = '#1a1210'; c.beginPath(); c.moveTo(w / 2 - 13, h - 12); c.lineTo(w / 2 - 13, h - 24); c.quadraticCurveTo(w / 2 - 4, h - 36, w / 2 + 5, h - 24); c.lineTo(w / 2 + 5, h - 12); c.fill();
    const g = c.createRadialGradient(w / 2 - 4, h - 16, 1, w / 2 - 4, h - 16, 9); g.addColorStop(0, '#f8a040'); g.addColorStop(1, 'rgba(120,30,10,0)'); c.fillStyle = g; c.fillRect(w / 2 - 13, h - 30, 18, 18);
    c.fillStyle = '#3a3e42'; c.fillRect(w / 2 - 8, h - 58, 8, 6); stains(c, w / 2 - 14, h - 56, 22, 20, 5, '#1a1410', [0.3, 0.5], [3, 7]);
    for (let k = 0; k < 3; k++) for (let j = 0; j < 3 - k; j++) { const x = w - 14 + j * 0 , y = h - 12 - k * 5.4; ell(c, x - j * 5.6 + k * 2.8, y, 2.8, 2.8, '#c8a070'); ell(c, x - j * 5.6 + k * 2.8, y, 1.2, 1.2, '#8a6a44'); } });
  const loom = (c, w, h, adv) => { shadow(c, w / 2 + 3, h - 6, w / 2 - 4, 8, 0.5);
    const fr = adv ? '#54382a' : '#7a5a38';
    for (const x of [10, w - 16]) { c.fillStyle = lin(c, x, 0, x + 6, 0, [shade(fr, 14), fr, shade(fr, -20)]); c.fillRect(x, 6, 6, h - 12); }
    for (const y of [10, h - 22]) { c.fillStyle = lin(c, 0, y, 0, y + 7, adv ? ['#a8b0b8', '#5a6066'] : ['#9a7448', '#5a4028']); rrect(c, 8, y, w - 16, 7, 3); c.fill(); }
    // warp threads and the woven part
    for (let x = 18; x < w - 18; x += 2.2) { c.strokeStyle = adv ? 'rgba(120,150,130,0.75)' : 'rgba(220,210,180,0.75)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, 17); c.lineTo(x, h - 22); c.stroke(); }
    const wc = adv ? ['#3a4a3a', '#46584a', '#2e3c30'] : ['#a89c80', '#9a8e74', '#b4a88c'];
    for (let y = h - 40; y < h - 22; y += 1.6) { c.fillStyle = pick(wc); c.fillRect(18, y, w - 36, 1.4); }
    c.fillStyle = lin(c, 0, h - 44, 0, h - 40, ['#6a4a2c', '#3e2c1a']); c.fillRect(14, h - 43, w - 28, 3); // beater bar
    // shuttle and spool
    c.fillStyle = adv ? '#8a949e' : '#8a6a44'; rrect(c, w / 2 - 8, h - 47, 16, 3.5, 1.5); c.fill();
    ell(c, w - 10, h - 8, 4, 4, adv ? '#3a4a3a' : '#b4a88c'); };
  B('b_loom', 128, 72, (c, w, h) => loom(c, w, h, false));
  B('b_loom2', 128, 72, (c, w, h) => loom(c, w, h, true));
  B('b_tanning_rack', 128, 72, (c, w, h) => { shadow(c, w / 2 + 3, h - 6, w / 2 - 4, 8, 0.5);
    // frame with a stretched hide, lashings, a tub with bark and water
    for (const x of [10, 74]) { c.fillStyle = lin(c, x, 0, x + 5, 0, ['#8a6a44', '#5a4028']); c.fillRect(x, 6, 5, h - 14); }
    woodPlank(c, 8, 6, 72, 5, '#7a5a38'); woodPlank(c, 8, h - 24, 72, 5, '#7a5a38');
    c.fillStyle = lin(c, 18, 12, 70, h - 26, ['#b07a4a', '#8a5a34', '#6a4226']); c.beginPath(); c.moveTo(20, 14); c.quadraticCurveTo(44, 10, 68, 14); c.quadraticCurveTo(72, 30, 68, h - 28); c.quadraticCurveTo(44, h - 24, 20, h - 28); c.quadraticCurveTo(16, 30, 20, 14); c.fill();
    stains(c, 22, 16, 44, h - 46, 6, '#5a3418', [0.15, 0.3], [3, 7]);
    c.strokeStyle = '#c8b48a'; c.lineWidth = 0.7; for (let k = 0; k < 6; k++) { const y = 16 + k * 6; c.beginPath(); c.moveTo(15, y); c.lineTo(21, y + 1); c.moveTo(74, y); c.lineTo(67, y + 1); c.stroke(); }
    // tub
    c.fillStyle = lin(c, 88, 0, 120, 0, ['#7a5a38', '#5a4028', '#3e2c1a']); c.beginPath(); c.moveTo(88, h - 34); c.lineTo(120, h - 34); c.lineTo(117, h - 8); c.lineTo(91, h - 8); c.fill();
    c.fillStyle = '#3a3e42'; c.fillRect(88, h - 28, 32, 2); c.fillRect(90, h - 16, 28, 2);
    ell(c, 104, h - 34, 16, 4, '#4a3420'); ell(c, 104, h - 34, 14, 3, '#4a3a22'); for (let k = 0; k < 5; k++) ell(c, rr(94, 114), h - 34 + rr(-1.5, 1.5), 2.4, 1, '#6a5038'); });
  B('b_big_chest', 64, 58, (c, w, h) => { shadow(c, w / 2 + 3, h - 5, w / 2 - 4, 6, 0.5);
    for (let y = 10; y < 24; y += 4.6) woodPlank(c, 5, y, w - 10, 4.4, pick(['#6a4a2e', '#5e4228']));
    for (let y = 24; y < h - 7; y += 6) woodPlank(c, 5, y, w - 10, 5.6, pick(['#4e3420', '#54382a']));
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(5, 24, w - 10, 1.2);
    c.fillStyle = lin(c, 0, 0, 0, h, ['#a0a6ac', '#4a4e52']); c.fillRect(5, 22.5, w - 10, 3); for (const x of [10, w - 15]) c.fillRect(x, 10, 5, h - 17);
    for (const x of [12.5, w - 12.5]) for (const y of [14, 30, h - 12]) ell(c, x, y, 0.9, 0.9, '#22262a');
    c.fillStyle = lin(c, 0, 22, 0, 32, ['#d8dce0', '#7a8086']); rrect(c, w / 2 - 4, 22, 8, 9, 1.5); c.fill(); ell(c, w / 2, 27, 1, 1.4, '#22262a'); });
  B('b_vault', 64, 72, (c, w, h) => { shadow(c, w / 2 + 4, h - 5, w / 2 - 4, 7, 0.55);
    c.fillStyle = lin(c, 6, 0, w - 6, 0, ['#9aa4ae', '#7a848e', '#4e565e']); rrect(c, 6, 10, w - 12, h - 16, 4); c.fill();
    c.fillStyle = lin(c, 0, 6, 0, 14, ['#c0c8d0', '#8a949e']); rrect(c, 6, 6, w - 12, 8, 3); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(10, 18, w - 20, 1); c.fillRect(10, h - 12, w - 20, 1); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 0.8; c.strokeRect(11, 19, w - 22, h - 32);
    ell(c, w / 2, h / 2 + 4, 11, 11, '#5e666e'); ell(c, w / 2, h / 2 + 4, 9, 9, '#8a949e');
    c.strokeStyle = '#3a3e42'; c.lineWidth = 2; for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.3; c.beginPath(); c.moveTo(w / 2, h / 2 + 4); c.lineTo(w / 2 + Math.cos(a) * 12, h / 2 + 4 + Math.sin(a) * 12); c.stroke(); ell(c, w / 2 + Math.cos(a) * 12, h / 2 + 4 + Math.sin(a) * 12, 1.8, 1.8, '#3a3e42'); }
    ell(c, w / 2, h / 2 + 4, 3, 3, '#c8a030');
    for (const [x, y] of [[10, 22], [w - 10, 22], [10, h - 14], [w - 10, h - 14]]) ell(c, x, y, 1, 1, '#3a3e42');
    streaks(c, 8, 14, w - 16, h - 22, 4, '#3a2a1a', 0.2); });
  B('b_rain_collector', 64, 84, (c, w, h) => { shadow(c, w / 2 + 3, h - 6, 20, 6, 0.5);
    c.fillStyle = lin(c, 14, 0, 50, 0, ['#2e3e4e', '#4a5e72', '#2a3846', '#1a2430']); rrect(c, 14, 34, 36, h - 40, 4); c.fill();
    for (const y of [46, h - 20]) { c.fillStyle = lin(c, 14, 0, 50, 0, ['#1e2a36', '#5a6e82', '#1e2a36']); c.fillRect(13, y, 38, 2.6); }
    streaks(c, 16, 36, 32, h - 44, 6, '#1a1e22', 0.3); stains(c, 14, h - 18, 36, 10, 4, '#3e5228', [0.3, 0.5], [2, 5]);
    c.fillStyle = '#3a2a1a'; c.fillRect(5, 10, 3, 26); c.fillRect(56, 10, 3, 26);
    c.fillStyle = lin(c, 0, 12, 0, 34, ['#a89c80', '#7a7058', '#5a5040']); c.beginPath(); c.moveTo(3, 12); c.quadraticCurveTo(32, 18, 61, 12); c.lineTo(42, 34); c.lineTo(22, 34); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(12, 16); c.lineTo(28, 32); c.moveTo(52, 16); c.lineTo(36, 32); c.stroke();
    ell(c, 32, 28, 8, 2.4, 'rgba(90,130,170,0.85)'); ell(c, 30, 27.5, 3, 0.7, 'rgba(220,235,245,0.6)'); });
  B('b_bed', 64, 140, (c, w, h) => { shadow(c, w / 2 + 3, h - 6, 26, 9, 0.5);
    c.fillStyle = lin(c, 6, 0, w - 6, 0, ['#6a4a2c', '#4a3420']); c.fillRect(6, 10, w - 12, h - 20);
    c.fillStyle = lin(c, 0, 18, 0, h - 14, ['#c8bfae', '#a89e8c']); rrect(c, 9, 18, w - 18, h - 34, 3); c.fill(); // mattress
    c.fillStyle = lin(c, 10, 0, w - 10, 0, ['#5a6a5a', '#4a5848', '#3a4638']); c.beginPath(); c.moveTo(9, 52); c.quadraticCurveTo(w / 2, 48, w - 9, 54); c.lineTo(w - 9, h - 16); c.lineTo(9, h - 16); c.closePath(); c.fill(); // wool blanket
    c.fillStyle = 'rgba(0,0,0,0.18)'; for (const y of [70, 96]) { c.beginPath(); c.moveTo(10, y); c.quadraticCurveTo(w / 2, y + 4, w - 10, y - 1); c.lineTo(w - 10, y + 1.5); c.quadraticCurveTo(w / 2, y + 6, 10, y + 2); c.fill(); }
    c.fillStyle = 'rgba(200,180,140,0.5)'; c.fillRect(9, 52, w - 18, 2); // folded edge
    c.fillStyle = lin(c, 0, 22, 0, 44, ['#ece6d8', '#c8c0b0']); rrect(c, 13, 22, w - 26, 22, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(w / 2 - 0.5, 24, 1, 18);
    woodPlank(c, 4, 4, w - 8, 10, '#5e4228'); woodPlank(c, 4, h - 18, w - 8, 8, '#5e4228'); });
  B('b_bed_v', 140, 64, (c, w, h) => { shadow(c, w / 2 + 3, h - 6, w / 2 - 6, 9, 0.5);
    c.fillStyle = lin(c, 0, 10, 0, h - 8, ['#6a4a2c', '#4a3420']); c.fillRect(10, 10, w - 20, h - 18);
    c.fillStyle = lin(c, 0, 12, 0, h - 14, ['#c8bfae', '#a89e8c']); rrect(c, 20, 12, w - 36, h - 26, 3); c.fill();
    c.fillStyle = lin(c, 0, 12, 0, h - 14, ['#5a6a5a', '#3a4638']); c.beginPath(); c.moveTo(54, 12); c.quadraticCurveTo(50, h / 2, 56, h - 14); c.lineTo(w - 16, h - 14); c.lineTo(w - 16, 12); c.closePath(); c.fill();
    c.fillStyle = lin(c, 0, 14, 0, h - 16, ['#ece6d8', '#c8c0b0']); rrect(c, 24, 15, 24, h - 31, 7); c.fill();
    woodPlank(c, 4, 4, 10, h - 10, '#5e4228', true); woodPlank(c, w - 16, 8, 8, h - 14, '#5e4228', true); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(10, h - 12, w - 20, 4); });
  B('b_rug', 128, 128, (c, w, h) => { c.fillStyle = lin(c, 0, 0, w, h, ['#7a3a2a', '#6a2e22', '#5a261c']); rrect(c, 6, 6, w - 12, h - 12, 3); c.fill();
    c.strokeStyle = 'rgba(200,170,100,0.55)'; c.lineWidth = 2; c.strokeRect(14, 14, w - 28, h - 28); c.strokeStyle = 'rgba(40,30,40,0.5)'; c.lineWidth = 3; c.strokeRect(20, 20, w - 40, h - 40);
    c.fillStyle = 'rgba(60,70,90,0.6)'; c.beginPath(); c.moveTo(w / 2, 32); c.lineTo(w - 32, h / 2); c.lineTo(w / 2, h - 32); c.lineTo(32, h / 2); c.fill();
    c.fillStyle = 'rgba(200,170,100,0.45)'; c.beginPath(); c.moveTo(w / 2, 46); c.lineTo(w - 46, h / 2); c.lineTo(w / 2, h - 46); c.lineTo(46, h / 2); c.fill();
    for (let x = 8; x < w - 8; x += 3) { c.fillStyle = 'rgba(200,180,140,0.6)'; c.fillRect(x, 2, 1, 4); c.fillRect(x, h - 6, 1, 4); }
    speckle(c, 6, 6, w - 12, h - 12, 600, ['rgba(0,0,0,0.12)', 'rgba(255,230,200,0.08)'], [0.4, 1]); stains(c, 6, 6, w - 12, h - 12, 6, '#2a1a10', [0.15, 0.3], [6, 14]); });
  B('b_table', 128, 64, (c, w, h) => { shadow(c, w / 2 + 3, h - 6, w / 2 - 6, 8, 0.5); legs(c, [12, w - 18], 28, h - 34, '#4a3420'); tableTop(c, 6, 10, w - 12, 22, '#9a7a50'); c.fillStyle = lin(c, 0, 32, 0, 38, ['#6a5034', '#4a3420']); c.fillRect(6, 32, w - 12, 6);
    ell(c, 30, 18, 6, 3, '#d8d0c0'); ell(c, 30, 17.5, 4, 1.8, '#8a6a4a'); c.fillStyle = lin(c, 0, 14, 0, 24, ['#6a7a8a', '#3a4654']); rrect(c, 80, 13, 7, 11, 2); c.fill(); ell(c, 83.5, 13, 3.5, 1.2, '#9aaabb'); stains(c, 10, 12, w - 20, 18, 3, '#3a2a1a', [0.15, 0.3], [3, 6]); });
  B('b_chair', 64, 64, (c, w, h) => { shadow(c, w / 2 + 3, h - 6, 15, 5, 0.5); legs(c, [17, 41], 36, h - 40, '#4a3420'); woodPlank(c, 16, 28, 32, 10, '#8a6a44'); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(16, 37, 32, 2);
    for (const x of [17, 41]) { c.fillStyle = lin(c, x, 0, x + 6, 0, ['#7a5a38', '#4a3420']); c.fillRect(x, 6, 6, 30); } for (const y of [8, 16]) woodPlank(c, 17, y, 30, 5, '#7e5e3a'); });
  // ---- turned versions (footprint 1x2) of the 2x1 furniture and stations: seen end-on, the long side runs away from the camera
  const benchV = (c, w, h, top = '#8a6a44', leg = '#3e2c1c') => { shadow(c, w / 2 + 3, h - 6, w / 2 - 6, 10, 0.5);
    for (const y of [40, h - 14]) legs(c, [12, w - 18], y, 14, leg);
    c.fillStyle = lin(c, 0, h - 30, 0, h - 18, ['#5a4028', '#3e2c1a']); c.fillRect(8, h - 30, w - 16, 12);
    for (let x = 8; x < w - 8.5; x += 6.6) woodPlank(c, x, 14, 6.2, h - 44, pick([top, shade(top, 8), shade(top, -8)]), true);
    c.fillStyle = 'rgba(255,240,220,0.14)'; c.fillRect(8, 14, w - 16, 0.8); };
  B('b_table_v', 64, 140, (c, w, h) => { benchV(c, w, h, '#9a7a50', '#4a3420');
    ell(c, 30, 40, 6, 3, '#d8d0c0'); ell(c, 30, 39.5, 4, 1.8, '#8a6a4a'); c.fillStyle = lin(c, 0, 76, 0, 88, ['#6a7a8a', '#3a4654']); rrect(c, 34, 76, 7, 11, 2); c.fill(); ell(c, 37.5, 76, 3.5, 1.2, '#9aaabb'); stains(c, 12, 18, w - 24, h - 54, 3, '#3a2a1a', [0.15, 0.3], [3, 6]); });
  B('b_workbench2_v', 64, 140, (c, w, h) => { drawBuildingTex(c, 'b_workbench_v', w, h);
    c.fillStyle = lin(c, 0, 0, w, 0, ['#a8b0b8', '#6a7278']); c.fillRect(10, 16, w - 20, 30); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(10, 16, w - 20, 0.8);
    ell(c, 32, 80, 6, 6, '#5a6066'); ell(c, 32, 80, 4, 4, '#8a9096'); ell(c, 32, 80, 1.2, 1.2, '#2a2e32');
    c.fillStyle = lin(c, 0, 60, 0, 76, ['#4a6a7a', '#2a3a44']); rrect(c, 38, 58, 12, 14, 2); c.fill(); c.fillStyle = '#3a3e42'; c.fillRect(42, 52, 4, 8);
    for (let k = 0; k < 3; k++) { c.fillStyle = lin(c, 0, 92 - k * 2, 0, 95 - k * 2, ['#d0d8e0', '#8a949e']); c.fillRect(14 - k, 92 - k * 2.2, 18, 2.2); } });
  B('b_sawmill_v', 64, 150, (c, w, h) => { benchV(c, w, h);
    // log running along the bench, blade seen edge-on with its guard
    c.fillStyle = lin(c, 14, 0, 28, 0, ['#9a7448', '#6a4a2c']); rrect(c, 14, 70, 12, h - 108, 4); c.fill(); ell(c, 20, h - 38, 6, 3, '#c8a070'); ell(c, 20, h - 38, 2.6, 1.4, '#9a7448');
    c.fillStyle = lin(c, 0, 30, 0, 72, ['#e0e4e8', '#9aa0a6', '#5a6066']); rrect(c, 30, 30, 4, 40, 2); c.fill(); c.fillStyle = '#1e1e1e'; for (let y = 32; y < 68; y += 3) c.fillRect(29, y, 1, 1.4);
    c.fillStyle = lin(c, 0, 22, 0, 46, ['#c89a2a', '#8a6a1a']); rrect(c, 28, 22, 8, 26, 3); c.fill();
    for (let k = 0; k < 4; k++) woodPlank(c, 40 + k * 2, 66 + k * 2, 4, 40, pick(['#a07a4a', '#946e42']), true); speckle(c, 12, 30, 40, 50, 60, ['#d8b880', '#c8a870'], [0.4, 1]); });
  B('b_tailor_v', 64, 140, (c, w, h) => { benchV(c, w, h);
    for (let k = 0; k < 3; k++) { c.fillStyle = lin(c, 0, 0, w, 0, [pick(['#a89c80', '#8a8070', '#7a8a8a']), '#6a6050']); rrect(c, 12 + k * 3.4, 74 + k, 6, 26, 1.5); c.fill(); }
    c.fillStyle = lin(c, 34, 0, 46, 0, ['#9a3a2a', '#5a1e14']); rrect(c, 36, 66, 9, 24, 4); c.fill(); ell(c, 40.5, 90, 4.5, 2, '#7a2a1e');
    c.fillStyle = lin(c, 0, 16, 0, 44, ['#3a3e42', '#1a1e20']); rrect(c, 18, 18, 26, 24, 3); c.fill(); c.fillRect(20, 14, 22, 6); c.fillStyle = '#c8a84a'; c.fillRect(22, 30, 12, 1.4); ell(c, 40, 36, 2, 2, '#8a9096');
    c.strokeStyle = '#9aa0a6'; c.lineWidth = 1; c.beginPath(); c.moveTo(20, 50); c.lineTo(30, 62); c.moveTo(30, 50); c.lineTo(21, 62); c.stroke(); });
  const loomV = (c, w, h, adv) => { shadow(c, w / 2 + 3, h - 6, w / 2 - 6, 10, 0.5);
    const fr = adv ? '#54382a' : '#7a5a38';
    // two side frames (posts at the back and front), the cloth seen as a narrow band between them
    for (const x of [12, w - 18]) { c.fillStyle = lin(c, x, 0, x + 6, 0, [shade(fr, 14), fr, shade(fr, -20)]); c.fillRect(x, 10, 6, h - 22); }
    for (const y of [10, h - 18]) { c.fillStyle = lin(c, 0, y, 0, y + 8, adv ? ['#a8b0b8', '#5a6066'] : ['#9a7448', '#5a4028']); rrect(c, 8, y, w - 16, 8, 3); c.fill(); }
    for (const y of [28, h - 46]) { c.fillStyle = lin(c, 0, y, 0, y + 5, ['#6a4a2c', '#3e2c1a']); c.fillRect(10, y, w - 20, 5); }
    for (let x = 22; x < w - 22; x += 2.2) { c.strokeStyle = adv ? 'rgba(120,150,130,0.75)' : 'rgba(220,210,180,0.75)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, 18); c.lineTo(x, h - 18); c.stroke(); }
    const wc = adv ? ['#3a4a3a', '#46584a', '#2e3c30'] : ['#a89c80', '#9a8e74', '#b4a88c'];
    for (let y = h - 60; y < h - 18; y += 1.6) { c.fillStyle = pick(wc); c.fillRect(22, y, w - 44, 1.4); }
    c.fillStyle = adv ? '#8a949e' : '#8a6a44'; rrect(c, w / 2 - 2, h - 66, 4, 14, 1.5); c.fill();
    ell(c, w - 10, h - 8, 4, 4, adv ? '#3a4a3a' : '#b4a88c'); };
  B('b_loom_v', 64, 140, (c, w, h) => loomV(c, w, h, false));
  B('b_loom2_v', 64, 140, (c, w, h) => loomV(c, w, h, true));
  B('b_tanning_rack_v', 64, 140, (c, w, h) => { shadow(c, w / 2 + 3, h - 6, w / 2 - 6, 10, 0.5);
    // frame and hide seen from the side, the tub in front
    for (const y of [8, 70]) { c.fillStyle = lin(c, 0, 0, w, 0, ['#8a6a44', '#5a4028']); c.fillRect(14, y, 5, 14); c.fillRect(w - 19, y, 5, 14); }
    for (const x of [14, w - 19]) woodPlank(c, x, 8, 5, 72, '#7a5a38', true);
    c.fillStyle = lin(c, 0, 12, 0, 76, ['#b07a4a', '#8a5a34', '#6a4226']); c.beginPath(); c.moveTo(20, 14); c.quadraticCurveTo(32, 11, 44, 14); c.lineTo(44, 76); c.quadraticCurveTo(32, 79, 20, 76); c.closePath(); c.fill();
    stains(c, 22, 16, 20, 56, 5, '#5a3418', [0.15, 0.3], [3, 6]);
    c.strokeStyle = '#c8b48a'; c.lineWidth = 0.7; for (let k = 0; k < 8; k++) { const y = 18 + k * 7; c.beginPath(); c.moveTo(18, y); c.lineTo(21, y + 1); c.moveTo(46, y); c.lineTo(43, y + 1); c.stroke(); }
    c.fillStyle = lin(c, 16, 0, 48, 0, ['#7a5a38', '#5a4028', '#3e2c1a']); c.beginPath(); c.moveTo(16, h - 40); c.lineTo(48, h - 40); c.lineTo(45, h - 12); c.lineTo(19, h - 12); c.fill();
    c.fillStyle = '#3a3e42'; c.fillRect(16, h - 34, 32, 2); c.fillRect(18, h - 21, 28, 2);
    ell(c, 32, h - 40, 16, 4, '#4a3420'); ell(c, 32, h - 40, 14, 3, '#4a3a22'); for (let k = 0; k < 5; k++) ell(c, rr(22, 42), h - 40 + rr(-1.5, 1.5), 2.4, 1, '#6a5038'); });
  // chair facing sideways (mirrored for the other side) and seen from the back
  B('b_chair_s', 64, 64, (c, w, h) => { shadow(c, w / 2 + 3, h - 6, 15, 5, 0.5); legs(c, [20, 38], 36, h - 40, '#4a3420');
    for (let x = 20; x < 44; x += 6) woodPlank(c, x, 26, 5.6, 12, '#8a6a44', true); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(20, 37, 24, 2);
    c.fillStyle = lin(c, 0, 0, 0, 40, ['#7a5a38', '#4a3420']); c.fillRect(38, 6, 6, 32); c.fillStyle = 'rgba(255,240,220,0.15)'; c.fillRect(38, 6, 1, 30); });
  B('b_chair_b', 64, 64, (c, w, h) => { shadow(c, w / 2 + 3, h - 6, 15, 5, 0.5); legs(c, [17, 41], 36, h - 40, '#4a3420'); woodPlank(c, 16, 30, 32, 6, '#7a5a38'); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(16, 35, 32, 2);
    for (const x of [17, 41]) { c.fillStyle = lin(c, x, 0, x + 6, 0, ['#6a4a2c', '#3e2c1c']); c.fillRect(x, 4, 6, 34); } for (const y of [10, 18, 26]) woodPlank(c, 17, y, 30, 6, '#6e5034'); c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(17, 10, 30, 22); });
  B('b_shelf', 64, 96, (c, w, h) => { shadow(c, w / 2 + 3, h - 5, 24, 5, 0.5); c.fillStyle = lin(c, 6, 0, w - 6, 0, ['#6a4a2c', '#4a3420']); c.fillRect(6, 6, w - 12, h - 10); c.fillStyle = '#241a10'; for (const y of [10, 38, 66]) c.fillRect(10, y, w - 20, 24);
    for (const y of [34, 62, 90]) woodPlank(c, 6, y - 2, w - 12, 4, '#9a7a50');
    const jar = (x, y, col, ww = 8, hh = 12) => { c.fillStyle = lin(c, x, 0, x + ww, 0, [shade(col, 20), col, shade(col, -30)]); rrect(c, x, y - hh, ww, hh, 1.5); c.fill(); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x + 1.2, y - hh + 1.5, 1, hh - 3); };
    jar(13, 32, '#8a9098', 8, 11); jar(23, 32, '#9a3a2a', 7, 9); jar(33, 32, '#5a6a3a', 9, 12); jar(40, 60, '#c8a84a', 8, 10); jar(14, 60, '#6a5a4a', 12, 7); jar(16, 88, '#4a7aa8', 7, 12); jar(36, 88, '#7a9a4a', 10, 9); speckle(c, 10, 10, w - 20, 80, 30, ['rgba(255,255,255,0.08)'], [0.5, 1]); });
  B('b_planter', 64, 72, (c, w, h) => { shadow(c, w / 2 + 3, h - 5, 20, 5, 0.5);
    c.fillStyle = lin(c, 12, 0, 52, 0, ['#a06a46', '#8a5a3a', '#5a3622']); c.beginPath(); c.moveTo(12, 42); c.lineTo(52, 42); c.lineTo(46, h - 6); c.lineTo(18, h - 6); c.fill(); c.fillStyle = lin(c, 0, 38, 0, 45, ['#b07a52', '#7a4a2c']); rrect(c, 10, 38, 44, 6, 2); c.fill(); ell(c, 32, 40, 19, 2, '#2a1e14');
    for (let k = 0; k < 7; k++) leafClump(c, 32 + Math.cos(k * 0.9) * rr(4, 12), 30 + Math.sin(k * 1.7) * 6 - (k > 4 ? 8 : 0), rr(6, 9), pick(['#3e5a2a', '#46622e', '#38522a'])); });
  B('b_lamp', 64, 100, (c, w, h) => { shadow(c, w / 2 + 3, h - 5, 12, 4, 0.5); c.fillStyle = lin(c, 30, 0, 34, 0, ['#6a7076', '#22262a']); c.fillRect(30, 30, 4, h - 34); c.fillStyle = lin(c, 0, h - 8, 0, h - 4, ['#4a4e52', '#1e2226']); rrect(c, 22, h - 9, 20, 5, 2); c.fill();
    c.fillStyle = lin(c, 18, 10, 46, 28, ['#c8bc98', '#8a7e60']); c.beginPath(); c.moveTo(18, 27); c.lineTo(46, 27); c.lineTo(40, 10); c.lineTo(24, 10); c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(18, 25.5, 28, 1.5);
    const g = c.createRadialGradient(32, 28, 0, 32, 28, 10); g.addColorStop(0, 'rgba(255,236,180,1)'); g.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = g; c.fillRect(20, 24, 24, 12); }, );
  B('b_torch', 32, 80, (c, w, h) => { shadow(c, w / 2 + 2, h - 4, 7, 2.5, 0.5); c.fillStyle = lin(c, 13, 0, 19, 0, ['#7a5a38', '#4a3420']); c.fillRect(13, 24, 6, h - 28); c.fillStyle = lin(c, 0, 18, 0, 28, ['#8a7a5a', '#4a3e2a']); rrect(c, 11, 18, 10, 10, 2); c.fill(); c.strokeStyle = '#3a2e1e'; c.lineWidth = 0.6; for (let y = 20; y < 28; y += 2.4) { c.beginPath(); c.moveTo(11, y); c.lineTo(21, y + 1); c.stroke(); } c.fillStyle = '#1e140c'; ell(c, 16, 18, 5, 1.6, '#1e140c'); });
  makeTex(scene, 'bag', 40, 40, drawBag);
  makeTex(scene, 'loot', 40, 30, c => { shadow(c, 21, 25, 15, 3.5, 0.5); c.fillStyle = lin(c, 6, 8, 34, 26, ['#9a8a64', '#7a6a4a', '#5a4c34']); rrect(c, 6, 10, 28, 16, 6); c.fill(); c.fillStyle = lin(c, 0, 8, 0, 16, ['#aa9a72', '#8a7a56']); rrect(c, 9, 8, 22, 8, 4); c.fill(); c.fillStyle = '#4a3a24'; c.fillRect(19, 8, 2, 18); c.fillStyle = '#c8a84a'; c.fillRect(12, 14, 4, 4); c.fillStyle = '#7a8a9a'; c.fillRect(24, 13, 5, 3); });
  makeTex(scene, 'flame', 24, 32, c => { const g = c.createRadialGradient(12, 22, 1, 12, 20, 12); g.addColorStop(0, '#fff4c0'); g.addColorStop(0.3, '#f8c050'); g.addColorStop(0.7, 'rgba(230,110,30,0.85)'); g.addColorStop(1, 'rgba(200,60,20,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(12, 2); c.quadraticCurveTo(22, 16, 20, 24); c.quadraticCurveTo(17, 31, 12, 31); c.quadraticCurveTo(7, 31, 4, 24); c.quadraticCurveTo(2, 16, 12, 2); c.fill(); }, { finish: false });
  makeTex(scene, 'glow', 64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, { finish: false });
  makeTex(scene, 'chip', 6, 6, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 6, 6); }, { finish: false });
  makeTex(scene, 'blood', 30, 16, c => { for (let k = 0; k < 7; k++) { const x = rr(6, 24), y = rr(4, 12), r = rr(2, 6); const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(70,14,12,0.85)'); g.addColorStop(0.7, 'rgba(70,14,12,0.6)'); g.addColorStop(1, 'rgba(70,14,12,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } }, { finish: false });
  makeTex(scene, 'ring', 64, 32, c => { c.strokeStyle = 'rgba(240,220,140,0.9)'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(32, 16, 28, 12, 0, 0, Math.PI * 2); c.stroke(); }, { finish: false });
  makeTex(scene, 'leafdecal', 40, 30, c => { for (let k = 0; k < 12; k++) { c.save(); c.translate(rr(4, 36), rr(4, 26)); c.rotate(rr(0, 6.3)); const col = pick(['#7a6a3a', '#8a5a2a', '#6a4a22', '#8a7a3a', '#5a3a1e']); ell(c, 0.6, 0.8, 2.6, 1.3, 'rgba(0,0,0,0.25)'); ell(c, 0, 0, 2.6, 1.3, col); c.strokeStyle = rgba(shade(col, -30), 0.8); c.lineWidth = 0.3; c.beginPath(); c.moveTo(-2.4, 0); c.lineTo(2.4, 0); c.stroke(); c.restore(); } });
  makeTex(scene, 'debris', 50, 30, c => { for (let k = 0; k < 10; k++) { const x = rr(3, 44), y = rr(5, 24), s = rr(2, 6), col = pick(['#6a645a', '#7a7468', '#8a8478', '#7a4a3a', '#9a9488']); poly(c, [[x + 1, y + 1], [x + s + 1, y + 0.6], [x + s, y + s * 0.6 + 1], [x + 1, y + s * 0.5 + 1]], 'rgba(0,0,0,0.35)'); poly(c, [[x, y], [x + s, y - 0.4], [x + s * 0.8, y + s * 0.6], [x, y + s * 0.5]], col); }
    for (let k = 0; k < 3; k++) { c.save(); c.translate(rr(8, 42), rr(8, 22)); c.rotate(rr(0, 6)); c.fillStyle = pick(['rgba(210,200,180,0.8)', 'rgba(160,170,180,0.6)']); c.fillRect(-2.5, -1.5, 5, 3); c.restore(); } });
  // soft ground variation (large and subtle; no dark smudges)
  const patch = (key, cols, spk, nSpk) => makeTex(scene, key, 220, 150, c => {
    for (let k = 0; k < 22; k++) { const a = rnd() * Math.PI * 2, d = rnd() * 0.7; const x = 110 + Math.cos(a) * d * 76, y = 75 + Math.sin(a) * d * 46, r = rr(20, 36);
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, cols[k % cols.length]); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let k = 0; k < nSpk; k++) { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 0.6; const x = 110 + Math.cos(a) * d * 90, y = 75 + Math.sin(a) * d * 58; const s = rr(0.5, 1.4); ell(c, x, y, s, s * 0.75, pick(spk)); }
  }, { finish: false });
  patch('patch_dirt', ['rgba(112,96,68,0.38)', 'rgba(104,90,64,0.32)'], ['#7a6a52', '#8a7e6a'], 0);
  patch('patch_dry', ['rgba(112,104,66,0.32)', 'rgba(120,110,70,0.28)'], ['#8a8058', '#6a6242'], 0);
  patch('patch_dark', ['rgba(74,90,50,0.2)', 'rgba(64,80,44,0.16)'], ['#3a4a2a'], 0);
  makeTex(scene, 'dirt_soft', 64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(98,82,60,0.95)'); g.addColorStop(0.5, 'rgba(96,80,58,0.7)'); g.addColorStop(1, 'rgba(90,76,54,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, { finish: false });
  makeTex(scene, 'tuft', 24, 16, c => { for (let k = 0; k < 16; k++) { const x = rr(4, 20), l = rr(4, 11), b = rr(-3, 3); c.strokeStyle = pick(['#3e4a2c', '#4f5e35', '#5a6a3b', '#66733f', '#46542f']); c.lineWidth = rr(0.5, 0.9); c.beginPath(); c.moveTo(x, 15); c.quadraticCurveTo(x + b * 0.3, 15 - l * 0.6, x + b, 15 - l); c.stroke(); } }, { finish: false });
  extraTextures(scene);
  clutterTextures(scene);
  atmosTextures(scene);
  makeTex(scene, 'puddle', 70, 34, c => {
    c.save(); c.beginPath(); for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI * 2, r = 1 + rr(-0.12, 0.12); const x = 35 + Math.cos(a) * 30 * r, y = 17 + Math.sin(a) * 12 * r; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); c.clip();
    const g = c.createLinearGradient(8, 4, 62, 30); g.addColorStop(0, 'rgba(120,138,150,0.32)'); g.addColorStop(0.45, 'rgba(46,54,60,0.32)'); g.addColorStop(1, 'rgba(24,28,32,0.4)'); c.fillStyle = g; c.fillRect(0, 0, 70, 34);
    ell(c, 26, 12, 13, 2.2, 'rgba(210,222,230,0.16)'); c.restore();
    c.strokeStyle = 'rgba(20,22,24,0.25)'; c.lineWidth = 0.6; c.beginPath(); c.ellipse(35, 17, 30, 12, 0, 0.2, Math.PI - 0.2); c.stroke(); }, { finish: false });
}

// ---------- survival update: water, military loot, supply drops, plane wreck, guns ----------
function drawPond(c, w, h) {
  const cx = w / 2, cy = h / 2 + 4;
  // muddy bank
  c.save(); c.beginPath(); for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 2, r = 1 + Math.sin(a * 3) * 0.06 + rr(-0.05, 0.05); const x = cx + Math.cos(a) * (w / 2 - 4) * r, y = cy + Math.sin(a) * (h / 2 - 8) * r; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath();
  c.fillStyle = lin(c, 0, cy - h / 2, 0, cy + h / 2, ['#5a5038', '#4a4230']); c.fill(); c.restore();
  stains(c, 6, 8, w - 12, h - 14, 14, '#3e4a28', [0.3, 0.5], [3, 7]);
  // water
  c.save(); c.beginPath(); for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 2, r = 1 + Math.sin(a * 3 + 1) * 0.05; const x = cx + Math.cos(a) * (w / 2 - 12) * r, y = cy + Math.sin(a) * (h / 2 - 14) * r; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); c.clip();
  c.fillStyle = lin(c, 0, cy - h / 2, 0, cy + h / 2, ['#2a3a40', '#3a5260', '#22323a']); c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 0, w, 8); // bank shadow on the water
  for (let k = 0; k < 7; k++) { c.strokeStyle = `rgba(200,220,230,${rr(0.12, 0.25)})`; c.lineWidth = 0.7; const y = rr(14, h - 16), x = rr(16, w - 40); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 8, y - 1.5, x + rr(14, 26), y); c.stroke(); }
  ell(c, cx - 14, cy - 4, 18, 3, 'rgba(210,225,235,0.12)');
  c.restore();
  // reeds and stones on the bank
  for (let k = 0; k < 18; k++) { const a = rr(0, Math.PI * 2), x = cx + Math.cos(a) * (w / 2 - 10), y = cy + Math.sin(a) * (h / 2 - 11); const l = rr(5, 12);
    c.strokeStyle = pick(['#4a5a2c', '#5a6a34', '#3e4a26']); c.lineWidth = 0.9; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rr(-2, 2), y - l); c.stroke(); }
  for (let k = 0; k < 6; k++) { const a = rr(0, Math.PI * 2); ell(c, cx + Math.cos(a) * (w / 2 - 8), cy + Math.sin(a) * (h / 2 - 9), rr(2, 4), rr(1.5, 2.5), pick(['#7a786e', '#8a877c', '#6a6860'])); }
}
function milBox(c, x, y, bw, bd, fh, col) {
  // top face
  c.fillStyle = lin(c, 0, y, 0, y + bd, [shade(col, 26), shade(col, 10)]); c.fillRect(x, y, bw, bd);
  // front face
  c.fillStyle = lin(c, 0, y + bd, 0, y + bd + fh, [col, shade(col, -26)]); c.fillRect(x, y + bd, bw, fh);
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x, y + bd, bw, 1.2);
  // ribs, latches, handles
  c.fillStyle = shade(col, -34); for (const rx of [x + 4, x + bw - 8]) c.fillRect(rx, y + bd, 4, fh);
  c.fillStyle = '#2a2c26'; for (const lx of [x + bw * 0.3, x + bw * 0.7]) { c.fillRect(lx - 2.5, y + bd + 1, 5, 5); c.fillStyle = '#8a8c80'; c.fillRect(lx - 1, y + bd + 2, 2, 2); c.fillStyle = '#2a2c26'; }
  c.fillStyle = 'rgba(230,220,180,0.55)'; c.font = 'bold 5.5px sans-serif'; c.fillText('▲ 14-2', x + bw / 2 - 9, y + bd + fh / 2 + 4);
  stains(c, x, y, bw, bd + fh, 6, '#2a2418', [0.15, 0.3], [2, 6]);
  speckle(c, x, y, bw, bd + fh, 30, [shade(col, 30), shade(col, -40)], [0.4, 1]);
}
function drawMilCrate(c, w, h) {
  shadow(c, w / 2 + 3, h - 6, w / 2 - 4, 7, 0.5);
  milBox(c, 7, 12, w - 14, 12, h - 30, '#4e5636');
}
function drawAirdrop(c, w, h) {
  shadow(c, w / 2 + 4, h - 6, w / 2 - 2, 8, 0.5);
  // collapsed parachute draped behind
  c.fillStyle = lin(c, 0, 4, 0, 26, ['#c8b890', '#8a7a5a']); c.beginPath(); c.moveTo(4, 30); c.quadraticCurveTo(10, 4, 40, 6); c.quadraticCurveTo(64, 4, w - 6, 24); c.lineTo(w - 12, 30); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(80,66,40,0.5)'; c.lineWidth = 0.6; for (const x of [18, 32, 46, 60]) { c.beginPath(); c.moveTo(x, 7); c.lineTo(x - 2, 30); c.stroke(); }
  c.strokeStyle = 'rgba(220,210,190,0.7)'; c.lineWidth = 0.5; for (const x of [12, 30, 50, 66]) { c.beginPath(); c.moveTo(x, 14); c.lineTo(w / 2, 26); c.stroke(); }
  milBox(c, 10, 22, w - 20, 12, h - 42, '#5a5e3c');
  // bright marker strap
  c.fillStyle = '#c86a2a'; c.fillRect(w / 2 - 2, 22, 4, h - 30);
}
function drawParachute(c, w, h) {
  // canopy seen from below-side, with lines down to the crate
  c.fillStyle = lin(c, 0, 0, 0, 30, ['#d8c8a0', '#9a8a64']); c.beginPath(); c.moveTo(4, 30); c.quadraticCurveTo(w / 2, -12, w - 4, 30); c.quadraticCurveTo(w * 0.75, 22, w / 2, 28); c.quadraticCurveTo(w * 0.25, 22, 4, 30); c.fill();
  c.strokeStyle = 'rgba(90,76,50,0.5)'; c.lineWidth = 0.7; for (const t of [0.25, 0.5, 0.75]) { c.beginPath(); c.moveTo(w * t, 4 + Math.abs(t - 0.5) * 30); c.lineTo(w * t, 27); c.stroke(); }
  c.strokeStyle = 'rgba(230,220,200,0.7)'; c.lineWidth = 0.5; for (const x of [6, w * 0.3, w * 0.7, w - 6]) { c.beginPath(); c.moveTo(x, 29); c.lineTo(w / 2, h - 26); c.stroke(); }
  milBox(c, w / 2 - 16, h - 28, 32, 8, 16, '#5a5e3c');
}
function drawPlaneShadow(c, w, h) {
  c.fillStyle = 'rgba(0,0,0,1)';
  c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 4, 9, 0, 0, Math.PI * 2); c.fill(); // fuselage
  c.beginPath(); c.moveTo(w * 0.42, h / 2); c.lineTo(w * 0.52, 4); c.lineTo(w * 0.6, 4); c.lineTo(w * 0.56, h / 2); c.lineTo(w * 0.6, h - 4); c.lineTo(w * 0.52, h - 4); c.closePath(); c.fill(); // wings
  c.beginPath(); c.moveTo(14, h / 2); c.lineTo(6, h / 2 - 22); c.lineTo(16, h / 2 - 22); c.lineTo(26, h / 2); c.lineTo(16, h / 2 + 22); c.lineTo(6, h / 2 + 22); c.closePath(); c.fill(); // tail
}
function drawFuselage(c, w, h) {
  shadow(c, w / 2 + 8, h - 12, w / 2 - 10, 12, 0.55);
  const top = 22, bot = h - 14, x0 = 14, x1 = w - 22;
  // torn tube of the cargo plane, lying on its side
  c.fillStyle = lin(c, 0, top, 0, bot, ['#c8ccc8', '#a0a6a4', '#6a706e', '#3e4442']); c.beginPath(); c.moveTo(x0, top + 8); c.quadraticCurveTo(x0 + 6, top - 2, x0 + 30, top); c.lineTo(x1, top + 2); c.lineTo(x1 + 8, top + 10); c.lineTo(x1 + 2, bot - 6); c.lineTo(x1 - 6, bot); c.lineTo(x0 + 24, bot); c.quadraticCurveTo(x0 - 4, bot - 4, x0, top + 8); c.closePath(); c.fill();
  // torn open end showing ribs inside
  c.fillStyle = '#1e2220'; c.beginPath(); c.ellipse(x1 + 2, (top + bot) / 2 + 2, 10, (bot - top) / 2 - 4, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#7a807c'; c.lineWidth = 1.2; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(x1 - 2 - k * 3, (top + bot) / 2 + 2, 8, (bot - top) / 2 - 6, 0, -1.2, 1.2); c.stroke(); }
  for (let k = 0; k < 8; k++) poly(c, [[x1 + rr(-2, 6), top + 4 + k * 5], [x1 + rr(8, 14), top + 6 + k * 5], [x1 + rr(2, 8), top + 9 + k * 5]], '#9aa09c');
  // panel seams, rivets, windows and a faded stripe
  c.strokeStyle = 'rgba(40,44,42,0.45)'; c.lineWidth = 0.5; for (let x = x0 + 30; x < x1; x += 22) { c.beginPath(); c.moveTo(x, top + 1); c.lineTo(x, bot); c.stroke(); }
  c.fillStyle = 'rgba(30,34,32,0.6)'; for (let x = x0 + 34; x < x1 - 10; x += 7) c.fillRect(x, top + 5, 0.8, 0.8);
  c.fillStyle = '#5a6a4a'; c.fillRect(x0 + 20, (top + bot) / 2 - 3, x1 - x0 - 30, 5);
  for (let x = x0 + 40; x < x1 - 20; x += 18) { c.fillStyle = '#1e2624'; rrect(c, x, top + 8, 7, 6, 2); c.fill(); c.fillStyle = 'rgba(160,190,200,0.35)'; c.fillRect(x + 1, top + 9, 2, 2); }
  // scorch marks, dents, dirt, grass growing over the bottom edge
  stains(c, x0, top, x1 - x0, bot - top, 14, '#1a1a18', [0.25, 0.5], [4, 12]);
  streaks(c, x0 + 10, top + 8, x1 - x0 - 20, bot - top - 10, 10, '#5a3a20', 0.3);
  stains(c, x0, bot - 8, x1 - x0, 8, 18, '#3e5228', [0.4, 0.6], [2, 5]);
  // broken wing stub
  poly(c, [[w * 0.4, top + 4], [w * 0.34, 4], [w * 0.5, 2], [w * 0.52, top + 2]], '#8a908c');
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(w * 0.4, top + 2, w * 0.12, 2);
}
function drawWell(c, w, h) {
  shadow(c, w / 2 + 3, h - 7, w / 2 - 6, 7, 0.5);
  const cx = w / 2, rimY = h - 38;
  // round stone shaft
  c.fillStyle = lin(c, 8, 0, w - 8, 0, ['#9a968c', '#7a776e', '#4e4c46']); c.fillRect(10, rimY, w - 20, 28); ell(c, cx, rimY + 28, (w - 20) / 2, 5, '#4e4c46');
  for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) { const x = 10 + k * ((w - 20) / 5) + (r % 2) * 4, y = rimY + r * 7; c.strokeStyle = 'rgba(40,38,34,0.5)'; c.lineWidth = 0.6; c.strokeRect(x, y, (w - 20) / 5, 7); }
  ell(c, cx, rimY, (w - 20) / 2, 6, '#8a877e'); ell(c, cx, rimY, (w - 26) / 2, 4, '#141a1c'); ell(c, cx - 3, rimY + 1, 6, 1.2, 'rgba(120,160,180,0.35)');
  // wooden frame, roof and crank
  for (const x of [12, w - 17]) { c.fillStyle = lin(c, x, 0, x + 5, 0, ['#7a5a38', '#4a3420']); c.fillRect(x, 14, 5, rimY - 10); }
  c.fillStyle = lin(c, 0, 10, 0, 18, ['#6a4a2c', '#4a3420']); c.fillRect(10, 18, w - 20, 4);
  c.fillStyle = '#3a2a1a'; poly(c, [[4, 18], [cx, 2], [w - 4, 18]], '#5a3a22'); for (let k = 0; k < 4; k++) woodPlank(c, 6 + k * 2, 14 - k * 3, w - 12 - k * 4, 3, pick(['#7a5a38', '#6a4a2c']));
  c.strokeStyle = '#b09a6a'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx, 22); c.lineTo(cx, rimY - 4); c.stroke();
  c.fillStyle = lin(c, 0, rimY - 12, 0, rimY - 2, ['#8a7a5a', '#5a4a30']); rrect(c, cx - 5, rimY - 12, 10, 9, 2); c.fill();
  c.fillStyle = '#3a3e42'; c.fillRect(w - 14, 19, 8, 2); c.fillRect(w - 8, 19, 2, 8);
  stains(c, 10, rimY, w - 20, 28, 8, '#3e5228', [0.3, 0.5], [2, 5]);
}
function gunIcon(c, len, stockCol, metal, opts = {}) {
  c.save(); c.translate(24, 26); c.rotate(-0.35);
  const L = len / 2;
  if (opts.stock) { c.fillStyle = lin(c, 0, -4, 0, 8, [shade(stockCol, 20), stockCol, shade(stockCol, -30)]); c.beginPath(); c.moveTo(-L, -1); c.lineTo(-L * 0.3, -3); c.lineTo(-L * 0.2, 3); c.lineTo(-L * 0.4, 4); c.lineTo(-L, 7); c.closePath(); c.fill(); }
  c.fillStyle = lin(c, 0, -4, 0, 3, [shade(metal, 40), metal, shade(metal, -30)]);
  c.fillRect(opts.stock ? -L * 0.32 : -L, -4, opts.stock ? L * 1.32 : L * 2, opts.thick || 5); // receiver + barrel
  if (opts.double) { c.fillStyle = shade(metal, -20); c.fillRect(-L * 0.2, -1.6, L * 1.2, 1); }
  if (opts.grip) { c.fillStyle = lin(c, 0, 0, 6, 0, [shade(stockCol, 10), shade(stockCol, -20)]); c.beginPath(); c.moveTo(opts.stock ? -L * 0.2 : -L + 2, 0); c.lineTo(opts.stock ? -L * 0.05 : -L + 9, 0); c.lineTo(opts.stock ? -L * 0.1 : -L + 7, 12); c.lineTo(opts.stock ? -L * 0.3 : -L, 12); c.closePath(); c.fill(); }
  if (opts.fore) { c.fillStyle = stockCol; rrect(c, L * 0.05, 0, L * 0.45, 4, 1.5); c.fill(); }
  if (opts.scope) { c.fillStyle = '#1e2224'; rrect(c, -L * 0.25, -9, L * 0.55, 4, 1.8); c.fill(); ell(c, L * 0.3, -7, 1, 2, '#6a9ab0'); }
  c.strokeStyle = shade(metal, -40); c.lineWidth = 1; c.beginPath(); c.arc(opts.stock ? -L * 0.12 : -L + 10, 2, 3, 0, Math.PI); c.stroke(); // trigger guard
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(opts.stock ? -L * 0.3 : -L, -4, opts.stock ? L * 1.3 : L * 2, 0.7);
  c.restore();
}
function rounds(c, col, tip, n, wd, ln) {
  for (let k = 0; k < n; k++) { const x = 10 + k * (28 / Math.max(1, n - 1)), y = 14 + (k % 2) * 4;
    c.fillStyle = lin(c, x, 0, x + wd, 0, [shade(col, 40), col, shade(col, -40)]); rrect(c, x, y + ln * 0.3, wd, ln * 0.7, 1); c.fill();
    c.fillStyle = lin(c, x, 0, x + wd, 0, [shade(tip, 40), tip, shade(tip, -40)]); c.beginPath(); c.moveTo(x, y + ln * 0.3); c.quadraticCurveTo(x + wd / 2, y - 2, x + wd, y + ln * 0.3); c.fill(); }
}
Object.assign(ICON, {
  sulfur(c) { for (const [x, y, r] of [[18, 28, 9], [30, 24, 8], [26, 34, 7]]) { poly(c, [[x - r, y], [x - r * 0.4, y - r], [x + r * 0.6, y - r * 0.8], [x + r, y + 1], [x + r * 0.3, y + r * 0.8], [x - r * 0.6, y + r * 0.7]], lin(c, x - r, y - r, x + r, y + r, ['#f0e070', '#d0b030', '#8a7018'])); } speckle(c, 10, 16, 28, 24, 20, ['#fff4a0', '#8a7018'], [0.4, 1]); },
  gunpowder(c) { ell(c, 24, 34, 15, 6, '#2a2a26'); c.fillStyle = lin(c, 0, 14, 0, 34, ['#4a4a44', '#1e1e1c']); c.beginPath(); c.moveTo(10, 34); c.quadraticCurveTo(24, 6, 38, 34); c.fill(); speckle(c, 12, 16, 24, 18, 40, ['#6a6a62', '#121210'], [0.5, 1.1]); },
  pistol(c) { gunIcon(c, 26, '#3a2a1e', '#3a3e42', { grip: true }); },
  shotgun(c) { gunIcon(c, 42, '#6a4a2c', '#4a4e52', { stock: true, fore: true, double: true, thick: 5 }); },
  rifle(c) { gunIcon(c, 44, '#5a3a22', '#3a3e42', { stock: true, fore: true, scope: true, thick: 4 }); },
  pistol_ammo(c) { rounds(c, '#c8a84a', '#b08a3a', 5, 5, 12); },
  shells(c) { rounds(c, '#a03a2a', '#c8a84a', 4, 7, 16); },
  rifle_ammo(c) { rounds(c, '#b09040', '#8a5a2a', 4, 5, 20); },
  mre(c) { c.fillStyle = lin(c, 10, 10, 38, 40, ['#7a7a48', '#5a5a34', '#3e3e24']); rrect(c, 10, 10, 28, 30, 3); c.fill(); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(10, 14, 28, 2); c.fillStyle = 'rgba(230,220,180,0.7)'; c.font = 'bold 6px sans-serif'; c.fillText('MEAL', 17, 28); c.fillRect(14, 31, 20, 1); },
});
function extraTextures(scene) {
  makeTex(scene, 'pond', 128, 64, drawPond, { light: 0.06 });
  makeTex(scene, 'mil_crate', 68, 52, drawMilCrate);
  makeTex(scene, 'airdrop', 80, 68, drawAirdrop);
  makeTex(scene, 'parachute', 84, 120, drawParachute);
  makeTex(scene, 'plane_shadow', 220, 70, drawPlaneShadow, { finish: false });
  makeTex(scene, 'fuselage', 220, 92, drawFuselage, { grain: 0.1 });
  makeTex(scene, 'b_well', 64, 96, drawWell);
  makeTex(scene, 'proj_bullet', 26, 6, c => { c.fillStyle = lin(c, 0, 0, 26, 0, ['rgba(255,220,140,0)', 'rgba(255,230,160,0.7)', '#fff4d0']); c.fillRect(0, 2, 26, 2); }, { finish: false });
}

// ---------- ground clutter (one atlas, drawn with a fast Blitter) ----------
// Every frame is drawn with its own soft contact shadow so it sits on the ground.
export const CLUTTER = {
  nature: ['grass1', 'grass2', 'grass3', 'grass4', 'fern', 'flowers_w', 'flowers_y', 'leaves', 'leaves2', 'stones', 'twig', 'clover'],
  dry: ['dry1', 'dry2', 'dry3', 'stones', 'stones2', 'twig', 'leaves2', 'dry1'],
  city: ['paper', 'paper2', 'bag', 'tire', 'cone', 'glass', 'bricks', 'cans', 'stones2', 'oil', 'weed', 'weed'],
  floor: ['paper', 'glass', 'plaster', 'plaster2', 'cans', 'leaves'],
};
function clumpBlades(c, cx, by, n, h, cols, spread) {
  for (let k = 0; k < n; k++) { const x = cx + rr(-spread, spread), l = rr(h * 0.45, h), b = rr(-3, 3) + (x - cx) * 0.25;
    c.strokeStyle = pick(cols); c.lineWidth = rr(0.6, 1.1); c.beginPath(); c.moveTo(x, by); c.quadraticCurveTo(x + b * 0.3, by - l * 0.6, x + b, by - l); c.stroke(); }
}
const CLUTTER_DRAW = {
  grass1: [26, 20, c => { shadow(c, 14, 18, 10, 2.5, 0.35); clumpBlades(c, 13, 18, 34, 16, ['#3e4c2a', '#4f5e35', '#5e6e3c', '#6c7a44', '#7a864c'], 7); }],
  grass2: [30, 22, c => { shadow(c, 16, 20, 12, 3, 0.35); clumpBlades(c, 15, 20, 44, 19, ['#3a4627', '#4a5831', '#5a6a3a', '#68783f', '#808a50'], 9); }],
  grass3: [22, 16, c => { shadow(c, 12, 14, 8, 2, 0.3); clumpBlades(c, 11, 14, 22, 11, ['#46542f', '#56663a', '#6a7844', '#7c8450'], 5); }],
  grass4: [34, 26, c => { shadow(c, 18, 24, 14, 3, 0.35); clumpBlades(c, 17, 24, 50, 23, ['#3a4627', '#4a5831', '#5a6a3a', '#68783f'], 10); for (let k = 0; k < 4; k++) { const x = rr(10, 24), y = rr(4, 10); c.strokeStyle = '#8a8458'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x, 24); c.lineTo(x + rr(-2, 2), y); c.stroke(); ell(c, x, y, 1, 2.2, '#a09a64'); } }],
  fern: [32, 22, c => { shadow(c, 17, 19, 12, 3, 0.35); for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.42; c.save(); c.translate(16, 19); c.rotate(a + Math.PI / 2); const col = pick(['#3e5a2a', '#4a6a32', '#557638']); c.strokeStyle = col; c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(2, -8, 0, -15); c.stroke(); for (let s = 2; s < 15; s += 1.6) { const w = (15 - s) * 0.35 + 1; ell(c, -w * 0.6, -s, w * 0.6, 0.7, col); ell(c, w * 0.6, -s, w * 0.6, 0.7, shade(col, -12)); } c.restore(); } }],
  flowers_w: [20, 16, c => { clumpBlades(c, 10, 15, 14, 9, ['#4a5831', '#5a6a3a'], 6); for (let k = 0; k < 6; k++) { const x = rr(3, 17), y = rr(3, 10); for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2; ell(c, x + Math.cos(a) * 1.2, y + Math.sin(a) * 1.2, 0.9, 0.9, '#e8e4d8'); } ell(c, x, y, 0.6, 0.6, '#d8b040'); } }],
  flowers_y: [20, 16, c => { clumpBlades(c, 10, 15, 14, 9, ['#4a5831', '#5a6a3a'], 6); for (let k = 0; k < 7; k++) { const x = rr(3, 17), y = rr(3, 11); ell(c, x + 0.3, y + 0.4, 1.4, 1.4, 'rgba(0,0,0,0.25)'); ell(c, x, y, 1.4, 1.4, pick(['#d8b830', '#e0c040', '#c89a28'])); ell(c, x - 0.4, y - 0.4, 0.5, 0.5, '#f8e8a0'); } }],
  clover: [24, 14, c => { for (let k = 0; k < 16; k++) { const x = rr(3, 21), y = rr(3, 11), col = pick(['#4a6a32', '#557638', '#3e5a2a']); for (let p = 0; p < 3; p++) { const a = p / 3 * Math.PI * 2 + 0.3; ell(c, x + Math.cos(a) * 1.3, y + Math.sin(a) * 1.1, 1.2, 1, col); } } }],
  leaves: [30, 20, c => { for (let k = 0; k < 14; k++) { c.save(); c.translate(rr(4, 26), rr(4, 16)); c.rotate(rr(0, 6.3)); const col = pick(['#8a6a2c', '#a0782e', '#6a4a22', '#7a3a1e', '#9a8a3a']); ell(c, 0.6, 0.8, 2.8, 1.4, 'rgba(0,0,0,0.25)'); ell(c, 0, 0, 2.8, 1.4, col); c.strokeStyle = rgba(shade(col, -30), 0.8); c.lineWidth = 0.3; c.beginPath(); c.moveTo(-2.6, 0); c.lineTo(2.6, 0); c.stroke(); c.restore(); } }],
  leaves2: [26, 18, c => { for (let k = 0; k < 9; k++) { c.save(); c.translate(rr(4, 22), rr(4, 14)); c.rotate(rr(0, 6.3)); const col = pick(['#6a5a2a', '#5a4a22', '#7a6a3a']); ell(c, 0, 0, 2.4, 1.2, col); c.restore(); } }],
  stones: [22, 14, c => { for (let k = 0; k < 5; k++) { const x = rr(4, 18), y = rr(5, 11), r = rr(1.2, 3); const col = pick(['#7a766c', '#8a867a', '#6a665c']); shadow(c, x + 0.5, y + r * 0.5, r * 1.1, r * 0.5, 0.4); c.fillStyle = lin(c, x - r, y - r, x + r, y + r, [shade(col, 26), col, shade(col, -30)]); c.beginPath(); c.ellipse(x, y, r, r * 0.75, 0, 0, Math.PI * 2); c.fill(); } }],
  stones2: [26, 16, c => { for (let k = 0; k < 9; k++) { const x = rr(3, 23), y = rr(4, 13), r = rr(0.8, 2.2); const col = pick(['#6a665c', '#7a766c', '#5a564e']); c.fillStyle = lin(c, x - r, y - r, x + r, y + r, [shade(col, 26), col, shade(col, -30)]); c.beginPath(); c.ellipse(x, y, r, r * 0.75, 0, 0, Math.PI * 2); c.fill(); } }],
  twig: [36, 14, c => { shadow(c, 19, 9, 14, 2, 0.3); c.strokeStyle = lin(c, 0, 4, 0, 10, ['#6a5238', '#3e2e1e']); c.lineCap = 'round'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(4, 9); c.quadraticCurveTo(18, 5, 32, 8); c.stroke(); c.lineWidth = 0.9; c.beginPath(); c.moveTo(14, 7); c.lineTo(19, 2); c.moveTo(24, 7); c.lineTo(28, 11); c.stroke(); }],
  bone: [20, 10, c => { c.fillStyle = '#d8d0b8'; c.fillRect(5, 4, 10, 2); for (const x of [4, 16]) { ell(c, x, 4, 1.6, 1.4, '#e0d8c0'); ell(c, x, 6.4, 1.6, 1.4, '#c8c0a8'); } }],
  dry1: [26, 20, c => { shadow(c, 14, 18, 10, 2.5, 0.3); clumpBlades(c, 13, 18, 30, 15, ['#7c7450', '#8e845c', '#6a6040', '#a09464'], 7); }],
  dry2: [30, 22, c => { shadow(c, 16, 20, 12, 3, 0.3); clumpBlades(c, 15, 20, 38, 18, ['#6e6844', '#857c56', '#9a8e62', '#5a5636'], 9); }],
  dry3: [22, 14, c => { clumpBlades(c, 11, 13, 16, 9, ['#857c56', '#9a8e62', '#6a6040'], 6); }],
  paper: [16, 12, c => { c.save(); c.translate(8, 6); c.rotate(rr(-0.5, 0.5)); c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(-4.5, -3, 10, 7); c.fillStyle = '#d8d0bc'; c.fillRect(-5, -3.5, 10, 7); c.fillStyle = 'rgba(60,50,40,0.35)'; for (let y = -2; y < 3; y += 1.4) c.fillRect(-4, y, rr(5, 8), 0.4); c.restore(); }],
  paper2: [18, 12, c => { c.fillStyle = '#a8a090'; poly(c, [[3, 5], [12, 2], [15, 8], [6, 10]], '#c8bca4'); poly(c, [[6, 10], [12, 7], [15, 8]], '#9a907c'); }],
  bag: [26, 20, c => { shadow(c, 14, 17, 10, 3, 0.45); c.fillStyle = lin(c, 4, 4, 22, 18, ['#3a3e42', '#22262a', '#121416']); c.beginPath(); c.moveTo(5, 16); c.quadraticCurveTo(2, 8, 9, 5); c.lineTo(12, 2); c.lineTo(15, 5); c.quadraticCurveTo(23, 7, 21, 16); c.closePath(); c.fill(); c.strokeStyle = 'rgba(200,210,220,0.25)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(7, 8); c.quadraticCurveTo(10, 10, 9, 14); c.stroke(); }],
  tire: [26, 16, c => { shadow(c, 14, 10, 11, 5, 0.4); ell(c, 13, 8, 11, 6, '#141414'); ell(c, 13, 7.6, 10, 5.2, '#222'); ell(c, 13, 8, 5, 2.6, '#3a3a3a'); ell(c, 13, 8.2, 3.6, 1.8, '#18181a'); c.strokeStyle = 'rgba(120,120,120,0.3)'; c.lineWidth = 0.4; c.beginPath(); c.ellipse(13, 7.6, 8, 4.2, 0, Math.PI, Math.PI * 1.8); c.stroke(); }],
  cone: [14, 20, c => { shadow(c, 8, 18, 6, 2, 0.4); c.fillStyle = '#2a2a2a'; c.fillRect(2, 16, 10, 2.4); c.fillStyle = lin(c, 3, 0, 11, 0, ['#e07a3a', '#c85a22', '#8a3a14']); poly(c, [[7, 2], [11, 16], [3, 16]], c.fillStyle); c.fillStyle = 'rgba(230,230,220,0.85)'; poly(c, [[5.4, 8], [8.6, 8], [9.2, 10.6], [4.8, 10.6]], c.fillStyle); }],
  glass: [18, 12, c => { for (let k = 0; k < 8; k++) { const x = rr(3, 15), y = rr(3, 9); poly(c, [[x, y], [x + rr(1, 3), y + rr(-1, 1)], [x + rr(0, 2), y + rr(1, 2.5)]], pick(['rgba(180,210,220,0.6)', 'rgba(120,170,140,0.6)', 'rgba(220,235,240,0.7)'])); } }],
  bricks: [30, 18, c => { for (let k = 0; k < 6; k++) { const x = rr(3, 22), y = rr(4, 13); c.save(); c.translate(x, y); c.rotate(rr(-0.6, 0.6)); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(-3, -1, 7, 3.6); const col = pick(['#8a4a3a', '#7a4232', '#9a5a46']); c.fillStyle = lin(c, 0, -1.6, 0, 2, [shade(col, 16), col, shade(col, -20)]); c.fillRect(-3.5, -1.8, 7, 3.4); c.restore(); } }],
  cans: [20, 12, c => { for (let k = 0; k < 3; k++) { const x = rr(4, 15), y = rr(4, 9); c.save(); c.translate(x, y); c.rotate(rr(0, 6.3)); c.fillStyle = lin(c, 0, -1.5, 0, 1.5, ['#c8ccd0', pick(['#a03a2a', '#3a6a9a', '#8a8a3a']), '#5a5e62']); c.fillRect(-2.5, -1.5, 5, 3); ell(c, 2.5, 0, 0.6, 1.5, '#9aa0a6'); c.restore(); } }],
  oil: [40, 20, c => { const g = c.createRadialGradient(20, 10, 1, 20, 10, 16); g.addColorStop(0, 'rgba(14,14,16,0.6)'); g.addColorStop(0.6, 'rgba(20,20,24,0.4)'); g.addColorStop(1, 'rgba(20,20,24,0)'); c.save(); c.scale(1, 0.55); c.fillStyle = g; c.beginPath(); c.arc(20, 18, 17, 0, Math.PI * 2); c.fill(); c.restore(); ell(c, 16, 8, 5, 1, 'rgba(120,90,160,0.18)'); }],
  weed: [18, 16, c => { clumpBlades(c, 9, 15, 14, 12, ['#4f5e35', '#5e6c3c', '#6a7444'], 4); }],
  plaster: [24, 14, c => { for (let k = 0; k < 7; k++) { const x = rr(3, 19), y = rr(3, 10), s = rr(1.5, 4); poly(c, [[x + 0.6, y + 0.8], [x + s + 0.6, y + 0.4], [x + s * 0.7 + 0.6, y + s * 0.7 + 0.8]], 'rgba(0,0,0,0.3)'); poly(c, [[x, y], [x + s, y - 0.4], [x + s * 0.7, y + s * 0.7]], pick(['#c8c0b0', '#b0a898', '#d8d0c0'])); } speckle(c, 2, 2, 20, 10, 30, ['#c8c0b0', '#9a9488'], [0.4, 0.9]); }],
  plaster2: [30, 18, c => { stains(c, 3, 3, 24, 12, 5, '#2a2620', [0.2, 0.35], [3, 6]); for (let k = 0; k < 4; k++) { c.save(); c.translate(rr(6, 24), rr(5, 13)); c.rotate(rr(0, 3)); woodPlank(c, -6, -1, 12, 2.4, pick(['#6a5038', '#7a5a3a'])); c.restore(); } }],
};
export function clutterTextures(scene) {
  seed = 7001;
  const names = Object.keys(CLUTTER_DRAW); let x = 0; const pos = {};
  const H = Math.max(...names.map(n => CLUTTER_DRAW[n][1]));
  for (const n of names) { pos[n] = x; x += CLUTTER_DRAW[n][0] + 2; }
  const tex = makeTex(scene, 'clutter', x, H, c => { for (const n of names) { const [w, h, fn] = CLUTTER_DRAW[n]; c.save(); c.translate(pos[n], H - h); fn(c, w, h); c.restore(); } }, { grain: 0.08, light: 0.06 });
  for (const n of names) { const [w, h] = CLUTTER_DRAW[n]; tex.add(n, 0, Math.round(pos[n] * R), Math.round((H - h) * R), w * R, h * R); }
  // large-scale ground colour variation for a map (one stretched image instead of many blotches)
}
// One low-res noise image stretched over the whole map: gentle light/dark and green/yellow variation.
export function macroTexture(scene, key, W, H, seedv, kind) {
  if (scene.textures.exists(key)) return key;
  const cw = W * 2, ch = H * 2; const t = scene.textures.createCanvas(key, cw, ch); const c = t.getContext();
  const id = c.createImageData(cw, ch), d = id.data;
  const cols = kind === 'dry' ? [[150, 136, 90], [70, 62, 40]] : kind === 'city' ? [[130, 126, 100], [40, 44, 34]] : [[150, 160, 90], [30, 44, 22]];
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const n = vnoise(x, y, 9, seedv) * 0.6 + vnoise(x, y, 3.5, seedv + 3) * 0.4; const k = (y * cw + x) * 4;
    const v = (n - 0.5) * 2; const col = v > 0 ? cols[0] : cols[1];
    d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = Math.min(255, Math.abs(v) * 120);
  }
  c.putImageData(id, 0, 0); t.refresh(); return key;
}
// textures for the atmosphere (light brush, particles, fog)
export function atmosTextures(scene) {
  const t = scene.textures.createCanvas('lightmask', 128, 128); const c = t.getContext();
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.85)'); g.addColorStop(0.7, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128); t.refresh();
  makeTex(scene, 'leafp', 8, 5, c => { ell(c, 4, 2.5, 3.6, 1.8, '#8a6a2c'); c.strokeStyle = '#5a4220'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(0.6, 2.5); c.lineTo(7.4, 2.5); c.stroke(); }, { finish: false });
  makeTex(scene, 'dustp', 4, 4, c => { const g = c.createRadialGradient(2, 2, 0, 2, 2, 2); g.addColorStop(0, 'rgba(230,220,200,0.9)'); g.addColorStop(1, 'rgba(230,220,200,0)'); c.fillStyle = g; c.fillRect(0, 0, 4, 4); }, { finish: false });
  makeTex(scene, 'fogcloud', 160, 80, c => { for (let k = 0; k < 14; k++) { const x = rr(30, 130), y = rr(25, 55), r = rr(16, 34); const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(225,230,228,0.35)'); g.addColorStop(1, 'rgba(225,230,228,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } }, { finish: false });
}

// Roof for a generated house: wTiles x hTiles footprint, drawn at 1x (roofs are big, so
// they are kept cheap). Pitched tile roof for brick, plank roof for cabins, flat concrete
// slab with clutter for concrete blocks. Collapsed holes are cut fully transparent so you
// can glimpse the rooms below. Same light rules: light from the upper left, no outlines.
export function roofTexture(scene, key, wT, hT, style, sv) {
  if (scene.textures.exists(key)) return key;
  let s = (sv * 9301 + 49297) % 233280 || 1; const q = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const rq = (a, b) => a + q() * (b - a);
  const OV = 8, W = wT * 64 + OV * 2, H = hT * 64 + OV * 2 + 10; // overhang + front fascia
  const t = scene.textures.createCanvas(key, W, H); const c = t.getContext();
  const x0 = 0, y0 = 0, x1 = W, y1 = H - 10;
  // soft drop shadow under the eaves (lower right)
  c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x0 + 6, y1 - 2, W - 6, 12);
  if (style === 'concrete') {
    // flat slab with a parapet
    c.fillStyle = lin(c, 0, 0, W, H, ['#8d887d', '#7a756b', '#6a655c']); c.fillRect(x0, y0, W, y1);
    for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(${q() < 0.5 ? '40,38,34' : '190,185,172'},${rq(0.05, 0.18)})`; c.fillRect(rq(0, W), rq(0, y1), rq(1, 3), rq(1, 3)); }
    for (let k = 0; k < 8; k++) { const x = rq(20, W - 20), y = rq(20, y1 - 20), r = rq(10, 40); const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(40,44,40,0.28)'); g.addColorStop(1, 'rgba(40,44,40,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    // seams
    c.strokeStyle = 'rgba(40,38,34,0.25)'; c.lineWidth = 1; for (let x = 64 + OV; x < W - 10; x += 64 * 2) { c.beginPath(); c.moveTo(x, 8); c.lineTo(x, y1 - 8); c.stroke(); }
    // parapet: light top/left edge, dark bottom/right edge
    c.fillStyle = '#a19c90'; c.fillRect(0, 0, W, 7); c.fillRect(0, 0, 7, y1);
    c.fillStyle = '#5a564e'; c.fillRect(0, y1 - 7, W, 7); c.fillRect(W - 7, 0, 7, y1);
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(7, 7, W - 14, 4); c.fillRect(7, 7, 4, y1 - 14);
    // rooftop clutter: AC units, vents, a water tank, puddles
    const n = Math.max(1, Math.floor(wT * hT / 14));
    for (let k = 0; k < n; k++) {
      const x = rq(24, W - 70), y = rq(24, y1 - 60), kind = q();
      if (kind < 0.45) { // AC unit
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x + 5, y + 6, 38, 30);
        c.fillStyle = lin(c, x, y, x + 38, y + 30, ['#b9b8b0', '#8e8d86']); c.fillRect(x, y, 38, 30);
        const g = c.createRadialGradient(x + 19, y + 15, 2, x + 19, y + 15, 12); g.addColorStop(0, '#333'); g.addColorStop(1, '#55544f'); c.fillStyle = g; c.beginPath(); c.arc(x + 19, y + 15, 11, 0, 7); c.fill();
        c.strokeStyle = 'rgba(200,200,190,0.5)'; c.beginPath(); c.moveTo(x + 9, y + 15); c.lineTo(x + 29, y + 15); c.moveTo(x + 19, y + 5); c.lineTo(x + 19, y + 25); c.stroke();
      } else if (kind < 0.75) { // vent pipes
        for (let v = 0; v < 2; v++) { const vx = x + v * 18; c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(vx + 4, vy(y) + 4, 7, 0, 7); c.fill(); c.fillStyle = lin(c, vx - 6, 0, vx + 6, 0, ['#9a9a94', '#6a6a64']); c.beginPath(); c.arc(vx, vy(y), 6.5, 0, 7); c.fill(); c.fillStyle = '#2a2a28'; c.beginPath(); c.arc(vx, vy(y), 3.5, 0, 7); c.fill(); }
      } else { // puddle
        const g = c.createRadialGradient(x + 20, y + 12, 1, x + 20, y + 12, 26); g.addColorStop(0, 'rgba(70,82,90,0.55)'); g.addColorStop(0.7, 'rgba(70,82,90,0.35)'); g.addColorStop(1, 'rgba(70,82,90,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x + 20, y + 12, 26, 14, 0, 0, 7); c.fill();
      }
    }
    // fascia (front face of the slab)
    c.fillStyle = lin(c, 0, y1, 0, H, ['#6a665d', '#4a463f']); c.fillRect(0, y1, W, 10);
  } else {
    // pitched roof, ridge running left-right. Top half catches the light, bottom half in shade.
    const brick = style !== 'cabin';
    const mid = Math.round(y1 * 0.46);
    if (brick) {
      // clay tiles: rows run along the ridge, each tile lit on top and shaded at its lower lip
      const base = ['#7e4636', '#70402f', '#86503c', '#5e3628'], row = 12, cw = 15;
      for (let y = 0; y < y1; y += row) {
        const top = y < mid, off = (Math.floor(y / row) % 2) * cw / 2;
        for (let x = -cw; x < W; x += cw) {
          const col = shade(base[Math.floor(q() * 4)], (top ? 10 : -16) + rq(-6, 6));
          c.fillStyle = lin(c, 0, y, 0, y + row, [shade(col, top ? 14 : 6), col, shade(col, -22)]);
          rrect(c, x + off + 0.5, y, cw - 1, row + 1, 4); c.fill();
        }
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, y + row - 1, W, 1.5);
      }
    } else {
      // cabin: weathered boards running down the slope, a few tin patches
      for (let x = 0; x < W; x += 0) {
        const bw = rq(10, 16), col = pick3(['#6e5a44', '#62503c', '#57462f', '#75604a']);
        for (const [ya, yb, lit] of [[0, mid, 10], [mid, y1, -14]]) {
          c.fillStyle = lin(c, x, 0, x + bw, 0, [shade(col, lit + 8), shade(col, lit), shade(col, lit - 12)]); c.fillRect(x, ya, bw - 1, yb - ya);
          c.fillStyle = 'rgba(30,20,12,0.35)'; for (let k = 0; k < 3; k++) c.fillRect(x + rq(2, bw - 3), ya + rq(0, yb - ya), 0.8, rq(8, 30));
        }
        x += bw;
      }
      for (let k = 0; k < 2; k++) { const px = rq(10, W - 60), py = rq(4, y1 - 50), pw = rq(36, 56), ph = rq(28, 44);
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(px + 3, py + 4, pw, ph);
        for (let xx = 0; xx < pw; xx += 4) { c.fillStyle = xx % 8 ? '#7a776e' : '#9a968a'; c.fillRect(px + xx, py, 4, ph); }
        c.fillStyle = 'rgba(140,70,30,0.35)'; c.fillRect(px, py + ph * 0.6, pw, ph * 0.4); }
    }
    function pick3(a) { return a[Math.floor(q() * a.length)]; }
    // broad light: ridge brightest, eaves darkest
    c.fillStyle = lin(c, 0, 0, 0, y1, ['rgba(0,0,0,0.12)', 'rgba(255,240,220,0.06)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.25)']); c.fillRect(0, 0, W, y1);
    // weathering: moss and dark water streaks
    for (let k = 0; k < 14; k++) { const x = rq(0, W), y = rq(0, y1), r = rq(8, 26); const g = c.createRadialGradient(x, y, 0, x, y, r); const col = q() < 0.5 ? '70,90,50' : '30,28,24'; g.addColorStop(0, `rgba(${col},0.35)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    // ridge cap
    c.fillStyle = lin(c, 0, mid - 5, 0, mid + 5, [brick ? '#8a5a48' : '#7a6450', brick ? '#4a2a22' : '#3e3024']); c.fillRect(0, mid - 4, W, 8);
    c.fillStyle = 'rgba(255,230,200,0.18)'; c.fillRect(0, mid - 4, W, 2);
    // a brick chimney on some roofs
    if (brick && q() < 0.7) { const cx = rq(30, W - 50), cy = mid - rq(30, 50); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(cx + 6, cy + 8, 26, 30); c.fillStyle = '#7a4a3a'; c.fillRect(cx, cy, 24, 30); c.fillStyle = '#93604c'; c.fillRect(cx, cy, 24, 6); c.fillStyle = '#2a201c'; c.fillRect(cx + 5, cy + 1, 14, 4); }
    // gutter along the front
    c.fillStyle = lin(c, 0, y1, 0, H, ['#5a5650', '#36332e']); c.fillRect(0, y1, W, 6);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, y1 + 6, W, 4);
  }
  function vy(y) { return y + 6; }
  // collapsed holes: jagged transparent gaps with a dark rim and broken edges
  const holes = q() < 0.85 ? 1 + Math.floor(q() * 2.2) : 0;
  for (let k = 0; k < holes; k++) {
    const hx = rq(W * 0.2, W * 0.8), hy = rq(y1 * 0.25, y1 * 0.75), rx = rq(22, Math.min(70, W * 0.22)), ry = rq(16, Math.min(50, y1 * 0.22));
    const pts = []; for (let a = 0; a < 14; a++) { const an = a / 14 * Math.PI * 2, f = rq(0.65, 1.15); pts.push([hx + Math.cos(an) * rx * f, hy + Math.sin(an) * ry * f]); }
    // charred / broken rim
    c.save(); c.translate(hx, hy); c.scale(1.18, 1.22); c.translate(-hx, -hy); poly(c, pts, 'rgba(30,24,20,0.55)'); c.restore();
    // broken rafters poking out
    c.strokeStyle = '#3a2c20'; c.lineWidth = 4; for (let b = 0; b < 3; b++) { const yy = hy - ry * 0.6 + b * ry * 0.6; c.beginPath(); c.moveTo(hx - rx * 1.1, yy); c.lineTo(hx - rx * rq(0.1, 0.6), yy + rq(-4, 4)); c.stroke(); }
    c.globalCompositeOperation = 'destination-out'; poly(c, pts, '#000'); c.globalCompositeOperation = 'source-over';
  }
  // grain
  const id = c.getImageData(0, 0, W, H), d = id.data;
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const n = (q() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  c.putImageData(id, 0, 0); t.refresh();
  return key;
}

// What the survivor holds in their hand. Drawn pointing up with the grip near the bottom
// (origin 0.5, 0.82), coloured from the item so every tier reads differently.
export function heldKind(id) {
  if (!id) return null;
  if (/_axe$/.test(id)) return 'axe';
  if (/_pick$/.test(id)) return 'pick';
  if (id === 'crowbar') return 'bar';
  if (/machete|cleaver|sabre|knife|blade/.test(id)) return 'blade';
  if (/spear/.test(id)) return 'spear';
  if (id === 'crossbow') return 'crossbow';
  if (/bow$/.test(id)) return 'bow';
  if (/pistol|revolver/.test(id)) return 'pistol';
  if (/shotgun/.test(id)) return 'shotgun';
  if (/rifle|carbine/.test(id)) return 'rifle';
  if (/baton/.test(id)) return 'baton';
  return 'club';
}
export function heldTex(scene, id, color) {
  const kind = heldKind(id); if (!kind) return null;
  const key = 'held_' + id; if (scene.textures.exists(key)) return key;
  const W = 28, H = 52, cx = 14, gy = 43; // grip point
  const metal = color || '#a8b0b8', wood = '#6a4a2e';
  const handle = (top, bot, w = 2.6, col = wood) => { c0.fillStyle = lin(c0, cx - w, 0, cx + w, 0, [shade(col, 18), col, shade(col, -26)]); rrect(c0, cx - w / 2, top, w, bot - top, w / 2); c0.fill(); };
  let c0;
  makeTex(scene, key, W, H, c => {
    c0 = c;
    const steel = (pts) => { poly(c, pts, metal); c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[1][0], pts[1][1]); c.lineTo(pts[1][0] + 0.8, pts[1][1] + 0.8); c.closePath(); c.fill(); };
    if (kind === 'axe') { handle(8, gy + 6); steel([[cx, 8], [cx + 9, 5], [cx + 11, 12], [cx + 9, 18], [cx, 15]]); c.fillStyle = shade(metal, -30); c.fillRect(cx - 2, 7, 4, 9); }
    else if (kind === 'pick') { handle(9, gy + 6); c.fillStyle = lin(c, 0, 6, 0, 13, [shade(metal, 20), metal, shade(metal, -30)]); c.beginPath(); c.moveTo(cx - 12, 14); c.quadraticCurveTo(cx, 3, cx + 12, 14); c.quadraticCurveTo(cx, 8, cx - 12, 14); c.fill(); c.fillStyle = shade(metal, -30); c.fillRect(cx - 2, 7, 4, 6); }
    else if (kind === 'bar') { c.fillStyle = lin(c, cx - 2, 0, cx + 2, 0, ['#c04a36', '#a03a2a', '#6a2418']); c.fillRect(cx - 1.4, 6, 2.8, gy); c.fillRect(cx - 1.4, 6, 6, 2.6); }
    else if (kind === 'blade') { handle(gy - 6, gy + 6, 3, '#2e2620'); c.fillStyle = shade(metal, -20); c.fillRect(cx - 4, gy - 7, 8, 2); steel([[cx - 2.4, gy - 7], [cx - 2.6, 10], [cx + 1, 2], [cx + 3, 10], [cx + 2.6, gy - 7]]); }
    else if (kind === 'spear') { handle(10, H, 2.2); steel([[cx, 0], [cx + 3, 7], [cx + 1.6, 12], [cx - 1.6, 12], [cx - 3, 7]]); }
    else if (kind === 'club' || kind === 'baton') {
      const col = kind === 'baton' ? '#2e3438' : (id === 'club' ? '#7a5a3a' : '#6a5440');
      c.fillStyle = lin(c, cx - 4, 0, cx + 4, 0, [shade(col, 18), col, shade(col, -30)]); c.beginPath(); c.moveTo(cx - 1.6, gy + 6); c.lineTo(cx - 4, 8); c.quadraticCurveTo(cx, 3, cx + 4, 8); c.lineTo(cx + 1.6, gy + 6); c.fill();
      if (/spike/.test(id)) { c.fillStyle = '#b8b8b0'; for (let k = 0; k < 6; k++) { const y = 9 + k * 3.6, sx = k % 2 ? cx + 3.6 : cx - 3.6; c.fillRect(sx - (k % 2 ? 0 : 3), y, 3, 1); } }
      if (kind === 'baton') { c.fillStyle = '#3cc8c8'; c.fillRect(cx - 3, 7, 6, 2); c.fillRect(cx - 2.6, 14, 5.2, 1.2); const g = c.createRadialGradient(cx, 7, 0, cx, 7, 7); g.addColorStop(0, 'rgba(120,255,255,0.7)'); g.addColorStop(1, 'rgba(120,255,255,0)'); c.fillStyle = g; c.fillRect(cx - 7, 0, 14, 14); }
    }
    else if (kind === 'bow' || kind === 'crossbow') {
      if (kind === 'crossbow') { c.fillStyle = lin(c, cx - 3, 0, cx + 3, 0, ['#7a5a3a', '#5a4028', '#3a2818']); c.fillRect(cx - 2, 10, 4, gy - 6); }
      c.strokeStyle = '#7a5a36'; c.lineWidth = 2.4;
      if (kind === 'crossbow') { c.beginPath(); c.moveTo(cx - 12, 18); c.quadraticCurveTo(cx, 4, cx + 12, 18); c.stroke(); }
      if (kind === 'bow') { c.strokeStyle = '#7a5a36'; c.beginPath(); c.moveTo(cx, 2); c.quadraticCurveTo(cx + 7, 24, cx, gy + 6); c.stroke(); c.strokeStyle = 'rgba(230,225,210,0.7)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(cx, 2); c.lineTo(cx, gy + 6); c.stroke(); }
      else { c.strokeStyle = 'rgba(230,225,210,0.7)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(cx - 12, 18); c.lineTo(cx, 24); c.lineTo(cx + 12, 18); c.stroke(); }
    }
    else { // guns: barrel up, grip at the bottom
      const len = kind === 'pistol' ? 16 : kind === 'shotgun' ? 34 : 38, bwid = kind === 'shotgun' ? 3.6 : 2.6;
      const top = gy - len;
      c.fillStyle = lin(c, cx - 2, 0, cx + 2, 0, ['#6a6e72', '#3a3e42', '#1e2022']); c.fillRect(cx - bwid / 2, top, bwid, len);
      c.fillStyle = '#111'; c.fillRect(cx - bwid / 2 + 0.6, top, bwid - 1.2, 1.2);
      if (kind === 'pistol') { c.fillStyle = '#2a2c2e'; rrect(c, cx - 3, gy - 9, 6, 10, 1.5); c.fill(); c.fillStyle = '#4a3e34'; rrect(c, cx - 2.6, gy - 1, 5.2, 8, 1.5); c.fill(); }
      else {
        c.fillStyle = lin(c, cx - 3, 0, cx + 3, 0, [shade(color || '#5a4a3a', 16), color || '#5a4a3a', shade(color || '#5a4a3a', -30)]);
        rrect(c, cx - 3, gy - 16, 6, 12, 2); c.fill(); // foregrip
        c.fillStyle = '#2a2c2e'; c.fillRect(cx - 2.6, gy - 4, 5.2, 6);
        c.fillStyle = lin(c, cx - 3.5, 0, cx + 3.5, 0, [shade(color || '#5a4a3a', 12), shade(color || '#5a4a3a', -6), shade(color || '#5a4a3a', -34)]); poly(c, [[cx - 2.6, gy + 2], [cx + 2.6, gy + 2], [cx + 3.6, H - 1], [cx - 3.6, H - 1]], c.fillStyle); // stock
        if (kind === 'rifle') { c.fillStyle = '#1e2022'; rrect(c, cx - 2, gy - 24, 4, 7, 1.5); c.fill(); }
      }
    }
  }, { finish: false });
  return key;
}
