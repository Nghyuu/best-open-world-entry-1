// Emberfall Vale — Lanterns of the Hollow Coast.
// A complete original open-world adventure in plain canvas: cross a whole
// island on foot or by brass buggy, follow the gold route through an
// eight-task story, talk to its people, gather lantern shards, and relight
// the shrine on Mount Vesper. Keyboard + mouse, offline, no assets.

const cv = document.getElementById('game'), g = cv.getContext('2d');
const statusEl = document.getElementById('status');
let W = 1280, H = 720, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W * DPR; cv.height = H * DPR;
}
addEventListener('resize', resize); resize();

const world = buildWorld();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

// ---- story: eight tasks chaining landmarks across the whole island ----
const QUESTS = [
  { title: 'Speak with Elder Maren', where: 'Port Lumen', x: 980, y: 2980, text: 'The Hollow Wind snuffed every lantern in the vale. Elder Maren waits by the harbour fountain.' },
  { title: 'Gather 3 lantern shards', where: 'Whisperwood', x: 1750, y: 1050, text: 'Fallen lantern-light glitters among the pines. Collect the three gold shards.' },
  { title: 'Carry the shards to Beacon Point', where: 'Beacon Point lighthouse', x: 430, y: 1720, text: 'Keeper Bram can rekindle the great west light from living shards.' },
  { title: 'Drive the brass buggy to Cinder Mesa', where: 'Cinder Mesa', x: 4500, y: 2950, text: 'A buggy waits at Lantern Market (E to drive). Cross the vale to the red desert.' },
  { title: 'Take the Ember Key', where: 'The Hollow Court', x: 4150, y: 1400, text: 'Dune Rider Kito hid the Ember Key among the ruined court stones.' },
  { title: 'Ask Mira about the first star', where: 'Star Observatory', x: 3450, y: 650, text: 'The astronomer knows the hour the summit shrine can catch starlight.' },
  { title: 'Light the shrine on Mount Vesper', where: 'Mount Vesper summit', x: 4750, y: 620, text: 'Climb through snow pines and set the Ember Key in the first-star shrine.' },
  { title: 'Return home to Port Lumen', where: 'Port Lumen', x: 980, y: 2980, text: 'Every lantern in Emberfall Vale burns again. Come home and celebrate.' },
];

const S = {
  mode: 'title', // title | play | help | pause | map | win
  t: 0, day: 0.34, weather: 'clear', weatherT: 55,
  px: 1080, py: 3120, pvx: 0, pvy: 0, face: 1, walk: 0, moving: false,
  hp: 100, stamina: 100, coins: 24, shards: 0, questShards: 0,
  quest: 0, questDone: false, hasKey: false, drove: false,
  inBuggy: false, buggy: { x: 1410, y: 2660, a: -0.75, speed: 0 },
  camX: 1080, camY: 3120, mouseX: 640, mouseY: 360,
  toast: '', toastT: 0, dialog: null, dialogT: 0, hurtT: 0, stepT: 0,
  discovered: new Set(['port']), particles: [], birds: [], rain: [],
  waypoint: null, started: 0, winT: 0, visited: 1,
};
for (let i = 0; i < 7; i++) S.birds.push({ x: Math.random() * WORLD.w, y: Math.random() * 2000, p: Math.random() * 9 });
for (let i = 0; i < 130; i++) S.rain.push({ x: Math.random() * 1400, y: Math.random() * 800, s: 500 + Math.random() * 350 });

const keys = new Set();
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
  keys.add(k); initAudio();
  if (S.mode === 'title' && (k === 'enter' || k === ' ')) startGame();
  else if (k === 'm' && (S.mode === 'play' || S.mode === 'map')) S.mode = S.mode === 'map' ? 'play' : 'map';
  else if (k === 'h') S.mode = S.mode === 'help' ? 'play' : 'help';
  else if (k === 'p' || k === 'escape') { if (S.mode === 'play') S.mode = 'pause'; else if (S.mode === 'pause' || S.mode === 'help' || S.mode === 'map') S.mode = 'play'; }
  else if (k === 'e' && S.mode === 'play') interact();
  else if (k === 'r' && (S.mode === 'win' || S.mode === 'pause')) location.reload();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
cv.addEventListener('mousemove', e => { S.mouseX = e.clientX; S.mouseY = e.clientY; });
cv.addEventListener('click', e => {
  initAudio();
  if (S.mode === 'title') { startGame(); return; }
  if (S.mode === 'help' || S.mode === 'pause') { S.mode = 'play'; return; }
  if (S.mode === 'map') { S.mode = 'play'; return; }
  if (S.mode === 'play') {
    // Click sets a personal waypoint marker on the world and minimap.
    S.waypoint = { x: S.camX + (e.clientX - W / 2), y: S.camY + (e.clientY - H / 2) };
    toast('Waypoint set — follow the blue diamond, or press E near people and the buggy.');
    burst(S.waypoint.x, S.waypoint.y, '#6ecbff', 10);
  }
});
function startGame() { S.mode = 'play'; S.started = S.t; toast('Task 1: Speak with Elder Maren in Port Lumen. Follow the gold route!'); sfx.quest(); }
function toast(msg, dur = 4.5) { S.toast = msg; S.toastT = dur; statusEl.textContent = msg; }
function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) S.particles.push({ x, y, vx: (Math.random() - .5) * 220, vy: -Math.random() * 220 - 40, life: 0.7 + Math.random() * 0.6, color, r: 2 + Math.random() * 3.5 });
}

function questTarget() { return QUESTS[Math.min(S.quest, QUESTS.length - 1)]; }
function advanceQuest(msg) {
  S.quest++; S.coins += 15; sfx.quest();
  if (S.quest >= QUESTS.length) { S.mode = 'win'; S.winT = S.t; sfx.win(); return; }
  const q = questTarget();
  toast(`${msg}  +15 coins.  New task: ${q.title} — ${q.where}.`, 6);
  burst(S.px, S.py - 30, '#ffd166', 30);
}

function interact() {
  if (S.inBuggy) {
    S.inBuggy = false; S.px = S.buggy.x + 46; S.py = S.buggy.y + 20;
    toast('You hop out of the brass buggy. E climbs back in.'); sfx.hop(); return;
  }
  if (Math.hypot(S.px - S.buggy.x, S.py - S.buggy.y) < 95) {
    S.inBuggy = true; S.drove = true; sfx.engine();
    toast('Brass buggy! W/S drive, A/D steer, Shift boost, E hop out. Roads are fastest.');
    if (S.quest === 3) toast('Brass buggy! Drive east across the whole vale to Cinder Mesa — follow the gold route.', 6);
    return;
  }
  let best = null, bd = 110;
  for (const n of world.npcs) { const d = Math.hypot(S.px - n.x, S.py - n.y); if (d < bd) { bd = d; best = n; } }
  if (best) {
    S.dialog = { name: best.name, line: best.line }; S.dialogT = 6; sfx.talk();
    if (best.name === 'Elder Maren' && S.quest === 0) advanceQuest('Elder Maren: "Bring me light, child of the coast."');
    else if (best.name === 'Keeper Bram' && S.quest === 2) { advanceQuest('Beacon Point blazes again over the Hollow Coast!'); burst(430, 1560, '#ffe082', 50); }
    else if (best.name === 'Mira the Astronomer' && S.quest === 5) advanceQuest('Mira: "Tonight, when the first star kisses Vesper."');
    return;
  }
  // Landmark interactions: key, shrine, mesa arrival handled by proximity too.
  if (S.quest === 4 && Math.hypot(S.px - 4150, S.py - 1400) < 150) {
    S.hasKey = true; advanceQuest('You lift the warm Ember Key from the court stones.'); return;
  }
  if (S.quest === 6 && Math.hypot(S.px - 4750, S.py - 620) < 160) {
    advanceQuest('The first-star shrine ignites — every lantern in the vale answers!'); burst(4750, 560, '#fff59d', 80); return;
  }
  toast('Nothing here. Walk to a person, the buggy, or the gold route marker and press E.', 3);
}

function blocked(x, y) {
  if (x < 130 || y < 130 || x > WORLD.w - 130 || y > WORLD.h - 130) return true;
  if (inLake(x, y, -18)) return true;
  for (const h of world.houses) if (Math.abs(x - h.x) < h.w / 2 + 8 && Math.abs(y - h.y) < h.h / 2 + 16 && y < h.y + h.h / 2 + 16) return true;
  return false;
}

function update(dt) {
  S.t += dt;
  if (S.mode !== 'play') { updateAmbient(dt); return; }
  S.day = (S.day + dt / 240) % 1; // full day cycle every 4 minutes
  S.weatherT -= dt;
  if (S.weatherT <= 0) {
    S.weatherT = 45 + Math.random() * 50;
    S.weather = S.weather === 'clear' ? (Math.random() < 0.55 ? 'rain' : 'mist') : 'clear';
    if (S.weather === 'rain') toast('Rain sweeps in from the Hollow Coast…', 3);
    if (S.weather === 'clear') toast('The sky clears over Emberfall Vale.', 3);
  }
  const up = keys.has('w') || keys.has('arrowup'), down = keys.has('s') || keys.has('arrowdown');
  const left = keys.has('a') || keys.has('arrowleft'), right = keys.has('d') || keys.has('arrowright');
  const sprint = keys.has('shift') && S.stamina > 1;
  if (S.inBuggy) {
    const b = S.buggy;
    if (up) b.speed += (sprint ? 620 : 430) * dt;
    if (down) b.speed -= 380 * dt;
    b.speed *= Math.pow(0.35, dt); b.speed = Math.max(-170, Math.min(sprint ? 640 : 470, b.speed));
    if (Math.abs(b.speed) > 12) b.a += ((left ? -1 : 0) + (right ? 1 : 0)) * 2.1 * dt * Math.sign(b.speed);
    const nx = b.x + Math.cos(b.a) * b.speed * dt, ny = b.y + Math.sin(b.a) * b.speed * dt;
    if (!blocked(nx, ny)) { b.x = nx; b.y = ny; } else b.speed *= -0.25;
    S.px = b.x; S.py = b.y; S.face = Math.cos(b.a) >= 0 ? 1 : -1; S.moving = Math.abs(b.speed) > 20;
    if (S.moving && Math.random() < dt * 9) { sfx.engine(); S.particles.push({ x: b.x - Math.cos(b.a) * 44, y: b.y - Math.sin(b.a) * 44, vx: -Math.cos(b.a) * 60, vy: -30, life: .6, color: '#cfd8dc', r: 5 }); }
    if (sprint) S.stamina = Math.max(0, S.stamina - 14 * dt); else S.stamina = Math.min(100, S.stamina + 10 * dt);
  } else {
    let dx = (right ? 1 : 0) - (left ? 1 : 0), dy = (down ? 1 : 0) - (up ? 1 : 0);
    const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    const speed = sprint && (dx || dy) ? 355 : 225;
    S.moving = !!(dx || dy);
    if (S.moving) {
      S.face = dx !== 0 ? Math.sign(dx) : S.face; S.walk += dt * (sprint ? 13 : 10);
      const nx = S.px + dx * speed * dt, ny = S.py + dy * speed * dt;
      if (!blocked(nx, S.py)) S.px = nx;
      if (!blocked(S.px, ny)) S.py = ny;
      S.stepT -= dt; if (S.stepT <= 0) { S.stepT = sprint ? 0.24 : 0.34; sfx.step(); }
      if (sprint) S.stamina = Math.max(0, S.stamina - 22 * dt);
    } else S.stamina = Math.min(100, S.stamina + 20 * dt);
    if (!sprint) S.stamina = Math.min(100, S.stamina + 8 * dt);
  }
  // Camera follows smoothly, clamped to the island.
  S.camX += (S.px - S.camX) * Math.min(1, dt * 5);
  S.camY += (S.py - S.camY) * Math.min(1, dt * 5);
  S.camX = Math.max(W / 2 - 160, Math.min(WORLD.w - W / 2 + 160, S.camX));
  S.camY = Math.max(H / 2 - 120, Math.min(WORLD.h - H / 2 + 120, S.camY));

  // NPCs stroll around their home landmark.
  for (const n of world.npcs) {
    n.phase += dt;
    if (Math.random() < dt * 0.25) { const a = Math.random() * Math.PI * 2; n.vx = Math.cos(a) * 34; n.vy = Math.sin(a) * 34; }
    n.x += n.vx * dt; n.y += n.vy * dt;
    if (Math.hypot(n.x - n.hx, n.y - n.hy) > 240) { n.vx *= -1; n.vy *= -1; n.x += n.vx * dt * 2; n.y += n.vy * dt * 2; }
    if (n.vx) n.dir = Math.sign(n.vx);
  }
  // Mire-slimes hop toward the hero and sting on contact.
  S.hurtT -= dt;
  for (const s of world.slimes) {
    s.phase += dt * 3;
    const d = Math.hypot(S.px - s.x, S.py - s.y);
    if (d < 340 && d > 46 && !S.inBuggy) { s.x += (S.px - s.x) / d * 62 * dt; s.y += (S.py - s.y) / d * 62 * dt; }
    if (d < 48 && S.hurtT <= 0 && !S.inBuggy) {
      S.hurtT = 1.1; S.hp -= 9; sfx.hurt(); burst(S.px, S.py - 20, '#a5d6a7', 12);
      toast('A mire-slime stings you! Sprint away with Shift, or drive over slimes in the buggy.', 3);
      if (S.hp <= 0) { S.hp = 100; S.px = 1080; S.py = 3120; toast('You wake at Port Lumen, patched up by Elder Maren. The vale still needs you.', 5); }
    }
    if (S.inBuggy && d < 62) { s.x += (Math.random() - .5) * 500; s.y += (Math.random() - .5) * 500; S.coins += 2; burst(s.x, s.y, '#a5d6a7', 14); }
  }
  // Collectibles.
  for (const sh of world.shards) {
    if (!sh.taken && Math.hypot(S.px - sh.x, S.py - sh.y) < 52) {
      sh.taken = true; S.shards++; sfx.pickup(); burst(sh.x, sh.y - 14, '#ffd166', 22);
      if (sh.quest) {
        S.questShards++;
        toast(`Lantern shard ${S.questShards}/3 gathered in Whisperwood.`, 3.5);
        if (S.quest === 1 && S.questShards >= 3) advanceQuest('Three shards hum in your satchel.');
      } else toast(`Lantern shard found! ${S.shards}/24 in the vale. +5 coins.`, 3), S.coins += 5;
    }
  }
  // Discovery + proximity quest beats.
  for (const lm of LANDMARKS) {
    if (!S.discovered.has(lm.id) && Math.hypot(S.px - lm.x, S.py - lm.y) < 360) {
      S.discovered.add(lm.id); S.visited = S.discovered.size; S.coins += 8;
      toast(`Discovered ${lm.name} — ${lm.blurb}. +8 coins.`, 4); burst(lm.x, lm.y - 60, '#ffe082', 24);
    }
  }
  const q = questTarget(), qd = Math.hypot(S.px - q.x, S.py - q.y);
  if (S.quest === 3 && qd < 260) advanceQuest('Cinder Mesa! Kito waves from the red rocks: "The court, east of the lake!"');
  if (S.quest === 7 && qd < 240) advanceQuest('Home. Every window in Port Lumen glows gold.');
  if (S.waypoint && Math.hypot(S.px - S.waypoint.x, S.py - S.waypoint.y) < 55) { S.waypoint = null; toast('Waypoint reached.', 2.5); }
  S.hp = Math.min(100, S.hp + dt * 1.1);
  if (S.toastT > 0) S.toastT -= dt;
  if (S.dialogT > 0) S.dialogT -= dt;
  updateAmbient(dt);
  updateMusic(dt, true);
}
function updateAmbient(dt) {
  for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }
  S.particles = S.particles.filter(p => p.life > 0);
  for (const b of S.birds) { b.x += 46 * dt; b.y += Math.sin(S.t + b.p) * 12 * dt; if (b.x > WORLD.w + 100) { b.x = -100; b.y = 300 + Math.random() * 1800; } }
  if (S.weather === 'rain') for (const r of S.rain) { r.y += r.s * dt; r.x += 90 * dt; if (r.y > H + 20) { r.y = -20; r.x = Math.random() * (W + 200) - 100; } }
}

// ---------------- rendering ----------------
const sx = x => x - S.camX + W / 2, sy = y => y - S.camY + H / 2;
const onScreen = (x, y, m = 180) => x > S.camX - W / 2 - m && x < S.camX + W / 2 + m && y > S.camY - H / 2 - m && y < S.camY + H / 2 + m;
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function circle(x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); }
function label(text, x, y, size = 15, color = '#fff', align = 'center', weight = 700) {
  g.font = `${weight} ${size}px system-ui, sans-serif`; g.textAlign = align; g.textBaseline = 'middle';
  if (!color.startsWith('#3')) { g.lineWidth = 4; g.strokeStyle = 'rgba(20,28,38,.72)'; g.strokeText(text, x, y); }
  g.fillStyle = color; g.fillText(text, x, y);
}
function panel(x, y, w, h, fill = 'rgba(18,30,44,.86)') {
  g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
  rr(x, y, w, h, 14); g.fillStyle = fill; g.fill(); g.restore();
  rr(x, y, w, h, 14); g.strokeStyle = 'rgba(255,209,102,.55)'; g.lineWidth = 1.5; g.stroke();
}

function drawTerrain() {
  // Ocean + island silhouette with sandy rim.
  const sea = g.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#2a7fa8'); sea.addColorStop(1, '#155e86');
  g.fillStyle = sea; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.20)'; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = ((i * 173 + S.t * 14) % (H + 80)) - 40, x = (i * 311) % W;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 34, y - 7, x + 68, y); g.stroke();
  }
  const island = (inset, fill) => {
    g.beginPath();
    const pts = [[420,520],[1150,300],[2300,240],[3600,300],[4700,430],[5150,1050],[5050,2300],[4650,3400],[3500,3680],[1900,3660],[700,3480],[300,2550],[300,1300]];
    pts.forEach(([x, y], i) => { const px = sx(x + (2700 - x) * inset), py = sy(y + (1950 - y) * inset); i ? g.lineTo(px, py) : g.moveTo(px, py); });
    g.closePath(); g.fillStyle = fill; g.fill();
  };
  island(0, '#e8cf96'); island(0.028, '#79b657'); island(0.075, '#86c162');
  // District ground washes: forest, desert, snow, farm, meadow patches.
  const wash = (x, y, rx, ry, fill) => { g.beginPath(); g.ellipse(sx(x), sy(y), rx, ry, 0, 0, 7); g.fillStyle = fill; g.fill(); };
  wash(1750, 1050, 850, 620, 'rgba(46,110,62,.55)');
  wash(4500, 2950, 900, 680, 'rgba(224,164,88,.92)');
  wash(4750, 620, 760, 560, 'rgba(240,246,250,.95)');
  wash(2650, 3050, 720, 470, 'rgba(216,190,92,.65)');
  wash(4150, 1400, 620, 480, 'rgba(168,152,124,.55)');
  wash(980, 2980, 620, 470, 'rgba(196,178,140,.55)');
  wash(3250, 1650, 640, 470, 'rgba(120,190,130,.45)');
  // Farm rows.
  g.save(); g.beginPath(); g.ellipse(sx(2650), sy(3050), 640, 400, 0, 0, 7); g.clip();
  for (let i = -8; i < 9; i++) { g.fillStyle = i % 2 ? 'rgba(184,140,48,.5)' : 'rgba(240,205,105,.5)'; g.fillRect(sx(2000), sy(3050 + i * 52), 1300, 26); }
  g.restore();
  // Mirrormere lake with animated sparkle + shore.
  g.beginPath(); g.ellipse(sx(LAKE.x), sy(LAKE.y), LAKE.rx + 26, LAKE.ry + 22, 0, 0, 7); g.fillStyle = '#e8cf96'; g.fill();
  const lg = g.createRadialGradient(sx(LAKE.x - 120), sy(LAKE.y - 90), 60, sx(LAKE.x), sy(LAKE.y), LAKE.rx);
  lg.addColorStop(0, '#8fd8ef'); lg.addColorStop(1, '#2d8fbc');
  g.beginPath(); g.ellipse(sx(LAKE.x), sy(LAKE.y), LAKE.rx, LAKE.ry, 0, 0, 7); g.fillStyle = lg; g.fill();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2;
  for (let i = 0; i < 14; i++) { const x = sx(LAKE.x - 330 + (i * 97) % 660), y = sy(LAKE.y - 190 + (i * 61) % 380) + Math.sin(S.t * 2 + i) * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 42, y); g.stroke(); }
  // River from Veil Falls to the lake, and lake to the south coast.
  g.lineCap = 'round';
  const river = pts => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(sx(x), sy(y)) : g.moveTo(sx(x), sy(y))); g.strokeStyle = 'rgba(70,170,215,.85)'; g.lineWidth = 34; g.stroke(); g.strokeStyle = 'rgba(180,235,255,.7)'; g.lineWidth = 9; g.stroke(); };
  river([[2750, 940], [2920, 1180], [3100, 1400]]);
  river([[3300, 1940], [3150, 2450], [3350, 3050], [3250, 3620]]);
  // Roads: pale gravel with darker edge.
  for (const pass of [[30, '#a98f63'], [22, '#d9c08d']]) {
    g.strokeStyle = pass[1]; g.lineWidth = pass[0];
    for (const road of ROADS) { g.beginPath(); road.forEach(([x, y], i) => i ? g.lineTo(sx(x), sy(y)) : g.moveTo(sx(x), sy(y))); g.stroke(); }
  }
  // Flowers and grass tufts.
  for (const f of world.flowers) if (onScreen(f.x, f.y, 30)) { circle(sx(f.x), sy(f.y), 3.2, f.c); circle(sx(f.x) + 6, sy(f.y) + 4, 2.4, f.c); }
}

function drawRoute() {
  if (S.mode === 'title') return;
  const q = questTarget();
  // Gold dashed route from hero to task, arcing over the roads.
  g.save(); g.setLineDash([16, 13]); g.lineDashOffset = -S.t * 46;
  g.strokeStyle = 'rgba(255,193,37,.95)'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(sx(S.px), sy(S.py));
  g.quadraticCurveTo(sx((S.px + q.x) / 2), sy(Math.min(S.py, q.y) - 190), sx(q.x), sy(q.y)); g.stroke();
  g.restore();
  // Pulsing task beacon.
  const pulse = 26 + Math.sin(S.t * 4) * 7;
  circle(sx(q.x), sy(q.y), pulse + 16, 'rgba(255,209,102,.28)');
  g.save(); g.translate(sx(q.x), sy(q.y) - 54 + Math.sin(S.t * 3) * 6);
  g.beginPath(); g.moveTo(0, 22); g.lineTo(-15, -8); g.lineTo(15, -8); g.closePath(); g.fillStyle = '#ffc107'; g.fill();
  g.lineWidth = 3; g.strokeStyle = '#7a5200'; g.stroke(); label('!', 0, -24, 26, '#ffd166'); g.restore();
  if (S.waypoint) {
    g.save(); g.translate(sx(S.waypoint.x), sy(S.waypoint.y)); g.rotate(Math.PI / 4);
    g.fillStyle = '#4fc3f7'; g.fillRect(-11, -11, 22, 22); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(-11, -11, 22, 22); g.restore();
  }
}

function drawHouse(h) {
  const x = sx(h.x), y = sy(h.y);
  g.fillStyle = 'rgba(0,0,0,.20)'; g.beginPath(); g.ellipse(x + 8, y + h.h / 2 + 8, h.w * .58, 15, 0, 0, 7); g.fill();
  g.fillStyle = h.wall; g.fillRect(x - h.w / 2, y - h.h / 2 + 16, h.w, h.h);
  g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x - h.w / 2, y + h.h / 2 - 8, h.w, 24);
  // Roof with ridge shading.
  g.beginPath(); g.moveTo(x - h.w / 2 - 14, y - h.h / 2 + 20); g.lineTo(x, y - h.h / 2 - 42); g.lineTo(x + h.w / 2 + 14, y - h.h / 2 + 20); g.closePath();
  g.fillStyle = h.roof; g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.stroke();
  g.beginPath(); g.moveTo(x, y - h.h / 2 - 42); g.lineTo(x + h.w / 2 + 14, y - h.h / 2 + 20); g.lineTo(x, y - h.h / 2 + 20); g.closePath();
  g.fillStyle = 'rgba(0,0,0,.16)'; g.fill();
  g.fillStyle = '#8d6e63'; g.fillRect(x + h.w * .22, y - h.h / 2 - 34, 13, 30); // chimney
  if (h.seed > .45) { circle(x + h.w * .22 + 7, y - h.h / 2 - 48 - (S.t * 18 + h.seed * 40) % 34, 7 + ((S.t * 18 + h.seed * 40) % 34) * .22, 'rgba(255,255,255,.55)'); }
  g.fillStyle = '#5d4037'; rr(x - 11, y + 4, 22, h.h / 2 + 12, 8); g.fill(); // door
  circle(x + 6, y + 24, 2.6, '#ffd166');
  for (const dx of [-h.w * .3, h.w * .3]) {
    g.fillStyle = S.day > .72 || S.day < .22 ? '#ffe082' : '#9fd4e8';
    g.fillRect(x + dx - 10, y - 8, 20, 20); g.strokeStyle = '#6d4c41'; g.lineWidth = 2.5; g.strokeRect(x + dx - 10, y - 8, 20, 20);
    g.beginPath(); g.moveTo(x + dx, y - 8); g.lineTo(x + dx, y + 12); g.stroke();
  }
}
function drawTree(t) {
  const x = sx(t.x), y = sy(t.y), s = t.s;
  g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x + 10 * s, y + 6, 30 * s, 10 * s, 0, 0, 7); g.fill();
  g.fillStyle = '#6d4c41'; g.fillRect(x - 4 * s, y - 22 * s, 8 * s, 26 * s);
  if (t.pine) {
    const cols = t.snow ? ['#dceef2', '#b9d9de', '#8fb8bd'] : ['#1e5c3a', '#27784a', '#35955c'];
    for (let i = 0; i < 3; i++) {
      const wdt = (46 - i * 11) * s, top = y - (92 - i * 26) * s;
      g.beginPath(); g.moveTo(x - wdt / 2, top + 44 * s); g.lineTo(x, top); g.lineTo(x + wdt / 2, top + 44 * s); g.closePath();
      g.fillStyle = cols[i]; g.fill();
    }
  } else {
    circle(x, y - 52 * s, 34 * s, '#3d8b4f'); circle(x - 24 * s, y - 36 * s, 24 * s, '#4da35e');
    circle(x + 24 * s, y - 38 * s, 25 * s, '#357a45'); circle(x - 8 * s, y - 66 * s, 22 * s, '#5cb56d');
    if (t.seed > .7) for (let i = 0; i < 5; i++) circle(x + Math.sin(t.seed * 40 + i * 2.4) * 26 * s, y - 48 * s + Math.cos(i * 3.1) * 18 * s, 3.4, '#ff8a80');
  }
}
function drawLandmarkArt() {
  // Lighthouse at Beacon Point with rotating beam.
  let x = sx(430), y = sy(1720);
  if (onScreen(430, 1720, 500)) {
    const beam = S.t * .55;
    g.save(); g.translate(x, y - 168); g.rotate(Math.sin(beam) * .5 - .2);
    const bg = g.createLinearGradient(0, 0, 460, 0); bg.addColorStop(0, 'rgba(255,241,160,.5)'); bg.addColorStop(1, 'rgba(255,241,160,0)');
    g.beginPath(); g.moveTo(0, 0); g.lineTo(470, -58); g.lineTo(470, 58); g.closePath(); g.fillStyle = bg; g.fill(); g.restore();
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#e8eef2' : '#c94f42'; const wdt = 64 - i * 7; g.fillRect(x - wdt / 2, y - i * 34 - 34, wdt, 34); }
    g.fillStyle = '#37474f'; g.fillRect(x - 24, y - 196, 48, 28);
    circle(x, y - 182, 13 + Math.sin(S.t * 5) * 2, '#fff59d');
    g.beginPath(); g.moveTo(x - 32, y - 196); g.lineTo(x, y - 232); g.lineTo(x + 32, y - 196); g.closePath(); g.fillStyle = '#263238'; g.fill();
  }
  // Windmill at Golden Rows.
  x = sx(2820); y = sy(2880);
  if (onScreen(2820, 2880, 420)) {
    g.beginPath(); g.moveTo(x - 34, y + 70); g.lineTo(x - 18, y - 90); g.lineTo(x + 18, y - 90); g.lineTo(x + 34, y + 70); g.closePath(); g.fillStyle = '#e8dcc0'; g.fill();
    g.save(); g.translate(x, y - 96); g.rotate(S.t * .7);
    for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.fillStyle = '#f7f2e2'; g.fillRect(6, -11, 86, 22); g.strokeStyle = '#8d6e63'; g.strokeRect(6, -11, 86, 22); }
    g.restore(); circle(x, y - 96, 10, '#6d4c41');
  }
  // Observatory dome.
  x = sx(3450); y = sy(650);
  if (onScreen(3450, 650, 460)) {
    g.fillStyle = '#cfd8e3'; g.fillRect(x - 72, y - 30, 144, 92);
    g.beginPath(); g.arc(x, y - 30, 76, Math.PI, 0); g.fillStyle = '#7f9db8'; g.fill();
    g.save(); g.translate(x + 26, y - 88); g.rotate(-.65); g.fillStyle = '#455a64'; g.fillRect(0, -9, 104, 18); g.fillStyle = '#ffd166'; g.fillRect(96, -11, 12, 22); g.restore();
    g.fillStyle = '#ffe082'; g.fillRect(x - 46, y + 8, 22, 28); g.fillRect(x + 24, y + 8, 22, 28);
  }
  // Hollow Court ruins: broken columns and arch.
  x = sx(4150); y = sy(1400);
  if (onScreen(4150, 1400, 520)) {
    for (let i = -3; i <= 3; i++) {
      const hgt = 120 - Math.abs(i) * 17 - (i === 2 ? 44 : 0);
      g.fillStyle = '#d8cbb2'; g.fillRect(x + i * 56 - 14, y - hgt, 28, hgt + 40);
      g.fillStyle = '#b8a888'; g.fillRect(x + i * 56 - 19, y - hgt - 12, 38, 13);
      g.strokeStyle = 'rgba(90,75,55,.4)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x + i * 56 - 6, y - hgt + 16); g.lineTo(x + i * 56 - 6, y + 34); g.stroke();
    }
    g.fillStyle = '#cbbd9e'; g.fillRect(x - 196, y - 158, 392, 24);
    circle(x, y - 196, 26, 'rgba(255,183,77,.35)'); label('✦', x, y - 196, 34, '#ffb74d');
  }
  // Mount Vesper summit + shrine.
  x = sx(4750); y = sy(620);
  if (onScreen(4750, 620, 700)) {
    g.beginPath(); g.moveTo(x - 330, y + 210); g.lineTo(x, y - 300); g.lineTo(x + 330, y + 210); g.closePath(); g.fillStyle = '#9db8c6'; g.fill();
    g.beginPath(); g.moveTo(x - 330, y + 210); g.lineTo(x, y - 300); g.lineTo(x + 60, y + 210); g.closePath(); g.fillStyle = '#7d9cae'; g.fill();
    g.beginPath(); g.moveTo(x - 118, y - 128); g.lineTo(x, y - 300); g.lineTo(x + 118, y - 128); g.lineTo(x + 62, y - 160); g.lineTo(x, y - 116); g.lineTo(x - 62, y - 160); g.closePath(); g.fillStyle = '#ffffff'; g.fill();
    g.fillStyle = '#5d4037'; g.fillRect(x - 9, y - 356, 18, 58);
    circle(x, y - 372, 17 + Math.sin(S.t * 4) * 3, S.quest >= 7 ? '#fff59d' : '#ffb74d');
    label('✦', x, y - 372, 30, '#fff8e1');
  }
  // Cinder Mesa buttes.
  for (const [mx, my, s] of [[4250, 2720, 1], [4780, 2820, 1.25], [4520, 3260, .85]]) {
    x = sx(mx); y = sy(my); if (!onScreen(mx, my, 520)) continue;
    g.beginPath(); g.moveTo(x - 190 * s, y + 90 * s); g.lineTo(x - 120 * s, y - 110 * s); g.lineTo(x + 120 * s, y - 110 * s); g.lineTo(x + 190 * s, y + 90 * s); g.closePath();
    g.fillStyle = '#c96f45'; g.fill();
    g.fillStyle = 'rgba(255,220,180,.5)'; g.fillRect(x - 120 * s, y - 110 * s, 240 * s, 20 * s);
    g.fillStyle = 'rgba(120,55,30,.45)'; g.fillRect(x - 152 * s, y - 30 * s, 304 * s, 15 * s); g.fillRect(x - 172 * s, y + 34 * s, 344 * s, 13 * s);
  }
  // Veil Falls.
  x = sx(2750); y = sy(900);
  if (onScreen(2750, 900, 480)) {
    g.fillStyle = '#8fa5ad'; g.beginPath(); g.moveTo(x - 150, y + 130); g.lineTo(x - 90, y - 130); g.lineTo(x + 90, y - 130); g.lineTo(x + 150, y + 130); g.closePath(); g.fill();
    const fg = g.createLinearGradient(0, y - 130, 0, y + 140); fg.addColorStop(0, '#dff6ff'); fg.addColorStop(1, '#57b6dd');
    g.fillStyle = fg; g.fillRect(x - 34, y - 128, 68, 262);
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3;
    for (let i = 0; i < 5; i++) { const fx = x - 24 + i * 12, off = (S.t * 190 + i * 53) % 250; g.beginPath(); g.moveTo(fx, y - 120 + off); g.lineTo(fx, y - 84 + off); g.stroke(); }
    g.beginPath(); g.ellipse(x, y + 142, 92, 24, 0, 0, 7); g.fillStyle = 'rgba(200,240,255,.85)'; g.fill();
    g.lineWidth = 7; ['#ff8a80','#ffd166','#81c784','#64b5f6'].forEach((c, i) => { g.beginPath(); g.arc(x + 60, y + 60, 92 - i * 9, Math.PI, Math.PI * 1.72); g.strokeStyle = c + 'aa'; g.stroke(); });
  }
  // Harbour: pier, boats, fountain.
  x = sx(980); y = sy(2980);
  if (onScreen(980, 2980, 760)) {
    g.fillStyle = '#8d6e63'; g.fillRect(sx(430), sy(3130), 430, 34);
    for (let i = 0; i < 9; i++) g.fillRect(sx(450 + i * 48), sy(3130), 7, 58);
    for (const [bx, by, c] of [[560, 3050, '#c94f42'], [700, 3260, '#2f6f8f'], [500, 3330, '#e0a32e']]) {
      const px2 = sx(bx), py2 = sy(by) + Math.sin(S.t * 1.6 + bx) * 4;
      g.beginPath(); g.moveTo(px2 - 52, py2); g.lineTo(px2 + 52, py2); g.lineTo(px2 + 34, py2 + 26); g.lineTo(px2 - 34, py2 + 26); g.closePath(); g.fillStyle = c; g.fill();
      g.fillStyle = '#6d4c41'; g.fillRect(px2 - 3, py2 - 78, 6, 78);
      g.beginPath(); g.moveTo(px2 + 5, py2 - 76); g.lineTo(px2 + 5, py2 - 8); g.lineTo(px2 + 46, py2 - 8); g.closePath(); g.fillStyle = '#fff8e7'; g.fill();
    }
    circle(x, y, 54, '#b8c9d4'); circle(x, y, 44, '#6ec6e8');
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x, y - 34); g.quadraticCurveTo(x + i * 20, y - 72, x + i * 24, y - 6); g.stroke(); }
    circle(x, y - 42, 9, '#ffd166');
  }
  // Landmark name plates.
  for (const lm of LANDMARKS) if (onScreen(lm.x, lm.y, 260)) {
    const known = S.discovered.has(lm.id);
    label(`${lm.icon} ${known || S.mode === 'title' ? lm.name : '???'}`, sx(lm.x), sy(lm.y) - 118, 16, known ? '#ffffff' : '#cfd8dc');
  }
}

function drawPerson(x, y, color, dir, walkPhase, moving, hero = false, name = '') {
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 5 : Math.sin(S.t * 2 + x * .01) * 1.6;
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y + 4, 22, 8, 0, 0, 7); g.fill();
  const legSwing = moving ? Math.sin(walkPhase) * 11 : 0;
  g.strokeStyle = '#37474f'; g.lineWidth = 8; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - 6, y - 20 - bob); g.lineTo(x - 6 + legSwing, y - 2); g.stroke();
  g.beginPath(); g.moveTo(x + 7, y - 20 - bob); g.lineTo(x + 7 - legSwing, y - 2); g.stroke();
  // Cloak / tunic with belt and trim.
  g.beginPath(); g.moveTo(x - 17, y - 16 - bob); g.quadraticCurveTo(x - 20, y - 58 - bob, x, y - 62 - bob);
  g.quadraticCurveTo(x + 20, y - 58 - bob, x + 17, y - 16 - bob); g.quadraticCurveTo(x, y - 8 - bob, x - 17, y - 16 - bob);
  g.fillStyle = color; g.fill(); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = 'rgba(255,209,102,.9)'; g.fillRect(x - 14, y - 30 - bob, 28, 5);
  // Arms.
  g.strokeStyle = color; g.lineWidth = 8;
  g.beginPath(); g.moveTo(x - 14, y - 52 - bob); g.lineTo(x - 22 - legSwing * .5, y - 28 - bob); g.stroke();
  g.beginPath(); g.moveTo(x + 14, y - 52 - bob); g.lineTo(x + 22 + legSwing * .5, y - 28 - bob); g.stroke();
  // Head, hair / hat.
  circle(x, y - 76 - bob, 15, '#f2c79b');
  if (hero) {
    g.beginPath(); g.ellipse(x, y - 88 - bob, 27, 8, 0, 0, 7); g.fillStyle = '#2f6f5e'; g.fill();
    g.beginPath(); g.moveTo(x - 15, y - 88 - bob); g.quadraticCurveTo(x, y - 116 - bob, x + 15, y - 88 - bob); g.closePath(); g.fillStyle = '#35957a'; g.fill();
    circle(x + 4, y - 104 - bob, 4, '#ffd166');
    // Glowing hand lantern.
    const lx = x + dir * 30, ly = y - 34 - bob + Math.sin(S.t * 5) * 2;
    circle(lx, ly, 24 + Math.sin(S.t * 6) * 3, 'rgba(255,209,102,.30)');
    g.strokeStyle = '#6d4c41'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + dir * 20, y - 42 - bob); g.lineTo(lx, ly - 12); g.stroke();
    rr(lx - 8, ly - 12, 16, 22, 4); g.fillStyle = '#ffca28'; g.fill(); g.strokeStyle = '#7a5200'; g.stroke();
    // Scarf.
    g.strokeStyle = '#e05252'; g.lineWidth = 7; g.beginPath(); g.moveTo(x - dir * 6, y - 64 - bob);
    g.quadraticCurveTo(x - dir * 30, y - 58 - bob + Math.sin(S.t * 6) * 4, x - dir * 40, y - 44 - bob); g.stroke();
  } else {
    g.beginPath(); g.arc(x, y - 80 - bob, 15, Math.PI, 0); g.fillStyle = ['#5d4037','#37474f','#8d6e63','#263238'][(Math.abs(x | 0) % 4)]; g.fill();
  }
  circle(x + dir * 6, y - 76 - bob, 2.2, '#263238');
  if (name) label(name, x, y - 112 - bob, 13, '#ffffff');
}
function drawBuggy() {
  const b = S.buggy, x = sx(b.x), y = sy(b.y);
  g.save(); g.translate(x, y); g.rotate(b.a);
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(4, 14, 62, 24, 0, 0, 7); g.fill();
  for (const [wx, wy] of [[-38, -30], [38, -30], [-38, 30], [38, 30]]) {
    circle(wx, wy, 15, '#263238'); circle(wx, wy, 7, '#b0bec5');
    g.strokeStyle = '#eceff1'; g.lineWidth = 2.5;
    const a = S.t * (S.inBuggy ? Math.abs(b.speed) * .02 : 0);
    g.beginPath(); g.moveTo(wx - Math.cos(a) * 11, wy - Math.sin(a) * 11); g.lineTo(wx + Math.cos(a) * 11, wy + Math.sin(a) * 11); g.stroke();
  }
  rr(-56, -30, 112, 60, 18); const bg = g.createLinearGradient(0, -30, 0, 30);
  bg.addColorStop(0, '#e8b34b'); bg.addColorStop(.5, '#c47f2a'); bg.addColorStop(1, '#96601c');
  g.fillStyle = bg; g.fill(); g.strokeStyle = '#6d4510'; g.lineWidth = 3; g.stroke();
  rr(-30, -22, 52, 44, 12); g.fillStyle = '#5d4037'; g.fill(); // seat tub
  rr(26, -24, 24, 48, 8); g.fillStyle = '#8d6e63'; g.fill(); // bonnet
  circle(54, -18, 7, '#fff59d'); circle(54, 18, 7, '#fff59d'); // headlamps
  g.strokeStyle = '#455a64'; g.lineWidth = 5; g.beginPath(); g.moveTo(-44, 22); g.lineTo(-44, -34); g.stroke(); // exhaust stack
  circle(-44, -40, 6, '#78909c');
  if (S.inBuggy) { g.restore(); g.save(); g.translate(x - 6, y + 22); g.scale(.8, .8); drawPerson(0, 0, '#2f6f5e', S.face, 0, false, true); g.restore(); return; }
  g.restore();
  if (Math.hypot(S.px - b.x, S.py - b.y) < 150) label('E — drive the brass buggy', x, y - 66, 15, '#ffd166');
}
function drawEntities() {
  const drawables = [];
  for (const h of world.houses) if (onScreen(h.x, h.y)) drawables.push([h.y + 40, () => drawHouse(h)]);
  for (const st of world.stalls) if (onScreen(st.x, st.y)) drawables.push([st.y + 20, () => {
    const x = sx(st.x), y = sy(st.y);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x, y + 26, 52, 13, 0, 0, 7); g.fill();
    g.fillStyle = '#8d6e63'; g.fillRect(x - 42, y - 6, 84, 34);
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff8e7' : st.c; g.beginPath(); g.moveTo(x - 52 + i * 18, y - 8); g.lineTo(x - 43 + i * 18, y - 44); g.lineTo(x - 34 + i * 18, y - 8); g.closePath(); g.fill(); }
    for (let i = 0; i < 5; i++) circle(x - 30 + i * 15, y + 8, 6, ['#ff8a65','#ffd166','#aed581','#f48fb1','#90caf9'][i]);
  }]);
  for (const t of world.trees) if (onScreen(t.x, t.y)) drawables.push([t.y, () => drawTree(t)]);
  for (const r of world.rocks) if (onScreen(r.x, r.y, 90)) drawables.push([r.y, () => {
    const x = sx(r.x), y = sy(r.y);
    if (r.cactus) {
      g.strokeStyle = '#2e7d4f'; g.lineWidth = 15 * r.s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 62 * r.s); g.stroke();
      g.lineWidth = 10 * r.s;
      g.beginPath(); g.moveTo(x, y - 34 * r.s); g.lineTo(x - 24 * r.s, y - 34 * r.s); g.lineTo(x - 24 * r.s, y - 54 * r.s); g.stroke();
      g.beginPath(); g.moveTo(x, y - 44 * r.s); g.lineTo(x + 24 * r.s, y - 44 * r.s); g.lineTo(x + 24 * r.s, y - 66 * r.s); g.stroke();
      circle(x, y - 68 * r.s, 6, '#f48fb1');
    } else {
      g.beginPath(); g.moveTo(x - 24 * r.s, y + 8); g.lineTo(x - 12 * r.s, y - 20 * r.s); g.lineTo(x + 10 * r.s, y - 28 * r.s); g.lineTo(x + 26 * r.s, y + 8); g.closePath();
      g.fillStyle = '#93a3ab'; g.fill(); g.fillStyle = 'rgba(255,255,255,.35)';
      g.beginPath(); g.moveTo(x - 12 * r.s, y - 20 * r.s); g.lineTo(x + 10 * r.s, y - 28 * r.s); g.lineTo(x + 8 * r.s, y); g.lineTo(x - 8 * r.s, y); g.closePath(); g.fill();
    }
  }]);
  for (const l of world.lamps) if (onScreen(l.x, l.y, 90)) drawables.push([l.y, () => {
    const x = sx(l.x), y = sy(l.y);
    g.strokeStyle = '#4e342e'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 52); g.stroke();
    circle(x, y - 60, 20, 'rgba(255,209,102,.30)'); circle(x, y - 60, 8, '#ffca28');
    g.strokeStyle = '#7a5200'; g.lineWidth = 2; g.strokeRect(x - 8, y - 70, 16, 20);
  }]);
  for (const c of world.crates) if (onScreen(c.x, c.y, 70)) drawables.push([c.y, () => {
    const x = sx(c.x), y = sy(c.y);
    g.fillStyle = '#a67c52'; g.fillRect(x - 15, y - 15, 30, 30); g.strokeStyle = '#6d4c41'; g.lineWidth = 2.5; g.strokeRect(x - 15, y - 15, 30, 30);
    g.beginPath(); g.moveTo(x - 15, y - 15); g.lineTo(x + 15, y + 15); g.moveTo(x + 15, y - 15); g.lineTo(x - 15, y + 15); g.stroke();
  }]);
  for (const n of world.npcs) if (onScreen(n.x, n.y)) drawables.push([n.y, () => {
    const near = Math.hypot(S.px - n.x, S.py - n.y) < 130;
    drawPerson(sx(n.x), sy(n.y), n.color, n.dir, S.t * 8 + n.phase, Math.abs(n.vx) + Math.abs(n.vy) > 4, false, near ? n.name : '');
    if (near && S.mode === 'play') label('E — talk', sx(n.x), sy(n.y) - 132, 13, '#ffd166');
  }]);
  for (const s of world.slimes) if (onScreen(s.x, s.y, 90)) drawables.push([s.y, () => {
    const x = sx(s.x), y = sy(s.y), sq = Math.sin(s.phase) * .16;
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x, y + 4, 26, 8, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x, y - 16, 27 * (1 + sq), 22 * (1 - sq), 0, 0, 7); g.fillStyle = 'rgba(104,199,120,.92)'; g.fill();
    circle(x - 9, y - 22, 4, '#1b3a24'); circle(x + 9, y - 22, 4, '#1b3a24');
    g.strokeStyle = '#1b3a24'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y - 12, 7, .15 * Math.PI, .85 * Math.PI); g.stroke();
    circle(x - 14, y - 30, 5, 'rgba(255,255,255,.55)');
  }]);
  for (const sh of world.shards) if (!sh.taken && onScreen(sh.x, sh.y, 90)) drawables.push([sh.y, () => {
    const x = sx(sh.x), y = sy(sh.y) - 26 + Math.sin(S.t * 3 + sh.id) * 7;
    circle(x, y, 30, 'rgba(255,209,102,.28)');
    g.save(); g.translate(x, y); g.rotate(Math.sin(S.t * 2 + sh.id) * .35);
    g.beginPath(); g.moveTo(0, -22); g.lineTo(13, 0); g.lineTo(0, 22); g.lineTo(-13, 0); g.closePath();
    const gr = g.createLinearGradient(0, -22, 0, 22); gr.addColorStop(0, '#fff59d'); gr.addColorStop(1, '#ff8f00');
    g.fillStyle = gr; g.fill(); g.strokeStyle = '#7a5200'; g.lineWidth = 2; g.stroke(); g.restore();
    label('✦', x, y, 16, '#fff8e1');
  }]);
  drawables.push([S.buggy.y + 30, drawBuggy]);
  if (!S.inBuggy) drawables.push([S.py + 2, () => drawPerson(sx(S.px), sy(S.py), '#2f6f5e', S.face, S.walk, S.moving, true, 'You — Wren, lantern-bearer')]);
  drawables.sort((a, b) => a[0] - b[0]).forEach(d => d[1]());
  for (const p of S.particles) circle(sx(p.x), sy(p.y), p.r, p.color);
  // Birds.
  g.strokeStyle = 'rgba(38,50,56,.75)'; g.lineWidth = 2.5;
  for (const b of S.birds) if (onScreen(b.x, b.y, 60)) {
    const x = sx(b.x), y = sy(b.y), f = Math.sin(S.t * 9 + b.p) * 7;
    g.beginPath(); g.moveTo(x - 13, y - f); g.quadraticCurveTo(x, y + 4, x, y); g.quadraticCurveTo(x, y + 4, x + 13, y - f); g.stroke();
  }
}

function drawSkyOverlay() {
  // Day cycle tint: dawn gold, noon clear, dusk violet, night deep blue.
  const d = S.day;
  let tint = null;
  if (d < .2) tint = `rgba(18,28,74,${.42 - d * 1.4})`;
  else if (d < .3) tint = `rgba(255,150,80,${(.3 - d) * 1.1})`;
  else if (d > .68 && d < .8) tint = `rgba(255,120,70,${(d - .68) * 1.5})`;
  else if (d >= .8) tint = `rgba(14,22,64,${Math.min(.46, (d - .8) * 2.4)})`;
  if (tint) { g.fillStyle = tint; g.fillRect(0, 0, W, H); }
  if (d > .8 || d < .18) { // stars + moon
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 90; i++) { const x = (i * 197) % W, y = (i * 89) % (H * .55); g.globalAlpha = .35 + ((i * 37) % 10) / 16; g.fillRect(x, y, 2.2, 2.2); }
    g.globalAlpha = 1; circle(W - 150, 92, 27, '#f5f0d8'); circle(W - 162, 84, 24, 'rgba(20,30,70,.85)');
  }
  if (S.weather === 'rain') {
    g.fillStyle = 'rgba(70,95,120,.20)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(190,225,250,.65)'; g.lineWidth = 1.6; g.beginPath();
    for (const r of S.rain) { g.moveTo(r.x, r.y); g.lineTo(r.x - 7, r.y + 22); }
    g.stroke();
  }
  if (S.weather === 'mist') {
    for (let i = 0; i < 8; i++) {
      const x = ((i * 340 + S.t * 22) % (W + 420)) - 210, y = 90 + (i * 113) % (H - 140);
      g.beginPath(); g.ellipse(x, y, 230, 42, 0, 0, 7); g.fillStyle = 'rgba(240,248,252,.20)'; g.fill();
    }
  }
  if (S.hurtT > .75) { g.fillStyle = 'rgba(200,40,40,.18)'; g.fillRect(0, 0, W, H); }
}

function bar(x, y, w, frac, color, icon, text) {
  label(icon, x - 14, y + 8, 16, '#fff');
  rr(x, y, w, 15, 7); g.fillStyle = 'rgba(0,0,0,.5)'; g.fill();
  rr(x, y, Math.max(8, w * Math.max(0, Math.min(1, frac))), 15, 7); g.fillStyle = color; g.fill();
  label(text, x + w + 10, y + 8, 13, '#fff', 'left');
}
function drawMinimap() {
  const mw = 252, mh = 182, x = W - mw - 18, y = 18;
  panel(x - 8, y - 8, mw + 16, mh + 40);
  label('🗺  EMBERFALL VALE  ·  M = full map', x + mw / 2, y + mh + 17, 12.5, '#ffe082');
  g.save(); rr(x, y, mw, mh, 10); g.clip();
  g.fillStyle = '#2a7fa8'; g.fillRect(x, y, mw, mh);
  const mx = wx => x + wx / WORLD.w * mw, my = wy => y + wy / WORLD.h * mh;
  g.beginPath(); g.ellipse(mx(2700), my(1950), mw * .46, mh * .46, 0, 0, 7); g.fillStyle = '#86c162'; g.fill();
  g.beginPath(); g.ellipse(mx(4500), my(2950), 42, 32, 0, 0, 7); g.fillStyle = '#e0a458'; g.fill();
  g.beginPath(); g.ellipse(mx(4750), my(620), 36, 27, 0, 0, 7); g.fillStyle = '#f0f6fa'; g.fill();
  g.beginPath(); g.ellipse(mx(1750), my(1050), 40, 30, 0, 0, 7); g.fillStyle = '#2e6e3e'; g.fill();
  g.beginPath(); g.ellipse(mx(LAKE.x), my(LAKE.y), 21, 15, 0, 0, 7); g.fillStyle = '#4db2dd'; g.fill();
  g.strokeStyle = '#e8d9ae'; g.lineWidth = 2.4;
  for (const road of ROADS) { g.beginPath(); road.forEach(([rx, ry], i) => i ? g.lineTo(mx(rx), my(ry)) : g.moveTo(mx(rx), my(ry))); g.stroke(); }
  const q = questTarget();
  g.save(); g.setLineDash([5, 4]); g.lineDashOffset = -S.t * 18; g.strokeStyle = '#ffc107'; g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(mx(S.px), my(S.py)); g.lineTo(mx(q.x), my(q.y)); g.stroke(); g.restore();
  for (const lm of LANDMARKS) { circle(mx(lm.x), my(lm.y), 3.4, S.discovered.has(lm.id) ? '#ffffff' : 'rgba(255,255,255,.45)'); }
  for (const sh of world.shards) if (!sh.taken) circle(mx(sh.x), my(sh.y), 2, '#ffd166');
  circle(mx(S.buggy.x), my(S.buggy.y), 4.5, '#ff9800'); label('🚗', mx(S.buggy.x), my(S.buggy.y) - 11, 11, '#fff');
  if (S.waypoint) { g.save(); g.translate(mx(S.waypoint.x), my(S.waypoint.y)); g.rotate(Math.PI / 4); g.fillStyle = '#4fc3f7'; g.fillRect(-4, -4, 8, 8); g.restore(); }
  circle(mx(q.x), my(q.y), 7 + Math.sin(S.t * 4) * 2, 'rgba(255,193,7,.45)'); label('!', mx(q.x), my(q.y), 13, '#ffd166');
  circle(mx(S.px), my(S.py), 6, '#ffffff'); circle(mx(S.px), my(S.py), 4, '#e05252');
  g.restore();
  rr(x, y, mw, mh, 10); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; g.stroke();
}
function drawHUD() {
  if (S.mode === 'title') return;
  const q = questTarget(), dist = Math.round(Math.hypot(S.px - q.x, S.py - q.y) / 10);
  // Task card, top-left.
  panel(16, 16, 392, 118);
  label(`✦ TASK ${Math.min(S.quest + 1, 8)}/8 — ${q.title}`, 34, 40, 16.5, '#ffd166', 'left');
  g.font = '400 13.5px system-ui, sans-serif'; g.fillStyle = '#e8f0f6'; g.textAlign = 'left'; g.textBaseline = 'middle';
  wrapText(q.text, 34, 64, 358, 18, 2);
  const ang = Math.atan2(q.y - S.py, q.x - S.px);
  g.save(); g.translate(52, 112); g.rotate(ang);
  g.beginPath(); g.moveTo(13, 0); g.lineTo(-8, -8); g.lineTo(-8, 8); g.closePath(); g.fillStyle = '#ffc107'; g.fill(); g.restore();
  label(`${q.where} · ${dist} m · follow the gold route`, 76, 112, 13.5, '#ffe082', 'left');
  // Vitals, bottom-left.
  panel(16, H - 108, 330, 92);
  bar(52, H - 92, 190, S.hp / 100, '#ef5350', '❤', `${Math.ceil(S.hp)}`);
  bar(52, H - 66, 190, S.stamina / 100, '#66bb6a', '⚡', S.inBuggy ? 'boost' : 'stamina');
  label(`🪙 ${S.coins}    ✦ shards ${S.shards}/24    📍 places ${S.discovered.size}/12${S.hasKey ? '    🗝 Ember Key' : ''}`, 34, H - 34, 14.5, '#fff', 'left');
  // Clock / weather / mode, top-centre.
  const hour = Math.floor(S.day * 24), mins = Math.floor((S.day * 24 - hour) * 60);
  panel(W / 2 - 158, 16, 316, 40);
  label(`${S.day > .78 || S.day < .2 ? '🌙' : S.day < .32 ? '🌅' : S.day > .66 ? '🌇' : '☀'} ${String(hour).padStart(2, '0')}:${String(mins).padStart(2, '0')}  ·  ${S.weather === 'rain' ? '🌧 rain' : S.weather === 'mist' ? '🌫 mist' : 'clear'}  ·  ${S.inBuggy ? '🚗 driving' : '🚶 on foot'}`, W / 2, 36, 14.5, '#fff');
  // Controls strip, bottom-right.
  panel(W - 452, H - 52, 436, 36);
  label('WASD move · Shift sprint · E talk/drive · M map · H help · click = waypoint', W - 234, H - 34, 12.5, '#dfeaf2');
  drawMinimap();
  if (S.dialog && S.dialogT > 0) {
    panel(W / 2 - 330, H - 196, 660, 78, 'rgba(24,34,52,.94)');
    label(S.dialog.name, W / 2 - 306, H - 172, 15, '#ffd166', 'left');
    g.font = '400 15px system-ui, sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'left';
    wrapText(`“${S.dialog.line}”`, W / 2 - 306, H - 146, 612, 20, 2);
  } else if (S.toast && S.toastT > 0) {
    panel(W / 2 - 360, H - 112, 720, 46, 'rgba(24,34,52,.92)');
    g.font = '600 14.5px system-ui, sans-serif'; g.fillStyle = '#fff8e1'; g.textAlign = 'center';
    wrapText(S.toast, W / 2, H - 96, 688, 19, 2, true);
  }
}
function wrapText(text, x, y, maxW, lh, maxLines, center = false) {
  const words = text.split(' '); let line = '', lines = 0;
  for (const w of words) {
    if (g.measureText(line + w).width > maxW && line) {
      g.fillText(line, center ? x : x, y + lines * lh); lines++; line = '';
      if (lines >= maxLines) return;
    }
    line += w + ' ';
  }
  if (line && lines < maxLines) g.fillText(line.trim(), x, y + lines * lh);
}

function drawFullMap() {
  g.fillStyle = 'rgba(10,22,36,.88)'; g.fillRect(0, 0, W, H);
  const mh = Math.min(H - 176, 560), mw = mh * WORLD.w / WORLD.h, x = (W - mw) / 2, y = (H - mh) / 2 + 8;
  panel(x - 16, y - 58, mw + 32, mh + 104, 'rgba(16,34,52,.97)');
  label('🗺  MAP OF EMBERFALL VALE — the Hollow Coast', W / 2, y - 34, 24, '#ffd166');
  g.save(); rr(x, y, mw, mh, 14); g.clip();
  g.fillStyle = '#2a7fa8'; g.fillRect(x, y, mw, mh);
  const mx = wx => x + wx / WORLD.w * mw, my = wy => y + wy / WORLD.h * mh;
  g.beginPath(); g.ellipse(mx(2700), my(1950), mw * .465, mh * .465, 0, 0, 7); g.fillStyle = '#86c162'; g.fill();
  g.beginPath(); g.ellipse(mx(2700), my(1950), mw * .44, mh * .44, 0, 0, 7); g.fillStyle = '#7ab558'; g.fill();
  const blob = (wx, wy, r, c) => { g.beginPath(); g.ellipse(mx(wx), my(wy), r, r * .72, 0, 0, 7); g.fillStyle = c; g.fill(); };
  blob(1750, 1050, 105, '#2e6e3e'); blob(4500, 2950, 115, '#e0a458'); blob(4750, 620, 95, '#f0f6fa');
  blob(2650, 3050, 90, '#d8be5c'); blob(4150, 1400, 78, '#a8987c'); blob(980, 2980, 78, '#c4b28c');
  g.beginPath(); g.ellipse(mx(LAKE.x), my(LAKE.y), 54, 38, 0, 0, 7); g.fillStyle = '#4db2dd'; g.fill();
  g.strokeStyle = '#e8d9ae'; g.lineWidth = 4; g.lineCap = 'round';
  for (const road of ROADS) { g.beginPath(); road.forEach(([rx, ry], i) => i ? g.lineTo(mx(rx), my(ry)) : g.moveTo(mx(rx), my(ry))); g.stroke(); }
  const q = questTarget();
  g.save(); g.setLineDash([11, 9]); g.lineDashOffset = -S.t * 34; g.strokeStyle = '#ffc107'; g.lineWidth = 4.5;
  g.beginPath(); g.moveTo(mx(S.px), my(S.py));
  g.quadraticCurveTo(mx((S.px + q.x) / 2), my(Math.min(S.py, q.y) - 190), mx(q.x), my(q.y)); g.stroke(); g.restore();
  for (const sh of world.shards) if (!sh.taken) circle(mx(sh.x), my(sh.y), 3.4, '#ffd166');
  for (const lm of LANDMARKS) {
    const known = S.discovered.has(lm.id);
    circle(mx(lm.x), my(lm.y), 15, known ? 'rgba(255,248,225,.95)' : 'rgba(255,255,255,.35)');
    label(lm.icon, mx(lm.x), my(lm.y) + 1, 16, '#263238');
    label(known ? lm.name : '???', mx(lm.x), my(lm.y) + 27, 13.5, '#ffffff');
  }
  circle(mx(S.buggy.x), my(S.buggy.y), 11, '#ff9800'); label('🚗', mx(S.buggy.x), my(S.buggy.y) - 18, 16, '#fff');
  circle(mx(q.x), my(q.y), 19 + Math.sin(S.t * 4) * 4, 'rgba(255,193,7,.45)'); label('!', mx(q.x), my(q.y) - 26, 26, '#ffd166');
  circle(mx(S.px), my(S.py), 10, '#fff'); circle(mx(S.px), my(S.py), 6.5, '#e05252');
  label('YOU', mx(S.px), my(S.py) - 20, 13, '#ffffff');
  // Compass.
  g.save(); g.translate(x + mw - 46, y + 46);
  circle(0, 0, 30, 'rgba(16,34,52,.8)');
  g.beginPath(); g.moveTo(0, -24); g.lineTo(8, 8); g.lineTo(-8, 8); g.closePath(); g.fillStyle = '#e05252'; g.fill();
  label('N', 0, -38, 15, '#fff'); g.restore();
  g.restore();
  const dist = Math.round(Math.hypot(S.px - q.x, S.py - q.y) / 10);
  label(`✦ Task: ${q.title} at ${q.where} · ${dist} m · gold dashed line = your route · 🚗 = brass buggy · ✦ = lantern shards`, W / 2, y + mh + 26, 15, '#ffe082');
  label('Press M or click to return to the vale', W / 2, y + mh + 50, 13, '#bcd2e2');
}

function drawTitle() {
  // Live world behind a translucent title card.
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(16,36,60,.30)'); grad.addColorStop(1, 'rgba(10,24,42,.62)');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  panel(W / 2 - 430, 62, 860, 470, 'rgba(15,30,48,.88)');
  label('🏮', W / 2, 118, 44, '#ffd166');
  label('EMBERFALL VALE', W / 2, 172, 62, '#ffd166');
  label('Lanterns of the Hollow Coast', W / 2, 218, 27, '#bfe3f2');
  g.font = '400 17px system-ui, sans-serif'; g.fillStyle = '#eef6fb'; g.textAlign = 'center';
  wrapText('One island, twelve landmarks, eight tasks. Cross harbour, pinewood, lake, red desert and snow summit — on foot or in a brass buggy — and relight every lantern the Hollow Wind snuffed.', W / 2, 258, 740, 24, 3, true);
  const feats = ['🗺  Minimap + full map (M) with gold route', '🚗  Drivable brass buggy · day cycle · rain & mist', '🧑  15 islanders to talk to · 24 lantern shards', '✦  8-task story from Port Lumen to Mount Vesper'];
  feats.forEach((f, i) => label(f, W / 2 - 330 + (i % 2) * 360, 348 + Math.floor(i / 2) * 34, 15.5, '#dfeaf2', 'left', 600));
  const pulse = 1 + Math.sin(S.t * 3.4) * .025;
  g.save(); g.translate(W / 2, 466); g.scale(pulse, pulse);
  rr(-190, -30, 380, 60, 30); g.fillStyle = '#e8a33d'; g.fill(); g.strokeStyle = '#ffe082'; g.lineWidth = 3; g.stroke();
  label('▶  CLICK OR PRESS ENTER TO EXPLORE', 0, 1, 19, '#3a2703'); g.restore();
  label('WASD / arrows move · Shift sprint · E talk & drive · M map · H help · mouse click sets a waypoint', W / 2, H - 34, 15, '#ffffff');
}
function drawHelp() {
  g.fillStyle = 'rgba(10,22,36,.78)'; g.fillRect(0, 0, W, H);
  panel(W / 2 - 380, 70, 760, 560, 'rgba(15,30,48,.96)');
  label('HOW TO EXPLORE EMBERFALL VALE', W / 2, 116, 28, '#ffd166');
  const rows = [
    ['W A S D / ←↑↓→', 'Walk the island (the whole vale is crossable on foot)'],
    ['Shift', 'Sprint / buggy boost — drains the green stamina bar'],
    ['E', 'Talk to islanders · climb into / out of the brass buggy · use shrines'],
    ['M', 'Full map: landmarks, shards, buggy, gold task route'],
    ['Mouse click', 'Drop a blue waypoint diamond on world + minimap'],
    ['H / P / Esc', 'Help · pause'],
    ['✦ gold route', 'Always points to your current task, with distance in metres'],
    ['🚗 brass buggy', 'Parked at Lantern Market. W/S drive, A/D steer. Slimes beware.'],
    ['🌦 day & weather', 'Dawn, noon, dusk, starry night; rain and mist roll in'],
    ['Goal', 'Finish all 8 tasks and relight Mount Vesper, then come home'],
  ];
  rows.forEach(([k, v], i) => {
    label(k, W / 2 - 340, 162 + i * 42, 16, '#ffe082', 'left');
    label(v, W / 2 - 130, 162 + i * 42, 15.5, '#eef6fb', 'left', 500);
  });
  label('Press H or click to return', W / 2, 596, 15, '#bcd2e2');
}
function drawPause() {
  g.fillStyle = 'rgba(10,22,36,.66)'; g.fillRect(0, 0, W, H);
  panel(W / 2 - 260, H / 2 - 150, 520, 300, 'rgba(15,30,48,.95)');
  label('⏸  PAUSED', W / 2, H / 2 - 92, 40, '#ffd166');
  label(`Task ${Math.min(S.quest + 1, 8)}/8 · shards ${S.shards}/24 · places ${S.discovered.size}/12 · 🪙 ${S.coins}`, W / 2, H / 2 - 34, 17, '#fff');
  label('P / Esc / click — resume', W / 2, H / 2 + 22, 17, '#dfeaf2');
  label('H — help      M — map      R — restart the story', W / 2, H / 2 + 60, 15, '#bcd2e2');
}
function drawWin() {
  g.fillStyle = 'rgba(20,26,58,.55)'; g.fillRect(0, 0, W, H);
  if (Math.random() < .25) burst(S.camX + (Math.random() - .5) * W, S.camY - H / 3 + Math.random() * 160, ['#ffd166', '#f48fb1', '#81d4fa', '#a5d6a7'][(Math.random() * 4) | 0], 26);
  panel(W / 2 - 420, 96, 840, 440, 'rgba(15,30,48,.92)');
  label('🏮✦🏮', W / 2, 152, 40, '#ffd166');
  label('THE VALE BURNS BRIGHT AGAIN', W / 2, 208, 40, '#ffd166');
  g.font = '400 17px system-ui, sans-serif'; g.fillStyle = '#eef6fb'; g.textAlign = 'center';
  wrapText('From Beacon Point to Mount Vesper, every lantern in Emberfall Vale answers the first star. Port Lumen dances until dawn — and Wren, lantern-bearer, is home.', W / 2, 250, 720, 24, 3, true);
  const mins = Math.max(1, Math.round((S.winT - S.started) / 60));
  label(`✦ 8/8 tasks   ·   shards ${S.shards}/24   ·   places ${S.discovered.size}/12   ·   🪙 ${S.coins}   ·   about ${mins} min`, W / 2, 348, 19, '#ffe082');
  label(S.shards >= 24 ? 'Every last shard found. A perfect lantern-bearer.' : 'Shards still glimmer out there — the vale is yours to keep exploring.', W / 2, 392, 16, '#dfeaf2', 'center', 500);
  rr(W / 2 - 190, 428, 380, 56, 28); g.fillStyle = '#e8a33d'; g.fill();
  label('Press R to play the story again', W / 2, 457, 18, '#3a2703');
}

function render() {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawTerrain();
  drawRoute();
  drawLandmarkArt();
  drawEntities();
  drawSkyOverlay();
  if (S.mode === 'title') drawTitle();
  else {
    drawHUD();
    if (S.mode === 'map') drawFullMap();
    if (S.mode === 'help') drawHelp();
    if (S.mode === 'pause') drawPause();
    if (S.mode === 'win') drawWin();
  }
}

// Deterministic screenshot staging (?shot=...): real game state, posed scenes.
function stageShot() {
  if (!shot) return;
  S.mode = 'play'; S.started = 0;
  if (shot === 'title') { S.mode = 'title'; S.px = 1500; S.py = 2500; S.camX = 1500; S.camY = 2450; S.day = .62; }
  if (shot === 'harbour') { // character + task + route + town + minimap
    S.quest = 1; S.px = 1240; S.py = 2740; S.camX = 1240; S.camY = 2720; S.day = .36;
    S.dialog = { name: 'Elder Maren', line: 'Follow the gold route north to Whisperwood, Wren. The shards remember the light.' }; S.dialogT = 99;
    S.toast = ''; S.discovered = new Set(['port', 'market', 'beacon']);
  }
  if (shot === 'map') {
    S.quest = 3; S.px = 2250; S.py = 2050; S.camX = 2250; S.camY = 2050; S.day = .4; S.mode = 'map';
    S.shards = 9; S.coins = 86; S.discovered = new Set(LANDMARKS.map(l => l.id));
  }
  if (shot === 'buggy') { // vehicle crossing the desert toward the mesa task
    S.quest = 3; S.inBuggy = true; S.drove = true;
    S.buggy = { x: 3980, y: 3010, a: -0.12, speed: 380 }; S.px = 3980; S.py = 3010;
    S.camX = 4100; S.camY = 2950; S.day = .7; S.shards = 12; S.coins = 104;
    S.discovered = new Set(LANDMARKS.slice(0, 9).map(l => l.id));
    S.toast = 'Driving the brass buggy east across Cinder Mesa — the gold route leads to Kito.'; S.toastT = 99;
  }
  if (shot === 'summit') {
    S.quest = 6; S.hasKey = true; S.px = 4620; S.py = 820; S.camX = 4680; S.camY = 760; S.day = .76;
    S.shards = 18; S.discovered = new Set(LANDMARKS.map(l => l.id));
  }
}
stageShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Small handle for automated playtests (read-only state snapshot).
window.__emberfall = () => ({ mode: S.mode, quest: S.quest, px: Math.round(S.px), py: Math.round(S.py), shards: S.shards, inBuggy: S.inBuggy, discovered: S.discovered.size });
