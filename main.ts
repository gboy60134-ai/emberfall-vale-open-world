// Emberfall Vale — Starlight Courier: entry hand-in program (Node 22).
//
// The game itself is the static site under game/ (open game/index.html in a
// desktop browser; it plays offline with no network requests). This program
// stages that site plus the screenshots/ folder into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes the
// dossier.json summary the judge reads, using the kit's vendored builder.
//
// Local check:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const rootDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the scorer's limits: dossier text budget, at most four
// screenshots of 256 KiB each, and the game tree size/file-count ceilings.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function stageEntry(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(rootDir, 'game'), join(outputDir, 'game'), { recursive: true });
  const shotsSource = join(rootDir, 'screenshots');
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(shotsSource)) {
    cpSync(shotsSource, join(outputDir, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): number {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  return Buffer.byteLength(dossier);
}

try {
  stageEntry();
  const bytes = writeDossier();
  const indexBytes = statSync(join(outputDir, 'game', 'index.html')).size;
  const shotNames = readdirSync(join(outputDir, 'screenshots')).sort();
  console.log(`Emberfall Vale staged in ${outputDir}`);
  console.log(`  game/index.html  ${indexBytes} bytes`);
  for (const name of shotNames) {
    const size = statSync(join(outputDir, 'screenshots', name)).size;
    console.log(`  screenshots/${name}  ${size} bytes`);
  }
  console.log(`  dossier.json     ${bytes} bytes`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Dossier refused: ${err.message}`);
    console.error('Fix the named file, then run this program again locally.');
  } else {
    console.error(err);
  }
  process.exitCode = 1;
}
