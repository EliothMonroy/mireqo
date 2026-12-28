# Covered app renewal review

**Verdict: Successful.** Closing Control Center or Notification Center, or answering a permission dialog, on an iPhone no longer loads every open list again.

**Rating: has a trade-off:** covering the app no longer brings newer content, and no longer replaces the tokens of a restarted API before the person meets them.

Reviewed: the uncommitted tree on `953ff46`, state `665238e51f7700d6f50cd3b31bf86e8f19440ccc`, with the passing [testing.md](testing.md).

## Assessment

- **Correct.** Every real return renews as before, with the same number of requests. Failed and hanging requests are still renewed on uncovering. No state was found in which a person stays on an error or an empty screen. One leaves a wrong day where the old code did not (finding 2).
- **Small.** One flag and one query of the cache, in the effect that already had the listener. The flag cannot get lost: the effect starts again only when the area changes, and a new area loads its own context.
- **In scope.** Android, the midnight timer and `AppProviders` are unchanged.
- **Who notices:** iPhone and iPad users with working content see no "Updating" notices after a cover. The server gets fewer requests. How often people cover the app is not known, so there is no total.

## `architecture.md`

"App foreground" became "a return from the background". In the terms of iOS a covered app never left the foreground, so the words are clarified. But the app did renew then, and the new sentence says that it no longer does. That is a change of behavior, small, and the owner should be told, together with the trade-off.

## Findings

None prevents success.

1. **Trade-off:** after an API restart, a person who covered the app can now meet "This list is out of date" once. Each deployment is a restart.
2. **Existing fault, now less hidden:** the midnight timer asks once for each day, also when the phone's clock was wrong at that time. It needs a clock set a day ahead, so it is rare. Worth correcting with the next change to this file.
3. **Freshness:** prices and times on a list stay as loaded until a refresh, midnight or a return from the background. On an iPad beside other apps, that can be long.
4. The claim holds for iOS only: on Android, answering a permission dialog still renews.

## Delivery

The reviewer commits, pushes and opens the PR. `changelog.md` is left to the coordinator, who adds one entry for several changes. Commit and PR are named in the reviewer's report. No merge or cleanup here.
