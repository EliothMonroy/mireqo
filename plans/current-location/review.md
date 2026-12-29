# Current location review

2026-12-29. **Successful.** `Use My Location` finds the supported area a person is in, on every screen where an area is chosen. Outside every area it names the closest one and changes nothing until the person accepts it.

Reviewed: all changes against `origin/main` at `554fa0a`, new files included. State `b20ed5db5e3a57374745b7db5920d9f37f0e4348`, the one in [testing.md](testing.md).

## Assessment

- **The privacy text is true.** The place goes from `data/device-location` to `findArea` and nowhere else. Only the ID of the area is stored and sent. No code of Mireqo logs the place, and the Android code of `expo-location` that runs here does not either. To find the place, the phone may use the location services of Apple or Google, as for any app; About speaks only of Mireqo's server.
- **It never looks by itself.** The permission question and the lookup are in one function, which only the button calls.
- **Permissions are the smallest possible.** `app.json` turns off the texts for "always" and for motion, and the package's own Android manifest asks only for approximate and precise location. This agrees with the builds in [devices.md](devices.md).
- **An approximate location on Android is accepted by the code.** The package counts it as allowed and asks Android for the accuracy that was granted. It was read in version 57.0.24 and not seen to work.
- **Late answers are harmless.** One counter covers a choice by hand, closing, leaving and a new search.
- **The boundaries can be made again.** The reviewer ran the script with another target; its result is identical to the file in the app.
- **Simple and in scope.** One dependency, one pure module, one adapter, one hook and one component. Backend, contracts, database and worker are not touched.
- **Documents agree with the code.** The specs already ask for this feature. The website says that no account or precise location permission is needed, which is still true. INEGI is credited in About, with the note that Mireqo simplified the data.

## Findings

None prevents success. Optional:

1. With location turned off, an iPhone probably shows the message for "denied" with `Open Settings`, not the one in the plan. It still leads to a place where the person can fix it, and the list works.
2. `Open Settings` opened the main page of Settings on the iPhone simulator. The reminder settings use the same call. Worth a look on a real iPhone.
3. VoiceOver is not told that the search has started; it hears the result.
4. An event link opened during a lookup in onboarding can be covered by the next step. Back returns to it.

## Accepted gaps

An approximate location on Android is the most important one. If it fails, the person sees a message after at most 10 seconds and can use the list, so nothing is blocked. The others are in [testing.md](testing.md) and are named in the PR.

## Checks by the reviewer

The state is the one that the full check passed on. The five test files of this feature pass again (44 of 44), and so does the test of the boundary file. The full check was not repeated, because only Markdown changed after it passed.

## Delivery

- Commit: `2db756d`, pushed to `feat/current-location`.
- PR: https://github.com/EliothMonroy/mireqo/pull/67, open and not merged.
- Cleanup: open. The branch and the worktree stay while the PR is open.
