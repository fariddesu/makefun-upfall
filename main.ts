// make.fun entrypoint for UPFALL ISLES (Node 22+, standard library only).
// It stages game/ and screenshots/ into the grader's output directory and
// writes dossier.json with the kit's own buildDossier, unchanged.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Play locally with `node serve.ts` and open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(output, { recursive: true });
cpSync(join(root, 'game'), join(output, 'game'), { recursive: true });
mkdirSync(join(output, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(output, 'screenshots'), { recursive: true });
}

// The gate's own caps. text_max_bytes decides the dossier bytes; the rest make
// a local run fail loudly on anything the gate would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

try {
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
  console.log(`dossier.json written to ${join(output, 'dossier.json')}`);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`dossier: ${error.message}`);
  process.exitCode = 1;
}
