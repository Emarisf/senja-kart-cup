// Senja Kart Cup entry program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output directory
// (/output in the grader, $MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json with the vendored make.fun library, under the scorer's caps.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  // Deterministic summary only: both grader runs must write identical bytes,
  // and this line (stdout, not output) simply confirms what was handed in.
  console.log(`Senja Kart Cup: game/ + 4 screenshots + dossier.json (${dossier.length} bytes) -> ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Senja Kart Cup: dossier refused: ${err.message}`);
    console.error('Check the caps: at most 4 screenshots of 256 KiB, game/ at most 993 entries and 48 MiB.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
