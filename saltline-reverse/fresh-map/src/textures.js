import * as THREE from 'three';
import { rng } from './rng.js';

/** Texture được vẽ bằng canvas — không file ảnh nào cả. */
function canvasTex(size, paint, repeat = [1, 1]) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

export function asphaltTexture(seed = 1) {
  return canvasTex(256, (ctx, s) => {
    const r = rng(seed);
    ctx.fillStyle = '#2b2f31'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 12000; i++) {
      const v = Math.floor(r.range(20, 78));
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 3},${r.range(.05, .35)})`;
      ctx.fillRect(r() * s, r() * s, r.range(.5, 2.4), r.range(.5, 2.4));
    }
    for (let i = 0; i < 30; i++) {
      ctx.strokeStyle = `rgba(15,18,20,${r.range(.05, .2)})`;
      ctx.lineWidth = r.range(.5, 2);
      ctx.beginPath();
      let x = r() * s, y = r() * s; ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += r.range(-30, 30); y += r.range(-30, 30); ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }, [18, 14]);
}

export function metalTexture(base = 0x53615d, seed = 2, rust = true) {
  return canvasTex(128, (ctx, s) => {
    const r = rng(seed);
    ctx.fillStyle = hex(base); ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 700; i++) {
      const y = r() * s, w = r.range(4, 40), h = r.range(.4, 2);
      ctx.fillStyle = `rgba(0,0,0,${r.range(.03, .18)})`;
      ctx.fillRect(r() * s, y, w, h);
    }
    if (rust) for (let i = 0; i < 120; i++) {
      const x = r() * s, y = r() * s, rad = r.range(1, 9);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(130,62,26,${r.range(.15, .55)})`);
      g.addColorStop(1, 'rgba(130,62,26,0)');
      ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }, [2, 2]);
}

export function corrugatedTexture(base = 0x3c6b63, seed = 3) {
  return canvasTex(128, (ctx, s) => {
    const r = rng(seed);
    ctx.fillStyle = hex(base); ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 8) {
      const shade = Math.floor(r.range(-16, 16));
      ctx.fillStyle = `rgba(${128 + shade},${128 + shade},${128 + shade},.12)`;
      ctx.fillRect(x, 0, 4, s);
      ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(x + 4, 0, 2, s);
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(20,24,22,${r.range(.03, .22)})`;
      ctx.fillRect(r() * s, r() * s, r.range(.5, 3), r.range(.5, 8));
    }
  }, [1, 1]);
}

export function bladeTexture(seed = 7) {
  return canvasTex(64, (ctx, s) => {
    const r = rng(seed);
    ctx.clearRect(0, 0, s, s);
    for (let i = 0; i < 26; i++) {
      const x = r.range(6, s - 6), y = r.range(8, s - 4);
      ctx.strokeStyle = `rgba(${Math.floor(r.range(90, 150))},${Math.floor(r.range(130, 190))},${Math.floor(r.range(50, 90))},${r.range(.5, 1)})`;
      ctx.lineWidth = r.range(1, 2.5);
      ctx.beginPath(); ctx.moveTo(x, s); ctx.quadraticCurveTo(x + r.range(-12, 12), y + 12, x + r.range(-18, 18), y); ctx.stroke();
    }
  });
}
