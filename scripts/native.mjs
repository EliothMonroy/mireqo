import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { doctor, nativeEnvironment, mobileRoot } from './doctor.mjs';

const platform = process.argv[2];
if (!['android', 'ios'].includes(platform))
  throw new Error('Expected android or ios');
if (!doctor(platform)) process.exit(1);
// Bundler keeps CocoaPods local. No automatic global gem installation fallback.
const command = platform === 'ios' ? 'bundle' : 'pnpm';
const args =
  platform === 'ios'
    ? ['exec', 'pnpm', 'exec', 'expo', 'run:ios']
    : ['exec', 'expo', 'run:android'];
// Expo generates a missing native project from the current configuration, which
// lets apps/mobile/build-cache.cjs share the resulting build with other worktrees.
const generated = existsSync(path.join(mobileRoot, platform)) ? '' : platform;
const result = spawnSync(command, [...args, ...process.argv.slice(3)], {
  stdio: 'inherit',
  cwd: mobileRoot,
  env: { ...nativeEnvironment(), MIREQO_NATIVE_GENERATED: generated },
});
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
