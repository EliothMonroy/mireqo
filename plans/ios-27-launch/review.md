# iOS 27 launch review

## Verdict: Successful

Reviewed the change on base `19c0bbe` against [plan.md](plan.md), [decisions.md](decisions.md) and [testing.md](testing.md).

- The fix is one documented Expo setting plus patch updates within SDK 57. No app source, backend or contract change.
- The build that used to stop at launch now starts on iOS 27.3. Native modules, saved data and links work on both platforms.
- An independent host check found no defects.

### Follow-ups outside this change

- Expo Router can log a development-only warning on an Android cold start (see testing.md). Check it again when Expo fixes it upstream.
- Remove `ios.enableSceneSupport` when upgrading to Expo SDK 58 or later.
