import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import config from '../apps/mobile/metro.config.cjs';

const { autolinking } = createRequire(import.meta.url)(
  '../apps/mobile/package.json',
).expo;
const resolve = (moduleName, platform) =>
  config.resolver.resolveRequest(
    {
      originModulePath: '/app/Importer.tsx',
      resolveRequest: (_context, name) => name,
    },
    moduleName,
    platform,
  );

for (const platform of ['ios', 'android'])
  test(`the ${platform} bundle cannot import a module without its native code`, () => {
    const { exclude } = autolinking[platform];
    assert.ok(exclude.length > 0);
    for (const name of exclude)
      for (const request of [name, `${name}/some/file`])
        assert.throws(
          () => resolve(request, platform),
          /\/app\/Importer\.tsx needs it.*apps\/mobile\//,
        );
  });

test('Android keeps Expo UI, which expo-router loads there', () => {
  assert.equal(
    resolve('@expo/ui/jetpack-compose', 'android'),
    '@expo/ui/jetpack-compose',
  );
  assert.throws(
    () => resolve('@expo/ui/swift-ui', 'ios'),
    /expo\.autolinking\.ios\.exclude in apps\/mobile\/package\.json/,
  );
});

test('a package with a similar name is not refused', () => {
  assert.equal(resolve('@expo/ui-extra', 'ios'), '@expo/ui-extra');
});
