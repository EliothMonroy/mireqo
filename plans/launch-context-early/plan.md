# Launch context early plan

Approved plan, as given by the coordinating agent (planner role) on 2026-12-28.

**Goal:** on a cold launch with a stored area, `data/discovery-session.tsx` asks for `/v1/areas`, waits, asks for `/v1/discovery/context`, waits, and only then for the sections. The stored area ID is known from SQLite, so ask for the context while the areas are still loading. A first jest measurement with 200 ms per request: first card after 703 ms, then 498 ms. It saves time, not requests.

## Constraints

1. Leave the context `useQuery` as it is; enabling it before the areas are there broke offline launches. Add an effect that calls `client.prefetchQuery` with the same key and options while `areas.data` is missing and the stored area ID is known.
2. Never use an old prefetched context: drop it when the areas fail, or renew it when the areas arrive late.
3. A stored area that is no longer offered gives a 404: no error may appear and the area selector must show, also when the areas answer slowly.
4. Timezone and area object still come from the areas list.
5. Two tests in `data/discovery-session.test.tsx` need care: "unknown stored area prompts selection" and "date survives area change...".
6. Tests for a launch offline then online, areas failing then "Try loading areas again", and a return from the background after such a failure, that count cards. Check retry on reconnect.
7. No request twice in a normal launch. A first launch without a stored area is unchanged.
8. Check that line 319 of `architecture.md` stays true.

PR #55 changes the AppState listener in the same file. Start from `main` without it, keep the lines apart, and report whether they conflict.

**Measure:** time to the first card in jest with 100, 200 and 400 ms per request, several samples, before and after, and the order and number of requests.
