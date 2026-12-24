// Emberfall Vale — world data. Original island, districts, roads, landmarks,
// inhabitants and collectibles. Deterministic seeded layout: the same vale
// every visit, generated locally with no assets and no network.
const WORLD = { w: 5400, h: 3900 };

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LANDMARKS = [
  { id: 'port',    name: 'Port Lumen',        x: 980,  y: 2980, icon: '⚓', kind: 'town',       blurb: 'Harbour town of lantern-makers' },
  { id: 'beacon',  name: 'Beacon Point',      x: 430,  y: 1720, icon: '🗼', kind: 'lighthouse', blurb: 'The great west lighthouse' },
  { id: 'wood',    name: 'Whisperwood',       x: 1750, y: 1050, icon: '🌲', kind: 'forest',     blurb: 'Pines that hum at dusk' },
  { id: 'bramble', name: 'Brambleford',       x: 2250, y: 2050, icon: '🏡', kind: 'village',    blurb: 'Village of bakers and cartwrights' },
  { id: 'farm',    name: 'Golden Rows',       x: 2650, y: 3050, icon: '🌾', kind: 'farm',       blurb: 'Wheat terraces and windmills' },
  { id: 'lake',    name: 'Mirrormere',        x: 3250, y: 1650, icon: '💧', kind: 'lake',       blurb: 'A lake that reflects tomorrow' },
  { id: 'observ',  name: 'Star Observatory',  x: 3450, y: 650,  icon: '🔭', kind: 'observatory',blurb: 'Domed hill of astronomers' },
  { id: 'ruins',   name: 'The Hollow Court',  x: 4150, y: 1400, icon: '🏛', kind: 'ruins',      blurb: 'Ruined court of the Ember Kings' },
  { id: 'mesa',    name: 'Cinder Mesa',       x: 4500, y: 2950, icon: '◆', kind: 'mesa',       blurb: 'Red desert and brass buggies' },
  { id: 'peak',    name: 'Mount Vesper',      x: 4750, y: 620,  icon: '▲', kind: 'peak',       blurb: 'Snow summit, first star shrine' },
  { id: 'market',  name: 'Lantern Market',    x: 1500, y: 2500, icon: '✿', kind: 'market',     blurb: 'Stalls, banners and hot cider' },
  { id: 'falls',   name: 'Veil Falls',        x: 2750, y: 900,  icon: '🌊', kind: 'falls',      blurb: 'Waterfall behind a rainbow veil' },
];

// Roads: polylines the route marker follows visually across the vale.
const ROADS = [
  [[980,2980],[1500,2500],[2250,2050],[2650,3050],[3600,3050],[4500,2950]],
  [[980,2980],[700,2350],[430,1720],[900,1200],[1750,1050],[2750,900],[3450,650],[4750,620]],
  [[2250,2050],[2750,1650],[3250,1650],[4150,1400],[4500,2050],[4500,2950]],
  [[1750,1050],[2250,2050]],
  [[3450,650],[4150,1400]],
  [[1500,2500],[2650,3050]],
];

const LAKE = { x: 3250, y: 1650, rx: 430, ry: 300 };

const NAMES = [
  ['Elder Maren','port','#7c4dff'],['Finn the Fisher','port','#0288d1'],['Ada Lanternwright','port','#ef6c00'],
  ['Keeper Bram','beacon','#455a64'],['Wren of the Wood','wood','#2e7d32'],['Old Tam','bramble','#6d4c41'],
  ['Baker Sella','bramble','#c2185b'],['Cartwright Jo','bramble','#00838f'],['Farmer Ilse','farm','#9e9d24'],
  ['Mira the Astronomer','observ','#283593'],['Dune Rider Kito','mesa','#d84315'],['Sister Vesper','peak','#5e35b1'],
  ['Cider Seller Pip','market','#ad1457'],['Ruin Scholar Noa','ruins','#4e342e'],['Ferryman Odo','lake','#00695c'],
];
const LINES = [
  'The lanterns went dark the night the Hollow Wind came. Follow the gold route, traveller.',
  'Mind the mire-slimes after rain — they bounce, but they sting.',
  'A brass buggy waits by the market. Press E and the whole vale is an afternoon.',
  'Shards of fallen lantern-light hide everywhere. Twenty-four, if you are thorough.',
  'Mount Vesper catches the first star. Light its shrine and the vale breathes again.',
  'Press M for the full map. The dashed gold line is your road, always.',
  'Rain makes the wheat sing. Sprint with Shift, but watch your stamina.',
  'The Hollow Court keeps a key for whoever reads its stones kindly.',
];

function nearRoad(x, y, d) {
  for (const road of ROADS) for (let i = 0; i < road.length - 1; i++) {
    const [ax, ay] = road[i], [bx, by] = road[i + 1];
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    let t = ((x - ax) * dx + (y - ay) * dy) / L2; t = Math.max(0, Math.min(1, t));
    if (Math.hypot(x - (ax + t * dx), y - (ay + t * dy)) < d) return true;
  }
  return false;
}
const inLake = (x, y, pad = 0) =>
  ((x - LAKE.x) / (LAKE.rx + pad)) ** 2 + ((y - LAKE.y) / (LAKE.ry + pad)) ** 2 < 1;

function buildWorld() {
  const r = rng(20261224);
  const trees = [], rocks = [], flowers = [], houses = [], stalls = [], lamps = [], shards = [], npcs = [], slimes = [], crates = [], fences = [];
  // Houses clustered in settlements, each with roof colour and chimney.
  const towns = [LANDMARKS[0], LANDMARKS[3], LANDMARKS[4], LANDMARKS[10]];
  const roofs = ['#b5523c','#7a4a8c','#2f6f8f','#c9862b','#4a7c59','#94514e'];
  for (const t of towns) {
    const n = t.id === 'port' ? 14 : 9;
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = 90 + r() * 300;
      const x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d * 0.72;
      if (nearRoad(x, y, 95) || inLake(x, y, 60)) continue;
      houses.push({ x, y, w: 86 + r() * 54, h: 64 + r() * 34, roof: roofs[(r() * roofs.length) | 0], wall: ['#f3e2c2','#e8d3ae','#f7ecd4','#e2cfae'][(r() * 4) | 0], seed: r() });
    }
  }
  for (let i = 0; i < 16; i++) stalls.push({ x: 1500 + (r() - .5) * 560, y: 2500 + (r() - .5) * 380, c: roofs[(r() * roofs.length) | 0], seed: r() });
  // Forest, fields and wild decor scattered by district.
  for (let i = 0; i < 2600 && trees.length < 950; i++) {
    const x = 180 + r() * (WORLD.w - 360), y = 180 + r() * (WORLD.h - 360);
    const forest = Math.hypot(x - 1750, y - 1050) < 780 || Math.hypot(x - 2750, y - 900) < 420;
    const desert = x > 3900 && y > 2300, snow = Math.hypot(x - 4750, y - 620) < 620;
    if (nearRoad(x, y, 62) || inLake(x, y, 30) || desert) continue;
    if (!forest && r() < 0.62) continue;
    trees.push({ x, y, s: 0.75 + r() * 0.9, pine: forest || snow || r() < 0.4, snow, seed: r() });
  }
  for (let i = 0; i < 420; i++) {
    const x = 160 + r() * (WORLD.w - 320), y = 160 + r() * (WORLD.h - 320);
    if (nearRoad(x, y, 55) || inLake(x, y, 10)) continue;
    rocks.push({ x, y, s: 0.5 + r() * 1.5, seed: r(), cactus: x > 3900 && y > 2300 && r() < 0.55 });
  }
  for (let i = 0; i < 900; i++) {
    const x = 200 + r() * (WORLD.w - 400), y = 200 + r() * (WORLD.h - 400);
    if (inLake(x, y, 0) || (x > 4000 && y > 2400)) continue;
    flowers.push({ x, y, c: ['#ff8fb2','#ffd166','#c39bff','#ffffff','#ff9f68'][(r() * 5) | 0], seed: r() });
  }
  for (const road of ROADS) for (let i = 0; i < road.length - 1; i++) {
    const [ax, ay] = road[i], [bx, by] = road[i + 1], L = Math.hypot(bx - ax, by - ay);
    for (let d = 180; d < L; d += 360) lamps.push({ x: ax + (bx - ax) * d / L + 44, y: ay + (by - ay) * d / L + 30 });
  }
  // 24 lantern shards: three are quest shards in Whisperwood, the rest reward exploring.
  const questShards = [[1580, 920], [1880, 1180], [1720, 1320]];
  questShards.forEach(([x, y], i) => shards.push({ x, y, quest: true, id: i, taken: false }));
  while (shards.length < 24) {
    const x = 300 + r() * (WORLD.w - 600), y = 300 + r() * (WORLD.h - 600);
    if (inLake(x, y, 40)) continue;
    shards.push({ x, y, quest: false, id: shards.length, taken: false });
  }
  NAMES.forEach(([name, home, color], i) => {
    const lm = LANDMARKS.find(l => l.id === home);
    npcs.push({ name, x: lm.x + (r() - .5) * 260, y: lm.y + (r() - .5) * 200, hx: lm.x, hy: lm.y, color, line: LINES[i % LINES.length], phase: r() * 9, dir: 1, vx: 0, vy: 0 });
  });
  for (let i = 0; i < 16; i++) slimes.push({ x: 500 + r() * 4400, y: 500 + r() * 2900, phase: r() * 9, hp: 3 });
  for (let i = 0; i < 70; i++) crates.push({ x: 700 + r() * 4200, y: 500 + r() * 3000, seed: r() });
  for (let i = 0; i < 26; i++) fences.push({ x: 2300 + i * 52, y: 2780 + Math.sin(i) * 14 });
  return { trees, rocks, flowers, houses, stalls, lamps, shards, npcs, slimes, crates, fences };
}
