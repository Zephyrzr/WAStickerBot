import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL(
  '../node_modules/@xbibzlibrary/whatsbibz/lib/Utils/sound-sticker.js',
  import.meta.url,
));
const source = await readFile(file, 'utf8');
const original = '[[12, 70], [12, 55], [10, 42], [8, 30], [6, 20]]';
const patched = '[[24, 70], [24, 55], [10, 42], [8, 30], [6, 20]]';

if (source.includes(patched)) {
  console.log('Sound-sticker FPS patch already applied.');
} else if (source.includes(original)) {
  await writeFile(file, source.replace(original, patched));
  console.log('Applied sound-sticker FPS patch: 12 → 24.');
} else {
  throw new Error('Could not find the expected FPS settings in sound-sticker.js.');
}
