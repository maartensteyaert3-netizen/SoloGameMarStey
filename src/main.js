import { BootScene, WorldScene } from './world.js';
import { UI } from './ui.js';
import { itemIcon } from './art.js';
import * as ST from './state.js';
const { save } = ST;
window.ST = ST; // handy for debugging in the browser console

const DPR = Math.min(window.devicePixelRatio || 1, 3);
window.DPR = DPR;
const size = () => [Math.round(window.innerWidth * DPR), Math.round(window.innerHeight * DPR)];

UI.init();
document.getElementById('cog-ico').src = itemIcon('cogs');

// 3D world unless the device can't do WebGL or ?2d is in the address
import { webglOK } from './view3d.js';
window.USE3D = webglOK() && !/[?&]2d\b/.test(location.search);

const [w, h] = size();
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: w, height: h,
  backgroundColor: '#14160f', transparent: !!window.USE3D,
  physics: { default: 'arcade', arcade: { debug: false } },
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / DPR },
  render: { antialias: true, pixelArt: false, powerPreference: 'high-performance' },
  input: { keyboard: true, mouse: false, touch: false },
  scene: [BootScene, WorldScene],
  callbacks: { postBoot: () => { document.getElementById('loading').remove(); } },
});
window.GAME = game;

function onResize() {
  const [w, h] = size();
  game.scale.resize(w, h);
  game.scale.setZoom(1 / DPR);
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 200));

// offline support
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => reg.update()).catch(e => console.warn('SW failed', e));
  // When a new version takes over, reload once so the new files are used straight away.
  const hadController = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; save(); location.reload(); } });
}
setInterval(() => save(), 30000);
