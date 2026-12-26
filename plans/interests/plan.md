# Interests plan

Status: approved by the user on 2026-12-25. Product choices are in [decisions.md](decisions.md); tasks in [tasks.md](tasks.md).

## Goal

A person can pick the kinds of events they like, and Discover shows a Recommended For You section with those events. Everything else in the app stays as easy to find as before.

Spec references: high-level sections 5 and 10; feature specs 1 and 6; UI spec sections 12, 13, 51, 52, 92 and 93.

## Existing implementation

- Discover shows an area control, date chips, category buttons, and then sections of two events each: All upcoming events, Happening Today, This Weekend, Free Events and Music. Recommended For You was deferred until a real signal existed (Discover collections, D10).
- The catalog has four categories: Music, Market, Art and Outdoors.
- `/v1/search/events` accepts several categories, with the same eligibility, order and paging as Discover. Discover's full lists already read it.
- `mireqo_preferences` stores the selected area and recent searches as key/value rows.

## Behavior

- **Choosing.** A button under Discover's category buttons reads `Choose interests`, or `Edit interests` followed by the chosen names. It opens a screen titled `What are you into?` with the four categories. Any number can be chosen, including none. A chosen one has a check mark as well as a filled background. Each tap is kept at once; `Done` and Back both return to Discover at the same position.
- **Recommended For You.** With at least one interest, this is the first section on Discover, with the line `Based on your interests: Music, Art`. It holds the events of the area and chosen date in any of those categories, in date order.
- **No interests.** There is no Recommended section, and Discover is as it is today plus the button.
- **No matching events.** The section is left out, like the other collections.
- **See all.** Opens the full list, titled Recommended For You, with the same line and the usual filters. The interests are the fixed condition of that list, so its category filter is hidden. An open list keeps the interests it was opened with.
- **Only Music chosen.** The separate Music section is left out, because it would repeat the same events.
- **Nothing else changes.** Interests never affect Search, categories, other sections or Saved, and stay the same when the area or date changes or content is refreshed.
- **Storage.** Interests are kept on the phone across restarts. The app sends the chosen categories to the Mireqo API only as an ordinary category filter; the API does not store them.
- **Failures.** If saving fails, the choice still applies in this session, with a notice and `Retry saving`. Loading, error, offline and stale states match the other sections.

## Affected areas

| Area                               | Change                                                                                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend, contracts, database, jobs | None. The integration tests already cover several categories together                                                                           |
| `domain`                           | Interest rules: valid ones in catalog order, toggle, names. `DiscoveryScope`, its route parser, `scopeTitle` and `listFilters` accept interests |
| `data`                             | An interests store on the existing preference table; a preview query through the search operation                                               |
| `features/interests`, `app`        | The selection screen and a thin `/interests` route above the tabs, reusable by Settings and onboarding                                          |
| `features/discover`                | The button, the Recommended section, and the line in its full list                                                                              |
| Documents                          | `architecture.md`, `changelog.md` and these records                                                                                             |

No new dependency and no local database migration.

## Risks

- An empty category list means every category to the API. With no interests, no recommendation request may be sent.
- The preview and the full list read the same endpoint, but one is a single page and the other an infinite query. The preview needs its own key outside `search`, because `data/search-results` sizes and removes the entries under that prefix.
- The recent-search store already handles changes made before loading, ordered writes and retry. Share that logic instead of copying it.
- Route values are external input: unknown, repeated or empty interests are rejected.
- Discover must not show recommendations for previous interests after a change.

## Acceptance criteria

| ID   | Criterion                                                                                                              |
| ---- | ---------------------------------------------------------------------------------------------------------------------- |
| AC01 | Several interests can be chosen, changed and all removed; choosing none is allowed                                     |
| AC02 | Interests survive an app restart; unreadable or unknown stored values do not break the app                             |
| AC03 | Recommended For You holds only events in the chosen categories, for the current area and date, in date order           |
| AC04 | Changing interests updates the section without a restart, and never shows events of the previous choice as current     |
| AC05 | With no interests, or none that match, the section is absent and no unfiltered recommendation request is made          |
| AC06 | See all shows every matching event with the right total; filters combine with the interests and cannot remove them     |
| AC07 | Search, categories, other sections and Saved return the same events as before, except the repeated Music section       |
| AC08 | Changing area or date, refreshing, and returning to the app keep the interests                                         |
| AC09 | Failed saves and failed section loads show a message with a working retry, and the rest of Discover stays usable       |
| AC10 | Controls have labels, selected states that do not depend on color, 48-point targets, dark appearance and enlarged text |

## Not included

Settings, onboarding, more detailed interests such as Rock or Soccer, recommendations from saved events or browsing history, popularity, notifications, accounts and sync.

## Verification

Domain, store, screen and router tests; `CI=true mise exec -- pnpm run check`; the backend integration tests; an independent tester; then Android and iOS runs by the coordinator on the existing `Medium_Phone` emulator and iPhone 17 simulator only.
