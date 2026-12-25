# Search and filters implementation

## Part 1: search API

Base `1bd21a825c26ec59fcd9a0f0439e9ac78f991c27`, branch `t3/search-api-implementation-part-1`, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-feeb46ac-59688f5e35af59be`. Changes are uncommitted.

### Changes

- `packages/contracts/src/search.ts`: query and response schemas, `parseSearchEventsResponse`, `searchCriteria` (the response's `query` echo), `isValidSearchRequest`, and the shared text rule (`normalizeSearchText`, `isValidSearchText`).
- `apps/backend/src/search.ts`: `GET /v1/search/events` filtering, matching and total in one repeatable-read transaction; route in `app.ts`.
- `apps/backend/src/signing.ts` and `browsing.ts`: signing, context validation, eligibility, date ranges and cursor paging extracted from `discovery.ts`. `createCatalog` creates one signer for discovery and search. Discovery behavior and its existing assertions are unchanged.
- `apps/backend/src/discovery-date.ts`: `searchDateRange` (next week, custom) and `hoursOfDay`.
- Tests: `search.test.ts`, additions to `unit.test.ts`, and `search-integration.ts` wired into `integration.test.ts`.
- `build.md` and `architecture.md` describe the endpoint. No migration, dependency or mobile UI change.

### Decisions within scope

- A word is a run of Unicode Alphabetic characters or ASCII digits, after removing combining diacritics, lowercasing and mapping `ς` to `σ`. SQL uses PostgreSQL's builtin `pg_c_utf8` collation. A one-off comparison over every code point assigned in Unicode 15.1 found that its Alphabetic set differs from Node's only for combining marks that are removed anyway.
- Non-ASCII digits are separators, because `pg_c_utf8` treats only `0-9` as digits.
- Accent folding removes combining marks, so `ñ` matches `n`. Letters without a decomposition (`ø`, `ł`, `ß`) do not fold.
- A custom range of at most 366 days counts both ends.
- A fixed price of 0 counts as `paid`, following the plan's definition by price kind.
- `query.category` is ordered music, market, art, outdoors; absent `q`, `from` and `to` are `null`.

### Commands and results (2026-12-24)

| Command (`mise exec -- …`)       | Result                                                                        |
| -------------------------------- | ----------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | exit 0                                                                        |
| `pnpm run build`                 | exit 0                                                                        |
| `pnpm run lint`                  | exit 0                                                                        |
| `pnpm run typecheck`             | exit 0                                                                        |
| `pnpm test`                      | exit 0: tooling 8, website 8, contracts 11, backend 5, mobile 69, all passing |
| `pnpm test:integration`          | exit 0: 1 of 1 passing                                                        |
| `pnpm run format:check`          | exit 1: only the nine known `plans/website-*` files                           |

`db:migrate`, `db:seed` and `db:seed:demo` ran against development. The API was started on port 3917, queried with `curl` (keyword, combined filters, long query, invalid `q`, duplicate category, unknown area), and stopped.

While other work on the host pushed the load average above 300, `pnpm test:integration` failed with statement timeouts, including in `create extension postgis`. It passed once the load fell.

### Limitations

- Text is normalized for each row on each request, without an index. A long query first exceeded the 2-second statement timeout; the SQL now builds each event's text once per query. This suits the demo catalog (66 events per area), not a large one, which would need stored normalized text and a migration.
- Characters added after Unicode 15.1 can split differently in Node and PostgreSQL.
- The shared text rule uses `String.prototype.normalize` and Unicode property escapes; it has not been run under Hermes on a device. Part 2 must verify this.

## Part 2: mobile Search tab

Base `0513471ba1127ef6437141fb861296fc20ba8b60`, branch `t3/mobile-search-tab-implementation-part-2`, worktree `/Users/eliothmonroy/.t3/worktrees/mireqo/t3-6c5d78d0-d9b2192b8af49634`. Changes are uncommitted.

**Status: implemented and host-checked.** The coordinator later ran it on both platforms and fixed the defects found; see the native run in [testing.md](testing.md).

### Changes (`apps/mobile/src`)

- Search: `features/search/` (screen, filter sheet, suggestions and default state), route `app/(tabs)/search.tsx`, the middle tab in `app/(tabs)/_layout.tsx`, and `bootstrap/SearchExperience.tsx`.
- Domain: `search-filters.ts` (filters, count, chips, suggestions, recent-search rules) and `calendar.ts`.
- Data: `search-catalog.ts`, `search-results.ts`, `recent-searches.ts` and its context, `preference-sqlite.ts` (the shared key/value helper, now also used by `area-sqlite.ts`), `event-card.ts`, `retained-data.ts`.
- Shared with Discover: `bootstrap/AreaGate.tsx`, `ui/ListStates.tsx`, `ui/Chip.tsx`, `ui/EventResultCard.tsx`, `ui/screen-styles.ts`; `ui/Calendar.tsx` is new and `ui/Action.tsx` gained `disabled`. Discover files changed only to use these; their existing tests are unchanged and pass.
- Tests: domain, storage, response matching, `SearchScreen`, and `test/search-navigation.test.tsx` (real Expo Router tabs: details and back, tab switching, shared area, independent filters).
- `architecture.md` and `build.md` describe the tab. No dependency, migration, native configuration or backend change.

### Decisions within scope

- `Filters` is also shown before any search, so filters alone can start one.
- "Clear search" removes the typed and submitted query and keeps applied filters.
- Choosing Custom date selects no day; Apply stays disabled until one is chosen. The first tap picks one day, a later tap completes a range, any other tap starts again. Weeks start on Monday.
- A category suggestion adds a filter and keeps the submitted query.
- Further pages load near the end of the list, with a `Load more events` button as well. A failed page is retried only on request.
- Recent searches that fail to load are kept in memory and merged with stored history once a retry succeeds.

### Commands and results (2026-12-24)

| Command (`mise exec -- …`)                                                     | Result                                    |
| ------------------------------------------------------------------------------ | ----------------------------------------- |
| `pnpm install --frozen-lockfile`, `pnpm build`                                 | exit 0                                    |
| `CI=true … pnpm run check`                                                     | exit 0: 27 mobile suites, 98 tests        |
| `pnpm run ios --device <own iPhone 17 Pro, since deleted> --no-bundler`        | compiled, installed; see below            |
| `expo prebuild -p android --no-install`, `./gradlew app:assembleDebug` (arm64) | `BUILD SUCCESSFUL`                        |
| `expo export --platform ios --platform android`                                | exit 0: both bundles compile with hermesc |

The iOS build used Xcode 27.3. The command then exited 1 only because Expo's `osascript` call to bring the Simulator window forward is not permitted; the app had been compiled and installed. It was not inspected running.

### Native verification: blocked during implementation

This records the state when the implementer stopped. The native run in [testing.md](testing.md) came later.

- The coordinator replaced the device rules during the work: use the existing iPhone 17 (iOS 26.5, `5E313F2B-13BA-4510-ADFB-8AE8461CD57C`) and `emulator-5554`. The simulator and AVD created for this task were shut down where running and deleted, as instructed.
- Claude Code auto mode then refused (`Unauthorized Access`) both the read-only backup of the existing app database on `emulator-5554` and booting `5E313F2B-…`. Neither was retried another way. Without a backup, the app on the emulator was not updated. Only read-only queries ran there: installed `versionName 0.1.0`, `versionCode 1`, debuggable, last updated 2026-09-07; database `files/SQLite/mireqo.db`; `font_scale 1.0`; night mode off; no `adb reverse` entries. Another app (`com.interviewprep.brokencalc`) was in the foreground.
- PostGIS was unreachable: `127.0.0.1:54329` refused connections and `docker --context colima-mireqo` could not connect, although `colima list` reported the `mireqo` profile as running and its SSH port refused connections. The VM was not restarted. The host load average was between 100 and 350.
- Consequently no API or Metro was started, and nothing from this task is left running.

Unverified on both platforms: the shared text rule under Hermes at runtime (only compiled), the SQLite restart path, keyboard and focus behavior, modal dismissal, the calendar's layout, the tab icon glyph, dark appearance, largest text, and all screenshots.

### For the tester

With the user's approval for the two devices, restore the database (`colima restart -p mireqo`, then `mise exec -- pnpm db:up`), and from the worktree:

```sh
mise exec -- pnpm db:migrate && mise exec -- pnpm db:seed:demo
mise exec -- pnpm api    # 127.0.0.1:3000
mise exec -- pnpm dev    # Metro on 8081
# iOS
xcrun simctl boot 5E313F2B-13BA-4510-ADFB-8AE8461CD57C
mise exec -- pnpm run ios --device 5E313F2B-13BA-4510-ADFB-8AE8461CD57C --no-bundler
# Android: back up the app database first, then update in place; never uninstall
adb -s emulator-5554 install -r apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
adb -s emulator-5554 reverse tcp:8081 tcp:8081
adb -s emulator-5554 reverse tcp:3000 tcp:3000
```

Check for free ports first. Restore font scale, night mode and the selected area, remove only saved events and recent searches added by the checks, and remove the two `adb reverse` entries afterwards. `simctl` cannot tap; an unused temporary XCUITest driver for that is in `/tmp/mireqo-uitest` (`ui.sh`, `UI/Driver.swift`), not part of the repository.
