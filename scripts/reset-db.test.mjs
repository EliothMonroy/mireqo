import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('a missing docker is named', () => {
  const { status, stderr } = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL('reset-db.mjs', import.meta.url)),
      '--delete-local-development-data',
    ],
    // Without docker on PATH, and without the Compose file in this folder, the
    // script cannot delete anything here.
    { env: { PATH: '/nonexistent' }, cwd: tmpdir(), encoding: 'utf8' },
  );
  assert.match(stderr, /docker ENOENT/);
  assert.equal(status, 1);
});
