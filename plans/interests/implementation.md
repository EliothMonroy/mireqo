# Interests implementation

Base `ff2dbb7`, branch `feat/interests`, worktree `.worktrees/interests`. Nothing is committed.

## Changes (`apps/mobile/src`)

- `data/preference-list.ts` (new): the stored-list logic taken out of `data/recent-searches.ts`, which now builds on it.
- `data/interests.ts`, `data/interests-context.tsx` (new), hydrated in `bootstrap/AppProviders.tsx`.
- `domain/discovery-filters.ts`: interests in the scope and route parser, `inCatalogOrder`, `categoryNames`, list title. `toggleCategory` and `listFilters` use them.
- `data/discovery-results.ts`: `useRecommendedPreview`. `data/discovery-catalog.ts`: its request scope excludes interests.
- `features/interests/InterestsScreen.tsx`, `app/interests.tsx` (new).
- `features/discover`: button, `RecommendedSection` (rendering shared with `DiscoverySection`), line in the full list.
- `bootstrap/DiscoverExperience.tsx`: passes interests and writes the route param.
- Tests: new domain, store, selection screen, Discover and router tests, and one full-list test. Existing screen and router tests only gained the new props or provider. Recent-search tests are unchanged.
- `architecture.md`.

## Decisions within scope

- The route param is `interests=music,art`. Order is normalized to catalog order; unknown, repeated or empty values and combinations with a category or collection are rejected.
- A tap made before loading keeps its meaning (choose or remove), rather than toggling whatever is stored.
- The button is one label: `Edit interests: Music, Art`.
- Load and save failures are shown on the selection screen and under Discover's button, with `Retry loading` or `Retry saving`. The coordinator added the Discover notice after the first implementation, matching how a failed area save is shown.

## Changes after the device runs (coordinator)

- `Done` has space above it, because it looked like a fifth chosen interest.
- The `Based on your interests` line sits under the section title, not under the button.
- The section's retry and loading labels say `recommendations`.
- Growth limits for enlarged text on section titles, `See all` buttons, the choices and the title of the full lists, so that long words are not split.

## Checks

- `CI=true mise exec -- pnpm run check`: exit 0. Mobile 39 suites, 246 tests; contracts 11, backend 5, website 8, root scripts 8.
- Earlier full mobile runs had 5 timeouts while the machine's load average was about 360. The affected files passed with a 60-second timeout, and the final check passed with the default one.

## Not verified

- No device or simulator run: appearance, dark theme, enlarged text, screen readers, native gestures, scroll position on return, and a real app restart.
- Backend integration tests (no backend change; Docker was not started).
