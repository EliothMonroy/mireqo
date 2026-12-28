# Covered app renewal plan

Approved plan, as given by the coordinating agent (planner role) on 2026-12-28.

**Problem:** `apps/mobile/src/data/discovery-session.tsx` renews the discovery context on every AppState `active`. On iOS that includes `inactive` to `active`: closing Control Center or Notification Center, or answering a permission dialog. Each renewal makes every mounted list load again: 7 requests and about 26 database trips with one list open, and "Updating this section" notices appear.

**Goal:** renew only when the app was really in the background. An independent skeptic could not break this, but showed that the plain version is broken, hence these constraints:

1. Remember "was in the background since the last active" in a flag. Do not compare with the previous state only: iOS can report other states in between.
2. Start the flag as true if `AppState.currentState === 'background'`.
3. Also renew, as today, when any active query has `status === 'error'` or `fetchStatus !== 'idle'`. `retryOnReconnect` ignores a reconnect while the app is not focused and relies on this renewal. Without the exception, "the connection returns while the app is covered on iOS" in `src/test/reconnect.test.tsx` fails, and toggling Wi-Fi in Control Center while requests hang leaves 0 cards.
4. Leave `focusManager` and `reminders.open()` in AppProviders alone, and the local-midnight timer. Do not add a minimum age for real returns from the background: that is a separate decision of the owner.
5. Two existing tests send only `active` and must send `background` first: "app foreground renews server time..." and "returning to the app renews the section and an open list...". Two midnight tests failed after the first of these in the skeptic's run; find out the real cause.
6. Add tests for the covered app (no request) and for hanging requests with a connection change while covered (cards appear).
7. Clarify `architecture.md` line 329 to a return from the background, and check line 319.

Android has no `inactive`, so nothing changes there.

**Measure:** a jest count of requests through the real providers and routes, before and after: covering and uncovering with a list open, and a real return from the background (must stay the same).
