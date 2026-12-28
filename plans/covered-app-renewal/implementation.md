# Covered app renewal implementation

Uncommitted on `t3/no-renewal-when-the-app-was-only-covered`, base `953ff46`.

## Changes

| File                                                 | Change                                                                                                                                                                        |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/mobile/src/data/discovery-session.tsx`         | On `active`, renews only if the app was in the background since the last `active`, or if a query of a mounted screen failed or is still under way                             |
| `apps/mobile/src/data/discovery-session.test.tsx`    | The foreground test sends `background` first; its name says so                                                                                                                |
| `apps/mobile/src/test/interests-navigation.test.tsx` | Sends `background` first                                                                                                                                                      |
| `apps/mobile/src/test/reconnect.test.tsx`            | Six new cases: covered three times, started in the background, three ways back from the background (each followed by a cover), and requests that hang during a network change |
| `architecture.md`                                    | Both statements about returning to the app                                                                                                                                    |

`AppProviders`, the midnight timer and everything on Android are unchanged. Android reports only `active` and `background`, so every return there still renews.

## Requests, before and after

Counted at `fetch`, in jest, with the real providers and routes. "Before" is unchanged `953ff46`. The temporary test used the harness of `reconnect.test.tsx` and was deleted.

| Open screens              | Covered once | Covered 5 times | Covered, content 2 minutes old | Return from the background |
| ------------------------- | ------------ | --------------- | ------------------------------ | -------------------------- |
| Discover                  | 6 → 0        | 30 → 0          | 6 → 0                          | 6 → 6                      |
| One full list             | 7 → 0        | 35 → 0          | 7 → 0                          | 7 → 7                      |
| One full list, two pages  | 7 → 0        | 35 → 0          | 7 → 0                          | 7 → 7                      |
| A list and a search       | 8 → 0        | 40 → 0          | 8 → 0                          | 8 → 8                      |
| Event Details over a list | 7 → 0        | 35 → 0          | 8 → 1                          | 7 → 7                      |

- The return was counted as `inactive, background, active`, as `inactive, background, inactive, active` and as Android's `background, active`: the same numbers each time.
- The 1 that is left is Event Details, which `focusManager` loads again after a minute. The plan leaves that alone.
- "Updating" notices on Discover while uncovering: 5 → 0. With another screen in front the count varied between 0 and 1 from run to run, so it is no measurement there; after the change it was always 0 when covered.
- Database trips were not measured. The 26 in the plan is the coordinator's number.

## Why the midnight tests failed

Not a fault of the app. The foreground test queues an answer with `mockResolvedValueOnce(context('coacalco', 'foreground'))`. When it sent only `active`, nothing asked for it. `jest.clearAllMocks` and `restoreAllMocks` do not empty that queue, so the next test, "selected-area midnight", got it as its first answer. That one failed too and left its own queued answer to "a phone clock ahead of the API".

Shown three ways, with only `active` sent: the midnight tests alone pass; all together, three tests fail; with `mockReset` before each test, only the foreground test fails. With `background` sent first the answer is used, so no reset was added. The weakness remains: a failing test in this file can still make the next ones fail.

## Checks

- Before the change, four of the new cases failed as intended. The case with hanging requests passed, because it protects behavior that existed.
- Six deliberate faults, each caught by at least one test: no exception for unsettled requests, only failed, only under way, comparing with the previous state only, the flag starting as false (its test was added for this), and the flag never reset.
- `CI=true mise exec -- pnpm run check` on the final state: exit 0; mobile 625 tests, tooling 49, backend 15, contracts 12, website 10. State without Markdown, the same before and after the run: `665238e51f7700d6f50cd3b31bf86e8f19440ccc`.
- No integration tests: nothing in the backend changed.

## Limits

- While anything on a mounted screen has failed, each uncovering still renews, also when asking again cannot help (such as an event that no longer exists). This is as before.
- Prices and times are no longer renewed by closing Control Center. Pull to refresh, midnight and a return from the background still renew them.
- Not verified on an iPhone or simulator: which states iOS really sends for Control Center, Notification Center and permission dialogs. The native source of React Native 0.86.3 sends `inactive` when the app resigns active.
