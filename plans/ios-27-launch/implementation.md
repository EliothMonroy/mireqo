# iOS 27 launch implementation

- `apps/mobile/package.json` and `pnpm-lock.yaml`: Expo packages updated within SDK 57 (`expo` 57.0.20 → 57.0.34, `expo-router` 57.0.19 → 57.0.32, and the matching patch releases of the others). `expo-build-properties` 57.0.24 is new. React Native stays at 0.86.3.
- `apps/mobile/app.json`: the `expo-build-properties` plugin sets `ios.enableSceneSupport`. The generated project then has a scene manifest whose delegate is `EXExpoAppSceneDelegate`, and an `AppDelegate` that leaves starting React Native to the scene.
- `build.md`: the known problem is replaced by the setting, when to regenerate `ios/`, and when to remove the setting. The documented `pod install` command failed from the repository root because `node` could not find `expo` there; it now runs from `apps/mobile`.
- No app source, backend or contract change.
