// All game art is drawn here with code (no external image files), so it is
// 100% original and free to use. Textures are drawn at 2x resolution (R) so
// they stay sharp on phone screens; sprites are shown at scale 1/R.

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

function rrect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}
function ell(c, x, y, rx, ry, fill) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); }
function shadow(c, x, y, rx, ry, a = 0.35) { ell(c, x, y, rx, ry, `rgba(0,0,0,${a})`); }
function speckle(c, x, y, w, h, n, colors, size = [1, 2.5]) {
  for (let i = 0; i < n; i++) { c.fillStyle = pick(colors); const s = rr(size[0], size[1]); c.fillRect(x + rnd() * w, y + rnd() * h, s, s); }
}

function makeTex(scene, key, w, h, draw) {
  const t = scene.textures.createCanvas(key, Math.ceil(w * R), Math.ceil(h * R));
  const c = t.getContext();
  c.save(); c.scale(R, R); draw(c, w, h); c.restore();
  t.refresh();
  return t;
}

// ---------- ground tiles ----------
export const T = { GRASS: 0, DRY: 4, DIRT: 6, ASPH: 7, ASPH_CRACK: 8, ROAD_H: 9, ROAD_V: 10, WALK: 11, FLOOR_WOOD: 12, FLOOR_TILE: 13, RUBBLE: 14, PATH: 15 };

function drawTile(c, i) {
  const S = TILE;
  const base = (col, n, cols) => { c.fillStyle = col; c.fillRect(0, 0, S, S); speckle(c, 0, 0, S, S, n, cols); };
  if (i <= 3) { // grass variants
    base(['#4c5c37', '#4d5d37', '#4b5b36', '#4d5d38'][i], 160, ['#3e4c2c', '#5c6c40', '#56663a', '#435230']);
    for (let k = 0; k < 14; k++) { c.strokeStyle = pick(['#62743f', '#3a4728', '#6b7a45']); c.lineWidth = 1; const x = rnd() * S, y = rnd() * S; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rr(-2, 2), y - rr(3, 6)); c.stroke(); }
    if (i === 3) { for (let k = 0; k < 3; k++) ell(c, rnd() * S, rnd() * S, 1.5, 1.5, pick(['#b8a04a', '#c8c0a0', '#9a5a5a'])); }
  } else if (i <= 5) { // dry grass
    base(i === 4 ? '#625f3c' : '#646040', 170, ['#5a5636', '#7c7650', '#625e3a', '#847c52']);
  } else if (i === 6) { base('#6b5a42', 200, ['#5c4c36', '#7a684c', '#62523c']); }
  else if (i === 15) { base('#6e5e46', 180, ['#5c4c36', '#7a6a4e', '#857560']); }
  else if (i >= 7 && i <= 10) { // asphalt
    base('#3d3f40', 260, ['#353738', '#454748', '#4a4a48', '#323435']);
    if (i === 8) { c.strokeStyle = '#26282a'; c.lineWidth = 1.2; c.beginPath(); let x = rr(5, 20), y = rr(5, 20); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rr(3, 10); y += rr(-2, 10); c.lineTo(x, y); } c.stroke(); ell(c, rr(20, 44), rr(20, 44), rr(6, 10), rr(3, 6), 'rgba(30,32,34,0.6)'); }
    if (i === 9) { c.fillStyle = '#a89a5a'; for (let x = 4; x < S; x += 32) c.fillRect(x, S / 2 - 2, 18, 4); }
    if (i === 10) { c.fillStyle = '#a89a5a'; for (let y = 4; y < S; y += 32) c.fillRect(S / 2 - 2, y, 4, 18); }
  } else if (i === 11) { // sidewalk
    base('#7a776e', 160, ['#6e6b62', '#86827a', '#73706a']);
    c.strokeStyle = '#5e5c55'; c.lineWidth = 1; c.strokeRect(0.5, 0.5, 31, 31); c.strokeRect(32.5, 0.5, 31, 31); c.strokeRect(0.5, 32.5, 31, 31); c.strokeRect(32.5, 32.5, 31, 31);
    for (let k = 0; k < 4; k++) { c.fillStyle = '#56663a'; c.fillRect(rr(0, S), rr(0, S), 2, rr(2, 5)); }
  } else if (i === 12) { // wooden floor
    c.fillStyle = '#6a5038'; c.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 10.67) { c.fillStyle = pick(['#6e533a', '#634a33', '#735840']); c.fillRect(0, y, S, 10); c.fillStyle = '#4a3624'; c.fillRect(0, y + 10, S, 0.8); c.fillRect(rr(0, S), y, 0.8, 10); }
    speckle(c, 0, 0, S, S, 60, ['#55402c', '#7e6448']);
  } else if (i === 13) { // tiled floor
    c.fillStyle = '#8a8478'; c.fillRect(0, 0, S, S);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = pick(['#8e887c', '#847e72', '#7a7468', '#948e80']); c.fillRect(x * 16 + 0.5, y * 16 + 0.5, 15, 15); }
    speckle(c, 0, 0, S, S, 80, ['#5a554c', '#6a6458']);
  } else if (i === 14) { // rubble
    base('#5e5a52', 120, ['#4e4a44', '#6e6a62']);
    for (let k = 0; k < 10; k++) { c.fillStyle = pick(['#7a7468', '#6a645a', '#8a8478', '#5a3a2a']); c.beginPath(); const x = rnd() * S, y = rnd() * S, s = rr(2, 6); c.moveTo(x, y); c.lineTo(x + s, y + rr(-2, 2)); c.lineTo(x + rr(0, s), y + s); c.fill(); }
  }
}

// ---------- characters ----------
function drawHuman(c, f, opt) {
  // f: 0 idle, 1 step A, 2 step B.  Canvas 48x64. Feet at y ~ 60.
  const cx = 24;
  const legA = f === 1 ? -3 : f === 2 ? 3 : 0;
  shadow(c, cx, 59, 14, 4.5);
  c.fillStyle = opt.pants;
  rrect(c, cx - 9, 40 + Math.max(0, legA), 7, 18 - Math.abs(legA) * 0.5, 2); c.fill();
  rrect(c, cx + 2, 40 + Math.max(0, -legA), 7, 18 - Math.abs(legA) * 0.5, 2); c.fill();
  c.fillStyle = opt.boots;
  rrect(c, cx - 10, 55 + Math.max(0, legA) * 0.3, 9, 5, 2); c.fill();
  rrect(c, cx + 1, 55 + Math.max(0, -legA) * 0.3, 9, 5, 2); c.fill();
  if (opt.pack) { c.fillStyle = opt.pack; rrect(c, cx - 14, 20, 28, 20, 5); c.fill(); c.fillStyle = shade(opt.pack, -20); c.fillRect(cx - 14, 34, 28, 3); }
  c.fillStyle = opt.shirt; rrect(c, cx - 12, 22, 24, 22, 6); c.fill();
  c.fillStyle = shade(opt.shirt, -18); c.fillRect(cx - 12, 38, 24, 6);
  c.fillStyle = shade(opt.shirt, 14); c.fillRect(cx - 1, 23, 2, 16);
  if (opt.straps) { c.fillStyle = opt.straps; c.fillRect(cx - 8, 22, 3, 18); c.fillRect(cx + 5, 22, 3, 18); }
  if (opt.belt) { c.fillStyle = opt.belt; c.fillRect(cx - 12, 40, 24, 3); c.fillStyle = '#a89a6a'; c.fillRect(cx - 2, 40, 4, 3); }
  const armA = opt.zombie ? 0 : (f === 1 ? 2 : f === 2 ? -2 : 0);
  c.fillStyle = opt.sleeve;
  if (opt.zombie) {
    rrect(c, cx - 15, 24, 7, 12, 3); c.fill(); rrect(c, cx + 8, 24, 7, 12, 3); c.fill();
    c.fillStyle = opt.skin; rrect(c, cx - 15, 33, 7, 9, 3); c.fill(); rrect(c, cx + 8, 33, 7, 9, 3); c.fill();
  } else {
    rrect(c, cx - 16, 24 + armA, 6, 15, 3); c.fill(); rrect(c, cx + 10, 24 - armA, 6, 15, 3); c.fill();
    ell(c, cx - 13, 40 + armA, 3.4, 3.4, opt.skin); ell(c, cx + 13, 40 - armA, 3.4, 3.4, opt.skin);
  }
  c.fillStyle = shade(opt.skin, -25); rrect(c, cx - 4, 18, 8, 6, 2); c.fill();
  ell(c, cx, 12, 10, 10.5, opt.skin);
  ell(c, cx - 3.5, 13, 1.6, opt.zombie ? 1.2 : 1.8, opt.eyes || '#1e1a18'); ell(c, cx + 3.5, 13, 1.6, opt.zombie ? 1.2 : 1.8, opt.eyes || '#1e1a18');
  if (opt.zombie) { c.fillStyle = '#3a1e1e'; c.fillRect(cx - 3, 18, 6, 1.6); speckle(c, cx - 9, 4, 18, 18, 10, ['#5a6a40', '#4a2a2a']); }
  else { c.fillStyle = shade(opt.skin, -30); c.fillRect(cx - 2, 18, 4, 1); }
  if (opt.hat) { c.fillStyle = opt.hat; c.beginPath(); c.ellipse(cx, 7, 10.5, 7.5, 0, Math.PI, 0); c.fill(); c.fillRect(cx - 10.5, 6, 21, 4); c.fillStyle = shade(opt.hat, -20); c.fillRect(cx - 10.5, 8.5, 21, 2); }
  if (opt.hair) { c.fillStyle = opt.hair; c.beginPath(); c.ellipse(cx, 6, 9, 5, 0, Math.PI, 0); c.fill(); c.fillRect(cx - 9, 5, 3, 7); c.fillRect(cx + 6, 5, 3, 6); }
  if (opt.torn) { c.fillStyle = opt.torn; for (let k = 0; k < 5; k++) c.fillRect(cx - 12 + rnd() * 22, 26 + rnd() * 16, rr(2, 4), rr(2, 4)); }
}

function drawBoar(c, f) {
  const leg = f === 1 ? 2 : f === 2 ? -2 : 0;
  shadow(c, 32, 43, 24, 5);
  c.fillStyle = '#3a2a1e'; for (const [x, o] of [[16, leg], [24, -leg], [40, leg], [48, -leg]]) c.fillRect(x + o, 32, 5, 11);
  c.fillStyle = '#5a4030'; rrect(c, 8, 14, 44, 22, 10); c.fill();
  c.fillStyle = '#4a3226'; c.fillRect(12, 12, 30, 5); for (let k = 0; k < 8; k++) c.fillRect(12 + k * 4, 9 + (k % 2) * 2, 2, 5);
  c.fillStyle = '#5a4030'; rrect(c, 44, 16, 16, 16, 6); c.fill();
  c.fillStyle = '#7a5a4a'; rrect(c, 54, 22, 8, 8, 3); c.fill(); ell(c, 59, 26, 1, 1, '#2a1a10');
  c.fillStyle = '#e8e0d0'; c.fillRect(52, 29, 3, 4);
  ell(c, 50, 21, 1.6, 1.6, '#1a1210'); c.fillStyle = '#4a3226'; c.beginPath(); c.moveTo(46, 16); c.lineTo(49, 10); c.lineTo(51, 17); c.fill();
  c.fillStyle = '#3a2a1e'; c.fillRect(6, 18, 4, 2);
}

// ---------- world objects ----------
function drawOak(c, w, h, variant) {
  const cx = w / 2;
  shadow(c, cx + 6, h - 8, 34, 10, 0.32);
  c.fillStyle = '#4a3624'; c.beginPath(); c.moveTo(cx - 8, h - 6); c.lineTo(cx - 5, h - 50); c.lineTo(cx + 5, h - 50); c.lineTo(cx + 8, h - 6); c.fill();
  c.fillStyle = '#3a2a1c'; c.fillRect(cx + 1, h - 48, 3, 40);
  c.fillStyle = '#5a4430'; c.fillRect(cx - 12, h - 9, 24, 4);
  const greens = variant ? ['#3c4e2a', '#46582e', '#52643a', '#5e6e40'] : ['#34462a', '#3e5230', '#4a5e36', '#5a6a3c'];
  const blobs = [];
  for (let k = 0; k < 14; k++) blobs.push([cx + rr(-30, 30), rr(18, 62), rr(13, 22)]);
  blobs.sort((a, b) => a[1] - b[1]);
  for (let pass = 0; pass < 4; pass++) for (const [x, y, r] of blobs) ell(c, x + (pass === 0 ? 3 : -pass), y + (pass === 0 ? 5 : -pass * 1.5), r - pass * 3, (r - pass * 3) * 0.9, greens[pass]);
  speckle(c, cx - 36, 10, 72, 60, 90, ['#6a7a48', '#2a3a20', '#788a50']);
  if (variant) for (let k = 0; k < 6; k++) ell(c, cx + rr(-26, 26), rr(20, 60), 2, 2, '#8a6a30');
}
function drawPine(c, w, h) {
  const cx = w / 2;
  shadow(c, cx + 5, h - 8, 26, 8, 0.32);
  c.fillStyle = '#4a3624'; c.fillRect(cx - 5, h - 26, 10, 22);
  const cols = ['#2c3e2a', '#344832', '#3e5436', '#4a5e3c'];
  for (let k = 0; k < 5; k++) {
    const y = h - 22 - k * 19, wd = 36 - k * 6;
    c.fillStyle = cols[Math.min(3, k % 4)]; c.beginPath(); c.moveTo(cx - wd, y); c.lineTo(cx, y - 34); c.lineTo(cx + wd, y); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.moveTo(cx, y - 34); c.lineTo(cx + wd, y); c.lineTo(cx + 3, y); c.fill();
  }
  speckle(c, cx - 30, 10, 60, h - 40, 50, ['#5a6e48', '#22321e']);
}
function drawDeadTree(c, w, h) {
  const cx = w / 2;
  shadow(c, cx + 4, h - 7, 20, 6, 0.3);
  c.strokeStyle = '#4e4034'; c.lineCap = 'round';
  c.lineWidth = 9; c.beginPath(); c.moveTo(cx, h - 6); c.lineTo(cx + 2, h - 60); c.stroke();
  c.lineWidth = 5; c.beginPath(); c.moveTo(cx + 1, h - 36); c.lineTo(cx - 20, h - 62); c.moveTo(cx + 2, h - 48); c.lineTo(cx + 22, h - 74); c.moveTo(cx + 2, h - 58); c.lineTo(cx - 6, h - 84); c.stroke();
  c.lineWidth = 2.5; c.beginPath(); c.moveTo(cx - 20, h - 62); c.lineTo(cx - 28, h - 66); c.moveTo(cx + 22, h - 74); c.lineTo(cx + 30, h - 72); c.moveTo(cx - 14, h - 54); c.lineTo(cx - 16, h - 70); c.stroke();
  c.strokeStyle = '#6a5a4a'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 2, h - 8); c.lineTo(cx - 1, h - 56); c.stroke();
}
function drawRock(c, w, h, v) {
  shadow(c, w / 2 + 3, h - 8, w / 2 - 4, 8, 0.35);
  const pts = v ? [[6, h - 10], [10, 22], [26, 10], [48, 8], [64, 18], [70, h - 12], [50, h - 6], [20, h - 5]] : [[4, h - 12], [12, 20], [34, 6], [56, 14], [68, 30], [66, h - 8], [30, h - 4]];
  c.fillStyle = '#6e6c66'; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill();
  c.fillStyle = '#8c8a82'; c.beginPath(); c.moveTo(pts[1][0] + 3, pts[1][1] + 3); c.lineTo(pts[2][0], pts[2][1] + 3); c.lineTo(pts[3][0], pts[3][1] + 3); c.lineTo(w * 0.6, h * 0.5); c.lineTo(w * 0.3, h * 0.55); c.closePath(); c.fill();
  c.fillStyle = '#a09e96'; c.beginPath(); c.moveTo(pts[2][0] + 2, pts[2][1] + 4); c.lineTo(pts[3][0] - 3, pts[3][1] + 4); c.lineTo(w * 0.5, h * 0.4); c.closePath(); c.fill();
  c.strokeStyle = '#4e4c48'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(w * 0.45, h * 0.35); c.lineTo(w * 0.52, h * 0.6); c.lineTo(w * 0.48, h * 0.8); c.stroke();
  speckle(c, 10, 12, w - 20, h - 22, 40, ['#5a5852', '#9a9890', '#62705a']);
  c.fillStyle = '#5c6a3a'; for (let k = 0; k < 6; k++) c.fillRect(rr(8, w - 10), rr(h - 16, h - 8), 2, 3);
}
function drawBush(c, w, h, berries) {
  shadow(c, w / 2 + 2, h - 6, w / 2 - 4, 6, 0.3);
  const cols = ['#33462a', '#3e5330', '#4a6036', '#56693e'];
  for (let p = 0; p < 4; p++) for (let k = 0; k < 6; k++) ell(c, w / 2 + Math.cos(k * 1.1) * (14 - p * 2), h - 18 + Math.sin(k * 1.3) * 7 - p * 2, 11 - p * 1.5, 9 - p, cols[p]);
  speckle(c, 4, 4, w - 8, h - 10, 30, ['#6a7c48', '#26361e']);
  if (berries) for (let k = 0; k < 11; k++) { const x = rr(8, w - 8), y = rr(8, h - 12); ell(c, x, y, 2.4, 2.4, '#8a2232'); ell(c, x - 0.7, y - 0.7, 0.8, 0.8, '#e07a8a'); }
}
function drawMushrooms(c) {
  shadow(c, 20, 26, 16, 4, 0.25);
  for (const [x, y, s] of [[12, 22, 1], [24, 24, 1.25], [30, 18, 0.8], [18, 16, 0.7]]) {
    c.fillStyle = '#d8ccb0'; c.fillRect(x - 1.5 * s, y - 6 * s, 3 * s, 6 * s);
    c.fillStyle = '#9a6a4a'; c.beginPath(); c.ellipse(x, y - 6 * s, 6 * s, 4 * s, 0, Math.PI, 0); c.fill();
    ell(c, x - 2 * s, y - 8 * s, 1 * s, 0.8 * s, '#e8d8c0');
  }
}
function drawCrate(c, w, h) {
  shadow(c, w / 2 + 2, h - 5, w / 2 - 2, 6, 0.35);
  c.fillStyle = '#8a6a44'; c.fillRect(4, 6, w - 8, 16);
  c.fillStyle = '#9a7a50'; for (let x = 6; x < w - 8; x += 12) c.fillRect(x, 7, 10, 14);
  c.fillStyle = '#6e5234'; c.fillRect(4, 22, w - 8, h - 30);
  c.fillStyle = '#5a4228'; c.fillRect(4, 22, w - 8, 3); c.fillRect(4, h - 12, w - 8, 3);
  c.strokeStyle = '#4a3420'; c.lineWidth = 3; c.beginPath(); c.moveTo(6, 25); c.lineTo(w - 6, h - 10); c.stroke();
  c.fillStyle = '#3a3a3a'; c.fillRect(6, 24, 3, 3); c.fillRect(w - 9, 24, 3, 3); c.fillRect(6, h - 13, 3, 3); c.fillRect(w - 9, h - 13, 3, 3);
  c.fillStyle = '#c8b88a'; c.font = 'bold 7px sans-serif'; c.fillText('SUPPLY', w / 2 - 13, 17);
}
function drawBarrel(c, w, h) {
  shadow(c, w / 2 + 2, h - 5, 18, 5, 0.35);
  c.fillStyle = '#6a3e24'; rrect(c, 6, 10, w - 12, h - 16, 4); c.fill();
  c.fillStyle = '#7c4c2c'; c.fillRect(10, 12, 6, h - 20);
  c.fillStyle = '#4e2c18'; c.fillRect(6, 20, w - 12, 3); c.fillRect(6, h - 16, w - 12, 3);
  ell(c, w / 2, 10, (w - 12) / 2, 5, '#5a3420'); ell(c, w / 2, 10, (w - 18) / 2, 3.4, '#2e1c12');
  speckle(c, 6, 12, w - 12, h - 20, 40, ['#8a5a32', '#3e2414', '#a0622e']);
}
function drawCar(c, w, h, col) {
  shadow(c, w / 2 + 4, h - 10, w / 2 - 4, 12, 0.4);
  c.fillStyle = '#1e1e1e'; for (const x of [26, w - 40]) { rrect(c, x, h - 22, 18, 12, 3); c.fill(); }
  c.fillStyle = shade(col, -35); rrect(c, 6, 28, w - 12, h - 44, 8); c.fill();
  c.fillStyle = col; rrect(c, 8, 12, w - 16, 30, 10); c.fill();
  c.fillStyle = shade(col, -10); rrect(c, w * 0.3, 8, w * 0.4, 30, 6); c.fill();
  c.fillStyle = '#2a3236'; rrect(c, w * 0.32, 11, w * 0.13, 22, 3); c.fill(); rrect(c, w * 0.55, 11, w * 0.13, 22, 3); c.fill();
  c.strokeStyle = '#9aa8ae'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(w * 0.34, 14); c.lineTo(w * 0.42, 26); c.lineTo(w * 0.38, 31); c.moveTo(w * 0.42, 26); c.lineTo(w * 0.44, 15); c.stroke();
  c.fillStyle = '#22292c'; c.fillRect(w * 0.32, 32, w * 0.16, 8); c.fillRect(w * 0.52, 32, w * 0.16, 8);
  c.fillStyle = '#c8c09a'; c.fillRect(w - 14, 32, 6, 5); c.fillStyle = '#6a2020'; c.fillRect(8, 32, 6, 5);
  speckle(c, 10, 12, w - 20, h - 28, 50, ['#7a4224', '#5a3a28', shade(col, -40), shade(col, 20)], [1, 2.5]);
  for (let k = 0; k < 5; k++) ell(c, rr(14, w - 14), rr(14, h - 24), rr(5, 12), rr(2, 5), 'rgba(110,60,30,0.45)');
  c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(14, 14, w - 28, 3);
  c.strokeStyle = shade(col, -60); c.lineWidth = 1; c.beginPath(); c.moveTo(w * 0.75, 14); c.lineTo(w * 0.8, 24); c.lineTo(w * 0.78, 36); c.stroke();
}
function drawDrone(c, w, h) {
  shadow(c, w / 2 + 4, h - 12, w / 2 - 6, 12, 0.45);
  ell(c, w / 2, h - 14, w / 2 - 4, 14, 'rgba(30,26,22,0.55)');
  c.fillStyle = '#2e3438'; c.save(); c.translate(w / 2, h / 2); for (const a of [0.5, 2.6, -0.5, -2.6]) { c.save(); c.rotate(a); c.fillRect(0, -4, 56, 8); c.restore(); } c.restore();
  for (const [x, y, br] of [[18, 16, 0], [w - 18, 16, 0], [16, h - 22, 1], [w - 16, h - 20, 0]]) {
    ell(c, x, y, 13, 6, '#3a4246'); ell(c, x, y, 3, 2, '#1a1e20');
    c.fillStyle = '#5a646a'; if (!br) c.fillRect(x - 14, y - 1, 28, 2); else c.fillRect(x - 6, y - 1, 10, 2);
  }
  c.fillStyle = '#3c454a'; rrect(c, w / 2 - 30, h / 2 - 18, 60, 32, 12); c.fill();
  c.fillStyle = '#525e64'; rrect(c, w / 2 - 26, h / 2 - 18, 52, 18, 10); c.fill();
  c.fillStyle = '#6c7a82'; c.fillRect(w / 2 - 18, h / 2 - 15, 36, 2);
  ell(c, w / 2, h / 2 + 2, 7, 5, '#0e2a2e'); ell(c, w / 2, h / 2 + 2, 4, 3, '#44e0e0');
  for (const x of [w / 2 - 20, w / 2 + 20]) ell(c, x, h / 2 + 6, 2, 2, '#44e0e0');
  c.strokeStyle = '#1a1e20'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(w / 2 + 10, h / 2 - 14); c.lineTo(w / 2 + 16, h / 2 - 4); c.lineTo(w / 2 + 12, h / 2 + 8); c.stroke();
  speckle(c, w / 2 - 30, h / 2 - 18, 60, 32, 40, ['#22282a', '#6a7478', '#3a2a1a']);
  for (let k = 0; k < 8; k++) { c.fillStyle = pick(['#5a646a', '#3a4246', '#44e0e0']); c.fillRect(rr(4, w - 8), rr(h - 26, h - 6), rr(2, 4), rr(1, 3)); }
}
const WALL_STYLES = { fence: ['#8a6a44', '#6a5034', '#503a24'], concrete: ['#8a857a', '#6e695f', '#5c574e'], brick: ['#8a6a5a', '#7a4a3a', '#5e3a2e'], cabin: ['#7a6248', '#5e4630', '#4a3624'],
  wood: ['#8a6a44', '#6a5034', '#503a24'], stone: ['#8a8a84', '#6a6a64', '#54544e'] };
function drawWall(c, w, h, style) {
  // block: cap (top) 0..52, face 52..112 (logical 64x112)
  const S = WALL_STYLES[style];
  const faceY = 52;
  c.fillStyle = S[0]; c.fillRect(0, 0, w, faceY);
  speckle(c, 0, 0, w, faceY, 50, [shade(S[0], -14), shade(S[0], 12)]);
  c.fillStyle = shade(S[0], -24); c.fillRect(0, faceY - 3, w, 3);
  c.fillStyle = S[1]; c.fillRect(0, faceY, w, h - faceY);
  if (style === 'brick') { c.fillStyle = S[2]; for (let y = faceY + 6, r = 0; y < h; y += 8, r++) { c.fillRect(0, y, w, 1.2); for (let x = (r % 2) * 8; x < w; x += 16) c.fillRect(x, y - 7, 1.2, 7); } }
  if (style === 'cabin' || style === 'wood') { c.fillStyle = S[2]; for (let y = faceY + 10; y < h; y += 10) c.fillRect(0, y, w, 2); c.fillStyle = shade(S[1], 15); for (let y = faceY + 3; y < h; y += 10) c.fillRect(0, y, w, 2); c.fillStyle = shade(S[0], 10); for (let x = 2; x < w; x += 10) c.fillRect(x, 4, 7, faceY - 8); }
  if (style === 'stone') { c.strokeStyle = S[2]; c.lineWidth = 1.2; for (let y = faceY, r = 0; y < h; y += 14, r++) for (let x = (r % 2) * 10 - 10; x < w; x += 20) c.strokeRect(x + 0.5, y + 0.5, 19, 13); }
  if (style === 'concrete') { c.fillStyle = S[2]; c.fillRect(0, faceY + 26, w, 1); speckle(c, 0, faceY, w, h - faceY, 60, ['#4e4a42', '#7c776c', '#3e4a2e']); c.fillStyle = 'rgba(40,36,30,0.35)'; c.fillRect(rr(4, 40), faceY, rr(3, 8), h - faceY); }
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, h - 6, w, 6);
  for (let k = 0; k < 6; k++) ell(c, rr(0, w), h - rr(2, 10), rr(3, 7), rr(1.5, 3), 'rgba(70,90,50,0.55)');
}
function drawBrokenWall(c, w, h, style) {
  drawWall(c, w, h, style);
  c.globalCompositeOperation = 'destination-out';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, rr(30, 50));
  for (let x = w; x >= 0; x -= 8) c.lineTo(x, rr(28, 46));
  c.closePath(); c.fill();
  c.globalCompositeOperation = 'source-over';
}
function drawVWall(c, w, h, style) {
  // a wall running up/down the screen: a narrow strip of cap with a small face at the bottom
  const x0 = 21, ww = 22;
  c.save(); c.beginPath(); c.rect(x0, 0, ww, h); c.clip(); drawWall(c, w, h, style); c.restore();
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x0 + ww - 3, 0, 3, 52);
  c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x0, 0, 2, 52);
}
// Player-built walls connect to their neighbours. mask bits: 1 = north, 2 = east, 4 = south, 8 = west.
// The texture is 64 x 124 with its bottom on the tile's bottom edge; the wall is 22 wide and 60 tall.
export function wallTex(scene, style, mask) {
  const key = `wallm_${style}_${mask}`;
  if (scene.textures.exists(key)) return key;
  const S = WALL_STYLES[style]; const HT = 60, A = 21, B = 43;
  seed = 500 + mask * 7 + style.length;
  if (style === 'fence') { makeTex(scene, key, 64, 124, c => drawFence(c, mask)); return key; }
  makeTex(scene, key, 64, 124, c => {
    const piece = (x1, x2, g1, g2, face, lip = true) => {
      // cap (top surface) sits HT above the ground footprint, which maps to texture y = g
      c.fillStyle = S[0]; c.fillRect(x1, g1, x2 - x1, g2 - g1);
      if (style === 'wood') { c.fillStyle = shade(S[0], 12); for (let x = x1 + 2; x < x2 - 2; x += 7) c.fillRect(x, g1 + 1, 4, g2 - g1 - 2); }
      speckle(c, x1, g1, x2 - x1, g2 - g1, (x2 - x1) * (g2 - g1) / 40, [shade(S[0], -14), shade(S[0], 12)]);
      if (!face) return;
      const y0 = g2, y1 = g2 + HT;
      if (lip) { c.fillStyle = shade(S[0], -26); c.fillRect(x1, y0 - 2, x2 - x1, 2); }
      c.fillStyle = S[1]; c.fillRect(x1, y0, x2 - x1, HT);
      if (style === 'wood') { c.fillStyle = S[2]; for (let y = y0 + 10; y < y1; y += 10) c.fillRect(x1, y, x2 - x1, 2); c.fillStyle = shade(S[1], 14); for (let y = y0 + 3; y < y1; y += 10) c.fillRect(x1, y, x2 - x1, 2); }
      else { c.strokeStyle = S[2]; c.lineWidth = 1.2; for (let y = y0, r = 0; y < y1; y += 14, r++) for (let x = (r % 2) * 10 - 20; x < 64; x += 20) { const lx = Math.max(x, x1), rx = Math.min(x + 19, x2); if (rx > lx) c.strokeRect(lx + 0.5, y + 0.5, rx - lx, Math.min(13, y1 - y - 1)); } }
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x1, y1 - 6, x2 - x1, 6);
    };
    if (mask & 1) piece(A, B, 0, A, false);
    if (mask & 8) piece(0, A, A, B, true);
    if (mask & 2) piece(B, 64, A, B, true);
    piece(A, B, A, B, !(mask & 4));
    if (mask & 4) piece(A, B, B, 64, true, false); // no dark edge here: the wall below continues the line
    // soft side shading on vertical runs
    if (mask & 5) { c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(B - 2, (mask & 1) ? 0 : A, 2, ((mask & 4) ? 64 : B) - ((mask & 1) ? 0 : A)); }
  });
  return key;
}
function drawFence(c, mask) {
  // ground point (x, g) sits at texture y = g + 60; rails at two heights above it
  const post = (x, g) => { shadow(c, x + 2, g + 61, 5, 2, 0.3); c.fillStyle = '#5a4028'; c.fillRect(x - 3, g + 60 - 30, 6, 30); c.fillStyle = '#8a6a44'; c.fillRect(x - 3, g + 60 - 32, 6, 4); };
  const railH = (x1, x2, g) => { for (const hgt of [24, 12]) { c.fillStyle = '#7a5a38'; c.fillRect(x1, g + 60 - hgt, x2 - x1, 4); c.fillStyle = '#4a3420'; c.fillRect(x1, g + 60 - hgt + 4, x2 - x1, 1); } };
  const railV = (g1, g2, x) => { for (const hgt of [24, 12]) { c.fillStyle = '#7a5a38'; c.fillRect(x - 2, g1 + 60 - hgt, 4, g2 - g1); } };
  if (mask & 1) railV(0, 32, 32);
  if (mask & 8) railH(0, 32, 32);
  if (mask & 2) railH(32, 64, 32);
  post(32, 32);
  if (mask & 4) railV(32, 64, 32);
}
// Doors sit in a wall line. dir 'h' = in a left-right wall, 'v' = in an up-down wall.
export function doorTex(scene, dir, open) {
  const key = `door_${dir}_${open ? 1 : 0}`;
  if (scene.textures.exists(key)) return key;
  const S = WALL_STYLES.wood; const HT = 60, A = 21, B = 43;
  makeTex(scene, key, 64, 124, c => {
    const post = (x1, x2, g1, g2) => { c.fillStyle = S[0]; c.fillRect(x1, g1, x2 - x1, g2 - g1); c.fillStyle = S[1]; c.fillRect(x1, g2, x2 - x1, HT); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x1, g2 + HT - 6, x2 - x1, 6); };
    const leaf = (x1, x2, y1, y2) => {
      c.fillStyle = '#6a4a2c'; c.fillRect(x1, y1, x2 - x1, y2 - y1);
      c.fillStyle = '#7e5a36'; for (let x = x1 + 1; x < x2 - 1; x += 7) c.fillRect(x, y1 + 2, 5, y2 - y1 - 4);
      c.fillStyle = '#4a3420'; c.fillRect(x1, y1 + 8, x2 - x1, 3); c.fillRect(x1, y2 - 12, x2 - x1, 3);
    };
    if (dir === 'h') {
      post(0, 8, A, B); post(56, 64, A, B);
      c.fillStyle = shade(S[0], -10); c.fillRect(0, A, 64, 6); // lintel beam
      if (!open) { leaf(8, 56, B, B + HT); c.fillStyle = '#c8a84a'; c.fillRect(48, B + 30, 4, 4); c.fillStyle = '#7e5a36'; c.fillRect(8, A + 6, 48, B - A - 6); }
      else { leaf(8, 14, A + 4, B + HT - 4); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(14, A + 6, 3, B + HT - A - 10); }
    } else {
      post(A, B, 0, 8); post(A, B, 56, 64);
      if (!open) { c.fillStyle = '#7e5a36'; c.fillRect(A, 8, B - A, 48); c.fillStyle = '#4a3420'; for (let y = 14; y < 56; y += 8) c.fillRect(A, y, B - A, 2); c.fillStyle = '#6a4a2c'; c.fillRect(A, 56, B - A, 2); }
      else { c.fillStyle = '#7e5a36'; c.fillRect(B, 8, 6, 40); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(B + 6, 8, 2, 40); }
    }
  });
  return key;
}
function drawWindowWall(c, w, h, style) {
  drawWall(c, w, h, style);
  const y = 66;
  c.fillStyle = '#1c1e20'; c.fillRect(14, y, 36, 26);
  c.fillStyle = '#3a4448'; c.beginPath(); c.moveTo(14, y); c.lineTo(30, y); c.lineTo(20, y + 12); c.lineTo(14, y + 20); c.fill();
  c.fillStyle = '#4a3a2a'; c.fillRect(12, y - 2, 40, 3); c.fillRect(12, y + 25, 40, 3);
}

function drawBuildingTex(c, key, w, h) {
  if (key === 'b_workbench') {
    shadow(c, w / 2, h - 6, w / 2 - 4, 8);
    c.fillStyle = '#4a3624'; for (const x of [10, w - 18]) c.fillRect(x, 30, 8, h - 36);
    c.fillStyle = '#8a6a44'; c.fillRect(4, 16, w - 8, 18);
    c.fillStyle = '#6a5034'; c.fillRect(4, 34, w - 8, 8);
    for (let x = 6; x < w - 8; x += 14) { c.fillStyle = '#9a7a50'; c.fillRect(x, 17, 12, 16); }
    c.fillStyle = '#8c9298'; c.fillRect(20, 20, 18, 4); c.fillStyle = '#4a3624'; c.fillRect(36, 19, 10, 6);
    c.fillStyle = '#7a7e84'; c.fillRect(70, 18, 6, 12); c.fillRect(66, 18, 14, 4);
    c.fillStyle = '#6a6e74'; c.fillRect(w - 36, 22, 16, 8); c.fillStyle = '#3a3e42'; c.fillRect(w - 34, 24, 12, 4);
  } else if (key === 'b_workbench_v') {
    shadow(c, w / 2, h - 6, w / 2 - 6, 10);
    c.fillStyle = '#4a3624'; for (const y of [40, h - 14]) { c.fillRect(12, y, 6, 14); c.fillRect(w - 18, y, 6, 14); }
    c.fillStyle = '#6a5034'; c.fillRect(8, h - 30, w - 16, 12);
    c.fillStyle = '#8a6a44'; c.fillRect(8, 14, w - 16, h - 44);
    for (let y = 16; y < h - 32; y += 14) { c.fillStyle = '#9a7a50'; c.fillRect(10, y, w - 20, 12); }
    c.fillStyle = '#8c9298'; c.fillRect(20, 26, 4, 18); c.fillStyle = '#4a3624'; c.fillRect(19, 42, 6, 10);
    c.fillStyle = '#7a7e84'; c.fillRect(34, 60, 12, 6); c.fillRect(38, 56, 4, 14);
    c.fillStyle = '#6a6e74'; c.fillRect(24, h - 60, 16, 10); c.fillStyle = '#3a3e42'; c.fillRect(26, h - 58, 12, 6);
  } else if (key === 'b_campfire') {
    shadow(c, w / 2, h - 12, 24, 7);
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; ell(c, w / 2 + Math.cos(a) * 20, h - 22 + Math.sin(a) * 9, 6, 4.5, pick(['#7a7872', '#8a8882', '#6a6862'])); }
    c.fillStyle = '#4a3624'; c.save(); c.translate(w / 2, h - 22); c.rotate(0.4); c.fillRect(-14, -3, 28, 6); c.rotate(-0.8); c.fillRect(-14, -3, 28, 6); c.restore();
    ell(c, w / 2, h - 22, 8, 4, '#2a1a10');
  } else if (key === 'b_furnace') {
    shadow(c, w / 2, h - 6, w / 2 - 4, 7);
    c.fillStyle = '#6a6862'; rrect(c, 6, 10, w - 12, h - 16, 8); c.fill();
    c.fillStyle = '#8a8882'; rrect(c, 6, 10, w - 12, 20, 8); c.fill();
    speckle(c, 8, 12, w - 16, h - 20, 50, ['#5a5852', '#9a9890']);
    c.fillStyle = '#2a1a12'; rrect(c, w / 2 - 12, h - 32, 24, 18, 6); c.fill();
    c.fillStyle = '#e07a2a'; rrect(c, w / 2 - 9, h - 26, 18, 10, 4); c.fill();
    c.fillStyle = '#f0c04a'; c.fillRect(w / 2 - 5, h - 22, 10, 4);
    c.fillStyle = '#3a3a3a'; c.fillRect(w / 2 - 4, 0, 8, 12);
  } else if (key === 'b_chest') {
    shadow(c, w / 2, h - 5, w / 2 - 4, 6);
    c.fillStyle = '#7a5a36'; rrect(c, 6, 12, w - 12, 14, 5); c.fill();
    c.fillStyle = '#5e4428'; c.fillRect(6, 24, w - 12, h - 32);
    c.fillStyle = '#4a4e54'; c.fillRect(6, 22, w - 12, 3); c.fillRect(12, 12, 4, h - 20); c.fillRect(w - 16, 12, 4, h - 20);
    c.fillStyle = '#c8a84a'; c.fillRect(w / 2 - 3, 22, 6, 7);
  } else if (key.startsWith('b_garden')) {
    const stage = +key.slice(-1);
    c.fillStyle = '#4a3624'; c.fillRect(0, 6, w, h - 6);
    c.fillStyle = '#3a2a1a'; c.fillRect(5, 11, w - 10, h - 16);
    for (let y = 18; y < h - 8; y += 14) { c.fillStyle = '#4a3420'; c.fillRect(8, y, w - 16, 5); }
    speckle(c, 6, 12, w - 12, h - 18, 120, ['#2e2014', '#5a4230']);
    c.fillStyle = '#5a4430'; c.fillRect(0, 6, w, 5);
    if (stage >= 1) for (let y = 22; y < h - 8; y += 14) for (let x = 16; x < w - 10; x += 16) {
      if (stage === 1) { c.fillStyle = '#6a8a3a'; c.fillRect(x, y - 5, 2, 6); c.fillRect(x - 3, y - 6, 4, 2); c.fillRect(x + 1, y - 7, 4, 2); }
      else { for (let p = 0; p < 3; p++) ell(c, x, y - 4 - p, 7 - p * 1.5, 5 - p, ['#33462a', '#46602e', '#56703c'][p]); for (let b = 0; b < 3; b++) ell(c, x + rr(-5, 5), y - rr(2, 8), 1.8, 1.8, '#a02a3a'); }
    }
  } else if (key === 'b_floor') {
    c.fillStyle = '#3a2818'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { c.fillStyle = pick(['#86643e', '#7c5c38', '#8e6c44']); c.fillRect(1, y + 1, w - 2, 14); c.fillStyle = '#3a2818'; c.fillRect(rr(8, w - 8), y + 6, 2, 2); }
  } else if (key === 'b_scaffold') {
    c.strokeStyle = '#8a6a44'; c.lineWidth = 3;
    c.strokeRect(4, 8, w - 8, h - 14);
    c.beginPath(); c.moveTo(4, 8); c.lineTo(w - 4, h - 6); c.moveTo(w - 4, 8); c.lineTo(4, h - 6); c.stroke();
    c.fillStyle = 'rgba(200,170,90,0.25)'; c.fillRect(4, 8, w - 8, h - 14);
    c.fillStyle = '#c8a84a'; for (let x = 4; x < w - 8; x += 16) { c.fillRect(x, h - 10, 8, 4); }
  }
}

function drawSign(c, w, h) {
  shadow(c, w / 2, h - 5, 16, 5);
  c.fillStyle = '#4a3624'; c.fillRect(w / 2 - 3, 20, 6, h - 24);
  c.fillStyle = '#8a6a44'; c.beginPath(); c.moveTo(4, 10); c.lineTo(w - 14, 10); c.lineTo(w - 2, 20); c.lineTo(w - 14, 30); c.lineTo(4, 30); c.closePath(); c.fill();
  c.fillStyle = '#6a5034'; c.fillRect(4, 26, w - 18, 4);
  c.fillStyle = '#e8d8a8'; c.font = 'bold 9px sans-serif'; c.fillText('TRAVEL', 8, 24);
}
function drawBag(c, w, h) {
  shadow(c, w / 2, h - 4, 15, 5);
  c.fillStyle = '#6a5038'; rrect(c, 6, 10, w - 12, h - 16, 7); c.fill();
  c.fillStyle = '#7e6244'; rrect(c, 8, 8, w - 16, 12, 5); c.fill();
  c.fillStyle = '#4a3624'; c.fillRect(w / 2 - 2, 8, 4, h - 14);
  c.fillStyle = '#c8a84a'; c.fillRect(w / 2 - 3, 20, 6, 4);
}

// ---------- item icons (used by the HTML menus) ----------
function gear(c, x, y, r, col) {
  c.fillStyle = col; c.beginPath();
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, rr2 = k % 2 ? r * 0.78 : r; c.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
  c.closePath(); c.fill(); ell(c, x, y, r * 0.38, r * 0.38, shade(col, -60)); ell(c, x - r * 0.3, y - r * 0.35, r * 0.15, r * 0.12, shade(col, 50));
}
function toolIcon(c, head, headCol) {
  c.strokeStyle = '#6a4a2a'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(12, 40); c.lineTo(34, 10); c.stroke();
  c.fillStyle = headCol;
  if (head === 'axe') { c.beginPath(); c.moveTo(28, 10); c.lineTo(42, 6); c.lineTo(44, 22); c.lineTo(34, 18); c.closePath(); c.fill(); }
  else { c.beginPath(); c.moveTo(18, 8); c.quadraticCurveTo(34, 2, 46, 16); c.lineTo(42, 18); c.quadraticCurveTo(34, 10, 22, 12); c.closePath(); c.fill(); }
}
const ICON = {
  wood(c) { for (const [y, l] of [[30, 30], [18, 26]]) { c.fillStyle = '#7a5a3a'; rrect(c, 8, y, l, 11, 5); c.fill(); ell(c, 8 + l, y + 5.5, 5.5, 5.5, '#c8a070'); ell(c, 8 + l, y + 5.5, 2, 2, '#8a6a44'); } },
  stone(c) { ell(c, 18, 30, 11, 9, '#7a7872'); ell(c, 31, 26, 10, 9, '#8e8c86'); ell(c, 29, 23, 5, 3, '#a8a6a0'); },
  fiber(c) { c.strokeStyle = '#7c9a4a'; c.lineWidth = 2.5; for (let k = 0; k < 7; k++) { c.beginPath(); c.moveTo(16 + k * 2.5, 40); c.quadraticCurveTo(14 + k * 3, 20, 10 + k * 5, 8); c.stroke(); } c.fillStyle = '#8a6a44'; c.fillRect(14, 28, 20, 4); },
  scrap(c) { c.fillStyle = '#7a5236'; c.beginPath(); c.moveTo(8, 30); c.lineTo(22, 12); c.lineTo(34, 18); c.lineTo(40, 36); c.lineTo(20, 40); c.fill(); c.fillStyle = '#9aa0a6'; c.fillRect(18, 22, 16, 5); speckle(c, 10, 14, 28, 24, 20, ['#a0622e', '#5a3a20']); },
  cloth(c) { c.fillStyle = '#9a8f78'; c.beginPath(); c.moveTo(8, 14); c.lineTo(38, 10); c.lineTo(40, 36); c.lineTo(10, 40); c.fill(); c.strokeStyle = '#6e6450'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(12, 20); c.lineTo(36, 18); c.moveTo(12, 30); c.lineTo(37, 28); c.stroke(); },
  parts(c) { c.fillStyle = '#1e3a3a'; rrect(c, 8, 10, 32, 28, 4); c.fill(); c.strokeStyle = '#44e0e0'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(12, 16); c.lineTo(22, 16); c.lineTo(26, 24); c.lineTo(36, 24); c.moveTo(12, 32); c.lineTo(30, 32); c.stroke(); c.fillStyle = '#2a2e30'; c.fillRect(18, 20, 8, 8); ell(c, 36, 32, 2, 2, '#44e0e0'); },
  rope(c) { c.strokeStyle = '#b09a6a'; c.lineWidth = 4; for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(24, 24, 15 - k * 4, 12 - k * 3, 0, 0, Math.PI * 2); c.stroke(); } },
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
  stone_pick: c => toolIcon(c, 'pick', '#8c8a84'),
  metal_axe: c => toolIcon(c, 'axe', '#c0c8d0'),
  metal_pick: c => toolIcon(c, 'pick', '#c0c8d0'),
  club(c) { c.fillStyle = '#7a5a3a'; c.save(); c.translate(24, 24); c.rotate(-0.8); rrect(c, -20, -3, 40, 6, 3); c.fill(); rrect(c, 2, -6, 20, 12, 5); c.fill(); c.restore(); },
  spiked_club(c) { ICON.club(c); c.fillStyle = '#c0c8d0'; for (const [x, y] of [[30, 12], [36, 16], [28, 20], [38, 8]]) c.fillRect(x, y, 3, 3); },
  machete(c) { c.save(); c.translate(24, 24); c.rotate(-0.8); c.fillStyle = '#3a2a1a'; rrect(c, -20, -3, 12, 6, 2); c.fill(); c.fillStyle = '#c0c8d0'; c.beginPath(); c.moveTo(-8, -4); c.lineTo(20, -6); c.quadraticCurveTo(24, 0, 18, 4); c.lineTo(-8, 3); c.fill(); c.restore(); },
  shock_baton(c) { c.save(); c.translate(24, 24); c.rotate(-0.8); c.fillStyle = '#2a2e30'; rrect(c, -20, -4, 40, 8, 3); c.fill(); c.fillStyle = '#44e0e0'; c.fillRect(8, -3, 12, 6); c.restore(); c.strokeStyle = '#a0ffff'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(36, 6); c.lineTo(40, 12); c.lineTo(36, 14); c.lineTo(42, 20); c.stroke(); },
};

const iconCache = {};
export function itemIcon(id, color) {
  if (iconCache[id]) return iconCache[id];
  const cv = document.createElement('canvas'); cv.width = 96; cv.height = 96;
  const c = cv.getContext('2d'); c.scale(2, 2); seed = 99 + id.length;
  if (ICON[id]) ICON[id](c);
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
export function generateTextures(scene) {
  seed = 4242;
  makeTex(scene, 'tiles', TILE * 16, TILE, c => { for (let i = 0; i < 16; i++) { c.save(); c.translate(i * TILE, 0); c.beginPath(); c.rect(0, 0, TILE, TILE); c.clip(); drawTile(c, i); c.restore(); } });

  const survivor = { skin: '#c99b78', shirt: '#5e5a40', sleeve: '#56523a', pants: '#3c4150', boots: '#2a2420', pack: '#6a5034', straps: '#3a2a1a', belt: '#2a2018', hat: '#7a3a2a' };
  for (let f = 0; f < 3; f++) makeTex(scene, 'player' + f, 48, 64, c => drawHuman(c, f, survivor));
  const zs = [
    ['zombie', { zombie: 1, skin: '#7d8f63', shirt: '#4a5a6a', sleeve: '#43515e', pants: '#3a3430', boots: '#2a2420', torn: '#5a3a2a', hair: '#2a2620', eyes: '#d8d070' }],
    ['zombie2', { zombie: 1, skin: '#8a9a70', shirt: '#7a3a30', sleeve: '#6a322a', pants: '#2e3a4a', boots: '#1e1a18', torn: '#3a2a20', eyes: '#e0e070' }],
    ['zombie3', { zombie: 1, skin: '#6a7a54', shirt: '#5a5040', sleeve: '#4e4636', pants: '#2e2e2e', boots: '#1e1a18', torn: '#7a2a2a', hat: '#3a3a3a', eyes: '#f0a040' }],
  ];
  for (const [k, o] of zs) for (let f = 0; f < 3; f++) { seed = 77 + f; makeTex(scene, k + f, 48, 64, c => drawHuman(c, f, o)); }

  makeTex(scene, 'tree_oak', 96, 120, (c, w, h) => drawOak(c, w, h, 0));
  makeTex(scene, 'tree_oak2', 96, 120, (c, w, h) => drawOak(c, w, h, 1));
  makeTex(scene, 'tree_pine', 80, 130, drawPine);
  makeTex(scene, 'tree_dead', 70, 100, drawDeadTree);
  makeTex(scene, 'rock', 76, 52, (c, w, h) => drawRock(c, w, h, 0));
  makeTex(scene, 'rock2', 76, 52, (c, w, h) => drawRock(c, w, h, 1));
  makeTex(scene, 'bush', 52, 42, (c, w, h) => drawBush(c, w, h, true));
  makeTex(scene, 'shrub', 46, 36, (c, w, h) => drawBush(c, w, h, false));
  makeTex(scene, 'mushrooms', 40, 30, drawMushrooms);
  makeTex(scene, 'crate', 60, 54, drawCrate);
  makeTex(scene, 'barrel', 42, 54, drawBarrel);
  makeTex(scene, 'car_blue', 200, 96, (c, w, h) => drawCar(c, w, h, '#4a5e6e'));
  makeTex(scene, 'car_red', 200, 96, (c, w, h) => drawCar(c, w, h, '#7a3a32'));
  makeTex(scene, 'car_white', 200, 96, (c, w, h) => drawCar(c, w, h, '#a8a498'));
  makeTex(scene, 'drone', 130, 90, drawDrone);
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
  makeTex(scene, 'b_scaffold', 64, 64, (c, w, h) => drawBuildingTex(c, 'b_scaffold', w, h));
  makeTex(scene, 'sign', 60, 70, drawSign);
  makeTex(scene, 'ore', 76, 52, (c, w, h) => { drawRock(c, w, h, 1); for (let k = 0; k < 14; k++) { ell(c, rr(14, w - 14), rr(14, h - 16), rr(2, 4), rr(1.5, 3), pick(['#b0683a', '#c8783a', '#8a4a2a'])); } });
  for (let f = 0; f < 3; f++) makeTex(scene, 'boar' + f, 64, 48, c => drawBoar(c, f));
  makeTex(scene, 'proj_arrow', 40, 8, c => { c.fillStyle = '#8a6a44'; c.fillRect(4, 3, 30, 2); c.fillStyle = '#c0c8d0'; c.beginPath(); c.moveTo(40, 4); c.lineTo(32, 0); c.lineTo(32, 8); c.fill(); c.fillStyle = '#e8e0d0'; c.fillRect(0, 1, 6, 2); c.fillRect(0, 5, 6, 2); });
  const B = (key, w, h, fn) => makeTex(scene, key, w, h, fn);
  B('b_sawmill', 128, 72, (c, w, h) => { shadow(c, w / 2, h - 6, w / 2 - 4, 8); c.fillStyle = '#4a3624'; for (const x of [10, w - 18]) c.fillRect(x, 34, 8, h - 40); c.fillStyle = '#8a6a44'; c.fillRect(4, 22, w - 8, 16); c.fillStyle = '#6a5034'; c.fillRect(4, 38, w - 8, 8); ell(c, w / 2, 24, 16, 16, '#9aa0a8'); ell(c, w / 2, 24, 4, 4, '#3a3e42'); c.fillStyle = '#9aa0a8'; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; c.fillRect(w / 2 + Math.cos(a) * 16 - 1, 24 + Math.sin(a) * 16 - 1, 3, 3); } c.fillStyle = '#a07a4a'; c.fillRect(12, 26, 30, 6); c.fillRect(w - 44, 26, 30, 6); });
  B('b_tailor', 128, 64, (c, w, h) => { shadow(c, w / 2, h - 6, w / 2 - 4, 8); c.fillStyle = '#4a3624'; for (const x of [10, w - 18]) c.fillRect(x, 30, 8, h - 36); c.fillStyle = '#8a6a44'; c.fillRect(4, 16, w - 8, 18); c.fillStyle = '#6a5034'; c.fillRect(4, 34, w - 8, 8); c.fillStyle = '#9a8f78'; rrect(c, 14, 12, 34, 14, 6); c.fill(); c.fillStyle = '#7a3a2a'; rrect(c, 56, 14, 26, 10, 5); c.fill(); c.fillStyle = '#c0c8d0'; c.fillRect(92, 18, 16, 2); c.fillStyle = '#3a3a3a'; c.fillRect(96, 14, 8, 10); });
  B('b_anvil', 64, 64, (c, w, h) => { shadow(c, w / 2, h - 6, 24, 7); c.fillStyle = '#5a4430'; c.fillRect(18, 36, 28, h - 40); c.fillStyle = '#3e4246'; c.beginPath(); c.moveTo(6, 22); c.lineTo(58, 22); c.lineTo(50, 34); c.lineTo(14, 34); c.closePath(); c.fill(); c.fillStyle = '#5a6066'; c.fillRect(8, 18, 46, 6); c.fillStyle = '#2e3236'; c.fillRect(20, 34, 24, 6); });
  B('b_rain_collector', 64, 84, (c, w, h) => { shadow(c, w / 2, h - 6, 22, 6); c.fillStyle = '#4a5a6a'; rrect(c, 14, 34, 36, h - 40, 5); c.fill(); c.fillStyle = '#3a4a5a'; c.fillRect(14, 50, 36, 3); c.fillRect(14, h - 20, 36, 3); c.fillStyle = '#9a8f78'; c.beginPath(); c.moveTo(4, 14); c.lineTo(60, 14); c.lineTo(42, 34); c.lineTo(22, 34); c.closePath(); c.fill(); c.fillStyle = '#4a3624'; c.fillRect(4, 10, 4, 26); c.fillRect(56, 10, 4, 26); ell(c, 32, 20, 10, 3, '#5a8ab8'); });
  B('b_bed', 64, 140, (c, w, h) => { shadow(c, w / 2, h - 6, 28, 8); c.fillStyle = '#5a4028'; c.fillRect(6, 10, w - 12, h - 20); c.fillStyle = '#8a8070'; c.fillRect(10, 22, w - 20, h - 40); c.fillStyle = '#6a7a8a'; c.fillRect(10, 56, w - 20, h - 74); c.fillStyle = '#e0d8c8'; rrect(c, 14, 24, w - 28, 22, 6); c.fill(); c.fillStyle = '#4a3020'; c.fillRect(6, 6, w - 12, 10); c.fillRect(6, h - 18, w - 12, 8); });
  B('b_bed_v', 140, 64, (c, w, h) => { shadow(c, w / 2, h - 6, w / 2 - 6, 8); c.fillStyle = '#5a4028'; c.fillRect(10, 10, w - 20, h - 18); c.fillStyle = '#8a8070'; c.fillRect(22, 12, w - 40, h - 26); c.fillStyle = '#6a7a8a'; c.fillRect(54, 12, w - 72, h - 26); c.fillStyle = '#e0d8c8'; rrect(c, 24, 14, 24, h - 30, 6); c.fill(); c.fillStyle = '#4a3020'; c.fillRect(6, 4, 10, h - 10); c.fillRect(w - 16, 8, 8, h - 14); c.fillStyle = '#3a2818'; c.fillRect(10, h - 12, w - 20, 6); });
  B('b_rug', 128, 128, (c, w, h) => { c.fillStyle = '#7a3a2a'; rrect(c, 4, 4, w - 8, h - 8, 10); c.fill(); c.strokeStyle = '#c8a84a'; c.lineWidth = 3; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#5a6a7a'; c.beginPath(); c.moveTo(w / 2, 30); c.lineTo(w - 30, h / 2); c.lineTo(w / 2, h - 30); c.lineTo(30, h / 2); c.fill(); speckle(c, 6, 6, w - 12, h - 12, 120, ['#6a3020', '#8a4a32']); });
  B('b_table', 128, 64, (c, w, h) => { shadow(c, w / 2, h - 6, w / 2 - 6, 8); c.fillStyle = '#4a3624'; for (const x of [12, w - 20]) c.fillRect(x, 28, 8, h - 34); c.fillStyle = '#9a7a50'; c.fillRect(6, 12, w - 12, 20); c.fillStyle = '#7a5a38'; c.fillRect(6, 32, w - 12, 6); c.fillStyle = '#a8885a'; for (let x = 8; x < w - 8; x += 20) c.fillRect(x, 13, 18, 18); });
  B('b_chair', 64, 64, (c, w, h) => { shadow(c, w / 2, h - 6, 16, 5); c.fillStyle = '#4a3624'; c.fillRect(18, 36, 4, h - 40); c.fillRect(42, 36, 4, h - 40); c.fillStyle = '#7a5a38'; c.fillRect(16, 8, 32, 6); c.fillRect(18, 8, 4, 30); c.fillRect(42, 8, 4, 30); c.fillStyle = '#9a7a50'; c.fillRect(16, 30, 32, 8); });
  B('b_shelf', 64, 96, (c, w, h) => { shadow(c, w / 2, h - 5, 26, 5); c.fillStyle = '#5a4028'; c.fillRect(6, 6, w - 12, h - 10); c.fillStyle = '#3a2818'; for (const y of [10, 38, 66]) c.fillRect(10, y, w - 20, 24); c.fillStyle = '#9a7a50'; for (const y of [34, 62, 90]) c.fillRect(6, y - 2, w - 12, 4); for (const [x, y, col] of [[14, 22, '#8a9098'], [26, 20, '#a03a2a'], [40, 50, '#c8a84a'], [16, 76, '#5a8ab8'], [36, 78, '#7a9a4a']]) { c.fillStyle = col; c.fillRect(x, y, 9, 12); } });
  B('b_planter', 64, 72, (c, w, h) => { shadow(c, w / 2, h - 5, 22, 5); c.fillStyle = '#8a5a3a'; c.beginPath(); c.moveTo(12, 40); c.lineTo(52, 40); c.lineTo(46, h - 6); c.lineTo(18, h - 6); c.fill(); c.fillStyle = '#6a4028'; c.fillRect(10, 38, 44, 6); for (let p = 0; p < 3; p++) for (let k = 0; k < 6; k++) ell(c, 32 + Math.cos(k) * (12 - p * 3), 28 + Math.sin(k * 1.7) * 8 - p * 4, 8 - p, 7 - p, ['#33462a', '#46602e', '#56703c'][p]); });
  B('b_lamp', 64, 100, (c, w, h) => { shadow(c, w / 2, h - 5, 14, 4); c.fillStyle = '#3a3e42'; c.fillRect(30, 30, 4, h - 34); c.fillRect(22, h - 8, 20, 4); c.fillStyle = '#5a6066'; c.beginPath(); c.moveTo(18, 26); c.lineTo(46, 26); c.lineTo(40, 10); c.lineTo(24, 10); c.fill(); ell(c, 32, 26, 9, 4, '#ffe0a0'); });
  B('b_torch', 32, 80, (c, w, h) => { shadow(c, w / 2, h - 4, 8, 3); c.fillStyle = '#5a4028'; c.fillRect(13, 24, 6, h - 28); c.fillStyle = '#9a8f78'; c.fillRect(11, 20, 10, 8); });
  makeTex(scene, 'bag', 40, 40, drawBag);
  makeTex(scene, 'loot', 40, 30, c => { shadow(c, 20, 25, 16, 4); c.fillStyle = '#8a7a5a'; rrect(c, 6, 10, 28, 16, 6); c.fill(); c.fillStyle = '#a0906a'; rrect(c, 9, 8, 22, 8, 4); c.fill(); c.fillStyle = '#5a4a30'; c.fillRect(19, 8, 2, 18); c.fillStyle = '#c8a84a'; c.fillRect(12, 14, 4, 4); c.fillStyle = '#7a8a9a'; c.fillRect(24, 13, 5, 3); });
  makeTex(scene, 'flame', 24, 32, c => { ell(c, 12, 20, 9, 12, '#e0702a'); ell(c, 12, 22, 6, 8, '#f0b040'); ell(c, 12, 24, 3, 4, '#fff0a0'); });
  makeTex(scene, 'glow', 64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  makeTex(scene, 'chip', 6, 6, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 6, 6); });
  makeTex(scene, 'blood', 30, 16, c => { for (let k = 0; k < 6; k++) ell(c, rr(6, 24), rr(4, 12), rr(2, 6), rr(1.5, 3), 'rgba(80,20,20,0.75)'); });
  makeTex(scene, 'ring', 64, 32, c => { c.strokeStyle = 'rgba(240,220,140,0.9)'; c.lineWidth = 2; c.beginPath(); c.ellipse(32, 16, 28, 12, 0, 0, Math.PI * 2); c.stroke(); });
  makeTex(scene, 'leafdecal', 40, 30, c => { for (let k = 0; k < 10; k++) ell(c, rr(4, 36), rr(4, 26), rr(1.5, 3), rr(1, 2), pick(['#7a6a3a', '#8a5a2a', '#5a4a2a'])); });
  makeTex(scene, 'debris', 50, 30, c => { for (let k = 0; k < 9; k++) { c.fillStyle = pick(['#6a645a', '#7a7468', '#4a4038', '#5a3a2a', '#8a8a84']); c.fillRect(rr(2, 44), rr(4, 24), rr(3, 8), rr(2, 5)); } });
  const patch = (key, cols, spk) => makeTex(scene, key, 220, 150, c => {
    for (let k = 0; k < 26; k++) { const a = rnd() * Math.PI * 2, d = rnd() * 0.75; const x = 110 + Math.cos(a) * d * 80, y = 75 + Math.sin(a) * d * 50;
      const g = c.createRadialGradient(x, y, 0, x, y, rr(18, 34)); g.addColorStop(0, cols[k % cols.length]); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 220, 150); }
    for (let k = 0; k < 70; k++) { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 0.7; c.fillStyle = pick(spk); const sz = rr(1, 2.5); c.fillRect(110 + Math.cos(a) * d * 90, 75 + Math.sin(a) * d * 58, sz, sz); }
  });
  patch('patch_dirt', ['rgba(110,92,66,0.55)', 'rgba(98,82,58,0.5)'], ['#5c4c36', '#7a684c', '#857560']);
  patch('patch_dry', ['rgba(112,106,66,0.5)', 'rgba(120,112,72,0.45)'], ['#7c7650', '#5a5636', '#8a8458']);
  patch('patch_dark', ['rgba(40,52,30,0.3)', 'rgba(46,58,34,0.25)'], ['#3a4a2a', '#2e3a22']);
  makeTex(scene, 'puddle', 70, 34, c => { ell(c, 35, 17, 32, 14, 'rgba(40,46,50,0.7)'); ell(c, 30, 14, 18, 6, 'rgba(120,130,140,0.25)'); });
}
