// main.ts - grader entrypoint for the SCRAPWORKS build pipeline.
//
// Flow:
//   1. Resolve the directory this script lives in (the project root).
//   2. Determine the output directory from MAKEFUN_OUTPUT_DIR (default '/output')
//      and create it.
//   3. Recursively copy the 'game' directory into the output directory;
//      copy 'screenshots' as well when it exists.
//   4. Build the dossier via buildDossier() from the vendored game module and
//      write it as dossier.json in the output directory.
//
// A DossierError means the submission failed the dossier's own validation
// rules: report it cleanly and exit 1. Anything else is unexpected and is
// rethrown so the stack trace surfaces.

import {
  buildDossier,
  DossierError,
} from './vendor/makefun-game.ts';

import type { DossierCaps } from './vendor/makefun-game.ts';

import {
  copyFile,
  mkdir,
  readdir,
  writeFile,
} from 'node:fs/promises';

import path from 'node:path';

const OUTPUT_DIR_ENV = 'MAKEFUN_OUTPUT_DIR';
const DEFAULT_OUTPUT_DIR = '/output';
const GAME_DIR = 'game';
const SCREENSHOTS_DIR = 'screenshots';
const DOSSIER_FILENAME = 'dossier.json';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function entrypointDir(): string {
  return path.dirname(path.resolve(process.argv[1] ?? '.'));
}

async function copyDirInto(srcDir: string, destDir: string): Promise<void> {
  await mkdir(destDir, { recursive: true });
  for (const entry of await readdir(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      await copyDirInto(src, dest);
    } else {
      await copyFile(src, dest);
    }
  }
}

async function main(): Promise<void> {
  const root = entrypointDir();
  const out = process.env[OUTPUT_DIR_ENV] || DEFAULT_OUTPUT_DIR;

  await mkdir(out, { recursive: true });
  await copyDirInto(path.join(root, GAME_DIR), path.join(out, GAME_DIR));

  const rootEntries = await readdir(root, { withFileTypes: true });
  const screenshotsEntry = rootEntries.find((e) => e.name === SCREENSHOTS_DIR && e.isDirectory());
  if (screenshotsEntry) {
    await copyDirInto(path.join(root, SCREENSHOTS_DIR), path.join(out, SCREENSHOTS_DIR));
  }

  const dossier = buildDossier(out, caps);
  await writeFile(path.join(out, DOSSIER_FILENAME), dossier);

  console.log('dossier written to', out);
  console.log('SCRAPWORKS build complete: 3 screenshots, dossier written');
}

try {
  await main();
} catch (err) {
  if (err instanceof DossierError) {
    console.log(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
