// Drives the Android app on an emulator or device, one step per argument. See build.md.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import { nativeEnvironment, repositoryRoot } from './doctor.mjs';

const usage = `Usage: node scripts/android-ui.mjs [--timeout SECONDS] STEP...
Steps run in order and stop at the first failure:
  ls                     list labelled elements on screen
  tap TEXT               wait for an element labelled TEXT (or starting with it), then tap it
  wait TEXT, gone TEXT   wait until TEXT is, or is no longer, part of a label
  type TEXT, key CODE    type ASCII text, or press an Android key code (4 back, 66 enter)
  tapxy X Y              tap a point
  swipe X Y X2 Y2 [MS]   drag between two points
  shot FILE.png          save a screenshot
  stop                   end the helper, so another tool can use UiAutomation`;

export function parseStep(step) {
  const [, op, rest = ''] = /^(\w+)(?: (.*))?$/s.exec(step) ?? [];
  const numbers = rest.split(' ').map(Number);
  const numeric = (...counts) =>
    counts.includes(numbers.length) && /^-?\d+( -?\d+)*$/.test(rest);
  if (step === 'ls' || step === 'stop') return { op };
  if (['tap', 'wait', 'gone', 'type'].includes(op) && rest.trim())
    return { op, text: rest };
  if (op === 'shot' && rest.trim()) return { op, file: rest };
  if (op === 'key' && numeric(1)) return { op, code: numbers[0] };
  if (op === 'tapxy' && numeric(2)) return { op, x: numbers[0], y: numbers[1] };
  if (op === 'swipe' && numeric(4, 5)) {
    const [x, y, x2, y2, ms = 300] = numbers;
    return { op, x, y, x2, y2, ms };
  }
  throw new Error(`Invalid step: ${step}`);
}

export function parseSteps(args) {
  const steps = args.map(parseStep);
  if (steps.slice(0, -1).some(({ op }) => op === 'stop'))
    throw new Error('stop must be the last step');
  return steps;
}

export function chooseDevice(list, wanted) {
  const devices = list
    .split('\n')
    .slice(1)
    .map((line) => line.trim().split('\t'))
    .filter(([id]) => id);
  const ready = devices.filter(([, state]) => state === 'device');
  if (wanted) {
    if (!ready.some(([id]) => id === wanted))
      throw new Error(`Device ${wanted} is not ready`);
    return wanted;
  }
  if (ready.length === 0) throw new Error('No device is ready');
  if (ready.length > 1)
    throw new Error('Several devices are ready: set ANDROID_SERIAL');
  return ready[0][0];
}

export function formatNode({ b, l, click, sel, off, foc }) {
  const state = [
    click && 'button',
    sel && 'selected',
    off && 'disabled',
    foc && 'focused',
  ].filter(Boolean);
  return `[${b[0]},${b[1]}][${b[2]},${b[3]}] ${state.join(' ')}${state.length ? '  ' : ' '}${l}`;
}

const env = nativeEnvironment();
const adb = path.join(env.ANDROID_HOME, 'platform-tools/adb');
const source = path.join(repositoryRoot, 'scripts/android-ui/Driver.java');

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { env, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(
      `${path.basename(command)} failed: ${result.stderr || result.stdout}`,
    );
  return result.stdout;
}

// Builds the helper once per version of its source.
function build(version) {
  const cache = path.join(repositoryRoot, 'node_modules/.cache/mireqo');
  const jar = path.join(cache, `android-ui-${version}.jar`);
  if (existsSync(jar)) return jar;
  mkdirSync(cache, { recursive: true });
  const work = mkdtempSync(path.join(cache, 'build-'));
  try {
    const sdk = path.join(env.ANDROID_HOME, 'platforms/android-36/android.jar');
    const classes = path.join(work, 'classes.jar');
    run('javac', ['--release', '11', '-cp', sdk, '-d', work, source]);
    run('jar', ['cf', classes, '-C', work, '.']);
    const d8 = path.join(env.ANDROID_HOME, 'build-tools/36.0.0/d8');
    const built = path.join(work, 'driver.jar');
    run(d8, ['--lib', sdk, '--min-api', '26', '--output', built, classes]);
    renameSync(built, jar);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  return jar;
}

// Talks to the adb server directly, which avoids starting an adb process per step.
async function connect(device) {
  const socket = net.connect(env.ANDROID_ADB_SERVER_PORT ?? 5037, '127.0.0.1');
  await new Promise((resolve, reject) =>
    socket.once('connect', resolve).once('error', reject),
  );
  for (const service of [
    `host:transport:${device}`,
    'localabstract:mireqo-ui',
  ]) {
    const length = service.length.toString(16).padStart(4, '0');
    socket.write(length + service);
    let status;
    while (!(status = socket.read(4))) {
      if (socket.readableEnded || socket.destroyed) return null;
      await new Promise((resolve) =>
        socket.once('readable', resolve).once('close', resolve),
      );
    }
    if (status.toString() !== 'OKAY') {
      socket.destroy();
      return null;
    }
  }
  const lines = createInterface({ input: socket })[Symbol.asyncIterator]();
  return {
    async send(request) {
      socket.write(JSON.stringify(request) + '\n');
      const { value, done } = await lines.next();
      if (done) throw new Error('The helper on the device stopped');
      return JSON.parse(value);
    },
    close: () => socket.destroy(),
  };
}

async function helper(device) {
  const version = createHash('sha256')
    .update(readFileSync(source))
    .digest('hex')
    .slice(0, 12);
  const running = await connect(device);
  if (running) {
    if ((await running.send({ op: 'ping' })).version === version)
      return running;
    await running.send({ op: 'stop' });
    running.close();
  }
  const remote = `/data/local/tmp/mireqo-ui-${version}.jar`;
  run(adb, ['-s', device, 'push', build(version), remote]);
  const log = '/data/local/tmp/mireqo-ui.log';
  const command = `CLASSPATH=/system/framework/uiautomator.jar:${remote} exec app_process / Driver ${version} >${log} 2>&1`;
  spawn(adb, ['-s', device, 'shell', `nohup sh -c '${command}' &`], {
    env,
    stdio: 'ignore',
    detached: true,
  }).unref();
  for (let attempt = 0; attempt < 300; attempt++) {
    await sleep(100);
    const started = await connect(device);
    if (started) return started;
  }
  throw new Error(
    `The helper did not start: ${run(adb, ['-s', device, 'shell', 'cat', log])}`,
  );
}

async function main(args) {
  let timeout = 10;
  if (args[0] === '--timeout') {
    timeout = Number(args[1]);
    if (!(timeout > 0)) throw new Error('Invalid --timeout');
    args = args.slice(2);
  }
  if (args.length === 0) throw new Error(usage);
  const steps = parseSteps(args);
  const device = chooseDevice(
    run(adb, ['devices'], { encoding: 'utf8' }),
    env.ANDROID_SERIAL,
  );
  // Screenshots need no helper, and to stop one it must not be started first.
  const connection = steps.every(({ op }) => op === 'shot' || op === 'stop')
    ? await connect(device)
    : await helper(device);
  try {
    for (const [index, step] of steps.entries())
      try {
        await perform(step, connection, device, timeout * 1000);
      } catch (error) {
        throw new Error(`Step ${index + 1} "${args[index]}": ${error.message}`);
      }
  } finally {
    connection?.close();
  }
}

async function perform(step, connection, device, timeout) {
  if (step.op === 'shot') {
    const png = run(adb, ['-s', device, 'exec-out', 'screencap', '-p'], {
      maxBuffer: 64 * 1024 * 1024,
    });
    // adb reports no failure of screencap and mixes its messages into the output.
    if (png.toString('latin1', 1, 4) !== 'PNG')
      throw new Error(
        `no image from the device: ${png.toString('utf8', 0, 200)}`,
      );
    writeFileSync(step.file, png);
    return;
  }
  // Only stop can come here without a helper, and then there is nothing to stop.
  if (!connection) return;
  // Short requests, so that a command that is interrupted does not hold up the next one.
  const end = Date.now() + timeout;
  let reply;
  do {
    const left = Math.max(1, end - Date.now());
    reply = await connection.send({ ...step, timeout: Math.min(left, 1000) });
  } while (reply.retry && Date.now() < end);
  if (reply.error) throw new Error(reply.error);
  if (step.op === 'ls') console.log(reply.nodes.map(formatNode).join('\n'));
}

if (import.meta.main)
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
