# Search and filters testing

## Part 1 (B02), 2026-12-24

**Verdict: FAIL**, one low-severity defect (T01). Everything else passed.

### Tested state

Base `1bd21a825c26ec59fcd9a0f0439e9ac78f991c27`, uncommitted, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-feeb46ac-59688f5e35af59be`. SHA-256 over `git diff --binary HEAD` plus the checksums of untracked files, excluding this file and `tasks.md`:

- With the tester's tests: `1bf771596eadcb0fc4c4cf26f90f8bb419b99204d2d27afd79a92fd180c2c392`
- Without `search-boundaries-integration.ts` and all of `integration.test.ts`: `dcab5ad452dfd2f384227e25e5b922c31ca1b854c333ce47f69700d8b0588b18`

### Defect

**T01 (low, AC03):** a NUL byte in `areaId` returns 503 while the database is healthy, instead of 400.

```sh
curl -i 'http://127.0.0.1:3000/v1/search/events?areaId=%00&context=x'
# 503 {"error":{"code":"CATALOG_UNAVAILABLE",...}}; /v1/ready stays 200
```

`coacalco%00` does the same. The value reaches PostgreSQL in `areaRow` before the context is checked. The base commit behaves the same on `/v1/events` and `/v1/discovery/context`, so this is inherited; a fix limited to search keeps AC04. A regression assertion would expect 400 for `areaId=%00`.

### Commands (`mise exec -- pnpm …`)

| Command            | Result                                                                        |
| ------------------ | ----------------------------------------------------------------------------- |
| `run build`        | exit 0                                                                        |
| `run lint`         | exit 0                                                                        |
| `run typecheck`    | exit 0                                                                        |
| `test`             | exit 0: tooling 8, website 8, contracts 11, backend 5, mobile 69              |
| `test:integration` | exit 0, before and after the added tests (PostGIS test database, port 54330)  |
| `run format:check` | exit 1: only the nine known `plans/website-*` files (run before adding tests) |

Lint, typecheck and Prettier on `apps/backend/test` passed again after the added tests. Load average was 8–14 (1 minute); no timeouts.

### Evidence

HTTP checks used local APIs for this worktree and for a temporary `git archive` copy of the base, both on the development demo catalog (reference date 2026-12-24, 66 events per area). Both were stopped and the copy removed.

- **AC01: pass.** An oracle built only from `/v1/events` and event details, with its own matching, agreed on sampled keywords (prefixes, inner substrings, two words, punctuation, accented forms). LIKE, regex and SQL characters, controls, NUL in `q`, emoji, composed and decomposed accents and malformed percent-encoding gave 200 or 400. For every code point assigned in PostgreSQL's Unicode version, the SQL text rule split and folded like `normalizeSearchText`; Node's normalization was idempotent over the sampled sequences.
- **AC02: pass.** 1066 single and combined queries over three areas (641 non-empty, 3551 page requests, page sizes 1–30) matched the oracle's IDs, order and totals. The context's local date was 2026-12-24, so tomorrow, weekend and next week (into 2027) were covered. Added integration tests cover local midnight at the year and week end, and a month-end Sunday.
- **AC03: fail (T01).** Otherwise invalid, repeated, bracketed and empty parameters, ranges over 366 days, impossible dates, and contexts or cursors that were tampered with, oversized, from another area or from a restarted API returned 400; unknown area 404. A cursor reused after changing any single parameter returned 400; an equivalent spelling of the same query was accepted. A 100,000-character cursor gets Node's 431. OpenAPI lists the eleven parameters and 200/400/404/503; `category` is an array of unique values with default `form`/`explode`, matching `category=a&category=b` (`a,b` is rejected).
- **AC04: pass.** 1278 comparisons of areas, events, details, discovery context and discovery events (including errors, all pages and existing OpenAPI paths) showed no difference apart from tokens and context times. Changes to existing test files only add lines.

### Tests added

`apps/backend/test/search-boundaries-integration.ts`, called from `integration.test.ts`.

### Observations, not defects

- `q` counts raw code points, so 80 accented letters sent decomposed (160 code points) get 400.
- A context with `=` or `%00` appended is still accepted, because the signature decoding is lenient. This code moved unchanged from discovery.

### Unverified

Hermes execution of the shared text rule, mobile and native behavior (Part 2), production or large-catalog performance, and behavior when the 2-second statement timeout is hit. The 503 outage path was covered only by the existing integration test.

## Part 2 (M02), 2026-12-24

**Verdict at the time: host checks FAIL** on one low-severity defect (T02), with native verification pending. T02, R02 and the later native defects are fixed; see the native run below. No simulator, emulator, database or Docker was used.

### Tested state

Base `0513471ba1127ef6437141fb861296fc20ba8b60`, uncommitted, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-6c5d78d0-d9b2192b8af49634`. SHA-256 over `git diff --binary HEAD` plus the checksums of untracked files, excluding this file and `tasks.md`:

- With the tester's tests: `c2ceb18fbdc2720ba6f12b28982377023cfd12dc61e5c27eef0d7a5e40dbfa7b`
- Without `SearchScreen.behavior.test.tsx` and `recent-searches-edges.test.ts`: `ccc1d85f49881a11005777dbecbaa652dad49b018e5a6ad6f2826a44211e637c`

### Commands

| Command                                                                                                                  | Result                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `CI=true mise exec -- pnpm run check`, before the added tests                                                            | exit 0: 27 mobile suites, 98 tests                                                                                                      |
| The same, after the added tests                                                                                          | exit 0: 29 mobile suites, 109 tests; tooling 8, website 8, contracts 11, backend 5                                                      |
| Calendar, filter and Search screen tests with `TZ=Pacific/Kiritimati` and `TZ=Pacific/Pago_Pago`                         | all passing                                                                                                                             |
| Rendered trees of `DiscoverScreen` and `EventListScreen` (14 states), base `git archive` copy against this tree, in Jest | only differences: `Action` has `disabled: false`; date chips have `minWidth: 48` and `alignItems: center`. Temporary files were removed |

Load average was 40–240. Nothing timed out. Jest prints `act(...)` warnings from Search screen tests; no failures.

### Defects and risks

- **T02 (low, AC10):** calendar day cells are narrower than 48 on screens under 368 wide. Cells are `flex: 1` in seven columns inside 16 padding per side with no minimum width (`ui/Calendar.tsx`, `FilterSheet.tsx` `content`), so width is `(screen − 32) / 7`: 46.9 at 360 dp, 41.1 at 320 pt. Reproduce: Search → Filters → Custom date on a 360 dp Android device and measure a day. Height is 48. Reducing the calendar's side padding to 12 or less fixes 360; 320 cannot fit seven 48-wide cells and needs an accepted exception. Calculated, not measured on a device.
- **R01 (low, AC07, planner decision):** a browsing-context renewal replaces all loaded pages with page 1, so the position is lost. Reproduce: submit a search with more than 6 results, press `Load more events`, then background and foreground the app (for example after an external ticket link). Probe: after the token changed, one request with no cursor was made and the second page was gone. `EventListScreen` on the base does the same, and the plan says to follow it.
- **R02 (low, AC06):** an applied custom day that has passed stays applied. Reproduce: apply Custom date = today, cross local midnight. The chip and `from`/`to` keep yesterday; in the sheet that day is selected and disabled while `Apply filters` stays enabled.

Observations: resubmitting a failed query with only case or accent changes sends no request (`Try again` works); two `onEndReached` calls in one frame start two requests and abort the first; emptying the field by hand keeps the previous results until submit; the result count live region is Android only.

### Evidence

- **AC05: host pass.** One letter, punctuation, emoji-only and 81 characters explain and send nothing; blank input clears; an identical or padded resubmit sends nothing new; emoji with letters and 80 characters run. History order, limit 8, accent and case duplicates, corrupt, non-array, oversized and invalid values, failed read and write with retry, changes before and during hydration, and coexistence with `selected-area` are covered by storage tests (SQLite mocked).
- **AC06: host pass**, with R02. Drafts survive context renewal under an open sheet and are discarded by Close and `onRequestClose`, including after Reset. Chip removal, category toggles, clearing the query with filters active, and the Reset/Apply path behave as planned. Swipe dismissal of the iOS sheet is disabled by React Native 0.86 unless `allowSwipeDismissal` is set. Calendar: Monday start, month, year and leap boundaries, 366-day limit, and "today" taken from the context in both extreme time zones.
- **AC07: host pass** for retained query and filters across details and tabs (router test) and save/open. Scroll position is unverified; see R01.
- **AC08: host pass** (router test: shared area, filters not sent to Discover).
- **AC09: host pass.** Late responses for an earlier query, filter or area were ignored; rows never appeared under another one; a 400 made no automatic retry or context request and one `Restart list` recovered with text and filters; a failed next page was not retried by end-of-list; a failed renewal kept rows with `Try again`.
- **AC10: fail (T02).** Roles, labels and selected, expanded and disabled states are present; other new controls declare at least 48. Token contrast of new text pairs is at least 5.2:1 light and 6.1:1 dark. The middle days of a selected range are marked only by `accentSoft` on `background` (1.16:1 light, 1.48:1 dark), which may be hard to see.

Tab glyph `⌕` (U+2315): on this Mac only Menlo and Apple Symbols contain it, fewer than `◇` or `♡`, so iOS relies on font fallback and may draw it small or misaligned. Android coverage could not be checked from host files. Check both.

### Tests added

`apps/mobile/src/features/search/SearchScreen.behavior.test.tsx` and `apps/mobile/src/data/recent-searches-edges.test.ts`.

### Unverified

Everything native on both platforms: build and launch of this tree, Hermes runtime (text rule, `Intl`, `URLSearchParams`), real API integration, SQLite restart, keyboard, focus and blur, modal dismissal, Android Back, scroll position, layout at the largest text size, dark appearance, screen readers, tab glyph. Layout risk at largest text: the sheet's fixed header and wrapping two-button footer may leave little room for content.

## Part 2 native run, 2026-12-24

**Verdict: pass after fixes.** The coordinator, who also reviewed the change, ran this with the user's approval, so it is not independent testing. Debug builds ran against the local API and demo catalog (reference date 2026-12-24).

- Android: existing `Medium_Phone` emulator, Android 17, updated in place with its data kept.
- iOS: existing iPhone 17 simulator, iOS 26.5.

### Defects found and fixed

| ID  | Defect                                                                                                                                                                | Fix                                                                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| N01 | Android: after short text or Back, the keyboard was hidden but the field stayed focused, so `Clear search` could not reopen it and it could appear over event details | The keyboard stays open for short text; hiding it blurs the field on Android; opening an event dismisses it |
| N02 | Android: submitting right after fast typing searched for `zz` instead of `zzqqxx`                                                                                     | Submit uses the text in the event, not the last rendered state                                              |
| N03 | iOS, largest text: `Reset`, `Apply filters` and the month name split inside words, and the footer filled a third of the screen                                        | Their text growth is capped, like the sheet title                                                           |
| N04 | Tab icons were clipped (Android) or missing (iOS) at the largest text, already so for Discover and Saved; the Search icon was small on iOS                            | Tab icons no longer scale with text; the Search icon is larger on iOS                                       |

N01 and N02 have regression tests in `SearchScreen.behavior.test.tsx`. All four fixes were rechecked on the affected devices. T02 and R02 have tests in the calendar and filter suites. `CI=true mise exec -- pnpm run check` then exited 0: 29 mobile suites, 113 tests.

### Results

| Check                                                                   | Android                     | iOS                        |
| ----------------------------------------------------------------------- | --------------------------- | -------------------------- |
| Keyword search under Hermes; an accented query finds the same 14 events | Pass                        | Pass                       |
| Jan 2–6, Outdoors and Free with that query: 3 events                    | Pass, identical to the API  | Pass                       |
| Short text, clearing, empty results, `Search again`                     | Pass                        | Pass                       |
| Paging; position kept after details and after changing tabs             | Pass                        | Pass, including swipe back |
| Sheet dismissal discards the draft                                      | Pass, with Back             | Pass, with a swipe down    |
| Area and recent searches kept after a restart                           | Pass                        | Pass                       |
| Dark appearance and largest text                                        | Pass, with the limits below | Pass                       |
| Save and remove from a result                                           | Pass                        | Not run                    |
| Changing the area keeps the query                                       | Pass                        | Not run                    |
| API stopped: message and `Try again`; a new search after it returns     | Pass                        | Not run                    |

After an API restart, `Try again` correctly reports that the catalog changed, because signing keys are new at each start. Its `Restart list` button appeared but was not pressed on a device; host tests cover it.

### Known limits

- Android, largest text: the search placeholder wraps and its second line is cut off. The tab labels sit against the system navigation bar, as before this change.
- Returning to the app reloads the first page (D10).
- Screen readers, physical devices and release builds were not checked.

### Evidence

![iOS calendar range](evidence/ios-calendar-range.jpg)
![iOS filtered results](evidence/ios-filtered-results.jpg)
![iOS empty results](evidence/ios-empty.jpg)
![iOS calendar at the largest text](evidence/ios-largest-text-calendar.jpg)
![Android results](evidence/android-results.jpg)
![Android dark filters](evidence/android-dark-filters.jpg)
![Android at the largest text](evidence/android-largest-text.jpg)
