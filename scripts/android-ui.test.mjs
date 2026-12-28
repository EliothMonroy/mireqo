import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  chooseDevice,
  formatNode,
  parseStep,
  parseSteps,
} from './android-ui.mjs';

test('steps keep spaces and quotes in labels', () => {
  assert.deepEqual(parseStep('tap Date: This Weekend'), {
    op: 'tap',
    text: 'Date: This Weekend',
  });
  assert.deepEqual(parseStep("wait Mike's show"), {
    op: 'wait',
    text: "Mike's show",
  });
  assert.deepEqual(parseStep('ls'), { op: 'ls' });
  assert.deepEqual(parseStep('stop'), { op: 'stop' });
});

test('coordinates are numbers and swipes have a default duration', () => {
  assert.deepEqual(parseStep('tapxy 10 20'), { op: 'tapxy', x: 10, y: 20 });
  assert.deepEqual(parseStep('swipe 1 2 3 4'), {
    op: 'swipe',
    x: 1,
    y: 2,
    x2: 3,
    y2: 4,
    ms: 300,
  });
  assert.equal(parseStep('swipe 1 2 3 4 900').ms, 900);
});

test('mistyped steps are refused before anything runs', () => {
  for (const step of [
    'tpa Filters',
    'tap',
    'wait ',
    'tapxy 1',
    'tapxy 540 ',
    'swipe 1 2 3 ',
    'swipe 1 2 3 x',
    'ls now',
    'key back',
  ])
    assert.throws(() => parseStep(step), /Invalid step/, step);
});

test('nothing may follow stop, because it would not run', () => {
  assert.deepEqual(parseSteps(['ls', 'stop']), [{ op: 'ls' }, { op: 'stop' }]);
  assert.throws(() => parseSteps(['stop', 'ls']), /stop must be the last step/);
});

test('a device is only guessed when there is exactly one', () => {
  const one = 'List of devices attached\nemulator-5554\tdevice\n';
  const two = one + 'emulator-5556\tdevice\nabc\toffline\n';
  assert.equal(chooseDevice(one), 'emulator-5554');
  assert.equal(chooseDevice(two, 'emulator-5556'), 'emulator-5556');
  assert.throws(() => chooseDevice(two), /ANDROID_SERIAL/);
  assert.throws(() => chooseDevice(two, 'abc'), /abc is not ready/);
  assert.throws(() => chooseDevice('List of devices attached\n'), /No device/);
});

test('a listed element shows its position, state and label', () => {
  assert.equal(
    formatNode({ b: [1, 2, 3, 4], l: 'Music', click: true, sel: true }),
    '[1,2][3,4] button selected  Music',
  );
  assert.equal(formatNode({ b: [1, 2, 3, 4], l: 'Hi' }), '[1,2][3,4]  Hi');
});

// Runs the command with a stand-in for adb and its server, so no device is used.
async function drive(t, steps, { helper = false, screencap = '' } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'mireqo-android-ui-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const adb = path.join(root, 'platform-tools/adb');
  const calls = path.join(root, 'calls');
  mkdirSync(path.dirname(adb));
  writeFileSync(path.join(root, 'screencap'), screencap, 'latin1');
  writeFileSync(
    adb,
    `#!/bin/sh
echo "$*" >> '${calls}'
case "$*" in
  devices) printf 'List of devices attached\\nfake\\tdevice\\n' ;;
  *exec-out*) cat '${root}/screencap' ;;
  *) exit 1 ;;
esac
`,
  );
  chmodSync(adb, 0o755);
  const requests = [];
  const server = net.createServer((socket) => {
    socket.on('error', () => {});
    socket.on('data', (data) => {
      const text = data.toString();
      if (text.startsWith('{')) {
        requests.push(JSON.parse(text).op);
        socket.end('{"version":"other"}\n');
      } else
        socket.write(helper || text.includes('transport') ? 'OKAY' : 'FAIL');
    });
  });
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const child = spawn(
    process.execPath,
    [fileURLToPath(new URL('android-ui.mjs', import.meta.url)), ...steps],
    {
      cwd: root,
      env: {
        ...process.env,
        ANDROID_HOME: root,
        ANDROID_SERIAL: 'fake',
        ANDROID_ADB_SERVER_PORT: String(server.address().port),
      },
      stdio: ['ignore', 'ignore', 'pipe'],
    },
  );
  let stderr = '';
  child.stderr.on('data', (data) => (stderr += data));
  const [status] = await once(child, 'close');
  return {
    root,
    status,
    stderr,
    requests,
    calls: readFileSync(calls, 'utf8').trim().split('\n'),
  };
}

test('stop ends a running helper and does not start one', async (t) => {
  const idle = await drive(t, ['stop']);
  assert.deepEqual([idle.status, idle.stderr], [0, '']);
  assert.deepEqual(idle.calls, ['devices']);
  const running = await drive(t, ['stop'], { helper: true });
  assert.deepEqual([running.status, running.stderr], [0, '']);
  assert.deepEqual(running.requests, ['stop']);
  assert.deepEqual(running.calls, ['devices']);
});

test('a screenshot needs no helper and is only saved when it is an image', async (t) => {
  const png = '\x89PNG\r\n\x1a\nimage';
  const saved = await drive(t, ['shot a.png'], {
    screencap: png,
  });
  assert.deepEqual([saved.status, saved.stderr], [0, '']);
  assert.equal(readFileSync(path.join(saved.root, 'a.png'), 'latin1'), png);
  const failed = await drive(t, ['shot a.png'], {
    screencap: '[Warning] Multiple displays were found\n',
  });
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /shot a\.png.*Multiple displays were found/);
  assert.equal(existsSync(path.join(failed.root, 'a.png')), false);
});
