// Hands in Wangwang Island Night Kitchen: copies the playable game and its screenshots to the output
// folder, then writes dossier.json with the vendored make.fun library.
//
// Try it locally (PowerShell):  $env:MAKEFUN_OUTPUT_DIR = "out"; node main.ts
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const ENTRY_FOLDERS = ['game', 'screenshots'];

const CAPS: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

function handIn(projectFolder: string, outputFolder: string): void {
  mkdirSync(outputFolder, { recursive: true });
  for (const folder of ENTRY_FOLDERS) {
    const destination = path.join(outputFolder, folder);
    rmSync(destination, { recursive: true, force: true });
    cpSync(path.join(projectFolder, folder), destination, { recursive: true });
  }
  writeFileSync(path.join(outputFolder, 'dossier.json'), buildDossier(outputFolder, CAPS));
}

try {
  handIn(import.meta.dirname, process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`The dossier was refused: ${error.message}`);
  process.exitCode = 1;
}
