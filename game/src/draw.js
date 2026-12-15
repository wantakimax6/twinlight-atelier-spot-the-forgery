// Twinlight Atelier — crisp vector painters for every scene element.
// Everything is drawn with canvas paths at full resolution: no raster art,
// no blur, no pixelation, at any panel size or loupe magnification.

import { detailRng, clamp } from './rng.js';
import { SCENE_W, SCENE_H } from './data.js';

export function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
export function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
export function ellipse(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
// Darken/lighten a #rrggbb color by a factor for shading.
export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}
function outline(ctx, alpha = 0.28, width = 1.4) {
  ctx.strokeStyle = `rgba(18,10,28,${alpha})`;
  ctx.lineWidth = width;
  ctx.stroke();
}

const PAINTERS = {
  sky(ctx, e, fam) {
    const g = ctx.createLinearGradient(0, 0, 0, SCENE_H);
    g.addColorStop(0, fam.skyTop); g.addColorStop(0.55, fam.skyMid); g.addColorStop(1, fam.skyBot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, SCENE_W, SCENE_H);
  },
  star(ctx, e) {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2, r = e.w;
    ctx.fillStyle = e.v === 0 ? 'rgba(255,244,214,.95)' : 'rgba(220,228,255,.8)';
    poly(ctx, [[cx, cy - r], [cx + r * 0.32, cy - r * 0.32], [cx + r, cy], [cx + r * 0.32, cy + r * 0.32],
      [cx, cy + r], [cx - r * 0.32, cy + r * 0.32], [cx - r, cy], [cx - r * 0.32, cy - r * 0.32]]);
    ctx.fill();
  },
  cloud(ctx, e) {
    ctx.fillStyle = 'rgba(255,246,230,.82)';
    ellipse(ctx, e.x + e.w * 0.32, e.y + e.h * 0.62, e.w * 0.3, e.h * 0.42); ctx.fill();
    ellipse(ctx, e.x + e.w * 0.58, e.y + e.h * 0.45, e.w * 0.34, e.h * 0.55); ctx.fill();
    ellipse(ctx, e.x + e.w * 0.8, e.y + e.h * 0.66, e.w * 0.24, e.h * 0.36); ctx.fill();
    ctx.fillStyle = 'rgba(255,214,170,.5)';
    ellipse(ctx, e.x + e.w * 0.55, e.y + e.h * 0.78, e.w * 0.4, e.h * 0.22); ctx.fill();
  },
  celestial(ctx, e, fam) {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2, r = e.w / 2 - 8;
    const halo = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 2.1);
    halo.addColorStop(0, fam.night ? 'rgba(255,238,196,.5)' : 'rgba(255,209,102,.65)');
    halo.addColorStop(1, 'rgba(255,238,196,0)');
    ctx.fillStyle = halo; circle(ctx, cx, cy, r * 2.1); ctx.fill();
    if (e.v === 0) { // crescent moon with craters
      ctx.fillStyle = '#f7e8bd'; circle(ctx, cx, cy, r); ctx.fill();
      ctx.fillStyle = 'rgba(214,192,140,.7)';
      circle(ctx, cx - r * 0.3, cy - r * 0.2, r * 0.16); ctx.fill();
      circle(ctx, cx + r * 0.25, cy + r * 0.35, r * 0.12); ctx.fill();
      circle(ctx, cx - r * 0.05, cy + r * 0.55, r * 0.09); ctx.fill();
      ctx.fillStyle = fam.skyMid;
      ctx.globalAlpha = 0.88; circle(ctx, cx + r * 0.52, cy - r * 0.28, r * 0.86); ctx.fill();
      ctx.globalAlpha = 1;
    } else { // low sun with rays
      ctx.strokeStyle = 'rgba(255,209,102,.75)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        line(ctx, cx + Math.cos(a) * (r + 5), cy + Math.sin(a) * (r + 5),
          cx + Math.cos(a) * (r + 15), cy + Math.sin(a) * (r + 15));
      }
      const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 4, cx, cy, r);
      g.addColorStop(0, '#fff3c4'); g.addColorStop(1, '#ffb454');
      ctx.fillStyle = g; circle(ctx, cx, cy, r); ctx.fill();
    }
  },
  silhouette(ctx, e, fam) {
    ctx.fillStyle = fam.silhouette;
    ctx.fillRect(e.x, e.y, e.w, e.h);
    if (e.v === 0) { poly(ctx, [[e.x - 3, e.y], [e.x + e.w / 2, e.y - 20], [e.x + e.w + 3, e.y]]); ctx.fill(); }
    if (e.v === 1) ctx.fillRect(e.x + e.w * 0.3, e.y - 16, e.w * 0.4, 16);
    if (e.v === 2) { ctx.fillRect(e.x + e.w / 2 - 2, e.y - 26, 4, 26); circle(ctx, e.x + e.w / 2, e.y - 28, 4); ctx.fill(); }
    // Pinprick lit windows in the far city.
    const rng = detailRng(e.seed);
    ctx.fillStyle = 'rgba(255,214,140,.55)';
    for (let i = 0; i < 7; i++) {
      if (rng.chance(0.6)) ctx.fillRect(e.x + 5 + rng.float() * (e.w - 12), e.y + 10 + rng.float() * (e.h - 24), 4, 6);
    }
  },
  sea(ctx, e, fam) {
    const g = ctx.createLinearGradient(0, e.y, 0, e.y + e.h);
    g.addColorStop(0, '#2e8a96'); g.addColorStop(1, '#17455e');
    ctx.fillStyle = g; ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.fillStyle = 'rgba(255,209,102,.35)';
    ctx.fillRect(SCENE_W - 150, e.y + 4, 74, e.h - 12);
    ctx.fillStyle = fam.silhouette; ctx.fillRect(0, e.y - 4, SCENE_W, 6);
  },
  wave(ctx, e) {
    ctx.strokeStyle = 'rgba(220,248,250,.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(e.x + e.w * 0.25, e.y, e.w * 0.25, Math.PI, 0);
    ctx.arc(e.x + e.w * 0.75, e.y, e.w * 0.25, Math.PI, 0);
    ctx.stroke();
  },
  lighthouse(ctx, e, fam) {
    const cx = e.x + e.w / 2;
    ctx.fillStyle = 'rgba(255,238,180,.28)';
    poly(ctx, [[cx, e.y + 18], [cx - 150, e.y - 6], [cx - 150, e.y + 52]]); ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f4ead8' : e.c;
      const wTop = 26 + i * 3.4, wBot = 26 + (i + 1) * 3.4, y = e.y + 34 + i * 31;
      poly(ctx, [[cx - wTop / 2, y], [cx + wTop / 2, y], [cx + wBot / 2, y + 31], [cx - wBot / 2, y + 31]]); ctx.fill(); outline(ctx, 0.18);
    }
    ctx.fillStyle = fam.ink; rr(ctx, cx - 15, e.y + 8, 30, 28, 4); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; circle(ctx, cx, e.y + 22, 9); ctx.fill();
    ctx.fillStyle = fam.ink; poly(ctx, [[cx - 18, e.y + 10], [cx, e.y - 12], [cx + 18, e.y + 10]]); ctx.fill();
    ctx.fillStyle = fam.silhouette; ellipse(ctx, cx, e.y + e.h, 44, 12); ctx.fill();
  },
  curtain(ctx, e, fam) {
    const g = ctx.createLinearGradient(e.x, 0, e.x + e.w, 0);
    const dark = '#57142f', lite = '#9e2440';
    if (e.v === 0) { g.addColorStop(0, dark); g.addColorStop(0.7, lite); g.addColorStop(1, dark); }
    else { g.addColorStop(0, dark); g.addColorStop(0.3, lite); g.addColorStop(1, dark); }
    ctx.fillStyle = g; ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 3;
    for (let i = 1; i < 5; i++) line(ctx, e.x + (e.w / 5) * i, 0, e.x + (e.w / 5) * i + (e.v ? -8 : 8), e.h);
    ctx.fillStyle = fam.accent;
    ctx.fillRect(e.v === 0 ? e.x + e.w - 5 : e.x, 0, 5, e.h);
    // Tie-back sash with tassel.
    const sx = e.v === 0 ? e.x + e.w - 16 : e.x + 16;
    ctx.strokeStyle = fam.accent; ctx.lineWidth = 5;
    line(ctx, sx - 14, e.h * 0.52, sx + 14, e.h * 0.58);
    ctx.fillStyle = fam.accent; circle(ctx, sx, e.h * 0.6, 6); ctx.fill();
    poly(ctx, [[sx - 6, e.h * 0.6], [sx + 6, e.h * 0.6], [sx, e.h * 0.6 + 26]]); ctx.fill();
  },
  valance(ctx, e, fam) {
    ctx.fillStyle = '#6e1630'; ctx.fillRect(0, 0, SCENE_W, 26);
    for (let x = 0; x < SCENE_W; x += 52) {
      ctx.fillStyle = '#8c2440';
      ctx.beginPath(); ctx.arc(x + 26, 24, 26, 0, Math.PI); ctx.fill();
      ctx.fillStyle = fam.accent; circle(ctx, x + 26, 50, 4); ctx.fill();
    }
    ctx.fillStyle = fam.accent; ctx.fillRect(0, 24, SCENE_W, 3);
  },
  glassArc(ctx, e) {
    ctx.strokeStyle = e.v ? 'rgba(220,255,235,.4)' : 'rgba(180,240,210,.3)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(e.x + e.w / 2, e.y + e.h, e.w / 2, Math.PI, 0); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(e.x + e.w / 2, e.y + e.h, e.w / 2 - 22, Math.PI, 0); ctx.stroke();
    line(ctx, e.x + e.w / 2, e.y + e.h - e.w / 2, e.x + e.w / 2, e.y + e.h);
  },
  hangingPlant(ctx, e) {
    ctx.strokeStyle = 'rgba(20,50,38,.8)'; ctx.lineWidth = 2;
    line(ctx, e.x + e.w / 2, e.y - 30, e.x + e.w / 2, e.y + 8);
    ctx.fillStyle = '#bc6c25'; poly(ctx, [[e.x + 6, e.y + 8], [e.x + e.w - 6, e.y + 8], [e.x + e.w - 13, e.y + 30], [e.x + 13, e.y + 30]]); ctx.fill(); outline(ctx, 0.2);
    const rng = detailRng(e.seed);
    for (let i = 0; i < 9; i++) {
      const lx = e.x + 4 + rng.float() * (e.w - 8), ly = e.y + 26 + rng.float() * (e.h - 30);
      ctx.fillStyle = i % 3 ? '#3f9e63' : e.c;
      ellipse(ctx, lx, ly, 7, 11); ctx.fill();
    }
  },
  dome(ctx, e, fam) {
    ctx.fillStyle = fam.silhouette;
    ctx.beginPath(); ctx.arc(e.x + e.w / 2, e.y + e.h, e.w / 2, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(201,184,255,.5)'; ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(e.x + e.w / 2, e.y + e.h, Math.abs(i) * 34 + 8, e.w / 2, 0, Math.PI, 0);
      ctx.stroke();
    }
    // Open slit with a telescope silhouette poking out.
    ctx.fillStyle = fam.skyTop;
    poly(ctx, [[e.x + e.w / 2 + 8, e.y + e.h], [e.x + e.w / 2 + 34, e.y + 16], [e.x + e.w / 2 + 58, e.y + 16], [e.x + e.w / 2 + 44, e.y + e.h]]); ctx.fill();
    ctx.save();
    ctx.translate(e.x + e.w / 2 + 40, e.y + 66); ctx.rotate(-0.7);
    ctx.fillStyle = '#c9b8ff'; rr(ctx, -8, -52, 16, 62, 6); ctx.fill();
    ctx.fillStyle = fam.accent2; rr(ctx, -10, -58, 20, 12, 4); ctx.fill();
    ctx.restore();
    ctx.fillStyle = fam.accent; circle(ctx, e.x + e.w / 2, e.y - 4, 5); ctx.fill();
  },
  building(ctx, e, fam) {
    // Body with a lit left edge and shaded right edge for illustrated depth.
    ctx.fillStyle = e.c; ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(e.x, e.y, 7, e.h);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(e.x + e.w - 9, e.y, 9, e.h);
    // Brick courses.
    const rng = detailRng(e.seed);
    ctx.strokeStyle = 'rgba(0,0,0,.1)'; ctx.lineWidth = 1;
    for (let y = e.y + 44; y < e.y + e.h - 66; y += 15) line(ctx, e.x + 3, y, e.x + e.w - 3, y);
    for (let i = 0; i < 12; i++) {
      const bx = e.x + 6 + rng.float() * (e.w - 12), by = e.y + 48 + rng.float() * (e.h - 120);
      line(ctx, bx, by, bx, by + 13);
    }
    // Cornice + roof by variant.
    ctx.fillStyle = shade(e.c, 0.72); ctx.fillRect(e.x - 4, e.y - 6, e.w + 8, 9);
    ctx.fillStyle = e.c2;
    if (e.v === 0) { poly(ctx, [[e.x - 6, e.y - 5], [e.x + e.w / 2, e.y - 42], [e.x + e.w + 6, e.y - 5]]); ctx.fill(); outline(ctx, 0.22); }
    else if (e.v === 1) { rr(ctx, e.x + 8, e.y - 30, e.w - 16, 26, 6); ctx.fill(); outline(ctx, 0.22); }
    else { poly(ctx, [[e.x - 4, e.y - 5], [e.x + 16, e.y - 34], [e.x + e.w - 16, e.y - 34], [e.x + e.w + 4, e.y - 5]]); ctx.fill(); outline(ctx, 0.22); }
    // Shopfront band at street level.
    ctx.fillStyle = 'rgba(0,0,0,.24)'; ctx.fillRect(e.x, e.y + e.h - 64, e.w, 64);
    ctx.fillStyle = fam.night ? 'rgba(255,214,140,.85)' : 'rgba(190,235,245,.8)';
    rr(ctx, e.x + 8, e.y + e.h - 54, 24, 40, 3); ctx.fill(); outline(ctx, 0.3);
    rr(ctx, e.x + e.w - 32, e.y + e.h - 54, 24, 40, 3); ctx.fill(); outline(ctx, 0.3);
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 2;
    line(ctx, e.x + 20, e.y + e.h - 54, e.x + 20, e.y + e.h - 14);
    line(ctx, e.x + e.w - 20, e.y + e.h - 54, e.x + e.w - 20, e.y + e.h - 14);
    outline(ctx, 0.3, 1.6);
    ctx.strokeRect(e.x, e.y, e.w, e.h);
  },
  window(ctx, e, fam) {
    ctx.fillStyle = '#f4ead8'; rr(ctx, e.x - 2.5, e.y - 2.5, e.w + 5, e.h + 5, 3); ctx.fill(); outline(ctx, 0.25);
    if (e.lit) {
      const g = ctx.createLinearGradient(e.x, e.y, e.x, e.y + e.h);
      g.addColorStop(0, '#ffe9a8'); g.addColorStop(1, '#f2a541');
      ctx.fillStyle = g;
    } else {
      const g = ctx.createLinearGradient(e.x, e.y, e.x + e.w, e.y + e.h);
      g.addColorStop(0, '#3a4a72'); g.addColorStop(0.5, '#232c4a'); g.addColorStop(1, '#2e3a5e');
      ctx.fillStyle = g;
    }
    rr(ctx, e.x, e.y, e.w, e.h, 2); ctx.fill();
    // Curtain / plant silhouettes inside, mullion cross on top.
    if (e.v === 0) { ctx.fillStyle = 'rgba(120,40,60,.55)'; ctx.fillRect(e.x, e.y, 5, e.h); ctx.fillRect(e.x + e.w - 5, e.y, 5, e.h); }
    if (e.v === 1 && e.lit) { ctx.fillStyle = 'rgba(60,40,30,.6)'; ellipse(ctx, e.x + e.w / 2, e.y + e.h - 5, 5, 7); ctx.fill(); }
    if (e.v === 2) { ctx.fillStyle = 'rgba(255,255,255,.28)'; poly(ctx, [[e.x + 3, e.y + e.h], [e.x + 11, e.y], [e.x + 16, e.y], [e.x + 8, e.y + e.h]]); ctx.fill(); }
    ctx.strokeStyle = 'rgba(30,20,40,.65)'; ctx.lineWidth = 1.8;
    line(ctx, e.x + e.w / 2, e.y, e.x + e.w / 2, e.y + e.h);
    line(ctx, e.x, e.y + e.h / 2, e.x + e.w, e.y + e.h / 2);
    ctx.fillStyle = shade(fam.buildings[0], 0.8); ctx.fillRect(e.x - 4, e.y + e.h + 2, e.w + 8, 4);
  },
  door(ctx, e) {
    ctx.fillStyle = e.c; rr(ctx, e.x, e.y, e.w, e.h, 8); ctx.fill(); outline(ctx, 0.35);
    ctx.fillStyle = 'rgba(255,233,168,.9)'; circle(ctx, e.x + e.w / 2, e.y + 16, 6.5); ctx.fill(); outline(ctx, 0.3);
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 2;
    rr(ctx, e.x + 4, e.y + 28, e.w - 8, e.h - 34, 4); ctx.stroke();
    ctx.fillStyle = '#ffd166'; circle(ctx, e.x + e.w - 6, e.y + e.h / 2 + 4, 2.6); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(e.x - 4, e.y + e.h, e.w + 8, 5);
  },
  awning(ctx, e) {
    const stripes = 8, sw = e.w / stripes; // even count: flipping truly inverts the pattern
    for (let i = 0; i < stripes; i++) {
      const idx = e.flip ? stripes - 1 - i : i;
      ctx.fillStyle = idx % 2 ? e.c2 : e.c;
      const x = e.x + i * sw;
      poly(ctx, [[x, e.y], [x + sw, e.y], [x + sw - 2, e.y + e.h], [x + 2, e.y + e.h]]); ctx.fill();
      ctx.beginPath(); ctx.arc(x + sw / 2, e.y + e.h, sw / 2 - 1, 0, Math.PI); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(e.x, e.y, e.w, 4);
    outline(ctx, 0.25); ctx.strokeRect(e.x, e.y, e.w, e.h);
  },
  sign(ctx, e, fam) {
    ctx.fillStyle = e.c; rr(ctx, e.x, e.y, e.w, e.h, 5); ctx.fill();
    ctx.strokeStyle = e.c2; ctx.lineWidth = 2; rr(ctx, e.x + 2, e.y + 2, e.w - 4, e.h - 4, 4); ctx.stroke();
    ctx.fillStyle = e.c2;
    circle(ctx, e.x + 7, e.y + e.h / 2, 2.2); ctx.fill();
    circle(ctx, e.x + e.w - 7, e.y + e.h / 2, 2.2); ctx.fill();
    ctx.font = `700 ${e.label.length > 9 ? 11.5 : 13.5}px Georgia, 'Times New Roman', serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(e.label, e.x + e.w / 2, e.y + e.h / 2 + 0.5, e.w - 16);
    // Marquee bulbs for the theatre family.
    if (fam.id === 'theatre') {
      ctx.fillStyle = '#ffe9a8';
      for (let x = e.x + 8; x < e.x + e.w - 4; x += 11) { circle(ctx, x, e.y - 2.5, 2); ctx.fill(); }
    }
  },
  clock(ctx, e, fam) {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2, r = e.w / 2;
    ctx.fillStyle = fam.ink; circle(ctx, cx, cy, r + 3); ctx.fill();
    ctx.fillStyle = '#f7efdb'; circle(ctx, cx, cy, r); ctx.fill(); outline(ctx, 0.3);
    ctx.fillStyle = fam.ink;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      circle(ctx, cx + Math.sin(a) * (r - 4), cy - Math.cos(a) * (r - 4), i % 3 === 0 ? 2 : 1.1); ctx.fill();
    }
    const hourA = ((e.v % 12) / 12) * Math.PI * 2;
    const minA = ((e.v * 7) % 60) / 60 * Math.PI * 2;
    ctx.strokeStyle = fam.ink; ctx.lineCap = 'round';
    ctx.lineWidth = 3.4; line(ctx, cx, cy, cx + Math.sin(hourA) * r * 0.52, cy - Math.cos(hourA) * r * 0.52);
    ctx.lineWidth = 2.2; line(ctx, cx, cy, cx + Math.sin(minA) * r * 0.78, cy - Math.cos(minA) * r * 0.78);
    ctx.fillStyle = '#c94f4f'; circle(ctx, cx, cy, 2.6); ctx.fill();
  },
  chimney(ctx, e) {
    ctx.fillStyle = '#8c4a56'; ctx.fillRect(e.x + 6, e.y + 8, 18, e.h - 8); outline(ctx, 0.25);
    ctx.fillStyle = '#6e3555'; ctx.fillRect(e.x + 3, e.y + 4, 24, 7);
    ctx.fillStyle = 'rgba(240,240,248,.75)';
    circle(ctx, e.x + 17, e.y - 2, 6); ctx.fill();
    circle(ctx, e.x + 24, e.y - 12, 8); ctx.fill();
    circle(ctx, e.x + 33, e.y - 22, 10); ctx.fill();
  },
  tank(ctx, e) {
    ctx.fillStyle = '#7c5a3a'; rr(ctx, e.x + 2, e.y, 26, 24, 4); ctx.fill(); outline(ctx, 0.3);
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 2;
    line(ctx, e.x + 2, e.y + 8, e.x + 28, e.y + 8); line(ctx, e.x + 2, e.y + 17, e.x + 28, e.y + 17);
    ctx.fillStyle = '#5d422a'; poly(ctx, [[e.x, e.y + 1], [e.x + 15, e.y - 11], [e.x + 30, e.y + 1]]); ctx.fill();
    ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 3;
    line(ctx, e.x + 6, e.y + 24, e.x + 4, e.y + e.h); line(ctx, e.x + 24, e.y + 24, e.x + 26, e.y + e.h);
  },
  antenna(ctx, e, fam) {
    ctx.strokeStyle = fam.ink; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    line(ctx, e.x + 15, e.y + e.h, e.x + 15, e.y - 8);
    [0, 9, 18].forEach((dy, i) => line(ctx, e.x + 15 - (13 - i * 3), e.y + dy, e.x + 15 + (13 - i * 3), e.y + dy));
    ctx.fillStyle = '#ff5d73'; circle(ctx, e.x + 15, e.y - 11, 3.4); ctx.fill();
  },
  roofPlant(ctx, e) {
    ctx.fillStyle = '#bc6c25'; poly(ctx, [[e.x + 4, e.y + 14], [e.x + 26, e.y + 14], [e.x + 22, e.y + e.h], [e.x + 8, e.y + e.h]]); ctx.fill(); outline(ctx, 0.25);
    const rng = detailRng(e.seed);
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? '#3f9e63' : '#588157';
      ellipse(ctx, e.x + 6 + rng.float() * 20, e.y + 2 + rng.float() * 14, 6, 10); ctx.fill();
    }
  },
  ground(ctx, e, fam) {
    const g = ctx.createLinearGradient(0, e.y, 0, SCENE_H);
    g.addColorStop(0, fam.groundLine); g.addColorStop(0.14, fam.ground); g.addColorStop(1, shade(fam.ground, 0.66));
    ctx.fillStyle = g; ctx.fillRect(0, e.y, SCENE_W, e.h);
    ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(0, e.y, SCENE_W, 3);
    // Paving perspective lines.
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 2;
    for (let x = -80; x < SCENE_W + 80; x += 74) line(ctx, x + 40, e.y + 6, x, SCENE_H);
    line(ctx, 0, e.y + 44, SCENE_W, e.y + 44);
    line(ctx, 0, e.y + 88, SCENE_W, e.y + 88);
  },
  stone(ctx, e) {
    ctx.fillStyle = e.v === 0 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.2)';
    ellipse(ctx, e.x + e.w / 2, e.y + e.h / 2, e.w / 2, e.h / 2); ctx.fill();
  },
  flowerTuft(ctx, e) {
    ctx.strokeStyle = '#3f9e63'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) line(ctx, e.x + 10, e.y + e.h, e.x + 10 + i * 4, e.y + 6);
    ctx.fillStyle = e.c;
    [[4, 5], [10, 2], [16, 6]].forEach(([dx, dy]) => { circle(ctx, e.x + dx, e.y + dy, 3.6); ctx.fill(); });
    ctx.fillStyle = '#ffe9a8'; circle(ctx, e.x + 10, e.y + 2, 1.6); ctx.fill();
  },
  lamp(ctx, e, fam) {
    const cx = e.x + e.w / 2, top = e.y;
    if (e.lit) {
      const halo = ctx.createRadialGradient(cx, top + 16, 4, cx, top + 16, 74);
      halo.addColorStop(0, 'rgba(255,224,150,.55)'); halo.addColorStop(1, 'rgba(255,224,150,0)');
      ctx.fillStyle = halo; circle(ctx, cx, top + 16, 74); ctx.fill();
      ctx.fillStyle = 'rgba(255,224,150,.16)';
      poly(ctx, [[cx - 9, top + 26], [cx + 9, top + 26], [cx + 42, e.y + e.h], [cx - 42, e.y + e.h]]); ctx.fill();
    }
    ctx.fillStyle = fam.ink;
    ctx.fillRect(cx - 2.6, top + 26, 5.2, e.h - 40);
    rr(ctx, cx - 10, e.y + e.h - 16, 20, 16, 4); ctx.fill();
    circle(ctx, cx, top + 52, 5); ctx.fill();
    // Lantern head: cap, glass, finial.
    poly(ctx, [[cx - 14, top + 14], [cx, top - 4], [cx + 14, top + 14]]); ctx.fill();
    ctx.fillStyle = e.lit ? '#ffe9a8' : '#33405e';
    poly(ctx, [[cx - 10, top + 14], [cx + 10, top + 14], [cx + 7.5, top + 34], [cx - 7.5, top + 34]]); ctx.fill(); outline(ctx, 0.4);
    if (e.lit) { ctx.fillStyle = '#fff8e0'; circle(ctx, cx, top + 24, 4.6); ctx.fill(); }
    ctx.fillStyle = fam.ink; ctx.fillRect(cx - 9, top + 34, 18, 4);
    circle(ctx, cx, top - 7, 3); ctx.fill();
  },
  crate(ctx, e) {
    ctx.fillStyle = '#a8763e'; rr(ctx, e.x, e.y, e.w, e.h, 3); ctx.fill(); outline(ctx, 0.35, 2);
    ctx.strokeStyle = 'rgba(70,44,18,.7)'; ctx.lineWidth = 3;
    ctx.strokeRect(e.x + 5, e.y + 5, e.w - 10, e.h - 10);
    line(ctx, e.x + 5, e.y + 5, e.x + e.w - 5, e.y + e.h - 5);
    line(ctx, e.x + e.w - 5, e.y + 5, e.x + 5, e.y + e.h - 5);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(e.x, e.y, e.w, 6);
  },
  barrel(ctx, e) {
    const cx = e.x + e.w / 2;
    ctx.fillStyle = '#8c5a33';
    ctx.beginPath();
    ctx.moveTo(e.x + 6, e.y); ctx.quadraticCurveTo(e.x - 3, e.y + e.h / 2, e.x + 6, e.y + e.h);
    ctx.lineTo(e.x + e.w - 6, e.y + e.h); ctx.quadraticCurveTo(e.x + e.w + 3, e.y + e.h / 2, e.x + e.w - 6, e.y);
    ctx.closePath(); ctx.fill(); outline(ctx, 0.35, 2);
    ctx.fillStyle = '#a8763e'; ellipse(ctx, cx, e.y + 2, e.w / 2 - 5, 6); ctx.fill(); outline(ctx, 0.3);
    ctx.strokeStyle = 'rgba(40,26,14,.75)'; ctx.lineWidth = 4;
    [0.24, 0.55, 0.84].forEach((f) => {
      ctx.beginPath(); ctx.ellipse(cx, e.y + e.h * f, e.w / 2 - 1, 5, 0, 0, Math.PI); ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(70,44,18,.5)'; ctx.lineWidth = 1.6;
    line(ctx, cx - e.w * 0.22, e.y + 4, cx - e.w * 0.26, e.y + e.h - 3);
    line(ctx, cx + e.w * 0.22, e.y + 4, cx + e.w * 0.26, e.y + e.h - 3);
  },
  plant(ctx, e) {
    const cx = e.x + e.w / 2;
    ctx.fillStyle = '#bc6c25';
    poly(ctx, [[e.x + 8, e.y + e.h * 0.58], [e.x + e.w - 8, e.y + e.h * 0.58], [e.x + e.w - 15, e.y + e.h], [e.x + 15, e.y + e.h]]); ctx.fill(); outline(ctx, 0.3);
    ctx.fillStyle = '#96531d'; ctx.fillRect(e.x + 5, e.y + e.h * 0.52, e.w - 10, 9);
    const rng = detailRng(e.seed);
    for (let i = 0; i < 11; i++) {
      const a = -Math.PI / 2 + (i / 10 - 0.5) * 2.1;
      const lx = cx + Math.cos(a) * e.w * 0.42, ly = e.y + e.h * 0.52 + Math.sin(a) * e.h * 0.46;
      ctx.strokeStyle = '#2c6e49'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      line(ctx, cx, e.y + e.h * 0.55, lx, ly);
      ctx.fillStyle = i % 3 === 0 ? e.c : (i % 2 ? '#3f9e63' : '#588157');
      ellipse(ctx, lx, ly, 8.5, 13); ctx.fill(); outline(ctx, 0.16);
      if (i % 3 === 0) { ctx.fillStyle = '#fff3c4'; circle(ctx, lx, ly, 3); ctx.fill(); }
    }
    void rng;
  },
  pot(ctx, e) { PAINTERS.plant(ctx, e); },
  easel(ctx, e) {
    const cx = e.x + e.w / 2;
    ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    line(ctx, cx, e.y - 4, e.x + 4, e.y + e.h);
    line(ctx, cx, e.y - 4, e.x + e.w - 4, e.y + e.h);
    line(ctx, cx, e.y + 10, cx + (e.flip ? -14 : 14), e.y + e.h);
    // Canvas with a miniature landscape in the accent color.
    ctx.fillStyle = '#f7efdb'; rr(ctx, e.x + 5, e.y + 2, e.w - 10, e.h * 0.62, 3); ctx.fill(); outline(ctx, 0.4, 2);
    ctx.save(); rr(ctx, e.x + 9, e.y + 6, e.w - 18, e.h * 0.62 - 8, 2); ctx.clip();
    ctx.fillStyle = e.c; ctx.fillRect(e.x + 9, e.y + 6, e.w - 18, e.h * 0.34);
    ctx.fillStyle = '#ffe9a8'; circle(ctx, e.x + e.w * 0.72, e.y + e.h * 0.2, 7); ctx.fill();
    ctx.fillStyle = shade(e.c, 0.62);
    poly(ctx, [[e.x + 9, e.y + e.h * 0.62], [e.x + e.w * 0.42, e.y + e.h * 0.3], [e.x + e.w * 0.68, e.y + e.h * 0.62]]); ctx.fill();
    poly(ctx, [[e.x + e.w * 0.4, e.y + e.h * 0.62], [e.x + e.w * 0.74, e.y + e.h * 0.36], [e.x + e.w - 9, e.y + e.h * 0.62]]); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#8c5a33'; ctx.fillRect(e.x + 2, e.y + e.h * 0.64, e.w - 4, 5);
  },
  frame(ctx, e) {
    ctx.fillStyle = '#c9962e'; rr(ctx, e.x, e.y, e.w, e.h, 4); ctx.fill(); outline(ctx, 0.4, 2);
    ctx.fillStyle = '#8c6a1d'; rr(ctx, e.x + 5, e.y + 5, e.w - 10, e.h - 10, 3); ctx.fill();
    ctx.save(); rr(ctx, e.x + 9, e.y + 9, e.w - 18, e.h - 18, 2); ctx.clip();
    const g = ctx.createLinearGradient(e.x, e.y, e.x, e.y + e.h);
    g.addColorStop(0, e.c); g.addColorStop(1, shade(e.c, 0.55));
    ctx.fillStyle = g; ctx.fillRect(e.x + 9, e.y + 9, e.w - 18, e.h - 18);
    ctx.fillStyle = 'rgba(255,244,214,.92)'; circle(ctx, e.x + e.w * 0.68, e.y + e.h * 0.3, e.w * 0.13); ctx.fill();
    ctx.fillStyle = 'rgba(24,16,38,.75)';
    poly(ctx, [[e.x + 9, e.y + e.h - 9], [e.x + e.w * 0.4, e.y + e.h * 0.45], [e.x + e.w * 0.62, e.y + e.h - 9]]); ctx.fill();
    poly(ctx, [[e.x + e.w * 0.45, e.y + e.h - 9], [e.x + e.w * 0.78, e.y + e.h * 0.55], [e.x + e.w - 9, e.y + e.h - 9]]); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9a8';
    [[e.x + 5, e.y + 5], [e.x + e.w - 5, e.y + 5], [e.x + 5, e.y + e.h - 5], [e.x + e.w - 5, e.y + e.h - 5]]
      .forEach(([x, y]) => { circle(ctx, x, y, 3); ctx.fill(); });
  },
  poster(ctx, e) { PAINTERS.frame(ctx, e); },
  statue(ctx, e) {
    const cx = e.x + e.w / 2;
    ctx.fillStyle = '#8d93a8'; rr(ctx, e.x + 6, e.y + e.h - 18, e.w - 12, 18, 3); ctx.fill(); outline(ctx, 0.3);
    ctx.fillStyle = '#aab0c4';
    poly(ctx, [[cx - 13, e.y + e.h - 18], [cx - 7, e.y + 26], [cx + 7, e.y + 26], [cx + 13, e.y + e.h - 18]]); ctx.fill(); outline(ctx, 0.25);
    circle(ctx, cx, e.y + 16, 10); ctx.fill(); outline(ctx, 0.25);
    ctx.strokeStyle = '#aab0c4'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    line(ctx, cx + 6, e.y + 32, cx + 20, e.y + 12);
    line(ctx, cx - 6, e.y + 32, cx - 17, e.y + 48);
    ctx.fillStyle = '#ffd166'; circle(ctx, cx + 21, e.y + 10, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(60,66,88,.6)'; ctx.lineWidth = 2;
    line(ctx, cx - 4, e.y + 34, cx - 7, e.y + e.h - 22);
    line(ctx, cx + 4, e.y + 34, cx + 7, e.y + e.h - 22);
  },
  books(ctx, e) {
    const cols = ['#c94f4f', '#2e7f86', '#f2b04e', '#7a4a9e', '#3f9e63'];
    let y = e.y + e.h;
    for (let i = 0; i < 4; i++) {
      const bh = e.h / 4.4, bw = e.w - i * 5 - (i % 2) * 4;
      y -= bh;
      ctx.fillStyle = cols[(i + e.v) % cols.length];
      rr(ctx, e.x + (e.w - bw) / 2, y, bw, bh - 2, 2); ctx.fill(); outline(ctx, 0.35);
      ctx.fillStyle = 'rgba(255,244,214,.9)'; ctx.fillRect(e.x + (e.w - bw) / 2 + 5, y + 3, bw - 16, 3);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(e.x + (e.w + bw) / 2 - 9, y + 2, 4, bh - 6);
    }
  },
  vase(ctx, e) {
    const cx = e.x + e.w / 2;
    ctx.fillStyle = e.c;
    ctx.beginPath();
    ctx.moveTo(cx - 8, e.y + 16);
    ctx.bezierCurveTo(cx - e.w * 0.42, e.y + e.h * 0.42, cx - e.w * 0.36, e.y + e.h * 0.8, cx - 13, e.y + e.h);
    ctx.lineTo(cx + 13, e.y + e.h);
    ctx.bezierCurveTo(cx + e.w * 0.36, e.y + e.h * 0.8, cx + e.w * 0.42, e.y + e.h * 0.42, cx + 8, e.y + 16);
    ctx.closePath(); ctx.fill(); outline(ctx, 0.3, 2);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ellipse(ctx, cx - e.w * 0.16, e.y + e.h * 0.52, 5, e.h * 0.2); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, e.y + e.h * 0.62, e.w * 0.3, 6, 0, 0, Math.PI); ctx.stroke();
    // Stems and blooms.
    const rng = detailRng(e.seed);
    for (let i = 0; i < 5; i++) {
      const fx = cx + (i - 2) * 11, fy = e.y + rng.range(-2, 8);
      ctx.strokeStyle = '#2c6e49'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      line(ctx, cx, e.y + 18, fx, fy + 6);
      ctx.fillStyle = i % 2 ? '#ff8fab' : '#ffd166';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        circle(ctx, fx + Math.cos(a) * 5, fy + Math.sin(a) * 5, 4.4); ctx.fill();
      }
      ctx.fillStyle = '#fff3c4'; circle(ctx, fx, fy, 3); ctx.fill();
    }
  },
  chair(ctx, e) {
    ctx.fillStyle = '#7c5a3a';
    rr(ctx, e.x + 6, e.y, e.w - 12, e.h * 0.44, 5); ctx.fill(); outline(ctx, 0.3);
    ctx.fillStyle = e.c; rr(ctx, e.x + 11, e.y + 6, e.w - 22, e.h * 0.44 - 12, 4); ctx.fill();
    ctx.fillStyle = '#8c6a44'; rr(ctx, e.x + 2, e.y + e.h * 0.46, e.w - 4, 9, 3); ctx.fill(); outline(ctx, 0.3);
    ctx.strokeStyle = '#5d422a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    line(ctx, e.x + 9, e.y + e.h * 0.55, e.x + 7, e.y + e.h);
    line(ctx, e.x + e.w - 9, e.y + e.h * 0.55, e.x + e.w - 7, e.y + e.h);
    ctx.fillStyle = '#ffd166'; circle(ctx, e.x + e.w / 2, e.y + e.h * 0.22, 4); ctx.fill();
  },
  ladder(ctx, e) {
    ctx.strokeStyle = '#8c5a33'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    line(ctx, e.x + 10, e.y + e.h, e.x + 18, e.y);
    line(ctx, e.x + e.w - 10, e.y + e.h, e.x + e.w - 18, e.y);
    ctx.lineWidth = 4.4;
    for (let i = 1; i <= 5; i++) {
      const f = i / 6, y = e.y + e.h * (1 - f);
      line(ctx, e.x + 10 + 8 * f, y, e.x + e.w - 10 - 8 * f, y);
    }
    ctx.fillStyle = e.c; rr(ctx, e.x + e.w / 2 - 11, e.y - 8, 22, 15, 3); ctx.fill(); outline(ctx, 0.3);
  },
  boat(ctx, e) {
    const cx = e.x + e.w / 2, deckY = e.y + e.h * 0.72;
    ctx.strokeStyle = '#5d422a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    line(ctx, cx, e.y, cx, deckY);
    // Main sail in the accent color, jib in cream.
    ctx.fillStyle = e.c;
    poly(ctx, [[cx + 3, e.y + 4], [cx + 3, deckY - 4], [cx + e.w * 0.42, deckY - 4]]); ctx.fill(); outline(ctx, 0.3, 2);
    ctx.fillStyle = 'rgba(255,255,255,.3)';
    poly(ctx, [[cx + 3, e.y + 4], [cx + 3, deckY - 4], [cx + e.w * 0.2, deckY - 4]]); ctx.fill();
    ctx.fillStyle = '#f7efdb';
    poly(ctx, [[cx - 3, e.y + 12], [cx - 3, deckY - 4], [cx - e.w * 0.36, deckY - 4]]); ctx.fill(); outline(ctx, 0.3, 2);
    ctx.fillStyle = '#ffd166';
    poly(ctx, [[cx, e.y], [cx + 18, e.y + 6], [cx, e.y + 12]]); ctx.fill();
    // Hull with stripe and portholes.
    ctx.fillStyle = '#7a3b3b';
    poly(ctx, [[e.x + 2, deckY], [e.x + e.w - 2, deckY], [e.x + e.w - 16, e.y + e.h], [e.x + 16, e.y + e.h]]); ctx.fill(); outline(ctx, 0.35, 2);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(e.x + 8, deckY + 5, e.w - 16, 5);
    ctx.fillStyle = '#f7efdb';
    [-0.24, 0, 0.24].forEach((f) => { circle(ctx, cx + e.w * f, deckY + 16, 4); ctx.fill(); });
  },
  buoy(ctx, e) {
    const cx = e.x + e.w / 2;
    ctx.fillStyle = '#ef6f6c';
    poly(ctx, [[cx - e.w * 0.36, e.y + e.h], [cx - 10, e.y + 16], [cx + 10, e.y + 16], [cx + e.w * 0.36, e.y + e.h]]); ctx.fill(); outline(ctx, 0.3, 2);
    ctx.fillStyle = '#f7efdb'; ctx.fillRect(cx - e.w * 0.27, e.y + e.h * 0.52, e.w * 0.54, 10);
    ctx.fillStyle = '#ffd166'; circle(ctx, cx, e.y + 10, 8); ctx.fill(); outline(ctx, 0.3);
    ctx.strokeStyle = 'rgba(220,248,250,.8)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(cx, e.y + e.h + 2, e.w * 0.52, 6, 0, 0, Math.PI); ctx.stroke();
  },
  drum(ctx, e) {
    ctx.fillStyle = e.c; rr(ctx, e.x + 4, e.y + 12, e.w - 8, e.h - 16, 6); ctx.fill(); outline(ctx, 0.35, 2);
    ctx.fillStyle = '#f7efdb'; ellipse(ctx, e.x + e.w / 2, e.y + 13, e.w / 2 - 4, 9); ctx.fill(); outline(ctx, 0.3);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const x = e.x + 10 + i * ((e.w - 20) / 3);
      line(ctx, x, e.y + 20, x + (i % 2 ? -7 : 7), e.y + e.h - 8);
    }
    ctx.strokeStyle = '#8c5a33'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    line(ctx, e.x + 8, e.y + 2, e.x + e.w * 0.42, e.y + 14);
    line(ctx, e.x + e.w - 8, e.y + 2, e.x + e.w * 0.58, e.y + 14);
    ctx.fillStyle = '#f7efdb'; circle(ctx, e.x + 8, e.y + 2, 4.4); ctx.fill(); circle(ctx, e.x + e.w - 8, e.y + 2, 4.4); ctx.fill();
  },
  bench(ctx, e) {
    ctx.fillStyle = '#7c5a3a';
    [0, 13].forEach((dy) => { rr(ctx, e.x, e.y + dy, e.w, 9, 3); ctx.fill(); outline(ctx, 0.25); });
    rr(ctx, e.x - 2, e.y + e.h * 0.52, e.w + 4, 10, 3); ctx.fill(); outline(ctx, 0.3);
    ctx.strokeStyle = '#3a2c44'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    line(ctx, e.x + 10, e.y + 6, e.x + 10, e.y + e.h);
    line(ctx, e.x + e.w - 10, e.y + 6, e.x + e.w - 10, e.y + e.h);
    ctx.fillStyle = e.c; rr(ctx, e.x + e.w * 0.36, e.y + e.h * 0.52 - 13, 24, 14, 4); ctx.fill(); outline(ctx, 0.3);
  },
  bucket(ctx, e) {
    const cx = e.x + e.w / 2;
    ctx.fillStyle = e.c;
    poly(ctx, [[e.x + 10, e.y + 18], [e.x + e.w - 14, e.y + 18], [e.x + e.w - 20, e.y + e.h], [e.x + 16, e.y + e.h]]); ctx.fill(); outline(ctx, 0.3, 2);
    ctx.strokeStyle = shade(e.c, 0.7); ctx.lineWidth = 5; ctx.lineCap = 'round';
    line(ctx, e.x + 14, e.y + 26, e.x - 2, e.y + 8); // spout
    ctx.beginPath(); ctx.arc(cx + 6, e.y + 16, 15, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); // handle
    ctx.fillStyle = '#bfe8f2';
    [[-6, 0], [-11, 7], [-3, 9]].forEach(([dx, dy]) => { circle(ctx, e.x + dx, e.y + 4 + dy, 2.8); ctx.fill(); });
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(e.x + 16, e.y + 24, 7, e.h - 32);
  },
  telescope(ctx, e) {
    const cx = e.x + e.w / 2, pivotY = e.y + e.h * 0.52;
    ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    line(ctx, cx, pivotY, e.x + 6, e.y + e.h);
    line(ctx, cx, pivotY, e.x + e.w - 6, e.y + e.h);
    line(ctx, cx, pivotY, cx + (e.flip ? -8 : 8), e.y + e.h);
    ctx.save();
    ctx.translate(cx, pivotY); ctx.rotate(e.flip ? 0.62 : -0.62);
    const g = ctx.createLinearGradient(-e.w / 2, 0, e.w / 2, 0);
    g.addColorStop(0, '#c9962e'); g.addColorStop(0.6, '#e8bc5a'); g.addColorStop(1, '#8c6a1d');
    ctx.fillStyle = g; rr(ctx, -e.w / 2, -9, e.w, 18, 7); ctx.fill(); outline(ctx, 0.35, 2);
    ctx.fillStyle = '#3a4a72'; ellipse(ctx, e.w / 2 - 3, 0, 5, 8); ctx.fill();
    ctx.fillStyle = '#6e4a2a'; rr(ctx, -e.w / 2 - 8, -5, 12, 10, 3); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffd166'; circle(ctx, cx, pivotY, 6); ctx.fill(); outline(ctx, 0.3);
  },
  globe(ctx, e) {
    const cx = e.x + e.w / 2, cy = e.y + e.h * 0.42, r = e.w * 0.4;
    ctx.fillStyle = '#2e7f86'; circle(ctx, cx, cy, r); ctx.fill(); outline(ctx, 0.35, 2);
    ctx.fillStyle = '#7fb069';
    ellipse(ctx, cx - r * 0.34, cy - r * 0.24, r * 0.4, r * 0.3); ctx.fill();
    ellipse(ctx, cx + r * 0.36, cy + r * 0.3, r * 0.34, r * 0.42); ctx.fill();
    ellipse(ctx, cx + r * 0.1, cy - r * 0.55, r * 0.26, r * 0.18); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.55, r, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#c9962e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, r + 5, Math.PI * 0.35, Math.PI * 1.25); ctx.stroke();
    ctx.fillStyle = '#6e4a2a';
    poly(ctx, [[cx - 16, e.y + e.h], [cx + 16, e.y + e.h], [cx + 6, cy + r + 4], [cx - 6, cy + r + 4]]); ctx.fill();
  },
  character(ctx, e) {
    const cx = e.x + e.w / 2, base = e.y + e.h;
    const dir = e.flip ? -1 : 1;
    // Soft contact shadow.
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ellipse(ctx, cx, base - 2, 19, 5); ctx.fill();
    // Legs and shoes in a walking stride.
    ctx.strokeStyle = '#2e2a44'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    line(ctx, cx - 3, base - 34, cx - 10 * dir, base - 4);
    line(ctx, cx + 4, base - 34, cx + 12 * dir, base - 6);
    ctx.fillStyle = '#241a33';
    ellipse(ctx, cx - 12 * dir, base - 3, 7, 3.6); ctx.fill();
    ellipse(ctx, cx + 14 * dir, base - 5, 7, 3.6); ctx.fill();
    // Long coat with shading, belt, buttons and a swinging hem.
    const coat = ctx.createLinearGradient(e.x, e.y, e.x + e.w, e.y);
    coat.addColorStop(0, shade(e.c, 1.14)); coat.addColorStop(0.55, e.c); coat.addColorStop(1, shade(e.c, 0.72));
    ctx.fillStyle = coat;
    poly(ctx, [[cx - 11, e.y + 30], [cx + 11, e.y + 30], [cx + 16, base - 26], [cx + 4, base - 20],
      [cx - 3, base - 27], [cx - 16, base - 24]]); ctx.fill(); outline(ctx, 0.32, 1.8);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(cx - 13, e.y + 56, 26, 5);
    ctx.fillStyle = '#ffd166'; rr(ctx, cx - 4, e.y + 55, 8, 7, 2); ctx.fill();
    [40, 48].forEach((dy) => { ctx.fillStyle = '#f7efdb'; circle(ctx, cx + 3 * dir, e.y + dy, 2); ctx.fill(); });
    // Arms: one swinging, one carrying a satchel.
    ctx.strokeStyle = shade(e.c, 0.85); ctx.lineWidth = 8;
    line(ctx, cx - 10 * dir, e.y + 36, cx - 18 * dir, e.y + 58);
    line(ctx, cx + 10 * dir, e.y + 36, cx + 17 * dir, e.y + 56);
    ctx.fillStyle = '#f2c49b'; circle(ctx, cx - 18 * dir, e.y + 60, 4.4); ctx.fill();
    ctx.fillStyle = '#8c5a33'; rr(ctx, cx + 11 * dir - 9, e.y + 56, 19, 16, 3); ctx.fill(); outline(ctx, 0.35);
    ctx.fillStyle = '#ffd166'; rr(ctx, cx + 11 * dir - 3, e.y + 62, 7, 5, 2); ctx.fill();
    // Scarf in the second color, tail fluttering.
    ctx.fillStyle = e.c2;
    rr(ctx, cx - 10, e.y + 24, 20, 9, 4); ctx.fill(); outline(ctx, 0.25);
    poly(ctx, [[cx - 8 * dir, e.y + 32], [cx - 17 * dir, e.y + 48], [cx - 5 * dir, e.y + 50]]); ctx.fill();
    // Head with hair, cheek and a determined eye.
    ctx.fillStyle = '#f2c49b'; circle(ctx, cx, e.y + 15, 11.5); ctx.fill(); outline(ctx, 0.25);
    ctx.fillStyle = '#4a3220';
    ctx.beginPath(); ctx.arc(cx, e.y + 13, 11.5, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
    ctx.fillStyle = 'rgba(255,138,128,.65)'; circle(ctx, cx + 6 * dir, e.y + 19, 3.2); ctx.fill();
    ctx.fillStyle = '#241a33'; circle(ctx, cx + 4.5 * dir, e.y + 15, 1.7); ctx.fill();
    ctx.strokeStyle = '#8c5a44'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(cx + 3 * dir, e.y + 20, 4, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
    // Hats: 0 top hat, 1 bowler, 2 flat cap, 3 bare head (the forgery target).
    if (e.v === 0) {
      ctx.fillStyle = '#241a33';
      rr(ctx, cx - 9, e.y - 16, 18, 22, 3); ctx.fill();
      ellipse(ctx, cx, e.y + 6, 16, 4.6); ctx.fill();
      ctx.fillStyle = e.c2; ctx.fillRect(cx - 9, e.y - 2, 18, 5);
    } else if (e.v === 1) {
      ctx.fillStyle = '#3a2c44';
      ctx.beginPath(); ctx.arc(cx, e.y + 7, 11, Math.PI, 0); ctx.fill();
      ellipse(ctx, cx, e.y + 7, 16.5, 4.4); ctx.fill();
      ctx.fillStyle = e.c2; ctx.fillRect(cx - 11, e.y + 2, 22, 4);
    } else if (e.v === 2) {
      ctx.fillStyle = shade(e.c, 0.8);
      ctx.beginPath(); ctx.arc(cx, e.y + 8, 12, Math.PI, 0); ctx.fill();
      ellipse(ctx, cx + 9 * dir, e.y + 8, 10, 3.6); ctx.fill();
      ctx.fillStyle = e.c2; circle(ctx, cx, e.y - 3, 3); ctx.fill();
    }
  },
  buntingString(ctx, e) {
    ctx.strokeStyle = 'rgba(247,239,219,.75)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, e.y + 4);
    ctx.quadraticCurveTo(SCENE_W / 2, e.y + 62, SCENE_W - 6, e.y + 4);
    ctx.stroke();
  },
  flag(ctx, e) {
    const cx = e.x + e.w / 2;
    ctx.fillStyle = e.c;
    if (e.v === 0) poly(ctx, [[e.x, e.y], [e.x + e.w, e.y], [cx, e.y + e.h]]);
    else if (e.v === 1) { rr(ctx, e.x, e.y, e.w, e.h - 5, 3); }
    else poly(ctx, [[e.x, e.y], [e.x + e.w, e.y], [e.x + e.w, e.y + e.h], [cx, e.y + e.h - 9], [e.x, e.y + e.h]]);
    ctx.fill(); outline(ctx, 0.28);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    if (e.v === 0) poly(ctx, [[e.x + 3, e.y + 2], [cx, e.y + 2], [cx, e.y + e.h - 6]]);
    else ctx.fillRect(e.x + 3, e.y + 3, 5, e.h - 11);
    if (e.v !== 0) ctx.fill();
    ctx.fillStyle = '#ffd166'; circle(ctx, cx, e.y + 1, 2.4); ctx.fill();
  },
  bird(ctx, e) {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2, flap = e.v - 1;
    ctx.strokeStyle = 'rgba(24,18,40,.85)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.x, cy + flap * 3);
    ctx.quadraticCurveTo(cx - e.w * 0.22, cy - 8 - flap * 2, cx, cy);
    ctx.quadraticCurveTo(cx + e.w * 0.22, cy - 8 - flap * 2, e.x + e.w, cy + flap * 3);
    ctx.stroke();
    ctx.fillStyle = 'rgba(24,18,40,.9)'; ellipse(ctx, cx, cy + 1, 4.6, 3); ctx.fill();
  },
};

// Paint a whole scene element list into a 596x560 space at the current transform.
export function drawScene(ctx, elements, fam) {
  for (const e of elements) {
    const painter = PAINTERS[e.t];
    if (painter) painter(ctx, e, fam);
  }
  // Painted vignette so panels feel like framed canvases, not flat diagrams.
  const v = ctx.createRadialGradient(SCENE_W / 2, SCENE_H / 2, SCENE_H * 0.42, SCENE_W / 2, SCENE_H / 2, SCENE_H * 0.86);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,6,20,.34)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, SCENE_W, SCENE_H);
  void fam;
}

export { PAINTERS };
