// Emberfall Vale — Lanterns of the Hollow Coast (make.fun open-world entry).
// Node 22, standard library only. The playable game is the static game/
// folder beside this file (index.html + ES modules, fully offline). This
// program copies game/ and screenshots/ into $MAKEFUN_OUTPUT_DIR and writes
// dossier.json there with the vendored make.fun library, so the judge sees
// the screenshots and a source outline of the complete game: an island with
// twelve landmarks, a minimap and full map, a gold task route, eight story
// tasks, fifteen islanders, a drivable brass buggy, day cycle and weather.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play:       open game/index.html in desktop Chrome (no server needed).

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR;
if (!out) throw new Error('MAKEFUN_OUTPUT_DIR is not set; refusing to write anywhere else');

// Create the output tree (never remove it: the grader owns /output), then
// copy the game and its real-browser screenshots in.
mkdirSync(out, { recursive: true });
try { chmodSync(out, 0o755); } catch { /* grader-owned dir: keep going */ }
for (const part of ['game', 'screenshots']) {
  const dest = join(out, part);
  mkdirSync(dest, { recursive: true });
  try { chmodSync(dest, 0o755); } catch { /* see above */ }
  if (existsSync(join(here, part))) cpSync(join(here, part), dest, { recursive: true });
}

// Make every copied folder readable (0755) and file readable (0644) right
// away, so the grader can always read the hand-in while this program runs.
function makeReadable(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    try {
      if (entry.isDirectory()) { chmodSync(path, 0o755); makeReadable(path); }
      else if (statSync(path).isFile()) chmodSync(path, 0o644);
    } catch { /* a single unreadable path must not fail the whole hand-in */ }
  }
}
makeReadable(out);

// Scorer caps from the kit: at most 4 screenshots of 256 KiB, bounded game
// tree and dossier text. buildDossier refuses anything over them.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  const dossier = buildDossier(out, caps);
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  try { chmodSync(dossierPath, 0o644); } catch { /* see above */ }
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => /\.(png|jpe?g)$/i.test(n)).sort();
  console.log(`Emberfall Vale handed in: game/ + ${shots.length} screenshots (${shots.join(', ')}) + dossier.json (${dossier.length} bytes) -> ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
