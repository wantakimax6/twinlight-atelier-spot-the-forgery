// Twinlight Atelier — spot the forgery.
// A master forger repaints beloved scenes overnight; you are the atelier's
// night inspector. Compare original vs forgery, ring every real change on
// either picture, keep your combo alive, and beat the clock.
//
// Screens: level map (12 forgeries + Forgery of the Day + Endless), play
// (twin panels, dense HUD, checklist rail, commentary ticker, zoom loupe),
// pause / how-to overlays, results with star breakdown. Progress persists
// in localStorage. Sound is synthesized WebAudio. No network, no assets.

import { FAMILIES, FAMILY_ORDER, LEVELS, COMMENTARY, HOW_TO, SCENE_W, SCENE_H } from './data.js';
import { forgeScene } from './scene.js';
import { drawScene, rr, circle, ellipse, shade } from './draw.js';
import { SoundBank } from './audio.js';
import { Rng, clamp, hashSeed } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sound = new SoundBank();
const params = new URLSearchParams(location.search);

// ---------- persistent save ----------
const SAVE_KEY = 'twinlight-atelier-v1';
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { stars: {}, unlocked: 1, bestScore: 0, muted: false, dailyDone: '', ...JSON.parse(raw) };
  } catch { /* private mode: play without persistence */ }
  return { stars: {}, unlocked: 1, bestScore: 0, muted: false, dailyDone: '' };
}
const save = loadSave();
sound.setMuted(save.muted);
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ }
}
const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);

// ---------- layout ----------
let W = 1280, H = 800, portrait = false;
function layout() {
  portrait = window.innerWidth < window.innerHeight * 0.92;
  W = portrait ? 800 : 1280;
  H = portrait ? 1420 : 800;
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  canvas.width = Math.floor(W * scale * dpr);
  canvas.height = Math.floor(H * scale * dpr);
  canvas.dataset.scale = String(scale * dpr);
}
window.addEventListener('resize', layout);
layout();

function panels() {
  if (!portrait) {
    return [
      { x: 14, y: 80, w: SCENE_W, h: SCENE_H, label: 'ORIGINAL' },
      { x: W - 14 - SCENE_W, y: 80, w: SCENE_W, h: SCENE_H, label: 'FORGERY' },
    ];
  }
  return [
    { x: 14, y: 104, w: W - 28, h: 540, label: 'ORIGINAL' },
    { x: 14, y: 652, w: W - 28, h: 540, label: 'FORGERY' },
  ];
}
function sceneTransform(panel) {
  const s = Math.min(panel.w / SCENE_W, panel.h / SCENE_H);
  return { s, ox: panel.x + (panel.w - SCENE_W * s) / 2, oy: panel.y + (panel.h - SCENE_H * s) / 2 };
}

// ---------- game state ----------
const game = {
  screen: 'map',           // map | play | results
  overlay: null,           // pause | howto | fail
  buttons: [],
  hoverId: null,
  previewLevel: Math.min(save.unlocked - 1, LEVELS.length - 1),
  run: null,
  result: null,
  pointer: { x: -99, y: -99, panel: -1, sx: 0, sy: 0, inside: false },
  loupeOn: false,
  loupe: { panel: 1, sx: SCENE_W / 2, sy: SCENE_H / 2 },
  keys: new Set(),
  lastFrame: performance.now(),
  idleLineAt: 0,
};

function say(kind, rng = Math.random) {
  const lines = COMMENTARY[kind];
  const line = lines[Math.floor(rng() * lines.length) % lines.length];
  if (game.run) { game.run.commentary = line; game.run.commentaryAt = performance.now(); }
  statusEl.textContent = line;
  return line;
}

function dailyDef(date = new Date()) {
  const iso = date.toISOString().slice(0, 10);
  const dayNum = Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000);
  const family = FAMILY_ORDER[dayNum % FAMILY_ORDER.length];
  return {
    name: 'Forgery of the Day', family, diffs: 8, time: 210,
    seed: `twinlight-daily-${iso}`, note: `Seeded by ${iso}. Same forgery for every inspector, all day.`,
    dailyIso: iso,
  };
}

function startRun(def, mode, levelIdx = -1, carryScore = 0, round = 1) {
  const forged = forgeScene(def.family, def.seed, def.diffs);
  game.run = {
    def, mode, levelIdx, round,
    fam: FAMILIES[def.family],
    original: forged.original, forged: forged.forged, diffs: forged.diffs,
    elementCount: forged.elementCount,
    found: new Set(), foundAt: new Map(),
    mistakes: 0, score: carryScore, combo: 0, bestCombo: 0, comboUntil: 0,
    timeLeft: def.time, totalTime: def.time,
    hints: 3, hintTarget: null, hintStage: 0,
    popups: [], mistakeMarks: [],
    commentary: '', commentaryAt: 0,
    finished: false, winAt: 0, shakeUntil: 0, lastTickSec: -1,
    startedAt: performance.now(),
  };
  game.screen = 'play';
  game.overlay = null;
  game.loupeOn = false;
  say('start');
}

function startLevel(idx) {
  if (idx < 0 || idx >= LEVELS.length) return;
  startRun(LEVELS[idx], 'level', idx);
}
function startDaily() { startRun(dailyDef(), 'daily'); }
function startEndless(round = 1, carryScore = 0) {
  const family = FAMILY_ORDER[(round - 1) % FAMILY_ORDER.length];
  const diffs = Math.min(5 + round - 1, 10);
  startRun({
    name: `Endless Round ${round}`, family, diffs,
    time: 150 + diffs * 12,
    seed: `twinlight-endless-${Date.now()}-${round}-${Math.floor(Math.random() * 1e9)}`,
    note: 'The forger never sleeps. How many rounds can you clear?',
  }, 'endless', -1, carryScore, round);
}

const remaining = () => game.run.diffs.filter((d) => !game.run.found.has(d.id));

function ringDifference(diff, panelIdx) {
  const run = game.run;
  const now = performance.now();
  run.found.add(diff.id);
  run.foundAt.set(diff.id, now);
  run.combo = now < run.comboUntil ? run.combo + 1 : 1;
  run.bestCombo = Math.max(run.bestCombo, run.combo);
  run.comboUntil = now + 6000;
  const gained = 100 * Math.min(run.combo, 5);
  run.score += gained;
  run.popups.push({ x: diff.x, y: diff.y, panel: panelIdx, text: `+${gained}`, at: now, color: '#ffd166' });
  if (run.hintTarget === diff.id) { run.hintTarget = null; run.hintStage = 0; }
  sound.found(run.combo);
  const left = remaining().length;
  if (left === 0) winRun();
  else if (left === 1) say('lastOne');
  else if (run.combo >= 3) say('streak');
  else say('found');
  statusEl.textContent = `${diff.label}. ${left} difference${left === 1 ? '' : 's'} remain.`;
}

function mistakeAt(sx, sy, panelIdx) {
  const run = game.run;
  const now = performance.now();
  run.mistakes += 1;
  run.combo = 0;
  run.comboUntil = 0;
  run.timeLeft = Math.max(0, run.timeLeft - 5);
  run.mistakeMarks.push({ x: sx, y: sy, panel: panelIdx, at: now });
  run.popups.push({ x: sx, y: sy, panel: panelIdx, text: '-5s', at: now, color: '#ff8fab' });
  run.shakeUntil = now + 260;
  sound.mistake();
  if (run.mistakes >= 3) failRun('Three false rings — the forgery escapes.');
  else if (run.timeLeft <= 0) failRun('The clock ran out over the easel.');
  else say('mistake');
}

function clickScene(sx, sy, panelIdx) {
  const run = game.run;
  if (!run || run.finished || game.overlay) return;
  let best = null, bestDist = Infinity;
  for (const d of run.diffs) {
    const dist = Math.hypot(sx - d.x, sy - d.y);
    if (dist < bestDist) { bestDist = dist; best = d; }
  }
  if (best && bestDist <= Math.max(best.r, 40)) {
    if (run.found.has(best.id)) {
      run.popups.push({ x: best.x, y: best.y, panel: panelIdx, text: 'already ringed', at: performance.now(), color: '#c9b8ff' });
      sound.click();
      return;
    }
    ringDifference(best, panelIdx);
  } else {
    mistakeAt(sx, sy, panelIdx);
  }
}

function useHint() {
  const run = game.run;
  if (!run || run.finished || game.overlay) return;
  const left = remaining();
  if (!left.length) return;
  if (run.hints <= 0) {
    run.popups.push({ x: SCENE_W / 2, y: 70, panel: 1, text: 'no hints left', at: performance.now(), color: '#ff8fab' });
    sound.mistake();
    return;
  }
  if (!run.hintTarget || run.found.has(run.hintTarget)) {
    const pick = left[Math.floor(Math.random() * left.length)];
    run.hintTarget = pick.id;
    run.hintStage = 0;
  }
  run.hints -= 1;
  run.hintStage = Math.min(run.hintStage + 1, 3);
  run.score = Math.max(0, run.score - 25);
  sound.hint();
  say('hint');
}

function computeStars(run) {
  if (run.mistakes === 0 && run.timeLeft >= run.totalTime * 0.35) return 3;
  if (run.mistakes <= 1) return 2;
  return 1;
}

function winRun() {
  const run = game.run;
  run.finished = true;
  run.winAt = performance.now();
  const timeBonus = Math.ceil(run.timeLeft) * 10;
  const noMistakeBonus = run.mistakes === 0 ? 300 : 0;
  run.score += timeBonus + noMistakeBonus;
  const stars = computeStars(run);
  game.result = {
    won: true, stars, timeBonus, noMistakeBonus,
    score: run.score, mistakes: run.mistakes, bestCombo: run.bestCombo,
    timeLeft: run.timeLeft, totalTime: run.totalTime,
    foundCount: run.found.size, totalDiffs: run.diffs.length,
    mode: run.mode, levelIdx: run.levelIdx, round: run.round, name: run.def.name,
  };
  if (run.mode === 'level') {
    const prev = save.stars[run.levelIdx] || 0;
    save.stars[run.levelIdx] = Math.max(prev, stars);
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, run.levelIdx + 2));
  }
  if (run.mode === 'daily') save.dailyDone = run.def.dailyIso;
  save.bestScore = Math.max(save.bestScore, run.score);
  persist();
  sound.fanfare();
  say('win');
}

function failRun(reason) {
  const run = game.run;
  if (run.finished) return;
  run.finished = true;
  game.result = {
    won: false, reason, stars: 0, score: run.score, mistakes: run.mistakes,
    bestCombo: run.bestCombo, timeLeft: run.timeLeft, totalTime: run.totalTime,
    foundCount: run.found.size, totalDiffs: run.diffs.length,
    mode: run.mode, levelIdx: run.levelIdx, round: run.round, name: run.def.name,
    timeBonus: 0, noMistakeBonus: 0,
  };
  sound.fail();
  say('fail');
  if (run.mode === 'endless') game.screen = 'results';
  else game.overlay = 'fail';
}

// ---------- shared drawing helpers ----------
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
function text(str, x, y, { font = `600 16px ${SANS}`, color = '#f7efdb', align = 'left', baseline = 'middle', maxWidth = 0 } = {}) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = baseline;
  if (maxWidth > 0) ctx.fillText(str, x, y, maxWidth);
  else ctx.fillText(str, x, y);
}
function wrap(str, x, y, maxW, lineH, opts = {}) {
  const words = String(str).split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    ctx.font = opts.font || `500 15px ${SANS}`;
    if (ctx.measureText(trial).width > maxW && line) {
      text(line, x, cy, opts); line = word; cy += lineH;
    } else line = trial;
  }
  if (line) text(line, x, cy, opts);
  return cy + lineH;
}
function brassFrame(x, y, w, h, r = 12) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#8c6a1d'); g.addColorStop(0.25, '#f2b04e'); g.addColorStop(0.55, '#a87c2a');
  g.addColorStop(0.8, '#ffd166'); g.addColorStop(1, '#8c6a1d');
  ctx.fillStyle = g; rr(ctx, x - 5, y - 5, w + 10, h + 10, r + 4); ctx.fill();
  ctx.fillStyle = '#241a33'; rr(ctx, x - 1.5, y - 1.5, w + 3, h + 3, r); ctx.fill();
}
function chip(x, y, w, h, label, value, accent = '#f2b04e') {
  ctx.fillStyle = 'rgba(30,22,52,.92)'; rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(242,176,78,.45)'; ctx.lineWidth = 1.4; rr(ctx, x, y, w, h, 9); ctx.stroke();
  text(label, x + w / 2, y + 13, { font: `700 10px ${SANS}`, color: '#b8a8d8', align: 'center' });
  text(value, x + w / 2, y + h - 15, { font: `800 ${value.length > 7 ? 15 : 19}px ${SANS}`, color: accent, align: 'center', maxWidth: w - 8 });
}
function button(id, x, y, w, h, label, { sub = '', primary = false, disabled = false, fontSize = 16 } = {}) {
  game.buttons.push({ id, x, y, w, h, disabled });
  const hover = game.hoverId === id && !disabled;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (disabled) { g.addColorStop(0, '#3a3352'); g.addColorStop(1, '#2c2744'); }
  else if (primary) { g.addColorStop(0, hover ? '#ffc966' : '#f2b04e'); g.addColorStop(1, hover ? '#e89a3a' : '#d98a2e'); }
  else { g.addColorStop(0, hover ? '#4a3a72' : '#382c5c'); g.addColorStop(1, hover ? '#382c5c' : '#2a2148'); }
  ctx.fillStyle = g; rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = primary ? '#ffe9a8' : 'rgba(242,176,78,.55)'; ctx.lineWidth = 1.6;
  rr(ctx, x, y, w, h, 10); ctx.stroke();
  const ink = disabled ? '#8d84ad' : primary ? '#3a2410' : '#f7efdb';
  text(label, x + w / 2, y + h / 2 - (sub ? 9 : 0), { font: `800 ${fontSize}px ${SANS}`, color: ink, align: 'center', maxWidth: w - 10 });
  if (sub) text(sub, x + w / 2, y + h / 2 + 14, { font: `600 11px ${SANS}`, color: disabled ? '#8d84ad' : primary ? '#6e4a1d' : '#c9b8ff', align: 'center', maxWidth: w - 8 });
}
function starsRow(cx, cy, stars, size = 17, gap = 8) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * (size * 2 + gap);
    ctx.fillStyle = i < stars ? '#ffd166' : 'rgba(160,148,196,.35)';
    ctx.strokeStyle = i < stars ? '#c9962e' : 'rgba(160,148,196,.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const a = -Math.PI / 2 + (p / 10) * Math.PI * 2;
      const r = p % 2 === 0 ? size : size * 0.46;
      const px = x + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
function backdrop() {
  const g = ctx.createRadialGradient(W / 2, -H * 0.15, 80, W / 2, H * 0.55, H * 1.05);
  g.addColorStop(0, '#3a2a63'); g.addColorStop(0.5, '#221841'); g.addColorStop(1, '#120d24');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Gallery wall: faint damask dots + a row of tiny gilt frames up top.
  ctx.fillStyle = 'rgba(242,176,78,.07)';
  for (let y = 26; y < H; y += 46) {
    for (let x = 24 + ((y / 46) % 2) * 23; x < W; x += 46) { circle(ctx, x, y, 2.4); ctx.fill(); }
  }
}
function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------- play screen ----------
function drawTopBar(now) {
  const run = game.run;
  // Title block left, dense stat chips across, controls right.
  if (portrait) {
    text('TWINLIGHT ATELIER', 18, 22, { font: `800 21px ${SERIF}`, color: '#ffd166' });
    text(run.def.name.toUpperCase(), 18, 50, { font: `800 17px ${SERIF}`, color: '#f7efdb', maxWidth: 420 });
  } else {
    text('TWINLIGHT', 18, 24, { font: `800 25px ${SERIF}`, color: '#ffd166' });
    text('ATELIER', 18, 50, { font: `700 15px ${SERIF}`, color: '#c9b8ff' });
  }
  const titleX = 172;
  if (!portrait) text(run.def.name.toUpperCase(), titleX, 24, { font: `800 23px ${SERIF}`, color: '#f7efdb', maxWidth: 470 });
  const sub = run.mode === 'level'
    ? `Level ${run.levelIdx + 1} of ${LEVELS.length} · ${run.fam.name} · ${run.diffs.length} differences`
    : run.mode === 'daily'
      ? `Daily forgery · ${run.fam.name} · ${run.diffs.length} differences`
      : `Endless round ${run.round} · ${run.fam.name} · ${run.diffs.length} differences`;
  if (!portrait) text(sub, titleX, 50, { font: `600 13.5px ${SANS}`, color: '#b8a8d8' });

  const chipY = 10, chipH = 52;
  const chipW = portrait ? 78 : 84, chipStep = chipW + 6;
  let cx = portrait ? W - 14 - 4 * chipStep + 6 : 656;
  const timeDanger = run.timeLeft <= 30 && !run.finished;
  const pulse = timeDanger ? 0.72 + 0.28 * Math.sin(now / 130) : 1;
  chip(cx, chipY, chipW, chipH, 'TIME LEFT', fmtTime(run.timeLeft), timeDanger ? `rgba(255,93,115,${pulse})` : '#ffd166'); cx += chipStep;
  chip(cx, chipY, chipW, chipH, 'SCORE', String(run.score), '#f7efdb'); cx += chipStep;
  const comboLive = now < run.comboUntil && run.combo > 0;
  chip(cx, chipY, chipW, chipH, 'COMBO', comboLive ? `x${Math.min(run.combo, 5)} · ${run.combo}` : '—',
    comboLive ? '#7bf1a8' : '#8d84ad'); cx += chipStep;
  // Mistakes as three inspector seals.
  ctx.fillStyle = 'rgba(30,22,52,.92)'; rr(ctx, cx, chipY, chipW, chipH, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(242,176,78,.45)'; ctx.lineWidth = 1.4; rr(ctx, cx, chipY, chipW, chipH, 9); ctx.stroke();
  text('MISTAKES', cx + chipW / 2, chipY + 13, { font: `700 10px ${SANS}`, color: '#b8a8d8', align: 'center' });
  for (let i = 0; i < 3; i++) {
    const sx = cx + chipW / 2 - 20 + i * 20, sy = chipY + 36;
    ctx.fillStyle = i < run.mistakes ? '#ff5d73' : 'rgba(160,148,196,.3)';
    circle(ctx, sx, sy, 8.5); ctx.fill();
    ctx.strokeStyle = i < run.mistakes ? '#ffd166' : 'rgba(160,148,196,.6)'; ctx.lineWidth = 1.6;
    circle(ctx, sx, sy, 8.5); ctx.stroke();
    text(i < run.mistakes ? '✕' : '·', sx, sy + 0.5, { font: `800 11px ${SANS}`, color: '#fff', align: 'center' });
  }
  cx += chipStep;
  if (!portrait) {
    button('hint', cx, chipY, 96, chipH, `HINT  ${'◆'.repeat(run.hints)}${'◇'.repeat(3 - run.hints)}`,
      { sub: run.hints > 0 ? 'press H · -25 pts' : 'none left', disabled: run.hints <= 0, fontSize: 14 });
    cx += 102;
    button('loupe', cx, chipY, 84, chipH, game.loupeOn ? 'LOUPE ON' : 'LOUPE',
      { sub: 'hold L / right-click', primary: game.loupeOn, fontSize: 14 });
    cx += 90;
    button('pause', cx, chipY, 54, chipH, '❚❚', { sub: 'pause', fontSize: 15 });
  }
  // Timer bar under the top bar, full width.
  const frac = clamp(run.timeLeft / run.totalTime, 0, 1);
  const barY = portrait ? 82 : 68;
  ctx.fillStyle = 'rgba(20,14,38,.9)'; rr(ctx, 14, barY, W - 28, 7, 4); ctx.fill();
  const tg = ctx.createLinearGradient(14, 0, W - 14, 0);
  tg.addColorStop(0, timeDanger ? '#ff5d73' : '#f2b04e'); tg.addColorStop(1, timeDanger ? '#c94f4f' : '#ffd166');
  ctx.fillStyle = tg; rr(ctx, 14, barY, (W - 28) * frac, 7, 4); ctx.fill();
}

function drawPanel(panel, elements, panelIdx, now) {
  const run = game.run;
  brassFrame(panel.x, panel.y, panel.w, panel.h, 10);
  ctx.save();
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 10); ctx.clip();
  if (now < run.shakeUntil) {
    const s = (run.shakeUntil - now) / 260;
    ctx.translate(Math.sin(now / 18) * 4 * s, Math.cos(now / 23) * 3 * s);
  }
  const { s, ox, oy } = sceneTransform(panel);
  const fillG = ctx.createLinearGradient(panel.x, panel.y, panel.x, panel.y + panel.h);
  fillG.addColorStop(0, run.fam.skyMid); fillG.addColorStop(1, run.fam.ink);
  ctx.fillStyle = fillG; ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
  ctx.fillStyle = 'rgba(255,233,168,.14)';
  for (let dy = panel.y + 26; dy < panel.y + panel.h - 10; dy += 44) {
    for (let dx = panel.x + 22; dx < panel.x + panel.w - 10; dx += 44) { circle(ctx, dx, dy, 2.2); ctx.fill(); }
  }
  ctx.translate(ox, oy); ctx.scale(s, s);
  drawScene(ctx, elements, run.fam);

  // Hint guidance: quadrant wash, then narrowing brass circles.
  if (run.hintTarget && !run.found.has(run.hintTarget)) {
    const d = run.diffs.find((dd) => dd.id === run.hintTarget);
    if (d) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 240);
      if (run.hintStage === 1) {
        const qx = d.x < SCENE_W / 2 ? 0 : SCENE_W / 2;
        const qy = d.y < SCENE_H / 2 ? 0 : SCENE_H / 2;
        ctx.fillStyle = `rgba(255,209,102,${0.1 + pulse * 0.1})`;
        ctx.fillRect(qx, qy, SCENE_W / 2, SCENE_H / 2);
        ctx.strokeStyle = `rgba(255,209,102,${0.55 + pulse * 0.4})`; ctx.lineWidth = 3;
        ctx.setLineDash([12, 9]); ctx.strokeRect(qx + 4, qy + 4, SCENE_W / 2 - 8, SCENE_H / 2 - 8);
        ctx.setLineDash([]);
      } else {
        const r = run.hintStage === 2 ? 112 : 54;
        ctx.strokeStyle = `rgba(255,209,102,${0.6 + pulse * 0.4})`; ctx.lineWidth = 3.4;
        ctx.setLineDash([14, 10]); ctx.lineDashOffset = -now / 40;
        circle(ctx, d.x, d.y, r + pulse * 6); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(255,209,102,${0.06 + pulse * 0.05})`;
        circle(ctx, d.x, d.y, r); ctx.fill();
      }
    }
  }

  // Found rings on BOTH panels, with an ease-out pop and sparkles.
  for (const d of run.diffs) {
    if (!run.found.has(d.id)) continue;
    const age = now - (run.foundAt.get(d.id) || now);
    const pop = age < 420 ? 1 + 0.55 * Math.exp(-age / 130) * Math.cos(age / 60) : 1;
    const r = Math.max(d.r, 34) * pop;
    ctx.strokeStyle = 'rgba(20,12,30,.55)'; ctx.lineWidth = 7;
    circle(ctx, d.x, d.y, r); ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4.2;
    circle(ctx, d.x, d.y, r); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,248,224,.95)'; ctx.lineWidth = 1.8;
    circle(ctx, d.x, d.y, r - 3.4); ctx.stroke();
    // Number badge so rings match the checklist order.
    const idx = run.diffs.indexOf(d) + 1;
    ctx.fillStyle = '#f2b04e'; circle(ctx, d.x + r * 0.72, d.y - r * 0.72, 12); ctx.fill();
    ctx.strokeStyle = '#7a5210'; ctx.lineWidth = 2; circle(ctx, d.x + r * 0.72, d.y - r * 0.72, 12); ctx.stroke();
    text(String(idx), d.x + r * 0.72, d.y - r * 0.72 + 0.5, { font: `800 13px ${SANS}`, color: '#3a2410', align: 'center' });
    if (age < 700) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + age / 300;
        const dist = r + 6 + (age / 700) * 30;
        ctx.fillStyle = `rgba(255,233,168,${1 - age / 700})`;
        circle(ctx, d.x + Math.cos(a) * dist, d.y + Math.sin(a) * dist, 3.2); ctx.fill();
      }
    }
  }

  // Mistake X marks fade over a second.
  run.mistakeMarks = run.mistakeMarks.filter((m) => now - m.at < 1100);
  for (const m of run.mistakeMarks) {
    if (m.panel !== panelIdx) continue;
    const a = 1 - (now - m.at) / 1100;
    ctx.strokeStyle = `rgba(255,93,115,${a})`; ctx.lineWidth = 5; ctx.lineCap = 'round';
    const r = 15;
    ctx.beginPath();
    ctx.moveTo(m.x - r, m.y - r); ctx.lineTo(m.x + r, m.y + r);
    ctx.moveTo(m.x + r, m.y - r); ctx.lineTo(m.x - r, m.y + r);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,93,115,${a * 0.6})`; ctx.lineWidth = 2.4;
    circle(ctx, m.x, m.y, 24 + (now - m.at) / 22); ctx.stroke();
  }

  // Score popups float up from the ring.
  run.popups = run.popups.filter((p) => now - p.at < 1300);
  for (const p of run.popups) {
    if (p.panel !== panelIdx) continue;
    const age = now - p.at, a = 1 - age / 1300;
    ctx.save();
    ctx.globalAlpha = a;
    text(p.text, p.x, p.y - 44 - age / 22, {
      font: `800 24px ${SANS}`, color: p.color, align: 'center',
    });
    ctx.restore();
  }
  ctx.restore();

  // Panel label plaque.
  const label = panelIdx === 0 ? 'ORIGINAL' : 'FORGERY';
  const lw = 128;
  ctx.fillStyle = panelIdx === 0 ? '#2e7f86' : '#c94f4f';
  rr(ctx, panel.x + 12, panel.y + 12, lw, 30, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,214,.8)'; ctx.lineWidth = 1.6;
  rr(ctx, panel.x + 12, panel.y + 12, lw, 30, 8); ctx.stroke();
  text(label, panel.x + 12 + lw / 2, panel.y + 27.5, { font: `800 15px ${SANS}`, color: '#fff8e0', align: 'center' });
  // Found pips on the plaque row.
  const foundCount = run.found.size;
  for (let i = 0; i < run.diffs.length; i++) {
    ctx.fillStyle = i < foundCount ? '#ffd166' : 'rgba(20,14,38,.55)';
    circle(ctx, panel.x + panel.w - 18 - i * 19, panel.y + 27, 6.4); ctx.fill();
    ctx.strokeStyle = 'rgba(255,244,214,.85)'; ctx.lineWidth = 1.4;
    circle(ctx, panel.x + panel.w - 18 - i * 19, panel.y + 27, 6.4); ctx.stroke();
  }
}

function drawLoupe(now) {
  const run = game.run;
  if (!game.loupeOn || game.overlay) return;
  const panel = panels()[game.loupe.panel];
  const { s, ox, oy } = sceneTransform(panel);
  const cx = ox + game.loupe.sx * s, cy = oy + game.loupe.sy * s;
  const R = portrait ? 128 : 112, zoom = 2.1;
  // Handle first, under the glass.
  ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx + R * 0.66, cy + R * 0.66); ctx.lineTo(cx + R * 1.24, cy + R * 1.24); ctx.stroke();
  ctx.strokeStyle = '#8c5a33'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(cx + R * 0.66, cy + R * 0.66); ctx.lineTo(cx + R * 1.24, cy + R * 1.24); ctx.stroke();
  ctx.save();
  circle(ctx, cx, cy, R); ctx.clip();
  ctx.fillStyle = run.fam.skyTop; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.translate(cx, cy); ctx.scale(s * zoom, s * zoom); ctx.translate(-game.loupe.sx, -game.loupe.sy);
  drawScene(ctx, game.loupe.panel === 0 ? run.original : run.forged, run.fam);
  // Rings inside the glass too.
  for (const d of run.diffs) {
    if (!run.found.has(d.id)) continue;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4;
    circle(ctx, d.x, d.y, Math.max(d.r, 34)); ctx.stroke();
  }
  ctx.restore();
  // Brass rim + glass sheen + crosshair.
  const rim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  rim.addColorStop(0, '#ffd166'); rim.addColorStop(0.5, '#a87c2a'); rim.addColorStop(1, '#f2b04e');
  ctx.strokeStyle = rim; ctx.lineWidth = 9; circle(ctx, cx, cy, R); ctx.stroke();
  ctx.strokeStyle = 'rgba(58,36,16,.8)'; ctx.lineWidth = 2; circle(ctx, cx, cy, R - 5.5); ctx.stroke();
  ctx.save();
  circle(ctx, cx, cy, R - 5); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.13)';
  ellipse(ctx, cx - R * 0.42, cy - R * 0.5, R * 0.55, R * 0.26); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,209,102,.85)'; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy); ctx.lineTo(cx - 4, cy); ctx.moveTo(cx + 4, cy); ctx.lineTo(cx + 13, cy);
  ctx.moveTo(cx, cy - 13); ctx.lineTo(cx, cy - 4); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx, cy + 13);
  ctx.stroke();
  text('2.1x', cx, cy + R - 17, { font: `800 13px ${SANS}`, color: '#ffd166', align: 'center' });
  void now;
}

function drawChecklist(now) {
  const run = game.run;
  const y = portrait ? 1204 : 652, h = portrait ? 100 : 88;
  ctx.fillStyle = 'rgba(26,19,48,.94)'; rr(ctx, 14, y, W - 28, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(242,176,78,.5)'; ctx.lineWidth = 1.6; rr(ctx, 14, y, W - 28, h, 12); ctx.stroke();
  const left = remaining().length;
  // Big remaining counter — the number the whole frame is about.
  ctx.fillStyle = left === 0 ? '#2e7f86' : '#c94f4f';
  rr(ctx, 26, y + 12, 118, h - 24, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,214,.85)'; ctx.lineWidth = 1.8; rr(ctx, 26, y + 12, 118, h - 24, 10); ctx.stroke();
  text(String(left), 85, y + h / 2 - 18, { font: `800 36px ${SERIF}`, color: '#fff8e0', align: 'center' });
  text(left === 1 ? 'REMAINS' : 'REMAIN', 85, y + h / 2 + 10, { font: `800 12px ${SANS}`, color: '#ffe9a8', align: 'center' });
  text(`found ${run.found.size} / ${run.diffs.length}`, 85, y + h / 2 + 24, { font: `600 11px ${SANS}`, color: 'rgba(255,248,224,.85)', align: 'center' });

  // Checklist chips: numbered, ticked when ringed, label revealed on find.
  const chipsX = 160, chipsW = W - 28 - (chipsX - 14) - (portrait ? 0 : 252);
  const perRow = run.diffs.length > 6 ? 5 : run.diffs.length;
  const rows = Math.ceil(run.diffs.length / perRow);
  const cw = (chipsW - (perRow - 1) * 8) / perRow;
  const ch = rows > 1 ? (h - 24 - 6) / 2 : h - 28;
  run.diffs.forEach((d, i) => {
    const col = i % perRow, row = Math.floor(i / perRow);
    const x = chipsX + col * (cw + 8), cy = y + 12 + row * (ch + 6);
    const found = run.found.has(d.id);
    const isHint = run.hintTarget === d.id && !found;
    ctx.fillStyle = found ? 'rgba(46,127,134,.85)' : isHint ? 'rgba(242,176,78,.3)' : 'rgba(56,44,92,.9)';
    rr(ctx, x, cy, cw, ch, 8); ctx.fill();
    ctx.strokeStyle = found ? '#7bf1a8' : isHint ? '#ffd166' : 'rgba(160,148,196,.45)';
    ctx.lineWidth = isHint ? 2.2 : 1.3; rr(ctx, x, cy, cw, ch, 8); ctx.stroke();
    ctx.fillStyle = found ? '#ffd166' : 'rgba(20,14,38,.7)';
    circle(ctx, x + 17, cy + ch / 2, 11.5); ctx.fill();
    text(found ? '✓' : String(i + 1), x + 17, cy + ch / 2 + 0.5,
      { font: `800 13px ${SANS}`, color: found ? '#3a2410' : '#c9b8ff', align: 'center' });
    const label = found ? d.label : isHint ? 'hinted…' : 'still hidden';
    text(label, x + 34, cy + ch / 2, {
      font: `700 ${cw > 190 ? 13.5 : 11.5}px ${SANS}`,
      color: found ? '#eafff2' : isHint ? '#ffd166' : '#9d8fc4',
      maxWidth: cw - 42,
    });
  });

  if (!portrait) {
    // Right rail of the checklist: controls reminder + combo meter.
    const rx = W - 14 - 240;
    text('CLICK either picture to ring a change', rx + 8, y + 24, { font: `700 12.5px ${SANS}`, color: '#c9b8ff' });
    text('H hint · L loupe · P pause · M mute', rx + 8, y + 44, { font: `600 12.5px ${SANS}`, color: '#9d8fc4' });
    const comboFrac = now < run.comboUntil ? (run.comboUntil - now) / 6000 : 0;
    ctx.fillStyle = 'rgba(20,14,38,.9)'; rr(ctx, rx + 8, y + 58, 216, 12, 6); ctx.fill();
    if (comboFrac > 0) {
      ctx.fillStyle = '#7bf1a8'; rr(ctx, rx + 8, y + 58, 216 * comboFrac, 12, 6); ctx.fill();
    }
    text(run.combo > 0 && comboFrac > 0 ? `combo window · next find x${Math.min(run.combo + 1, 5)}` : 'combo window',
      rx + 8, y + 82, { font: `600 11px ${SANS}`, color: '#8d84ad' });
  } else {
    button('pause', 14, y + h + 10, 150, 48, '❚❚ PAUSE', { fontSize: 15 });
    button('hint', W / 2 - 160, y + h + 10, 150, 48, `HINT ◆ ${run.hints}`, { disabled: run.hints <= 0, fontSize: 15 });
    button('loupe', W - 14 - 220, y + h + 10, 220, 48, game.loupeOn ? 'LOUPE ON' : 'LOUPE 2.1x', { primary: game.loupeOn, fontSize: 15 });
  }
}

function drawTicker(now) {
  const run = game.run;
  const y = portrait ? 1372 : 748, h = 40;
  ctx.fillStyle = 'rgba(16,11,32,.96)'; rr(ctx, 14, y, W - 28, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(242,176,78,.55)'; ctx.lineWidth = 1.5; rr(ctx, 14, y, W - 28, h, 10); ctx.stroke();
  ctx.fillStyle = '#c94f4f'; rr(ctx, 22, y + 8, 104, h - 16, 7); ctx.fill();
  text('INSPECTOR', 74, y + h / 2 + 0.5, { font: `800 13px ${SANS}`, color: '#fff8e0', align: 'center' });
  const age = now - run.commentaryAt;
  const slide = age < 350 ? (1 - age / 350) * 26 : 0;
  ctx.save();
  ctx.beginPath(); ctx.rect(138, y, W - 160, h); ctx.clip();
  text(run.commentary || 'The twin lenses are ready.', 146 + slide, y + h / 2 + 0.5,
    { font: `italic 600 ${portrait ? 15 : 17}px ${SERIF}`, color: '#f7efdb' });
  ctx.restore();
  const left = remaining().length;
  text(`${left} to find`, W - 30, y + h / 2 + 0.5, { font: `800 15px ${SANS}`, color: '#ffd166', align: 'right' });
}

function drawPlay(now) {
  backdrop();
  drawTopBar(now);
  const [p0, p1] = panels();
  drawPanel(p0, game.run.original, 0, now);
  drawPanel(p1, game.run.forged, 1, now);
  // VS medallion between the frames (desktop).
  if (!portrait) {
    const cx = W / 2, cy = 80 + SCENE_H / 2;
    const g = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, 34);
    g.addColorStop(0, '#ffe9a8'); g.addColorStop(1, '#c9962e');
    ctx.fillStyle = g; circle(ctx, cx, cy, 31); ctx.fill();
    ctx.strokeStyle = '#7a5210'; ctx.lineWidth = 3; circle(ctx, cx, cy, 31); ctx.stroke();
    text('VS', cx, cy + 1, { font: `800 21px ${SERIF}`, color: '#3a2410', align: 'center' });
    text('spot', cx, cy - 48, { font: `italic 700 14px ${SERIF}`, color: '#c9b8ff', align: 'center' });
    text('the lie', cx, cy + 50, { font: `italic 700 14px ${SERIF}`, color: '#c9b8ff', align: 'center' });
  }
  drawChecklist(now);
  drawTicker(now);
  drawLoupe(now);
  if (game.overlay) drawOverlay(now);
}

// ---------- level map ----------
let previewCache = { key: '', original: null, forged: null, fam: null };
function previewScene(idx) {
  const def = LEVELS[idx];
  if (previewCache.key !== def.seed) {
    const f = forgeScene(def.family, def.seed, def.diffs);
    previewCache = { key: def.seed, original: f.original, forged: f.forged, fam: FAMILIES[def.family] };
  }
  return previewCache;
}

function drawMap(now) {
  backdrop();
  // Header: title, premise, lifetime stats.
  text('TWINLIGHT ATELIER', 28, 44, { font: `800 42px ${SERIF}`, color: '#ffd166' });
  text('Spot the forgery. A master forger repaints beloved scenes overnight — ring every change before the clock runs out.',
    30, 78, { font: `italic 600 16.5px ${SERIF}`, color: '#e8def8' });
  chip(W - 392, 18, 112, 54, 'TOTAL STARS', `${totalStars()} / ${LEVELS.length * 3}`, '#ffd166');
  chip(W - 268, 18, 112, 54, 'BEST SCORE', String(save.bestScore), '#f7efdb');
  chip(W - 144, 18, 116, 54, 'UNLOCKED', `${save.unlocked} / ${LEVELS.length}`, '#7bf1a8');

  const gridX = 28, gridY = 104, cardW = portrait ? 238 : 204, cardH = portrait ? 168 : 178, gap = 14;
  const cols = portrait ? 3 : 4;
  LEVELS.forEach((def, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = gridX + col * (cardW + gap), y = gridY + row * (cardH + gap);
    const fam = FAMILIES[def.family];
    const locked = i + 1 > save.unlocked;
    const stars = save.stars[i] || 0;
    const hover = game.hoverId === `level-${i}`;
    game.buttons.push({ id: `level-${i}`, x, y, w: cardW, h: cardH, disabled: locked });
    // Card body tinted by family, with a painted sky band.
    ctx.save();
    rr(ctx, x, y, cardW, cardH, 12); ctx.clip();
    const g = ctx.createLinearGradient(x, y, x, y + cardH);
    g.addColorStop(0, fam.skyMid); g.addColorStop(0.42, fam.skyBot); g.addColorStop(0.43, 'rgba(26,19,48,.97)');
    g.addColorStop(1, 'rgba(26,19,48,.97)');
    ctx.fillStyle = locked ? 'rgba(40,34,64,.95)' : g; ctx.fillRect(x, y, cardW, cardH);
    if (!locked) {
      // Mini skyline + celestial so each card feels like its scene.
      ctx.fillStyle = fam.silhouette;
      const rng = new Rng(def.seed + '::card');
      let bx = x + 4;
      while (bx < x + cardW - 16) {
        const bw = rng.range(16, 30), bh = rng.range(22, 52);
        ctx.fillRect(bx, y + cardH * 0.43 - bh, bw, bh);
        bx += bw + 3;
      }
      ctx.fillStyle = fam.accent; circle(ctx, x + cardW - 30, y + 28, 13); ctx.fill();
      ctx.fillStyle = 'rgba(255,244,214,.9)';
      for (let sIdx = 0; sIdx < 8; sIdx++) { circle(ctx, x + 14 + rng.float() * (cardW - 70), y + 10 + rng.float() * 40, 1.8); ctx.fill(); }
    }
    ctx.restore();
    ctx.strokeStyle = hover && !locked ? '#ffd166' : locked ? 'rgba(120,110,160,.4)' : 'rgba(242,176,78,.6)';
    ctx.lineWidth = hover && !locked ? 3 : 1.6;
    rr(ctx, x, y, cardW, cardH, 12); ctx.stroke();
    // Number medallion + family tag.
    ctx.fillStyle = locked ? '#4a4266' : '#f2b04e'; circle(ctx, x + 26, y + 26, 17); ctx.fill();
    ctx.strokeStyle = '#7a5210'; ctx.lineWidth = 2; circle(ctx, x + 26, y + 26, 17); ctx.stroke();
    text(locked ? '🔒' : String(i + 1), x + 26, y + 27, { font: `800 ${locked ? 14 : 17}px ${SANS}`, color: '#3a2410', align: 'center' });
    text(fam.name.toUpperCase(), x + 50, y + 26, { font: `800 ${fam.name.length > 15 ? 9.5 : 11.5}px ${SANS}`, color: locked ? '#8d84ad' : '#ffe9a8', maxWidth: cardW - 92 });
    wrap(def.name, x + 16, y + cardH * 0.43 + 20, cardW - 30, 20,
      { font: `800 17.5px ${SERIF}`, color: locked ? '#9d8fc4' : '#f7efdb' });
    text(`${def.diffs} differences · ${fmtTime(def.time)}`, x + 16, y + cardH - 46,
      { font: `600 12.5px ${SANS}`, color: '#b8a8d8' });
    if (locked) text(`Clear level ${i} to unlock`, x + 16, y + cardH - 22, { font: `600 12px ${SANS}`, color: '#8d84ad' });
    else starsRow(x + 52, y + cardH - 21, stars, 11, 5);
    if (!locked && stars === 0) text('not cleared yet', x + cardW - 14, y + cardH - 21,
      { font: `italic 600 11.5px ${SERIF}`, color: '#9d8fc4', align: 'right' });
  });

  // Right rail: live preview of the hovered/next forgery + modes.
  const railX = portrait ? 28 : gridX + 4 * (cardW + gap) + 6;
  const railY = portrait ? gridY + 4 * (cardH + gap) + 4 : gridY;
  const railW = portrait ? W - 56 : W - railX - 28;
  const def = LEVELS[game.previewLevel];
  const prev = previewScene(game.previewLevel);
  text('NEXT FORGERY ON THE EASEL', railX, railY + 4, { font: `800 12px ${SANS}`, color: '#b8a8d8' });
  const pw = portrait ? 356 : railW, ph = pw * (SCENE_H / SCENE_W) * 0.82;
  brassFrame(railX, railY + 18, pw, ph, 10);
  ctx.save();
  rr(ctx, railX, railY + 18, pw, ph, 10); ctx.clip();
  const ps = Math.min(pw / SCENE_W, ph / SCENE_H);
  ctx.translate(railX + (pw - SCENE_W * ps) / 2, railY + 18 + (ph - SCENE_H * ps) / 2);
  ctx.scale(ps, ps);
  drawScene(ctx, prev.forged, prev.fam);
  ctx.restore();
  const noteX = portrait ? railX + pw + 24 : railX;
  const noteY = portrait ? railY + 34 : railY + 44 + ph;
  const noteW = portrait ? railW - pw - 24 : railW;
  text(def.name, noteX, noteY, { font: `800 21px ${SERIF}`, color: '#f7efdb' });
  wrap(def.note, noteX, noteY + 26, noteW, 19, { font: `italic 600 14px ${SERIF}`, color: '#c9b8ff' });
  const btnY = portrait ? railY + 40 + ph : noteY + 74;
  const daily = dailyDef();
  const dailyDone = save.dailyDone === daily.dailyIso;
  button('daily', railX, btnY, portrait ? 356 : railW, 58,
    dailyDone ? 'FORGERY OF THE DAY ✓' : 'FORGERY OF THE DAY',
    { sub: `${daily.family} · 8 differences · seeded ${daily.dailyIso}`, primary: true, fontSize: 17 });
  button('endless', portrait ? railX + 380 : railX, portrait ? btnY : btnY + 68, portrait ? 356 : railW, 58,
    'ENDLESS INSPECTION', { sub: 'rising counts · three mistakes end the run', fontSize: 17 });
  const btn2Y = portrait ? btnY + 70 : btnY + 138;
  button('howto', railX, btn2Y, (portrait ? 356 : railW) / 2 - 6, 50, 'HOW TO PLAY', { fontSize: 15 });
  button('mute', railX + (portrait ? 356 : railW) / 2 + 6, btn2Y, (portrait ? 356 : railW) / 2 - 6, 50,
    save.muted ? 'SOUND OFF' : 'SOUND ON', { fontSize: 15 });
  if (!portrait) {
    wrap('Tip: hover a level card to preview its forgery. Click either picture in play — both panels accept rings.',
      railX, btn2Y + 76, railW, 18, { font: `600 12.5px ${SANS}`, color: '#8d84ad' });
  }
  void now;
}

// ---------- results & overlays ----------
function dimBackdrop() {
  ctx.fillStyle = 'rgba(10,7,22,.72)'; ctx.fillRect(0, 0, W, H);
}
function drawResults(now) {
  backdrop();
  const r = game.result;
  const run = game.run;
  // The finished pair stays visible behind the verdict, rings and all.
  if (run) {
    const [p0, p1] = panels();
    drawPanel(p0, run.original, 0, now);
    drawPanel(p1, run.forged, 1, now);
  }
  dimBackdrop();
  const bw = portrait ? 640 : 620, bh = 612;
  const x = (W - bw) / 2, y = (H - bh) / 2 - 10;
  brassFrame(x, y, bw, bh, 16);
  ctx.fillStyle = 'rgba(30,22,52,.98)'; rr(ctx, x, y, bw, bh, 16); ctx.fill();
  text(r.won ? 'FORGERY EXPOSED' : 'THE FORGERY ESCAPES', W / 2, y + 52,
    { font: `800 36px ${SERIF}`, color: r.won ? '#ffd166' : '#ff8fab', align: 'center' });
  text(r.name, W / 2, y + 88, { font: `italic 600 17px ${SERIF}`, color: '#c9b8ff', align: 'center' });
  if (r.won) {
    const pop = 1 + 0.12 * Math.sin(now / 320);
    starsRow(W / 2, y + 142, r.stars, 30 * pop, 18);
    text(r.stars === 3 ? 'A flawless inspection.' : r.stars === 2 ? 'Sharp eyes, Inspector.' : 'Case closed, barely.',
      W / 2, y + 192, { font: `italic 600 16px ${SERIF}`, color: '#e8def8', align: 'center' });
  } else {
    text(r.reason || 'The copy slips into the night.', W / 2, y + 140,
      { font: `italic 600 17px ${SERIF}`, color: '#e8def8', align: 'center' });
    text(`You ringed ${r.foundCount} of ${r.totalDiffs} differences.`, W / 2, y + 172,
      { font: `600 15px ${SANS}`, color: '#b8a8d8', align: 'center' });
  }
  // Score breakdown table.
  const rows = [
    ['Differences ringed', `${r.foundCount} / ${r.totalDiffs}`],
    ['Best combo streak', `x${Math.max(r.bestCombo, 1)} (${r.bestCombo} in a row)`],
    ['Mistakes', `${r.mistakes} / 3`],
    ['Time remaining', fmtTime(r.timeLeft)],
  ];
  if (r.won) {
    rows.push(['Time bonus', `+${r.timeBonus}`]);
    if (r.noMistakeBonus) rows.push(['Flawless bonus', `+${r.noMistakeBonus}`]);
  }
  let ry = y + 228;
  rows.forEach(([label, value], i) => {
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,.045)'; rr(ctx, x + 48, ry - 17, bw - 96, 34, 7); ctx.fill(); }
    text(label, x + 68, ry, { font: `600 15.5px ${SANS}`, color: '#c9b8ff' });
    text(value, x + bw - 68, ry, { font: `800 15.5px ${SANS}`, color: '#f7efdb', align: 'right' });
    ry += 36;
  });
  text('FINAL SCORE', W / 2, ry + 16, { font: `800 12px ${SANS}`, color: '#b8a8d8', align: 'center' });
  text(String(r.score), W / 2, ry + 52, { font: `800 46px ${SERIF}`, color: '#ffd166', align: 'center' });
  const by = y + bh - 76;
  if (r.mode === 'endless' && r.won) {
    button('next-round', x + 48, by, 252, 56, `ROUND ${r.round + 1} →`, { sub: `${Math.min(5 + r.round, 10)} differences`, primary: true });
    button('map', x + bw - 300, by, 252, 56, 'LEVEL MAP', {});
  } else if (r.mode === 'level' && r.won && r.levelIdx < LEVELS.length - 1) {
    button('next-level', x + 48, by, 252, 56, 'NEXT FORGERY →', { sub: LEVELS[r.levelIdx + 1].name, primary: true, fontSize: 16 });
    button('map', x + bw - 300, by, 252, 56, 'LEVEL MAP', {});
  } else {
    button('retry', x + 48, by, 252, 56, r.won ? 'PLAY AGAIN' : 'TRY AGAIN', { primary: true });
    button('map', x + bw - 300, by, 252, 56, 'LEVEL MAP', {});
  }
}

function drawOverlay(now) {
  dimBackdrop();
  if (game.overlay === 'howto') {
    const bw = portrait ? 700 : 980, bh = portrait ? 920 : 620;
    const x = (W - bw) / 2, y = (H - bh) / 2;
    brassFrame(x, y, bw, bh, 16);
    ctx.fillStyle = 'rgba(30,22,52,.98)'; rr(ctx, x, y, bw, bh, 16); ctx.fill();
    text('HOW TO INSPECT', W / 2, y + 48, { font: `800 34px ${SERIF}`, color: '#ffd166', align: 'center' });
    text('Original left · Forgery right · Ring every lie', W / 2, y + 82,
      { font: `italic 600 16px ${SERIF}`, color: '#c9b8ff', align: 'center' });
    const cols = portrait ? 1 : 2;
    const colW = (bw - 96 - (cols - 1) * 36) / cols;
    HOW_TO.forEach(([title, body], i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const cx = x + 48 + col * (colW + 36);
      const cy = y + 128 + row * (portrait ? 122 : 138);
      ctx.fillStyle = '#f2b04e'; circle(ctx, cx + 15, cy, 15); ctx.fill();
      text(String(i + 1), cx + 15, cy + 0.5, { font: `800 15px ${SANS}`, color: '#3a2410', align: 'center' });
      text(title, cx + 42, cy, { font: `800 18px ${SERIF}`, color: '#f7efdb' });
      wrap(body, cx + 42, cy + 28, colW - 42, 19, { font: `500 14px ${SANS}`, color: '#d8cdf2' });
    });
    button('close-overlay', W / 2 - 130, y + bh - 78, 260, 54, 'BACK TO THE EASEL', { primary: true });
    return;
  }
  const bw = 520, bh = game.overlay === 'fail' ? 470 : 430;
  const x = (W - bw) / 2, y = (H - bh) / 2;
  brassFrame(x, y, bw, bh, 16);
  ctx.fillStyle = 'rgba(30,22,52,.98)'; rr(ctx, x, y, bw, bh, 16); ctx.fill();
  if (game.overlay === 'pause') {
    text('INSPECTION PAUSED', W / 2, y + 56, { font: `800 32px ${SERIF}`, color: '#ffd166', align: 'center' });
    text('The forgery waits. So does the clock.', W / 2, y + 92,
      { font: `italic 600 15.5px ${SERIF}`, color: '#c9b8ff', align: 'center' });
    button('resume', x + 70, y + 128, bw - 140, 56, 'RESUME', { primary: true });
    button('restart', x + 70, y + 198, bw - 140, 56, 'RESTART LEVEL', {});
    button('howto', x + 70, y + 268, (bw - 152) / 2, 52, 'HOW TO PLAY', { fontSize: 14 });
    button('mute', x + 82 + (bw - 152) / 2, y + 268, (bw - 152) / 2, 52, save.muted ? 'SOUND OFF' : 'SOUND ON', { fontSize: 14 });
    button('map', x + 70, y + 334, bw - 140, 52, 'ABANDON TO LEVEL MAP', { fontSize: 15 });
  } else if (game.overlay === 'fail') {
    const r = game.result;
    text('THE FORGERY ESCAPES', W / 2, y + 56, { font: `800 31px ${SERIF}`, color: '#ff8fab', align: 'center' });
    wrap(r ? r.reason : '', x + 60, y + 100, bw - 120, 22,
      { font: `italic 600 16px ${SERIF}`, color: '#e8def8', align: 'center' });
    if (r) {
      text(`Ringed ${r.foundCount} of ${r.totalDiffs} · Score ${r.score} · Best streak x${Math.max(r.bestCombo, 1)}`,
        W / 2, y + 152, { font: `700 15px ${SANS}`, color: '#c9b8ff', align: 'center' });
      // Reveal the missed differences as a study aid, in checklist order.
      const missed = game.run.diffs.filter((d) => !game.run.found.has(d.id));
      text('STILL HIDDEN:', W / 2, y + 188, { font: `800 12px ${SANS}`, color: '#b8a8d8', align: 'center' });
      missed.slice(0, 4).forEach((d, i) => {
        text(`• ${d.label}`, W / 2, y + 214 + i * 24, { font: `600 14.5px ${SANS}`, color: '#f7efdb', align: 'center' });
      });
    }
    button('retry', x + 60, y + bh - 140, bw - 120, 56, 'TRY AGAIN', { primary: true });
    button('map', x + 60, y + bh - 72, bw - 120, 52, 'LEVEL MAP', {});
  }
  void now;
}

// ---------- input & actions ----------
function toLogical(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * W,
    y: ((ev.clientY - rect.top) / rect.height) * H,
  };
}
function panelAt(x, y) {
  const ps = panels();
  for (let i = 0; i < 2; i++) {
    const p = ps[i];
    if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) {
      const { s, ox, oy } = sceneTransform(p);
      return { idx: i, sx: (x - ox) / s, sy: (y - oy) / s };
    }
  }
  return null;
}
function buttonAt(x, y) {
  for (let i = game.buttons.length - 1; i >= 0; i--) {
    const b = game.buttons[i];
    if (!b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}

function doAction(id) {
  sound.unlock();
  if (id.startsWith('level-')) { sound.click(); startLevel(Number(id.slice(6))); return; }
  switch (id) {
    case 'daily': sound.click(); startDaily(); break;
    case 'endless': sound.click(); startEndless(1, 0); break;
    case 'howto': sound.click(); game.overlay = 'howto'; break;
    case 'close-overlay': sound.click(); game.overlay = game.screen === 'play' && game.run && !game.run.finished ? 'pause' : null; if (game.screen !== 'play') game.overlay = null; break;
    case 'mute':
      save.muted = !save.muted; sound.setMuted(save.muted); persist();
      if (!save.muted) sound.click();
      break;
    case 'hint': useHint(); break;
    case 'loupe': game.loupeOn = !game.loupeOn; sound.click(); break;
    case 'pause': if (game.screen === 'play') { game.overlay = 'pause'; sound.click(); } break;
    case 'resume': game.overlay = null; sound.click(); break;
    case 'restart':
      game.overlay = null;
      if (game.run.mode === 'level') startLevel(game.run.levelIdx);
      else if (game.run.mode === 'daily') startDaily();
      else startEndless(game.run.round, 0);
      break;
    case 'retry': {
      const r = game.result;
      game.overlay = null;
      if (!r || r.mode === 'level') startLevel(r ? r.levelIdx : 0);
      else if (r.mode === 'daily') startDaily();
      else startEndless(1, 0);
      break;
    }
    case 'next-level': sound.unlockChime(); startLevel(game.result.levelIdx + 1); break;
    case 'next-round': sound.unlockChime(); startEndless(game.result.round + 1, game.result.score); break;
    case 'map': game.screen = 'map'; game.overlay = null; sound.click(); break;
    default: break;
  }
}

canvas.addEventListener('pointermove', (ev) => {
  const { x, y } = toLogical(ev);
  game.pointer.x = x; game.pointer.y = y;
  const b = buttonAt(x, y);
  game.hoverId = b ? b.id : null;
  if (game.screen === 'map' && b && b.id.startsWith('level-')) {
    game.previewLevel = Number(b.id.slice(6));
  }
  const hit = panelAt(x, y);
  game.pointer.inside = !!hit;
  if (hit) {
    game.pointer.panel = hit.idx; game.pointer.sx = hit.sx; game.pointer.sy = hit.sy;
    game.loupe.panel = hit.idx;
    game.loupe.sx = clamp(hit.sx, 0, SCENE_W);
    game.loupe.sy = clamp(hit.sy, 0, SCENE_H);
  }
  canvas.style.cursor = b ? 'pointer' : hit && game.screen === 'play' ? (game.loupeOn ? 'none' : 'crosshair') : 'default';
});
canvas.addEventListener('pointerdown', (ev) => {
  sound.unlock();
  const { x, y } = toLogical(ev);
  if (ev.button === 2 && game.screen === 'play') { game.loupeOn = true; return; }
  const b = buttonAt(x, y);
  if (b) { doAction(b.id); return; }
  if (game.screen === 'play' && !game.overlay) {
    const hit = panelAt(x, y);
    if (hit) clickScene(hit.sx, hit.sy, hit.idx);
  }
});
canvas.addEventListener('pointerup', (ev) => {
  if (ev.button === 2 && !game.keys.has('l')) game.loupeOn = false;
});
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

window.addEventListener('keydown', (ev) => {
  sound.unlock();
  const key = ev.key.toLowerCase();
  game.keys.add(key);
  if (key === 'm') { doAction('mute'); return; }
  if (game.screen === 'play') {
    if (key === 'h') useHint();
    else if (key === 'l') game.loupeOn = true;
    else if (key === 'p' || key === 'escape') {
      game.overlay = game.overlay === 'pause' ? null : 'pause';
    } else if (key === 'r' && game.overlay) doAction('restart');
    else if (key.startsWith('arrow')) {
      ev.preventDefault();
      game.loupeOn = true;
      const step = ev.shiftKey ? 26 : 12;
      if (key === 'arrowleft') game.loupe.sx = clamp(game.loupe.sx - step, 0, SCENE_W);
      if (key === 'arrowright') game.loupe.sx = clamp(game.loupe.sx + step, 0, SCENE_W);
      if (key === 'arrowup') game.loupe.sy = clamp(game.loupe.sy - step, 0, SCENE_H);
      if (key === 'arrowdown') game.loupe.sy = clamp(game.loupe.sy + step, 0, SCENE_H);
    } else if (key === ' ' || key === 'enter') {
      ev.preventDefault();
      if (!game.overlay) clickScene(game.loupe.sx, game.loupe.sy, game.loupe.panel);
    }
  } else if (key === 'escape' && game.overlay) {
    game.overlay = null;
  }
});
window.addEventListener('keyup', (ev) => {
  const key = ev.key.toLowerCase();
  game.keys.delete(key);
  if (key === 'l') game.loupeOn = false;
});

// ---------- main loop ----------
function update(now, dt) {
  const run = game.run;
  if (game.screen === 'play' && run && !game.overlay) {
    if (!run.finished) {
      run.timeLeft -= dt;
      const sec = Math.ceil(run.timeLeft);
      if (sec <= 10 && sec > 0 && sec !== run.lastTickSec) { run.lastTickSec = sec; sound.tick(); }
      if (run.timeLeft <= 30 && run.timeLeft > 29.5) say('lowTime');
      if (run.timeLeft <= 0) { run.timeLeft = 0; failRun('The clock ran out over the easel.'); }
      // Idle inspector chatter keeps the ticker alive.
      if (now - run.commentaryAt > 11000 && now - game.idleLineAt > 11000) {
        game.idleLineAt = now;
        say('idle');
      }
    } else if (game.result && game.result.won && now - run.winAt > 1100) {
      game.screen = 'results';
    }
  }
}
function frame(now) {
  const dt = Math.min(0.05, (now - game.lastFrame) / 1000);
  game.lastFrame = now;
  update(now, dt);
  const scale = Number(canvas.dataset.scale || 1);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  game.buttons = [];
  if (game.screen === 'map') { drawMap(now); if (game.overlay) drawOverlay(now); }
  else if (game.screen === 'play') drawPlay(now);
  else drawResults(now);
  requestAnimationFrame(frame);
}

// ---------- self-test: every declared difference must render differently ----------
function renderOffscreen(elements, fam) {
  const c = document.createElement('canvas');
  c.width = SCENE_W; c.height = SCENE_H;
  const g = c.getContext('2d', { willReadFrequently: true });
  drawScene(g, elements, fam);
  return g.getImageData(0, 0, SCENE_W, SCENE_H);
}
export function selfTest() {
  const defs = [...LEVELS, dailyDef(new Date('2026-12-15T00:00:00Z')),
    { name: 'Endless sample', family: 'harbor', diffs: 10, seed: 'twinlight-selftest-endless' }];
  const report = { ok: true, levels: [] };
  for (const def of defs) {
    const { original, forged, diffs, elementCount } = forgeScene(def.family, def.seed, def.diffs);
    const fam = FAMILIES[def.family];
    const a = renderOffscreen(original, fam).data;
    const b = renderOffscreen(forged, fam).data;
    const checks = diffs.map((d) => {
      let changed = 0;
      const rad = Math.max(34, d.r + 16);
      const x0 = Math.max(0, Math.floor(d.x - rad)), x1 = Math.min(SCENE_W - 1, Math.ceil(d.x + rad));
      const y0 = Math.max(0, Math.floor(d.y - rad)), y1 = Math.min(SCENE_H - 1, Math.ceil(d.y + rad));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const i = (y * SCENE_W + x) * 4;
          if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) changed++;
        }
      }
      return { label: d.label, kind: d.kind, changedPixels: changed, ok: changed >= 40 };
    });
    const levelOk = diffs.length === def.diffs && elementCount >= 60 && checks.every((c) => c.ok);
    if (!levelOk) report.ok = false;
    report.levels.push({
      name: def.name, family: def.family, elements: elementCount,
      diffs: diffs.length, expectedDiffs: def.diffs, checks, ok: levelOk,
    });
  }
  return report;
}

// ---------- screenshot staging (?shot=cover|map|loupe|results) ----------
function stageShot(name) {
  const now = performance.now();
  if (name === 'map') {
    save.unlocked = LEVELS.length;
    LEVELS.forEach((_, i) => { if (i < 7) save.stars[i] = [3, 3, 2, 3, 2, 3, 1][i]; });
    save.bestScore = 4820;
    game.previewLevel = 10;
    game.screen = 'map';
  } else if (name === 'cover') {
    startLevel(11); // Grand Twinlight Finale: crimson theatre, 9 differences
    const run = game.run;
    run.diffs.filter((d) => d.x > 175 || d.y > 110).slice(0, 4).forEach((d, i) => {
      run.found.add(d.id);
      run.foundAt.set(d.id, now - 4000 - i * 300);
    });
    run.score = 1450; run.combo = 4; run.bestCombo = 4; run.comboUntil = now + 5200;
    run.timeLeft = 96; run.hints = 2; run.mistakes = 1;
    run.commentary = 'A streak! The loupe is practically glowing.';
    run.commentaryAt = now;
    const lastFound = [...run.found].map((id) => run.diffs.find((d) => d.id === id)).at(-1);
    if (lastFound) run.popups.push({ x: lastFound.x, y: lastFound.y, panel: 1, text: '+400', at: now - 250, color: '#ffd166' });
  } else if (name === 'loupe') {
    startLevel(4); // Observatory of Violets
    const run = game.run;
    run.diffs.slice(0, 2).forEach((d, i) => {
      run.found.add(d.id);
      run.foundAt.set(d.id, now - 5000 - i * 400);
    });
    run.score = 720; run.combo = 2; run.comboUntil = now + 4800;
    run.timeLeft = 121; run.hints = 3;
    const target = run.diffs[3];
    game.loupeOn = true;
    game.loupe.panel = 1;
    game.loupe.sx = clamp(target.x + 34, 60, SCENE_W - 60);
    game.loupe.sy = clamp(target.y + 22, 60, SCENE_H - 60);
    run.commentary = 'The loupe hums toward a suspicious corner…';
    run.commentaryAt = now;
  } else if (name === 'results') {
    startLevel(5);
    const run = game.run;
    run.diffs.forEach((d, i) => { run.found.add(d.id); run.foundAt.set(d.id, now - 6000 - i * 200); });
    run.score = 2100; run.combo = 7; run.bestCombo = 7; run.timeLeft = 74; run.mistakes = 0;
    winRun();
    game.screen = 'results';
  }
}

// ---------- boot + automation surface ----------
const shot = params.get('shot');
if (shot) stageShot(shot);
if (params.get('selftest') === '1') {
  window.__selftest = selfTest();
  document.title = window.__selftest.ok ? 'SELFTEST OK' : 'SELFTEST FAILED';
}
window.__twinlight = {
  game, save, LEVELS, FAMILIES,
  startLevel, startDaily, startEndless, useHint, selfTest, forgeScene,
  state() {
    const run = game.run;
    return {
      screen: game.screen, overlay: game.overlay,
      found: run ? run.found.size : 0,
      total: run ? run.diffs.length : 0,
      remaining: run ? remaining().length : 0,
      mistakes: run ? run.mistakes : 0,
      score: run ? run.score : 0,
      combo: run ? run.combo : 0,
      hints: run ? run.hints : 0,
      timeLeft: run ? run.timeLeft : 0,
      finished: run ? run.finished : false,
      elements: run ? run.elementCount : 0,
      result: game.result,
      diffs: run ? run.diffs.map((d) => ({ x: d.x, y: d.y, r: d.r, label: d.label, found: run.found.has(d.id) })) : [],
    };
  },
  clickDiff(i, panel = 1) {
    const d = game.run.diffs[i];
    clickScene(d.x, d.y, panel);
  },
  clickScene,
  hashSeed,
};
requestAnimationFrame(frame);
