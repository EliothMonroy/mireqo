import assert from 'node:assert/strict';
import test from 'node:test';
import { ESLint } from 'eslint';
import config from '../apps/mobile/metro.config.cjs';

// What Metro does when nothing stops it: finds the installed package.
const resolve = (moduleName, platform) =>
  config.resolver.resolveRequest(
    {
      originModulePath: '/app/Importer.tsx',
      unstable_conditionNames: ['require', 'import'],
      resolveRequest: (_context, name) => ({
        type: 'sourceFile',
        filePath: `/node_modules/${name}/index.js`,
      }),
    },
    moduleName,
    platform,
  );

for (const platform of ['ios', 'android', 'web'])
  test(`Metro does not find Worklets on ${platform} and says why`, () => {
    for (const name of [
      'react-native-worklets',
      'react-native-worklets/package.json',
    ])
      // An empty module instead of an error would pass for the real package.
      assert.throws(
        () => resolve(name, platform),
        /\/app\/Importer\.tsx needs it.*apps\/mobile\/metro\.config\.cjs/,
      );
    for (const name of [
      '@expo/ui/jetpack-compose',
      'react-native-worklets-core',
      '@sinclair/typebox',
    ])
      assert.equal(
        resolve(name, platform).filePath,
        `/node_modules/${name}/index.js`,
      );
  });

test('optional requires stay optional, so Expo UI works without Worklets', () => {
  assert.equal(config.transformer.allowOptionalDependencies, true);
});

const linter = new ESLint({
  cwd: new URL('../apps/mobile/', import.meta.url).pathname,
});
async function violations(code) {
  const [result] = await linter.lintText(code, {
    filePath: 'src/ui/example.ts',
  });
  return result.messages.filter((m) => m.ruleId === 'no-restricted-syntax');
}

for (const code of [
  "import Animated from 'react-native-reanimated';",
  "try { require('react-native-worklets'); } catch {}",
  "import { withAnimation } from '@expo/ui/swift-ui';",
  "export const onScroll = () => { 'worklet'; };",
])
  test(`lint reports: ${code}`, async () => {
    const [violation, ...others] = await violations(code);
    assert.deepEqual(others, []);
    assert.match(violation.message, /"Worklets" in architecture\.md/);
  });

test('lint permits the animation and navigation tools the app uses', async () => {
  assert.deepEqual(
    await violations(
      "import { Animated, Modal } from 'react-native'; import { Stack } from 'expo-router'; export const word = 'worklet'; export { Animated, Modal, Stack };",
    ),
    [],
  );
});
