import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL(
  '../node_modules/@xbibzlibrary/whatsbibz/lib/Utils/sound-sticker.js',
  import.meta.url,
));
const source = await readFile(file, 'utf8');
const original = '[[12, 70], [12, 55], [10, 42], [8, 30], [6, 20]]';
const patched = '[[24, 70], [24, 55], [10, 42], [8, 30], [6, 20]]';
const originalDuration = 'export const SOUND_STICKER_MAX_SECONDS = 5;';
const patchedDuration = 'export const SOUND_STICKER_MAX_SECONDS = 10;';

let updated = source;

if (source.includes(original)) {
  updated = updated.replace(original, patched);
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
  console.log('Applied sound-sticker patches: 12 FPS → 24 FPS; 5 seconds → 10 seconds.');
}
