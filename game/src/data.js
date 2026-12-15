// Twinlight Atelier — scene families, level table and inspector commentary.
// All in-game text is global English. A master forger repaints a beloved scene
// overnight; you are the atelier's night inspector with a twin-lens loupe.

export const SCENE_W = 596;
export const SCENE_H = 560;

// Five scene families, each with a tight palette so a panel reads as one
// illustrated place at contact-sheet size: sky, silhouettes, buildings,
// accents, ground, sign wording and the props that belong there.
export const FAMILIES = {
  atelier: {
    id: 'atelier', name: 'Amber Atelier', night: true,
    skyTop: '#1c2450', skyMid: '#3c2a5e', skyBot: '#7a3b5e',
    silhouette: '#2a2148', ground: '#3a2a44', groundLine: '#57406b',
    accent: '#f2b04e', accent2: '#ff7a59', ink: '#241a33',
    buildings: ['#8c4a56', '#a35d43', '#6e4a72', '#96506b', '#7c5a3a', '#5d4a7a'],
    roofs: ['#3c2a52', '#4a2c44', '#2e2a52'],
    coats: ['#c94f4f', '#2e7f86', '#f2b04e', '#7a4a9e', '#3f9e63', '#e8e3d5'],
    signs: ['ATELIER', 'PAINTS', 'FRAMES', 'GALLERY', 'CAFE NOIR', 'STUDIO 9', 'INK & GOLD', 'CANVAS CO'],
    signAlt: { ATELIER: 'ATELIER 8', PAINTS: 'PAINTS!', FRAMES: 'FRAME SHOP', GALLERY: 'GALLERIE', 'CAFE NOIR': 'CAFE BLANC', 'STUDIO 9': 'STUDIO 6', 'INK & GOLD': 'INK & SILVER', 'CANVAS CO': 'CANVAS LTD' },
    props: ['easel', 'frame', 'crate', 'barrel', 'plant', 'statue', 'books', 'vase', 'chair', 'ladder'],
    celestial: 'moon', backdrop: 'skyline',
  },
  harbor: {
    id: 'harbor', name: 'Teal Harbor', night: false,
    skyTop: '#0d3550', skyMid: '#1d6a7a', skyBot: '#e8a56b',
    silhouette: '#17455e', ground: '#2c4a52', groundLine: '#47707a',
    accent: '#ffd166', accent2: '#ef6f6c', ink: '#12303e',
    buildings: ['#c96f4a', '#e0a458', '#7fb3b0', '#b8574f', '#e8d8b0', '#5d8a9e'],
    roofs: ['#274b5e', '#7a3b3b', '#1d3a4a'],
    coats: ['#ef6f6c', '#ffd166', '#2e7f86', '#e8e3d5', '#c94f4f', '#3f9e63'],
    signs: ['HARBOR', 'FISH MARKET', 'SAILS', 'PIER 7', 'TIDE CAFE', 'NETS & ROPE', 'BOATYARD', 'LANTERNS'],
    signAlt: { HARBOR: 'HARBOUR', 'FISH MARKET': 'FISH MART', SAILS: 'SAIL LOFT', 'PIER 7': 'PIER 1', 'TIDE CAFE': 'TIDE CAFE!', 'NETS & ROPE': 'ROPE & NETS', BOATYARD: 'BOAT YARD', LANTERNS: 'LANTERN CO' },
    props: ['boat', 'crate', 'barrel', 'buoy', 'plant', 'books', 'chair', 'ladder', 'vase', 'frame'],
    celestial: 'sun', backdrop: 'sea',
  },
  theatre: {
    id: 'theatre', name: 'Crimson Theatre', night: true,
    skyTop: '#2a0f24', skyMid: '#57142f', skyBot: '#8c2440',
    silhouette: '#3d1230', ground: '#40203a', groundLine: '#6b3555',
    accent: '#ffd166', accent2: '#ff5d73', ink: '#2a1024',
    buildings: ['#9e3b52', '#b8574f', '#7a2c4a', '#c98a4a', '#6e3555', '#8c4a56'],
    roofs: ['#33142e', '#4a1636', '#2a1024'],
    coats: ['#ffd166', '#c94f4f', '#e8e3d5', '#7a4a9e', '#2e7f86', '#ff7a59'],
    signs: ['OPERA', 'TONIGHT', 'BALLET', 'TICKETS', 'REVUE', 'ACT II', 'GRAND HALL', 'ENCORE'],
    signAlt: { OPERA: 'OPERETTA', TONIGHT: 'TOMORROW', BALLET: 'BALLETS', TICKETS: 'TICKET BOX', REVUE: 'REVUE!', 'ACT II': 'ACT III', 'GRAND HALL': 'GRAND HALLS', ENCORE: 'ENCORE!' },
    props: ['poster', 'drum', 'crate', 'plant', 'statue', 'chair', 'books', 'vase', 'frame', 'ladder'],
    celestial: 'moon', backdrop: 'curtains',
  },
  greenhouse: {
    id: 'greenhouse', name: 'Emerald Greenhouse', night: false,
    skyTop: '#0c2e2a', skyMid: '#1f6b4a', skyBot: '#a8c686',
    silhouette: '#17453a', ground: '#2c5240', groundLine: '#4a7a5e',
    accent: '#ffe29a', accent2: '#ff8fab', ink: '#12332a',
    buildings: ['#7fb069', '#a8c686', '#588157', '#e8d8b0', '#6a994e', '#bc6c25'],
    roofs: ['#1d4a38', '#2c5e46', '#17453a'],
    coats: ['#ff8fab', '#ffe29a', '#e8e3d5', '#588157', '#ef6f6c', '#2e7f86'],
    signs: ['ORCHIDS', 'FERNS', 'PALM HOUSE', 'SEEDS', 'BLOOM', 'GLASSHOUSE', 'HERBS', 'VINES'],
    signAlt: { ORCHIDS: 'ORCHID CO', FERNS: 'FERNERY', 'PALM HOUSE': 'PALM HALL', SEEDS: 'SEED SHOP', BLOOM: 'BLOOMS', GLASSHOUSE: 'GLASS HOUSE', HERBS: 'HERB GARDEN', VINES: 'VINEYARD' },
    props: ['plant', 'pot', 'bench', 'bucket', 'crate', 'vase', 'chair', 'ladder', 'books', 'statue'],
    celestial: 'sun', backdrop: 'glass',
  },
  observatory: {
    id: 'observatory', name: 'Violet Observatory', night: true,
    skyTop: '#120e33', skyMid: '#2c1e5e', skyBot: '#5e3a8c',
    silhouette: '#21184a', ground: '#2e2452', groundLine: '#4a3a7a',
    accent: '#c9b8ff', accent2: '#ffd166', ink: '#1a1438',
    buildings: ['#5d4a8c', '#7a5aa8', '#4a3a72', '#8c6bb8', '#6e4a72', '#3f5a8c'],
    roofs: ['#241a4a', '#331f5e', '#1a1438'],
    coats: ['#c9b8ff', '#ffd166', '#e8e3d5', '#ff7a59', '#2e7f86', '#c94f4f'],
    signs: ['OBSERVATORY', 'COMET', 'STAR MAPS', 'ORBIT', 'TELESCOPE', 'NIGHT SKY', 'PLANETARIUM', 'ASTROLABE'],
    signAlt: { OBSERVATORY: 'OBSERVATOIRE', COMET: 'COMETS', 'STAR MAPS': 'STAR CHARTS', ORBIT: 'ORBITS', TELESCOPE: 'TELESCOPES', 'NIGHT SKY': 'NIGHT SKIES', PLANETARIUM: 'PLANETARIA', ASTROLABE: 'ASTROLABES' },
    props: ['telescope', 'globe', 'crate', 'books', 'frame', 'plant', 'statue', 'chair', 'ladder', 'vase'],
    celestial: 'moon', backdrop: 'dome',
  },
};

export const FAMILY_ORDER = ['atelier', 'harbor', 'theatre', 'greenhouse', 'observatory'];

// Twelve hand-tuned forgeries: family, difference count, clock, seed.
// Difficulty ramps by count and by a tighter clock, never by tiny differences.
export const LEVELS = [
  { name: 'The Amber Studio', family: 'atelier', diffs: 5, time: 180, seed: 'twinlight-01-amber-studio', note: 'A warm first forgery. The forger was careless with the lamps.' },
  { name: 'Harbor at First Light', family: 'harbor', diffs: 5, time: 180, seed: 'twinlight-02-first-light', note: 'Dawn over Pier 7, and someone repainted the sails.' },
  { name: 'Crimson Matinee', family: 'theatre', diffs: 6, time: 190, seed: 'twinlight-03-matinee', note: 'The marquee lies. Check every sign twice.' },
  { name: 'The Glasshouse Hour', family: 'greenhouse', diffs: 6, time: 190, seed: 'twinlight-04-glasshouse', note: 'Orchids, ferns, and one pot too few.' },
  { name: 'Observatory of Violets', family: 'observatory', diffs: 6, time: 190, seed: 'twinlight-05-violets', note: 'The comet moved. Comets should not do that.' },
  { name: "Forgery in the Frame Shop", family: 'atelier', diffs: 7, time: 200, seed: 'twinlight-06-frame-shop', note: 'Frames within frames. Mind the easels.' },
  { name: 'Pier Seven at Dusk', family: 'harbor', diffs: 7, time: 200, seed: 'twinlight-07-pier-seven', note: 'The tide cafe changed its mind about its name.' },
  { name: 'Act II, Altered', family: 'theatre', diffs: 7, time: 200, seed: 'twinlight-08-act-two', note: 'Someone rewrote the second act overnight.' },
  { name: 'Orchids After Rain', family: 'greenhouse', diffs: 8, time: 210, seed: 'twinlight-09-orchids', note: 'Eight changes hide among the leaves.' },
  { name: 'The Comet Ledger', family: 'observatory', diffs: 8, time: 210, seed: 'twinlight-10-comet-ledger', note: 'The ledger and the sky disagree. Trust the sky.' },
  { name: "The Forger's Gallery", family: 'atelier', diffs: 9, time: 220, seed: 'twinlight-11-forgers-gallery', note: 'His own gallery, his boldest repaint.' },
  { name: 'Grand Twinlight Finale', family: 'theatre', diffs: 9, time: 220, seed: 'twinlight-12-finale', note: 'Curtain up. Nine changes, one steady hand.' },
];

// Inspector commentary: a broadcast ticker that reacts to play.
export const COMMENTARY = {
  start: [
    'Inspector on duty. Twin lenses polished, forgery on the easel.',
    'Original left, forgery right. The forger worked all night; so will we.',
    'Steady now. Every change is fair, findable, and hiding in plain sight.',
  ],
  found: [
    'Ringed it! The forger flinches somewhere in the dark.',
    'Clean catch, Inspector. That brushstroke never belonged.',
    'Marked and logged. The copy grows thinner by one lie.',
    'There it is. Even the moon looks impressed.',
  ],
  streak: [
    'A streak! The loupe is practically glowing.',
    'Three in a row — the forger is sweating through his smock.',
    'Combo climbing. This is inspection as a contact sport.',
  ],
  mistake: [
    'A false ring. The painting forgives; the clock does not.',
    'Not there, Inspector. Five seconds to the house.',
    'That detail was innocent. The combo pays the price.',
  ],
  hint: [
    'The loupe hums toward a suspicious corner…',
    'A quadrant glows. Narrow it down, Inspector.',
    'Hint spent. The forger left a trail of wet paint.',
  ],
  lastOne: [
    'One difference remains. The room holds its breath.',
    'Last lie standing. Find it and the atelier is ours.',
  ],
  lowTime: [
    'The clock is loud tonight. Trust your eyes, Inspector.',
    'Seconds thinning like turpentine. Keep ringing.',
  ],
  win: [
    'Forgery exposed, every change ringed. The atelier sleeps safe.',
    'Case closed. Somewhere, a forger quietly retires.',
  ],
  fail: [
    'The forgery slips into the night… this time.',
    'Three false rings. The forger tips his hat and vanishes.',
  ],
  idle: [
    'Compare rooftops first, then signs, then the crowd.',
    'Windows remember who was home. Check the lights.',
    'A changed color is a confession in paint.',
    'Count the props. Forgers love removing one.',
  ],
};

export const HOW_TO = [
  ['Compare the pair', 'The original hangs on the left, the forgery on the right. Every level hides 5–9 real changes: a missing prop, a swapped color, a moved object, altered sign wording, a changed window light.'],
  ['Ring a difference', 'Click or tap the changed spot on either picture. A brass ring marks it on both, the checklist ticks, and fast consecutive finds build your combo multiplier.'],
  ['Mind the mistakes', 'A wrong click costs 5 seconds and breaks your combo. Three mistakes and the forgery escapes — the level fails and you retry.'],
  ['Hints narrow down', 'Press H or the hint button: first a quadrant pulses, then the circle narrows. Hints never point straight at the answer on the first press.'],
  ['Use the loupe', 'Hold L, press the loupe button, or hold the right mouse button to magnify either picture. Arrow keys steer the loupe; Space rings what is under it.'],
  ['Stars and unlocks', 'Finish fast with few mistakes for three stars. Clear a level to unlock the next; the Forgery of the Day is seeded by date, and Endless mode raises the count every round.'],
];
