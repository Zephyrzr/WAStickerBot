import test from 'node:test';
import assert from 'node:assert/strict';
import { addStickerMetadata } from '../sticker-metadata.js';

function createWebp(chunks) {
  const body = Buffer.concat([
    Buffer.from('WEBP'),
    ...chunks.flatMap(([name, data]) => {
      const header = Buffer.alloc(8);
      header.write(name, 0, 'ascii');
      header.writeUInt32LE(data.length, 4);
      return [header, data, ...(data.length % 2 ? [Buffer.alloc(1)] : [])];
    }),
  ]);
  const header = Buffer.alloc(8);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}

function readChunks(webp) {
  const chunks = [];
  for (let offset = 12; offset < webp.length;) {
    const size = webp.readUInt32LE(offset + 4);
    chunks.push({
      name: webp.toString('ascii', offset, offset + 4),
      data: webp.subarray(offset + 8, offset + 8 + size),
    });
    offset += 8 + size + (size % 2);
  }
  return chunks;
}

test('embeds the requested publisher in an EXIF chunk without changing image chunks', () => {
  const imageChunk = ['VP8 ', Buffer.from([1, 2, 3])];
  const result = addStickerMetadata(createWebp([imageChunk]));
  const chunks = readChunks(result);
  const metadataChunks = chunks.filter(({ name }) => name === 'EXIF');

  assert.equal(result.readUInt32LE(4), result.length - 8);
  assert.deepEqual(chunks.find(({ name }) => name === 'VP8 ').data, imageChunk[1]);
  assert.equal(metadataChunks.length, 1);
  assert.equal(metadataChunks[0].data.readUInt32LE(14), metadataChunks[0].data.length - 22);
  assert.match(metadataChunks[0].data.toString('utf8', 22), /https:\/\/github\.com\/Zephyrzr\/WAStickerBot/);
});

test('replaces existing EXIF metadata and rejects malformed WebP data', () => {
  const result = addStickerMetadata(createWebp([
    ['EXIF', Buffer.from('old metadata')],
    ['VP8 ', Buffer.from([4, 5])],
  ]));
  assert.equal(readChunks(result).filter(({ name }) => name === 'EXIF').length, 1);
  assert.throws(() => addStickerMetadata(Buffer.from('not webp')), /valid RIFF WebP/);
});

test('rejects stickers that exceed the WhatsApp size limit after metadata is added', () => {
  const webpAtLimit = createWebp([['VP8 ', Buffer.alloc(500 * 1024 - 20)]]);
  assert.equal(webpAtLimit.length, 500 * 1024);
  assert.throws(
    () => addStickerMetadata(webpAtLimit),
    (error) => error.code === 'STICKER_TOO_LARGE',
  );
});
