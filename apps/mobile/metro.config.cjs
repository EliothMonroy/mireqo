/* global __dirname */
const { getDefaultConfig } = require('expo/metro-config');
const { autolinking } = require('./package.json').expo;
const config = getDefaultConfig(__dirname);
// TypeBox 0.33's ESM Object export shadows Metro's generated Object.defineProperty
// shim. Its published CommonJS entry avoids that collision without changing the
// shared backend-compatible version or other packages' export resolution.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Worklets starts an endless frame loop as soon as it loads (see "Worklets" in
  // architecture.md, also for when to remove this block).
  // Failing here makes @expo/ui's optional require take its "not installed" path,
  // and stops the build for any other import, on iOS too. An empty module would not
  // do: @expo/ui would take `{}` for the real package.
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
      { ...context, isESMImport: false },
      moduleName,
      platform,
    );
  }
  return context.resolveRequest(context, moduleName, platform);
};
module.exports = config;
