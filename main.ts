// Emberline Watch - hand-in program.
// Copies game/ and screenshots/ to the output directory and writes dossier.json.
// If the screenshot PNGs are missing (for example a push that dropped binaries),
// they are restored byte for byte from the base64 copies in screenshots-data.ts.
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { SCREENSHOTS } from './screenshots-data.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTree(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  const entries = readdirSync(from).sort();
  for (const entry of entries) {
    const src = join(from, entry);
    const dst = join(to, entry);
    if (statSync(src).isDirectory()) {
      copyTree(src, dst);
    } else {
      copyFileSync(src, dst);
    }
  }
}

function restoreScreenshots(screenshotsDir: string): void {
  mkdirSync(screenshotsDir, { recursive: true });
  for (const name of Object.keys(SCREENSHOTS).sort()) {
    const target = join(screenshotsDir, name);
    if (!existsSync(target)) {
      writeFileSync(target, Buffer.from(SCREENSHOTS[name], 'base64'));
    }
  }
}

mkdirSync(outputDir, { recursive: true });
copyTree(join(repoDir, 'game'), join(outputDir, 'game'));
const screenshotsOut = join(outputDir, 'screenshots');
if (existsSync(join(repoDir, 'screenshots'))) {
  copyTree(join(repoDir, 'screenshots'), screenshotsOut);
}
restoreScreenshots(screenshotsOut);

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('Emberline Watch: game, screenshots and dossier.json written to ' + outputDir);
