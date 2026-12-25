# iOS 27 launch decisions

- **D01: Stay on SDK 57.** The setting exists for SDK 57, so no major upgrade is needed. Approved by the owner on 2026-12-24, together with the new package.
- **D02: Use the Expo setting, not a native patch.** `ios/` is generated, so an edit there would be lost.
- **D03: Remove the setting on SDK 58.** Expo's guidance is to drop `enableSceneSupport` when upgrading to SDK 58 or later. `build.md` says so.
- **D04: No new automated test.** The failure only appears in a native launch, which `check` does not run. The device runs in [testing.md](testing.md) are the evidence.
