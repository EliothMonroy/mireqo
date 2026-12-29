import assert from 'node:assert/strict';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import provider from '../apps/mobile/build-cache.cjs';

function setup(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'mireqo-build-cache-'));
  const directory = path.join(root, 'cache');
  t.after(() => {
    delete process.env.MIREQO_NATIVE_GENERATED;
    rmSync(root, { recursive: true, force: true });
  });
  const worktree = (name) => {
    const projectRoot = path.join(root, name);
    const native = path.join(projectRoot, 'ios');
    mkdirSync(native, { recursive: true });
    writeFileSync(path.join(native, 'Podfile'), 'generated');
    const buildPath = path.join(projectRoot, 'Mireqo.app');
    mkdirSync(buildPath);
    writeFileSync(path.join(buildPath, 'Mireqo'), name);
    chmodSync(path.join(buildPath, 'Mireqo'), 0o755);
    symlinkSync('Mireqo', path.join(buildPath, 'link'));
    const call = (fingerprintHash) => ({
      projectRoot,
      platform: 'ios',
      fingerprintHash,
      buildPath,
    });
    return {
      native,
      // `generated`: Expo creates the native project in this same command.
      resolve: (hash, generated = false) => {
        process.env.MIREQO_NATIVE_GENERATED = generated ? 'ios' : '';
        return provider.resolveBuildCache(call(hash), { directory });
      },
      upload: (hash) => provider.uploadBuildCache(call(hash), { directory }),
    };
  };
  return { directory, worktree };
}

test('a build is reused by another worktree with the same native inputs only', async (t) => {
  const { worktree } = setup(t);
  const first = worktree('first');
  assert.equal(await first.resolve('a', true), null);
  await first.upload('a');
  const second = worktree('second');
  const build = await second.resolve('a', true);
  assert.equal(readFileSync(path.join(build, 'Mireqo'), 'utf8'), 'first');
  assert.equal(statSync(path.join(build, 'Mireqo')).mode & 0o777, 0o755);
  assert.equal(readlinkSync(path.join(build, 'link')), 'Mireqo');
  assert.equal(await second.resolve('b', true), null);
});

test('a build of a native project older than the configuration is not shared', async (t) => {
  const { directory, worktree } = setup(t);
  const tree = worktree('tree');
  await tree.resolve('a');
  assert.equal(await tree.upload('a'), null, 'origin of the project unknown');
  await tree.resolve('a', true);
  await tree.resolve('b');
  assert.equal(await tree.upload('b'), null, 'configuration changed since');
  assert.equal(existsSync(directory), false);
});

test('a native project edited after generation is not shared, build output aside', async (t) => {
  const { directory, worktree } = setup(t);
  const tree = worktree('tree');
  await tree.resolve('a', true);
  mkdirSync(path.join(tree.native, 'Pods'));
  writeFileSync(path.join(tree.native, 'Pods/output'), 'x');
  writeFileSync(path.join(tree.native, 'Podfile'), 'edited');
  assert.equal(await tree.upload('a'), null);
  writeFileSync(path.join(tree.native, 'Podfile'), 'generated');
  assert.ok(await tree.upload('a'));
  writeFileSync(path.join(directory, 'ios-a/.DS_Store'), '');
  assert.match(await tree.resolve('a'), /Mireqo\.app$/);
});

test('only the two latest used builds are kept', async (t) => {
  const { directory, worktree } = setup(t);
  const tree = worktree('tree');
  for (const [age, hash] of ['a', 'b', 'c'].entries()) {
    await tree.resolve(hash, true);
    if (hash === 'c') await tree.resolve('a');
    await tree.upload(hash);
    const time = new Date(Date.now() - (10 - age) * 60_000);
    if (hash !== 'c')
      utimesSync(path.join(directory, `ios-${hash}`), time, time);
  }
  assert.deepEqual(readdirSync(directory).sort(), ['ios-a', 'ios-c']);
});

test('a build that cannot be kept does not stop the command', async (t) => {
  const { directory, worktree } = setup(t);
  const warn = t.mock.method(console, 'warn', () => {});
  const tree = worktree('tree');
  await tree.resolve('a', true);
  writeFileSync(directory, 'not a directory');
  assert.equal(await tree.upload('a'), null);
  assert.match(warn.mock.calls[0].arguments[0], /not kept for reuse/);
});

test('an unreadable device compiles as usual instead of stopping the command', async (t) => {
  const previous = process.env.ANDROID_HOME;
  t.after(() => {
    if (previous === undefined) delete process.env.ANDROID_HOME;
    else process.env.ANDROID_HOME = previous;
  });
  t.mock.method(console, 'warn', () => {});
  process.env.ANDROID_HOME = '/nonexistent';
  assert.equal(
    await provider.calculateFingerprintHash({
      projectRoot: '/nonexistent',
      platform: 'android',
      runOptions: {},
    }),
    null,
  );
});

test('Release, custom scheme and --no-build-cache builds are never shared', async () => {
  const hash = (platform, runOptions) =>
    provider.calculateFingerprintHash({
      projectRoot: '/nonexistent',
      platform,
      runOptions,
    });
  assert.equal(await hash('ios', { configuration: 'Release' }), null);
  assert.equal(await hash('ios', { scheme: 'Other' }), null);
  assert.equal(await hash('ios', { buildCache: false }), null);
  assert.equal(await hash('android', { variant: 'release' }), null);
});

const mobile = fileURLToPath(new URL('../apps/mobile/', import.meta.url));
const { expo } = JSON.parse(readFileSync(path.join(mobile, 'app.json')));
const notifications = expo.plugins.find(
  ([name]) => name === 'expo-notifications',
);
const splash = expo.plugins.find(([name]) => name === 'expo-splash-screen');
const splashImages = [splash?.[1]?.image, splash?.[1]?.dark?.image];
const { light, dark } = expo.ios.icon;
const { foregroundImage, monochromeImage } = expo.android.adaptiveIcon;
for (const [platform, files, skip] of [
  [
    'ios',
    [light, dark, ...splashImages],
    process.platform !== 'darwin' && 'the fingerprint for iOS needs Xcode',
  ],
  [
    'android',
    [
      expo.icon,
      foregroundImage,
      monochromeImage,
      notifications[1].icon,
      ...splashImages,
    ],
    false,
  ],
])
  test(
    `a change to any ${platform} icon or launch image changes the fingerprint`,
    { skip },
    async (t) => {
      const root = mkdtempSync(path.join(tmpdir(), 'mireqo-icons-'));
      t.after(() => rmSync(root, { recursive: true, force: true }));
      const projectRoot = path.join(root, 'apps/mobile');
      mkdirSync(projectRoot, { recursive: true });
      mkdirSync(path.join(root, 'node_modules/.pnpm'), { recursive: true });
      writeFileSync(
        path.join(root, 'node_modules/.pnpm/lock.yaml'),
        'packages',
      );
      symlinkSync(
        path.join(mobile, 'node_modules'),
        path.join(projectRoot, 'node_modules'),
      );
      writeFileSync(path.join(projectRoot, 'package.json'), '{}');
      // Only what names the icons: the other config plugins do not matter here.
      const { name, slug, icon, ios, android } = expo;
      writeFileSync(
        path.join(projectRoot, 'app.json'),
        JSON.stringify({
          expo: {
            name,
            slug,
            icon,
            ios,
            android,
            plugins: [notifications, splash],
          },
        }),
      );
      for (const file of files) {
        assert.ok(existsSync(path.join(mobile, file)), `${file} is missing`);
        mkdirSync(path.dirname(path.join(projectRoot, file)), {
          recursive: true,
        });
        writeFileSync(path.join(projectRoot, file), 'icon');
      }
      // A target that cannot be read gives no fingerprint and only a warning.
      const warn = t.mock.method(console, 'warn', () => {});
      const hash = () =>
        provider.calculateFingerprintHash({
          projectRoot,
          platform,
          // So that no connected device is asked.
          runOptions: { allArch: true },
        });
      let before = await hash();
      assert.equal(warn.mock.callCount(), 0);
      for (const file of files) {
        writeFileSync(path.join(projectRoot, file), 'changed');
        const after = await hash();
        assert.notEqual(after, before, `${platform} ignores ${file}`);
        before = after;
      }
    },
  );
