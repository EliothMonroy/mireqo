import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { areaIds } from '../apps/backend/src/browsing.ts';

const text = readFileSync(
  new URL('../apps/mobile/src/domain/area-boundaries.json', import.meta.url),
  'utf8',
);
test('every area has a boundary, and the file stays small', () => {
  // A new area needs a line in scripts/area-boundaries.mjs, which writes the file.
  const { boundaries } = JSON.parse(text);
  assert.deepEqual(Object.keys(boundaries).sort(), [...areaIds].sort());
  assert.ok(text.length < 20_000, `the boundaries take ${text.length} bytes`);
});
