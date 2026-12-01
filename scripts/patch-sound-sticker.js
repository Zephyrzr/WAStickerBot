import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL(
  '../node_modules/@xbibzlibrary/whatsbibz/lib/Utils/sound-sticker.js',
  import.meta.url,
));
const source = await readFile(file, 'utf8');
const previousPatches = [
  '[[12, 70], [12, 55], [10, 42], [8, 30], [6, 20]]',
  '[[24, 70], [24, 55], [10, 42], [8, 30], [6, 20]]',
  '[[60, 70], [60, 55], [10, 42], [8, 30], [6, 20]]',
  '[[60, 70], [60, 55], [60, 42], [60, 30], [60, 20], [45, 30], [30, 30], [24, 20], [15, 20], [10, 20], [8, 20], [6, 20]]',
];
const patched = '[[60, 70], [60, 55], [60, 42], [60, 30], [60, 20], [60, 15], [60, 10], [60, 5], [45, 30], [30, 30], [24, 20], [15, 20], [10, 20], [8, 20], [6, 20]]';
const originalDuration = 'export const SOUND_STICKER_MAX_SECONDS = 5;';
const patchedDuration = 'export const SOUND_STICKER_MAX_SECONDS = 10;';

let updated = source;

for (const previousPatch of previousPatches) {
  if (updated.includes(previousPatch)) {
    updated = updated.replace(previousPatch, patched);
  }
}

if (updated.includes(originalDuration)) {
  updated = updated.replace(originalDuration, patchedDuration);
}

if (updated === source) {
  if (!source.includes(patched) || !source.includes(patchedDuration)) {
    throw new Error('Could not find the expected sound-sticker settings.');
  }
  console.log('Sound-sticker FPS and duration patches already applied.');
} else {
  await writeFile(file, updated);
  console.log('Applied sound-sticker patches: up to 60 FPS with gradual size fallbacks; 5 seconds → 10 seconds.');
}
