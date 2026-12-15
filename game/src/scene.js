// Twinlight Atelier — deterministic scene composition and forgery mutations.
//
// A scene is a flat list of placed elements (sky, silhouettes, buildings,
// windows, signs, lamps, props, characters, bunting, birds, ground detail).
// The forgery is the same list with a handful of declared mutations applied:
// each mutation is data on the element (`alt`), so the difference list the
// game judges clicks against is exactly the list the self-test pixel-checks.

import { Rng, clamp, dist2 } from './rng.js';
import { FAMILIES, SCENE_W, SCENE_H } from './data.js';

let elementSerial = 0;
function el(t, x, y, w, h, z, extra = {}) {
  return { id: elementSerial++, t, x, y, w, h, z, seed: (elementSerial * 7919) % 100000, ...extra };
}
export function centerOf(e) { return { x: e.x + e.w / 2, y: e.y + e.h / 2 }; }

// Recolor mutations must be unmistakable: always jump to the farthest color
// in the family palette, never a neighboring shade a player could miss.
function farthestColor(list, from) {
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [r0, g0, b0] = rgb(from);
  let best = list[0], bestDist = -1;
  for (const c of list) {
    if (c === from) continue;
    const [r, g, b] = rgb(c);
    const d = (r - r0) ** 2 + (g - g0) ** 2 + (b - b0) ** 2;
    if (d > bestDist) { bestDist = d; best = c; }
  }
  return best;
}

const PROP_LABELS = {
  easel: 'Canvas painting changed', frame: 'Framed picture changed', crate: 'Crate vanished',
  barrel: 'Barrel vanished', plant: 'Plant flowers changed', statue: 'Statue vanished',
  books: 'Book stack vanished', vase: 'Vase vanished', chair: 'Chair vanished',
  ladder: 'Ladder vanished', boat: 'Sail color changed', buoy: 'Buoy vanished',
  poster: 'Poster art changed', drum: 'Drum vanished', pot: 'Flower pot vanished',
  bench: 'Bench vanished', bucket: 'Watering can vanished', telescope: 'Telescope vanished',
  globe: 'Globe vanished',
};
const REMOVE_PROPS = new Set(['crate', 'barrel', 'statue', 'books', 'vase', 'chair', 'ladder', 'buoy', 'drum', 'pot', 'bench', 'bucket', 'telescope', 'globe']);
const RECOLOR_PROPS = new Set(['easel', 'frame', 'plant', 'boat', 'poster']);

// Compose one dense illustrated scene for a family from a seed.
// Returns the element list; mutation candidates carry `alt` + `mutLabel`.
export function composeScene(familyId, seedText) {
  const fam = FAMILIES[familyId];
  const rng = new Rng(seedText + '::' + familyId);
  const els = [];
  const W = SCENE_W, H = SCENE_H;
  const groundY = 432;

  els.push(el('sky', 0, 0, W, H, 0));

  // Celestial body, upper right, with a halo the painter draws from `c`.
  els.push(el('celestial', W - 128, 34, 76, 76, 1, { v: fam.celestial === 'moon' ? 0 : 1, c: fam.accent }));

  // Stars for night families, drifting clouds for the daylit ones.
  if (fam.night) {
    for (let i = 0; i < 42; i++) {
      els.push(el('star', rng.range(6, W - 10), rng.range(8, 240), rng.range(2, 5), rng.range(2, 5), 1, { v: rng.int(0, 2) }));
    }
  } else {
    for (let i = 0; i < 8; i++) {
      els.push(el('cloud', rng.range(-20, W - 90), rng.range(18, 170), rng.range(70, 130), rng.range(22, 36), 1, { v: rng.int(0, 2) }));
    }
    for (let i = 0; i < 14; i++) {
      els.push(el('star', rng.range(6, W - 10), rng.range(8, 150), 3, 3, 1, { v: 1 }));
    }
  }

  // Backdrop layer per family: skyline, sea, curtains, glass arcs, dome.
  if (fam.backdrop === 'skyline' || fam.backdrop === 'dome') {
    let x = -14;
    while (x < W + 10) {
      const bw = rng.range(38, 74), bh = rng.range(90, 210);
      els.push(el('silhouette', x, groundY - bh, bw, bh, 2, { v: rng.int(0, 2) }));
      x += bw + rng.range(2, 10);
    }
    if (fam.backdrop === 'dome') {
      els.push(el('dome', W / 2 - 120, groundY - 252, 240, 150, 3));
    }
  } else if (fam.backdrop === 'sea') {
    els.push(el('sea', 0, 286, W, 150, 2));
    for (let i = 0; i < 16; i++) {
      els.push(el('wave', rng.range(0, W - 60), rng.range(300, 420), rng.range(26, 64), 6, 3, { v: rng.int(0, 2) }));
    }
    els.push(el('lighthouse', W - 92, 168, 54, 190, 3, { c: fam.accent2 }));
    let x = -10;
    while (x < W * 0.55) {
      const bw = rng.range(40, 70), bh = rng.range(70, 150);
      els.push(el('silhouette', x, 300 - bh + 40, bw, bh, 2, { v: rng.int(0, 2) }));
      x += bw + rng.range(4, 12);
    }
  } else if (fam.backdrop === 'curtains') {
    els.push(el('curtain', 0, 0, 74, H, 8, { v: 0 }));
    els.push(el('curtain', W - 74, 0, 74, H, 8, { v: 1 }));
    els.push(el('valance', 0, 0, W, 58, 8));
    let x = 60;
    while (x < W - 60) {
      const bw = rng.range(42, 72), bh = rng.range(90, 190);
      els.push(el('silhouette', x, groundY - bh, bw, bh, 2, { v: rng.int(0, 2) }));
      x += bw + rng.range(2, 10);
    }
  } else if (fam.backdrop === 'glass') {
    for (let i = 0; i < 5; i++) {
      els.push(el('glassArc', 30 + i * 112, 40, 150, 400, 2, { v: i % 2 }));
    }
    for (let i = 0; i < 10; i++) {
      els.push(el('hangingPlant', rng.range(20, W - 60), rng.range(30, 120), 40, rng.range(50, 90), 3, { c: rng.pick(fam.coats) }));
    }
    let x = -10;
    while (x < W + 10) {
      const bw = rng.range(44, 78), bh = rng.range(70, 160);
      els.push(el('silhouette', x, groundY - bh, bw, bh, 2, { v: rng.int(0, 2) }));
      x += bw + rng.range(2, 10);
    }
  }

  // Mid-ground buildings: five storefronts with roofs, windows, doors,
  // awnings and painted signs. Windows and signs are mutation candidates.
  const signWords = rng.shuffle(fam.signs);
  const buildingXs = [18, 134, 250, 366, 482];
  let clockPlaced = false;
  buildingXs.forEach((bx, bi) => {
    const bw = 100, bh = rng.range(196, 268), by = groundY - bh;
    const body = fam.buildings[(bi + rng.int(0, 2)) % fam.buildings.length];
    els.push(el('building', bx, by, bw, bh, 4, { c: body, c2: rng.pick(fam.roofs), v: rng.int(0, 2) }));
    // Windows: 3 columns, rows down the facade, each its own element.
    const rows = Math.floor((bh - 96) / 46);
    for (let r = 0; r < rows; r++) {
      for (let cIdx = 0; cIdx < 3; cIdx++) {
        const lit = rng.chance(fam.night ? 0.62 : 0.3);
        const win = el('window', bx + 12 + cIdx * 30, by + 34 + r * 46, 19, 27, 5,
          { lit, v: rng.int(0, 2), mutLabel: 'Window light changed', alt: { lit: !lit } });
        els.push(win);
      }
    }
    // Door + step, sometimes an awning with stripes the forger can flip.
    els.push(el('door', bx + 38, groundY - 58, 26, 58, 5, { c: rng.pick(fam.roofs), v: rng.int(0, 2) }));
    if (rng.chance(0.72)) {
      const flip = rng.chance(0.5);
      // Stripe color must contrast the cream: exclude near-white coats.
      const stripeColors = fam.coats.filter((c) => c !== '#e8e3d5' && c !== '#ffe29a');
      els.push(el('awning', bx + 6, groundY - 78, bw - 12, 20, 6,
        { c: rng.pick(stripeColors), c2: '#f4ead8', flip, mutLabel: 'Awning stripes flipped', alt: { flip: !flip } }));
    }
    // Painted sign across the facade.
    const word = signWords[bi % signWords.length];
    els.push(el('sign', bx + 5, by + 6, bw - 10, 24, 6,
      { label: word, c: fam.ink, c2: fam.accent, mutLabel: 'Sign wording changed', alt: { label: fam.signAlt[word] || (word + '!') } }));
    // One clock tower face per scene; the forger loves moving its hands.
    if (!clockPlaced && bi === rng.int(1, 3)) {
      clockPlaced = true;
      const hour = rng.int(1, 12);
      els.push(el('clock', bx + bw / 2 - 19, by - 44, 38, 38, 6,
        { v: hour, mutLabel: 'Clock time changed', alt: { v: (hour % 12) + 1 } }));
    }
    // Roof props: chimney, water tank, potted plant, antenna.
    const roofKind = rng.pick(['chimney', 'tank', 'antenna', 'roofPlant']);
    els.push(el(roofKind, bx + rng.range(8, bw - 38), by - rng.range(26, 40), 30, 34, 4, { c: rng.pick(fam.roofs) }));
  });

  // Ground band with paving stones and flower tufts.
  els.push(el('ground', 0, groundY, W, H - groundY, 3));
  for (let i = 0; i < 22; i++) {
    els.push(el('stone', rng.range(4, W - 30), rng.range(groundY + 14, H - 16), rng.range(16, 34), 7, 4, { v: rng.int(0, 2) }));
  }
  for (let i = 0; i < 14; i++) {
    els.push(el('flowerTuft', rng.range(6, W - 24), rng.range(groundY + 30, H - 26), 20, 18, 7, { c: rng.pick(fam.coats) }));
  }

  // Street lamps: three, evenly spaced, light is a classic forgery target.
  [64, 298, 530].forEach((lx) => {
    const lit = fam.night ? true : rng.chance(0.5);
    els.push(el('lamp', lx - 13, groundY - 118, 26, 176, 7,
      { lit, c: fam.accent, mutLabel: 'Lamp light changed', alt: { lit: !lit } }));
  });

  // Foreground props row: the family's clutter, each a candidate.
  const propKinds = rng.shuffle(fam.props);
  const propSlots = [26, 92, 158, 224, 316, 382, 448, 514];
  propSlots.forEach((px, i) => {
    if (i > 0 && rng.chance(0.12)) return; // breathing room, still dense
    const kind = propKinds[i % propKinds.length];
    const size = kind === 'boat' ? 92 : kind === 'bench' ? 78 : rng.range(42, 62);
    const ph = kind === 'ladder' ? 96 : kind === 'boat' ? 74 : rng.range(44, 68);
    const prop = el(kind, px, H - 26 - ph, size, ph, 8,
      { c: rng.pick(fam.coats), c2: rng.pick(fam.buildings), v: rng.int(0, 2), flip: rng.chance(0.5) });
    if (REMOVE_PROPS.has(kind)) {
      prop.mutLabel = PROP_LABELS[kind];
      prop.alt = rng.chance(0.72) ? { remove: true } : { dx: rng.pick([-30, 30]) };
      if (prop.alt.dx) prop.mutLabel = 'Prop moved sideways';
    } else if (RECOLOR_PROPS.has(kind)) {
      prop.mutLabel = PROP_LABELS[kind];
      prop.alt = { c: farthestColor(fam.coats, prop.c) };
    }
    els.push(prop);
  });

  // The crowd: five strollers with coats, hats and scarves.
  const charSlots = rng.shuffle([52, 148, 244, 348, 444, 524]).slice(0, 5).sort((a, b) => a - b);
  charSlots.forEach((cx) => {
    const coat = rng.pick(fam.coats);
    const hat = rng.int(0, 3);
    const person = el('character', cx, H - 118, 40, 94, 9,
      { c: coat, c2: rng.pick(fam.coats), v: hat, flip: rng.chance(0.5) });
    if (rng.chance(0.55)) {
      person.mutLabel = 'Coat color changed';
      person.alt = { c: farthestColor(fam.coats, coat) };
    } else {
      person.mutLabel = hat === 3 ? 'Hat appeared' : 'Hat vanished';
      person.alt = { v: hat === 3 ? rng.int(0, 2) : 3 };
      person.mutDy = -40; // ring the head, not the coat
    }
    els.push(person);
  });

  // Bunting: two swags of flags across the top; one flag color is fair game.
  [0, 1].forEach((swag) => {
    const y0 = 14 + swag * 30;
    els.push(el('buntingString', 0, y0, W, 44, 10, { v: swag }));
    const flags = 11;
    for (let i = 0; i < flags; i++) {
      const fx = 18 + i * ((W - 36) / (flags - 1));
      const sag = Math.sin((i / (flags - 1)) * Math.PI) * 26;
      const c = fam.coats[(i + swag * 2) % fam.coats.length];
      els.push(el('flag', fx - 11, y0 + sag, 22, 26, 10,
        { c, v: (i + swag) % 3, mutLabel: 'Bunting flag recolored', alt: { c: farthestColor(fam.coats, c) } }));
    }
  });

  // Birds crossing the sky.
  for (let i = 0; i < 6; i++) {
    els.push(el('bird', rng.range(30, W - 70), rng.range(52, 190), rng.range(20, 30), 12, 6, { v: rng.int(0, 2) }));
  }

  els.sort((a, b) => a.z - b.z);
  return els;
}

// Choose `count` well-spread mutation candidates and apply them to a clone.
// Returns { original, forged, diffs } where each diff is {x, y, r, label, id}.
export function forgeScene(familyId, seedText, diffCount) {
  const original = composeScene(familyId, seedText);
  const rng = new Rng(seedText + '::forge');
  const fam = FAMILIES[familyId];
  const candidates = original.filter((e) => {
    if (!e.alt || !e.mutLabel) return false;
    // Theatre curtains hang over the outer facades: a mutation fully behind
    // velvet would be unfair, so edge windows/signs/awnings are never chosen.
    if (fam.backdrop === 'curtains' && ['window', 'sign', 'awning'].includes(e.t)) {
      const c = centerOf(e);
      if (c.x < 92 || c.x > SCENE_W - 92) return false;
    }
    return true;
  });
  // Prefer a varied hand: shuffle, then greedily keep spread-out picks,
  // relaxing the spacing only if the scene is crowded.
  const shuffled = rng.shuffle(candidates);
  const chosen = [];
  for (const minDist of [96, 84, 72, 60]) {
    for (const cand of shuffled) {
      if (chosen.length >= diffCount) break;
      if (chosen.includes(cand)) continue;
      const c = centerOf(cand);
      if (c.x < 34 || c.x > SCENE_W - 34 || c.y < 30 || c.y > SCENE_H - 24) continue;
      if (chosen.every((o) => dist2(c.x, c.y, centerOf(o).x, centerOf(o).y) >= minDist * minDist)) {
        chosen.push(cand);
      }
    }
    if (chosen.length >= diffCount) break;
  }

  const chosenIds = new Set(chosen.map((e) => e.id));
  const forged = [];
  for (const e of original) {
    if (!chosenIds.has(e.id)) { forged.push(e); continue; }
    if (e.alt.remove) continue; // the prop simply is not in the copy
    const copy = { ...e, ...e.alt };
    if (e.alt.dx) copy.x = clamp(e.x + e.alt.dx, 4, SCENE_W - e.w - 4);
    delete copy.alt; delete copy.mutLabel;
    forged.push(copy);
  }

  const diffs = chosen.map((e) => {
    const c = centerOf(e);
    const shift = e.alt && e.alt.dx ? e.alt.dx / 2 : 0;
    return {
      id: e.id,
      x: clamp(c.x + shift, 20, SCENE_W - 20),
      y: clamp(c.y + (e.mutDy || 0), 20, SCENE_H - 20),
      r: clamp(Math.max(e.w, e.h) * 0.62, 30, 52),
      label: e.mutLabel,
      kind: e.t,
    };
  });
  // Stable reading order for the checklist: top-to-bottom, left-to-right.
  diffs.sort((a, b) => (a.y - b.y) || (a.x - b.x));
  return { original, forged, diffs, elementCount: original.length };
}
