// Atmosphere: day/night lighting with real light pools, swaying trees, drifting fog and
// falling leaves / dust. Purely visual: nothing here changes gameplay.
import { R } from './art.js';

export const DAY_MINUTES = 32; // one full day/night cycle in real minutes (about 24 min of daylight, 8 of dusk/night/dawn)

// 0..1 through the day. 0 = morning. Dusk starts around 0.76, full night is roughly 0.83..0.95.
export function dayTime(now = Date.now()) { if (window.FORCE_TIME != null) return window.FORCE_TIME; return (now / (DAY_MINUTES * 60000)) % 1; }
// How dark it is (0 day .. 1 deep night) and the overlay colour.
export function darkness(t) {
  const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const night = ss(0.76, 0.83, t) * (1 - ss(0.95, 0.995, t));
  const dusk = Math.max(0, 1 - Math.abs(t - 0.78) / 0.035) * 0.8 + Math.max(0, 1 - Math.abs(t - 0.972) / 0.025) * 0.5;
  return { night, dusk };
}

export class Atmosphere {
  constructor(scene) {
    this.scene = scene; this.lights = []; this.swayers = []; this.fog = []; this.t = 0;
    const s = scene;
    // light mask brush (never added to the display list)
    this.brush = s.make.image({ key: 'lightmask', add: false }).setOrigin(0);
    this.rt = null; this.makeRT();
    // falling leaves (nature) or drifting dust/ash (town, dry land)
    const kind = s.def.ground;
    this.zone = new Phaser.Geom.Rectangle(0, 0, 10, 10);
    this.particles = s.add.particles(0, 0, kind === 'grass' ? 'leafp' : 'dustp', {
      emitZone: { type: 'random', source: this.zone },
      lifespan: 6000, frequency: kind === 'grass' ? 380 : 220, quantity: 1,
      speedX: { min: 10, max: 30 }, speedY: kind === 'grass' ? { min: 14, max: 30 } : { min: -6, max: 8 },
      rotate: { start: 0, end: kind === 'grass' ? 360 : 0 }, scale: { min: 0.35 / R * 2, max: 0.7 / R * 2 },
      alpha: { start: kind === 'grass' ? 0.9 : 0.35, end: 0 },
    }).setDepth(1e6 - 2);
    // a few big soft fog clouds that drift slowly
    for (let k = 0; k < 6; k++) {
      const f = s.add.image(0, 0, 'fogcloud').setDepth(1e6 - 1).setAlpha(0).setScale(2 + Math.random() * 1.5);
      f.vx = 6 + Math.random() * 8; f.base = 0.06 + Math.random() * 0.08; f.placed = false; this.fog.push(f);
    }
    this.refreshLights();
  }
  // The darkness layer lives in world space, centred on the camera, at half resolution
  // (it is soft anyway). Light holes are cut relative to the layer itself, so they always
  // line up with the world no matter how the camera lags or clamps.
  makeRT() {
    const s = this.scene, cam = s.cameras.main;
    if (this.rt) this.rt.destroy();
    const w = Math.ceil(cam.width / cam.zoom) + 2 * 120, h = Math.ceil(cam.height / cam.zoom) + 2 * 120;
    this.rt = s.add.renderTexture(0, 0, Math.ceil(w / 2), Math.ceil(h / 2)).setOrigin(0).setScale(2).setDepth(1e6 + 5);
    this.rtW = w; this.rtH = h; this.camW = cam.width / cam.zoom;
  }
  // every glow image with additive blending counts as a light source
  refreshLights() {
    this.lights = this.scene.children.list.filter(o => o.type === 'Image' && o.texture && o.texture.key === 'glow' && o.blendMode === Phaser.BlendModes.ADD);
  }
  addSwayer(img, amt = 1) { img.swayP = Math.random() * 6.28; img.swayA = amt; this.swayers.push(img); }
  update(time, delta) {
    const s = this.scene, cam = s.cameras.main, v = cam.worldView;
    this.t += delta;
    // particles spawn just above / left of the view so they drift through it
    this.zone.setTo(v.x - 60, v.y - 40, v.width + 60, v.height + 20);
    // tree sway (only the ones on screen)
    if (this.swayers.length) {
      const wind = Math.sin(time * 0.00031) * 0.5 + 0.8;
      for (const img of this.swayers) {
        if (!img.active) continue;
        if (img.x < v.x - 120 || img.x > v.right + 120 || img.y < v.y - 40 || img.y > v.bottom + 220) continue;
        img.angle = Math.sin(time * 0.0013 + img.swayP) * 1.3 * img.swayA * wind;
      }
    }
    // fog drift: recycle clouds that leave the view
    for (const f of this.fog) {
      if (!f.placed || f.x - f.displayWidth / 2 > v.right + 40 || f.y < v.y - 300 || f.y > v.bottom + 300) {
        f.x = f.placed ? v.x - f.displayWidth / 2 : v.x + Math.random() * v.width; f.y = v.y + Math.random() * v.height; f.placed = true; f.alpha = 0;
      }
      f.x += f.vx * delta / 1000; f.alpha = Math.min(f.base, f.alpha + delta / 8000);
    }
    if (this.no2dLight) { if (this.rt) this.rt.setVisible(false); } else this.lighting();
  }
  lighting() {
    const s = this.scene, cam = s.cameras.main, v = cam.worldView;
    const { night, dusk } = darkness(dayTime());
    if (Math.abs(this.camW - cam.width / cam.zoom) > 2) this.makeRT();
    const rt = this.rt;
    const H = s.horde; // a horde on its way or attacking: blood-red, pulsing dusk
    const red = H ? (Date.now() < H.warnAt ? 0.5 : 1) * (0.75 + 0.25 * Math.sin(this.t / 260)) : 0;
    if (night < 0.01 && dusk < 0.01 && red < 0.01) { rt.setVisible(false); return; }
    const pz = s.player && s.player.z;
    // the layer follows the camera (world space, generous margin); holes are cut in the same
    // world coordinates, so they always sit exactly on their lights
    const cx = cam.midPoint.x, cy = cam.midPoint.y;
    // Redrawing the layer is the expensive part on phones, so only do it when the survivor
    // has moved a little, the light level changed, or every so often for flickering fires.
    const sig = Math.round(night * 50) + '|' + Math.round(dusk * 50) + '|' + Math.round(red * 12) + '|' + this.lights.length;
    if (rt.visible && this.lastSig === sig && Math.abs(cx - this.lastCX) < 8 && Math.abs(cy - this.lastCY) < 8 && (!pz || (Math.abs(pz.x - this.lastPX) < 8 && Math.abs(pz.y - this.lastPY) < 8)) && this.t - this.lastDraw < 220) return;
    this.lastSig = sig; this.lastCX = cx; this.lastCY = cy; if (pz) { this.lastPX = pz.x; this.lastPY = pz.y; } this.lastDraw = this.t;
    const ox = Math.round(cx - this.rtW / 2), oy = Math.round(cy - this.rtH / 2);
    rt.setPosition(ox, oy).setVisible(true);
    rt.clear();
    // dusk: warm orange wash; night: deep blue darkness
    if (dusk > 0.01) rt.fill(0xb8581e, dusk * 0.3 * (1 - night));
    if (red > 0.01) rt.fill(0x6a0e08, red * 0.16);
    if (night > 0.01) {
      rt.fill(0x050b18, night * 0.76);
      const b = this.brush;
      // brush is 128px; the layer is half resolution, so radius r world = r/2 layer px
      const cut = (x, y, rad, a) => { b.setScale(rad / 128).setAlpha(Math.min(1, a)); rt.erase(b, (x - ox - rad) / 2, (y - oy - rad) / 2); };
      // the survivor always has a little light around them
      if (pz) cut(pz.x, pz.y - 20, 160, 0.9);
      for (const l of this.lights) {
        if (!l.active || !l.visible) continue;
        const rad = l.displayWidth * 1.5;
        if (l.x < ox - rad || l.x > ox + this.rtW + rad || l.y < oy - rad || l.y > oy + this.rtH + rad) continue;
        cut(l.x, l.y, rad, l.alpha * 2.2);
      }
    }
  }
  destroy() { this.brush.destroy(); }
}
