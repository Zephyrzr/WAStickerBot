const PACK_ID = 'whatsapp-sticker-bot';
const PACK_NAME = '🌐';
const PACK_PUBLISHER = 'github.com/Zephyrzr/WAStickerBot';

function createExifChunk() {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': PACK_ID,
    'sticker-pack-name': PACK_NAME,
    'sticker-pack-publisher': PACK_PUBLISHER,
    emojis: [],
  }));
  const tiff = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  tiff.writeUInt32LE(json.length, 14);
  return Buffer.concat([tiff, json]);
}

export function addStickerMetadata(webp) {
  if (!Buffer.isBuffer(webp) || webp.length < 12 ||
      webp.toString('ascii', 0, 4) !== 'RIFF' ||
      webp.toString('ascii', 8, 12) !== 'WEBP' ||
      webp.readUInt32LE(4) !== webp.length - 8) {
    throw new TypeError('Expected a valid RIFF WebP buffer.');
  }

  const chunks = [];
  let position = 12;
  while (position < webp.length) {
    if (position + 8 > webp.length) {
      throw new TypeError('WebP contains a truncated chunk header.');
    }

    const size = webp.readUInt32LE(position + 4);
    const chunkEnd = position + 8 + size;
    const paddedEnd = chunkEnd + (size % 2);
    if (paddedEnd > webp.length) {
      throw new TypeError('WebP contains a truncated chunk.');
    }
    if (webp.toString('ascii', position, position + 4) !== 'EXIF') {
      chunks.push(webp.subarray(position, paddedEnd));
    }
    position = paddedEnd;
  }

  const exif = createExifChunk();
  const exifChunk = Buffer.alloc(8 + exif.length + (exif.length % 2));
  exifChunk.write('EXIF', 0, 'ascii');
  exifChunk.writeUInt32LE(exif.length, 4);
  exif.copy(exifChunk, 8);

  const result = Buffer.concat([
    webp.subarray(0, 12),
    ...chunks,
    exifChunk,
  ]);
  result.writeUInt32LE(result.length - 8, 4);
  if (result.length > 500 * 1024) {
    const error = new RangeError('The sticker plus its metadata exceeds 500 KiB.');
    error.code = 'STICKER_TOO_LARGE';
    throw error;
  }
  return result;
}
