// Expo build cache provider: `pnpm ios` and `pnpm android` reuse a development
// build made by any worktree on this machine when the native inputs are the same.
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Most recent builds kept for each platform.
const KEEP = 2;
const MARKER = '.mireqo-fingerprint';
// Written by CocoaPods, Xcode and Gradle rather than by project generation.
const BUILD_OUTPUT = new Set([
  MARKER,
  '.DS_Store',
  '.cxx',
  '.gradle',
  '.kotlin',
  'Pods',
  'build',
  'xcuserdata',
]);

const defaultDirectory = () =>
  process.platform === 'darwin'
    ? path.join(os.homedir(), 'Library/Caches/mireqo-native-builds')
    : path.join(os.homedir(), '.cache/mireqo-native-builds');

// A Release build contains the JavaScript, which the fingerprint leaves out, and
// a custom scheme can build anything, so only plain Debug builds are shared.
function isShareable(platform, runOptions) {
  if (runOptions.buildCache === false || runOptions.scheme) return false;
  const variant =
    platform === 'ios' ? runOptions.configuration : runOptions.variant;
  return !variant || variant.toLowerCase() === 'debug';
}

// Expo compiles only for the architecture of the chosen Android device. Which
// device that is stays unknown here, so all connected ones must agree.
function androidArchitecture() {
  const adb = path.join(process.env.ANDROID_HOME ?? '', 'platform-tools/adb');
  const run = (...args) => execFileSync(adb, args, { encoding: 'utf8' }).trim();
  const architectures = new Set(
    run('devices')
      .split('\n')
      .filter((line) => line.endsWith('\tdevice'))
      .map((line) =>
        run('-s', line.split('\t')[0], 'shell', 'getprop ro.product.cpu.abi'),
      ),
  );
  return architectures.size === 1 ? [...architectures][0] : null;
}

function target(platform, runOptions) {
  if (platform === 'ios')
    return execFileSync('xcodebuild', ['-version'], { encoding: 'utf8' });
  return runOptions.allArch ? 'all architectures' : androidArchitecture();
}

// Expo's fingerprint leaves out Android's one-color icon layer and the icon of
// notifications.
function androidIcons(projectRoot, platform) {
  if (platform !== 'android') return [];
  const config = fs.readFileSync(path.join(projectRoot, 'app.json'), 'utf8');
  const { android, plugins = [] } = JSON.parse(config).expo;
  const notifications = plugins.find(([name]) => name === 'expo-notifications');
  return [android?.adaptiveIcon?.monochromeImage, notifications?.[1]?.icon]
    .filter(Boolean)
    .map((filePath) => ({ type: 'file', filePath, reasons: ['mireqo-icon'] }));
}

async function calculateFingerprintHash({ projectRoot, platform, runOptions }) {
  if (!isShareable(platform, runOptions)) return null;
  let built;
  try {
    built = target(platform, runOptions);
  } catch (error) {
    // Without a known target, compile as usual and share nothing.
    console.warn(`› Native build reuse is off: ${error.message}`);
  }
  if (!built) return null;
  const expo = require.resolve('expo/package.json', { paths: [projectRoot] });
  const { createFingerprintAsync } = require(
    require.resolve('@expo/fingerprint', { paths: [expo] }),
  );
  const { hash } = await createFingerprintAsync(projectRoot, {
    platforms: [platform],
    extraSources: [
      {
        type: 'contents',
        id: 'mireqo-target',
        contents: built,
        reasons: ['mireqo-target'],
      },
      {
        // Expo's fingerprint leaves out config plugin packages, and pnpm's
        // layout hides the content of the native ones from it.
        type: 'contents',
        id: 'mireqo-packages',
        contents: fs.readFileSync(
          path.join(projectRoot, '../../node_modules/.pnpm/lock.yaml'),
          'utf8',
        ),
        reasons: ['mireqo-packages'],
      },
      ...androidIcons(projectRoot, platform),
    ],
  });
  return hash;
}

const entries = (directory, platform) =>
  fs
    .readdirSync(directory)
    .filter((name) => name.startsWith(`${platform}-`))
    .map((name) => path.join(directory, name))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);

// The generated native project, so that later changes to it are noticed.
function projectState(directory) {
  const hash = createHash('sha256');
  const visit = (current) => {
    for (const entry of fs
      .readdirSync(current, { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (BUILD_OUTPUT.has(entry.name)) continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile())
        hash
          .update(`${path.relative(directory, full)}\0`)
          .update(createHash('sha256').update(fs.readFileSync(full)).digest());
    }
  };
  visit(directory);
  return hash.digest('hex');
}

const markerFor = (projectRoot, platform, fingerprintHash) =>
  `${fingerprintHash} ${projectState(path.join(projectRoot, platform))}`;

const markerPath = (projectRoot, platform) =>
  path.join(projectRoot, platform, MARKER);

async function resolveBuildCache(
  { projectRoot, platform, fingerprintHash },
  { directory = defaultDirectory() } = {},
) {
  // scripts/native.mjs sets this when Expo is generating the native project in
  // this same command, so the project matches the current configuration.
  if (process.env.MIREQO_NATIVE_GENERATED === platform)
    fs.writeFileSync(
      markerPath(projectRoot, platform),
      markerFor(projectRoot, platform, fingerprintHash),
    );
  const entry = path.join(directory, `${platform}-${fingerprintHash}`);
  const build = fs.existsSync(entry)
    ? fs.readdirSync(entry).find((name) => /\.(app|apk)$/.test(name))
    : undefined;
  if (!build) return null;
  const now = new Date();
  fs.utimesSync(entry, now, now);
  console.log(
    `› Reusing a development build with the same native inputs (--no-build-cache compiles)`,
  );
  return path.join(entry, build);
}

function shareBuild(
  { projectRoot, platform, fingerprintHash, buildPath },
  directory,
) {
  // Share only the build of a native project that was generated for this
  // fingerprint and is unchanged since. Expo does not regenerate an older one.
  const marker = markerPath(projectRoot, platform);
  if (
    !fs.existsSync(marker) ||
    fs.readFileSync(marker, 'utf8') !==
      markerFor(projectRoot, platform, fingerprintHash)
  )
    return null;
  fs.mkdirSync(directory, { recursive: true });
  // Copy aside, then rename, so another worktree never sees a partial build.
  const partial = fs.mkdtempSync(path.join(directory, 'partial-'));
  const entry = path.join(directory, `${platform}-${fingerprintHash}`);
  try {
    fs.cpSync(buildPath, path.join(partial, path.basename(buildPath)), {
      recursive: true,
      verbatimSymlinks: true,
      mode: fs.constants.COPYFILE_FICLONE,
    });
    fs.rmSync(entry, { recursive: true, force: true });
    fs.renameSync(partial, entry);
  } finally {
    fs.rmSync(partial, { recursive: true, force: true });
  }
  for (const old of entries(directory, platform).slice(KEEP))
    fs.rmSync(old, { recursive: true, force: true });
  return path.join(entry, path.basename(buildPath));
}

async function uploadBuildCache(
  build,
  { directory = defaultDirectory() } = {},
) {
  try {
    return shareBuild(build, directory);
  } catch (error) {
    // The app already runs; an error here would end Expo and Metro with it.
    console.warn(`› This build was not kept for reuse: ${error.message}`);
    return null;
  }
}

module.exports = {
  calculateFingerprintHash,
  resolveBuildCache,
  uploadBuildCache,
};
