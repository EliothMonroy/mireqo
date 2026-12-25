# Search and filters review

## Part 1, search API: Successful

Reviewed the uncommitted change on base `1bd21a825c26ec59fcd9a0f0439e9ac78f991c27` against [plan.md](plan.md), [decisions.md](decisions.md) and [testing.md](testing.md).

- Discovery's signing, context, eligibility and paging rules were extracted unchanged and are shared, not copied.
- Text matching is parameterized and literal. Totals and items share one snapshot.
- Independent testing passed AC01, AC02 and AC04, and found one defect under AC03: a NUL byte in `areaId` returned 503. The search contract now rejects it with 400. The regression assertion in `search-integration.ts` failed before the fix and passes after it.
- The contracts package is bundled into the mobile app. Production iOS and Android bundles, including Hermes bytecode, build with the new text rule. Running it on a device is part of M02.

### Follow-ups outside this change

- `/v1/events` and `/v1/discovery/context` still return 503 for a NUL byte in `areaId`, as they did before.
- Text is normalized on every request. A large live catalog needs stored normalized text and an index.

## Part 2, mobile Search tab: Successful

Reviewed the change on base `0513471ba1127ef6437141fb861296fc20ba8b60` against [plan.md](plan.md), [decisions.md](decisions.md) and [testing.md](testing.md).

- Search and Discover share the area gate, list states, event cards and context renewal instead of copying them. Discover's rendered text and labels did not change.
- Independent host testing found T02 and raised R01 and R02. T02 and R02 are fixed; R01 is accepted as D10.
- The native run found N01 to N04, all fixed. The coordinator made these fixes and ran the native checks, so neither had an independent tester.

### Follow-ups outside this change

- Keep loaded pages when the browsing context is renewed, for Search and Discover (D10).
- Add filters to Discover's event lists (D09). Done in [Discover list filters](../discover-list-filters/plan.md).
- Fix the clipped search placeholder and the tab label position at Android's largest text.
