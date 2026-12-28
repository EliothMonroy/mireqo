import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('the preview answers malformed addresses and keeps running', async (t) => {
  const server = spawn(
    process.execPath,
    [fileURLToPath(new URL('../serve.mjs', import.meta.url))],
    {
      env: { ...process.env, PORT: '0' },
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );
  t.after(() => server.kill());
  const [output] = await once(server.stdout, 'data');
  const [origin] = /http:\/\/[\d.:]+/.exec(output);
  const status = async (path) => (await fetch(origin + path)).status;
  assert.equal(await status('/%'), 400);
  assert.equal(await status('//'), 400);
  assert.equal(await status('/..%2fserve.mjs'), 403);
  assert.equal(await status('/missing.png'), 404);
  assert.equal(await status('/'), 200);
});
