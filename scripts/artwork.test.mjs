import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const directory = new URL('../apps/mobile/assets/catalog/', import.meta.url);

function jpegSize(file) {
  assert.equal(file.readUInt16BE(0), 0xffd8, 'not a JPEG file');
  let offset = 2;
  // Skip the segments before the frame header (baseline or progressive).
  while (![0xffc0, 0xffc2].includes(file.readUInt16BE(offset)))
    offset += 2 + file.readUInt16BE(offset + 2);
  return [file.readUInt16BE(offset + 7), file.readUInt16BE(offset + 5)];
}

test('catalog artwork stays small and keeps its size in pixels', () => {
  const names = readdirSync(directory)
    .filter((name) => !name.startsWith('.')) // Finder's .DS_Store
    .sort();
  // On iOS, React Native loads only png and jpg files without an empty frame.
  assert.deepEqual(names, [
    'art.jpg',
    'market.jpg',
    'music.jpg',
    'outdoors.jpg',
  ]);
  let total = 0;
  for (const name of names) {
    const file = readFileSync(new URL(name, directory));
    assert.deepEqual(jpegSize(file), [1536, 1024], name);
    total += file.length;
  }
  assert.ok(total < 1_500_000, `the artwork takes ${total} bytes`);
});
