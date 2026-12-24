// WebAudio synth: no audio files. Gentle plucked melody, birds, footsteps,
// quest chimes, buggy putter and rain noise, all generated in the browser.
let ctx = null, master = null, musicTimer = 0, step = 0;
const SCALE = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
const MELODY = [0, 2, 4, 7, 4, 2, 1, 2, 4, 4, 5, 4, 2, 1, 0, -1];

function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch { ctx = null; }
}
function tone(freq, dur = 0.25, type = 'sine', vol = 0.16, slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
const sfx = {
  step: () => tone(90 + Math.random() * 30, 0.07, 'triangle', 0.035),
  pickup: () => { tone(880, .18, 'sine', .14); setTimeout(() => tone(1318, .3, 'sine', .12), 90); },
  quest: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .45, 'triangle', .15), i * 130)),
  talk: () => tone(520 + Math.random() * 160, .12, 'triangle', .08, 120),
  hurt: () => tone(180, .25, 'sawtooth', .1, -90),
  hop: () => tone(300, .18, 'sine', .1, 260),
  engine: () => tone(72 + Math.random() * 24, .12, 'square', .045),
  win: () => [392, 523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, .8, 'triangle', .16), i * 180)),
  bird: () => { const f = 1800 + Math.random() * 900; tone(f, .14, 'sine', .035, 500); },
};
function updateMusic(dt, playing) {
  if (!ctx || !playing) return;
  musicTimer -= dt;
  if (musicTimer <= 0) {
    musicTimer = 0.42;
    const n = MELODY[step++ % MELODY.length];
    if (n >= 0) tone(SCALE[n], 0.55, 'triangle', 0.055);
    if (step % 16 === 0) tone(130.8, 1.6, 'sine', 0.07);
    if (Math.random() < 0.08) sfx.bird();
  }
}
