import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDir(src: string, dest: string): void {
  rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true });
}

mkdirSync(OUT_DIR, { recursive: true });

const srcGame = join(ROOT, 'game');
if (!existsSync(srcGame)) {
  throw new Error(`Missing game directory at ${srcGame}`);
}
copyDir(srcGame, join(OUT_DIR, 'game'));

const srcShots = join(ROOT, 'screenshots');
if (existsSync(srcShots)) {
  copyDir(srcShots, join(OUT_DIR, 'screenshots'));
}

const dossier = buildDossier(OUT_DIR, CAPS);
writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);
console.log(`Wrote dossier.json (${dossier.length} bytes) to ${OUT_DIR}`);
