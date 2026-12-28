# Testing

Part 1 (no device): **passed**. Part 2 (Android, airplane mode): prepared, not run. Independent tester, 2026-12-27, on uncommitted changes over `abcf721`. No product code was changed.

State received: `10645af13a1fe5c98466543ad72765cdc1d3c1e3` (matches). State tested: `68c86a3a5b9747c43e86d4b648418a2550255c17` (8 tests added to `src/test/reconnect.test.tsx`).

## Findings

No defect that blocks. Low:

1. **Sections requested twice** when the browsing context and sections both failed. It is not limited to a pull: returning to the app while offline renews the context too, so closing Control Center on iOS can cause it. 7 requests instead of 4 with 3 sections. Both orders of the answers end correctly. If the sections come first, they show one round trip earlier and then carry "Updating this section" until they are replaced, as after any refresh. Not harmful. Letting sections wait for the context would remove the extra requests, but delays the content by one round trip and leaves the sections failed if the renewal fails. Recommendation: leave it.
2. **"Retry refresh" can end without a renewal** in one rare path: a list with a failed pull stays open, the area is changed on another tab and then back, still offline. The offline notice stays, and the list renews after the reconnect.
3. **Optional simplification.** Without the cache subscription in `useDiscoveryRefresh` all 25 tests still pass, because both screens also render when the session's context changes. Reading the cache through the subscription is the safe form, so this is not a request.

The PR text said that an unreadable answer is not repeated. That holds for data in an unexpected form; an answer that is not JSON counts as unreachable and is repeated, which helps after a Wi-Fi sign-in. 401 and 403 are repeated too, once for each reconnect. Text corrected.

## Behaviour with the real screens

`reconnect.test.tsx` and a scratch file of 27 cases (native modules and `fetch` replaced).

| Case                                                   | Result                                           |
| ------------------------------------------------------ | ------------------------------------------------ |
| Same "online" event 6 times, server down               | 3 failed sections, 3 requests, none later        |
| 10 real reconnects, server answers 500                 | 30 requests, Retry stays; no loop                |
| Only one section failed                                | 1 request                                        |
| 400, 404                                               | 0 requests                                       |
| 401, 403, 408, 429, 500, 502, 503                      | 1 request                                        |
| Pull running at the reconnect                          | Joined, not sent again                           |
| That pull fails after the reconnect                    | "Retry refresh" stays and works                  |
| Every Retry pressed at the same moment                 | No extra request, also "Retry refresh" on a list |
| Another area, date or filter meanwhile                 | Only the new choice is requested and shown       |
| Search, a list and Event Details open at once          | 9 requests, all different; no error left         |
| Failed next page and a return to the app while offline | List renewed in one request, 12 rows kept        |
| Covered app (iOS `inactive`) while the network returns | 0 requests, then loaded when active              |
| Saved event with failed details                        | Last-known details stay, then renew; still saved |
| "Online" before the connection works                   | That attempt fails, Retry stays, as before       |
| Open filter sheet                                      | Stays open                                       |

## The change in `discovery-results.ts`

Right, needed and in scope. With the old file, 3 tests fail: rows are renewed while "Showing previously loaded events ... Retry refresh" stays. The same stale message was reproduced on `abcf721` by returning to the app after a failed pull. A later failure shows the message again, and a list that fails itself keeps its own "Try again".

## Native signal (source of `expo-network`, not observed)

| Situation                              | Android                                                                                                   | iOS                                                                                                       |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| "Online" means                         | Active network validated by Android, 250 ms after the last change                                         | A usable network path                                                                                     |
| Wi-Fi to mobile                        | If mobile is already validated, no offline moment, so no repeat. Otherwise briefly offline, then a repeat | No repeat while the path stays usable                                                                     |
| Sign-in page or Wi-Fi without internet | Offline until validated, then a repeat                                                                    | Can count as online: the attempt fails, Retry stays, and nothing follows when the internet starts to work |
| Event before the network is usable     | Unlikely                                                                                                  | Possible: one failed attempt, then Retry as before                                                        |

## Screen reader

Pressing Retry on a section replaces the notice with the same placeholders, so the button and its focus are lost today too. The difference is only that no tap precedes it. The notice is a polite live region in both cases. Read from the code; no screen reader was used.

## With PR #40 (scratch copy, not committed)

`3855073` plus this change: no conflict, `architecture.md` included. All 25 reconnect tests and the mobile data, screen and route tests pass. Cross cases with #40's clock sped up 100 times:

- A repeat that hangs is sent once more at 8 s and then loads: 2 requests for each section.
- Nothing answers: error with Retry at 30 s, 2 requests for each section, no loop; the next reconnect repeats once.
- 30 connection changes during the hang: still 2 requests for each section.
- Another date cancels the hanging repeats and sends nothing later.
- A pull that hangs past 30 s: the message shows, and the next reconnect clears it.
- Limit: when the first request was lost and #40's second one fell in the offline time, the reconnect cannot help. Retry shows at 30 s. Without #40 it would load without end.

## Numbers

Repeated with the implementer's scripts, n = 3, load 11 to 19; "before" was watched for 1.5 s (the implementer: 5 s). The scripts use the real screens and API code, and both variants do equal work.

- Without the change: nothing came by itself and 0 requests in every flow.
- Median time until complete, now and as in the PR text (s): launch 0.54 and 0.55, new date 0.23 and 0.23, Search 0.22 and 0.22, Event Details 0.21 and 0.22 at 100 ms. See all was slower here: 0.29, worst 0.40, against 0.25; one noisy run. At 400 ms with 400 kbps: 2.30, 0.92, 0.90, 0.84 and See all 0.92, all within 0.02 of the PR text.
- The 400 ms rows without a bandwidth limit were compared with the raw results only, and match them.
- Request counts, 7, 3, 1, 1, 1, and all six conditions (0, 15, 3, 1, 4, 7 requests) are the same.
- "Not faster than pressing every Retry" holds: the difference was at most 0.06 s.

## Faults

Eight deliberate faults in the scratch copy: seven were caught (error code, next page, background, setting removed, message never ending, never shown, wrong time of renewal). The eighth is finding 3.

## Risk

Low. The untested part is the real network signal on both platforms; if it never came, the app would behave as before.

## Checks

`mise exec -- pnpm run check` through the heavy lock, on the state above: passed, 435 mobile tests in 58 suites. An earlier run stopped at the format check because of this file, before any test ran.

## Device session

Steps and script are in the coordinator's scratch folder (`test-retry/device/DEVICE.md`, `r.mjs`), for `com.mireqo.app.perf` only. The script is not yet tried on a device. It uses the emulator's own network, because `adb reverse` keeps working in airplane mode. iOS stays unverified by it.
