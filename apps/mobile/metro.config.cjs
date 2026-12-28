/* global __dirname */
const { getDefaultConfig } = require('expo/metro-config');
const { autolinking } = require('./package.json').expo;
const config = getDefaultConfig(__dirname);
// TypeBox 0.33's ESM Object export shadows Metro's generated Object.defineProperty
// shim. Its published CommonJS entry avoids that collision without changing the
// shared backend-compatible version or other packages' export resolution.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Loading Worklets starts a frame loop that never stops, 50 to 60 times a second
  // even while the phone is locked. Mireqo does not use it, but on Android
  // expo-router loads @expo/ui, which loads Worklets whenever it is installed.
  // package.json lists Worklets and Reanimated, and they stay listed because
  // removing them does not help: expo-router's react-native-drawer-layout requires
  // Reanimated, which requires Worklets, so pnpm installs both again.
  // Failing here makes @expo/ui's optional require take its "not installed" path,
  // and stops the build for any other import, on iOS too. An empty module would not
  // do: @expo/ui would take `{}` for the real package.
  // Remove this block, scripts/worklets.test.mjs and the `no-restricted-syntax` lint
  // rule when Mireqo adopts Reanimated or Worklets, or when Worklets no longer keeps
  // an idle loop running.
  if (/^react-native-worklets($|\/)/.test(moduleName)) {
    throw new Error(
      `${moduleName} is left out of Mireqo on purpose, but ${context.originModulePath} needs it. To use Reanimated or Worklets, remove the react-native-worklets block in apps/mobile/metro.config.cjs (see "Worklets" in architecture.md).`,
    );
  }
  // The native code of these packages is not built into the app (see "Unused native
  // modules" in architecture.md), so their JavaScript would fail when it runs.
  const unlinked = autolinking[platform]?.exclude.find(
    (name) => moduleName === name || moduleName.startsWith(`${name}/`),
  );
  if (unlinked) {
    throw new Error(
      `The native code of ${unlinked} is left out of Mireqo's ${platform} app, but ${context.originModulePath} needs it. To use it, remove it from expo.autolinking.${platform}.exclude in apps/mobile/package.json and build the native app again (see "Unused native modules" in architecture.md).`,
    );
  }
  if (
    moduleName === '@sinclair/typebox' ||
    moduleName.startsWith('@sinclair/typebox/')
  ) {
    return context.resolveRequest(
      {
        ...context,
        isESMImport: false,
        unstable_conditionNames: context.unstable_conditionNames.filter(
          (name) => name !== 'import',
        ),
      },
      moduleName,
      platform,
    );
  }
  return context.resolveRequest(context, moduleName, platform);
};
module.exports = config;
