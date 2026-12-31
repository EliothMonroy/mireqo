# Mireqo architecture

This document records the agreed architecture for Mireqo's Android and iOS MVP. The Expo application, pnpm workspace, backend API/worker foundation, and Discover area browsing, date/category filters and collection lists are implemented. Discover uses shared area/event contracts, a local-development PostgreSQL demo catalog, TanStack Query session data and an Expo SQLite area preference. Discovery uses backend-issued time contexts and independent section queries. Event Details, local Saved Events, the backend search API, the mobile Search tab, Interests, Settings with appearance and About, onboarding and event reminders are implemented; live ingestion and later product stages remain pending. See [stage-2 decisions](plans/discover-collections/decisions.md).

Product scope and behavior remain defined by the [high-level specification](spec/high-level-spec.md), [feature specification](spec/feature-spec.md), and [UI specification](spec/ui-spec.md). Repository guidance is defined in [AGENTS.md](AGENTS.md); the code-change workflow is defined in [implement_new_feature.md](implement_new_feature.md). Development environment setup, dependency installation, native build configuration, and build/check commands are defined in [build.md](build.md), which distinguishes the agreed workflow from pending implementation.

## Technology decisions

| Concern | Decision |
| --- | --- |
| Mobile framework | React Native for Android and iOS |
| Language | TypeScript |
| Application framework | Expo |
| Navigation | Expo Router |
| Remote data | TanStack Query |
| Local persistence | Expo SQLite |
| Temporary UI state | React state, scoped to the relevant browsing context |
| Repository organization | pnpm workspace with mobile, backend, and shared API contracts |
| Backend | TypeScript, Fastify API, and a background import worker |
| Catalog database | PostgreSQL with PostGIS |
| Database access | Kysely, with explicit SQL where needed for PostGIS |
| Mobile-facing API | REST under `/v1`, documented through OpenAPI |
| Event ingestion | Scheduled batches from multiple sources |

Organize the mobile application by feature, with explicit boundaries between presentation, shared product rules, and data access. No additional global state library is selected. Introduce abstractions for demonstrated needs; simple operations may remain functions rather than requiring classes or a layer for every action.

Initial demo coverage is Coacalco and Tultitlán municipalities and all of Mexico City. The first slice uses native StyleSheet semantic tokens, warm editorial illustration cards, and system fonts. Live event sources, production coverage and hosting remain open decisions.

## Workspace organization

The agreed target structure is:

```text
apps/
  mobile/              # Expo application
  backend/             # Fastify API and import worker, sharing backend modules
  website/             # Static product introduction page
packages/
  contracts/           # API schemas and inferred TypeScript types
```

The Expo application lives in apps/mobile. The API and worker are separate processes within one backend application. The website is a static HTML/CSS product introduction with copied brand and screenshot assets; it does not call the catalog API or share runtime code with mobile or backend. Do not introduce separate services or additional shared packages without a demonstrated need.

Share API contracts across mobile and backend, not database models or provider integrations. Contracts must be usable without importing backend runtime code or mobile dependencies. Each application keeps its internal domain and data-access modules private; extract other shared logic only when justified.

## Mobile module organization

Apply the mobile layout below as features are implemented. Existing mobile source lives in `apps/mobile/src/`.

```text
src/
  app/                 # Expo Router routes and navigation layouts only
  bootstrap/           # Startup, providers, dependency composition
  features/
    discover/
    search/
    event-details/
    saved/
    location/
    interests/
    settings/
    onboarding/
  domain/              # Shared models and pure product rules
  data/                # Catalog, adapters, query integration, local persistence
  ui/                  # Shared components, presentation helpers, theme
  text/                # Every text Mireqo shows, in English and Spanish
```

Create directories as they become necessary. Features may contain screens, feature-specific components, and hooks; they do not need identical internal scaffolding.

### Dependency boundaries

- Route files connect navigation to feature screens and remain thin. Bootstrap code wires shared dependencies and providers.
- Features use shared domain, data, and UI modules. They do not import another feature's internal implementation.
- Shared modules do not depend on feature implementations. Cross-feature behavior belongs behind an explicit shared API.
- Domain code has no React Native, network, database, or Expo dependencies. It may use `text`, whose choice of language is the one place that reads from Expo (see Languages).
- Screens access data through feature-facing hooks and operations. They do not call providers or execute SQL directly.
- Data adapters convert external representations to Mireqo models. Provider fields and database details do not leak into screens.
- Shared UI receives data and callbacks; it does not fetch or persist data. Shared formatting helpers keep dates, prices, and statuses consistent.
- Platform integrations stay behind focused boundaries so domain rules and reusable presentation remain independent of Expo APIs.

For example, `EventCard` receives saved state and an `onSave` callback. A feature hook connects that callback to the shared saved-events operation. The card does not maintain an independent saved-events collection.

## State ownership

| State | Owner | Lifetime |
| --- | --- | --- |
| Discovery collections, search results, event details | Catalog operations with TanStack Query | Session cache with refresh |
| Saved membership and saved event snapshots | Shared local-data layer backed by SQLite | Across app restarts |
| Selected city, interests, appearance, recent searches, reminder choice | Shared local-data layer backed by SQLite | Across app restarts |
| Search input, applied filters, draft filters, browsing position | Relevant screen or navigation context | Preserved during navigation and tab switching |

Onboarding completion is not stored: a stored area means it is done (see Onboarding).

Do not copy all categories into a single global store. A reactive in-memory view of persisted data must be coordinated by the shared local-data layer; individual screens must not create competing authorities.

Applied Search filters remain independent of Discover filters. The active location is shared across discovery unless the user explicitly makes a location-specific search. Changing location does not clear saved events or interests.

Restoring the full browsing session after a process restart is outside the MVP. Returning users normally enter Discover.

## Data access

### Event catalog

The catalog exposes operations for discovery collections, search and filtered listings, pagination, and event details. Its callers work with Mireqo models returned by the backend catalog API, independent of external source formats.

```text
Search screen
  → search hook
    → TanStack Query
      → event catalog operation
        → Mireqo REST API → backend catalog query
```

- Validate incoming data at runtime; TypeScript types alone do not validate API responses.
- Maintain stable identities across collections, details, and saved entries.
- Include all result-affecting inputs in query identity, such as location, query, filters, and ordering. Keep pagination associated with the correct query.
- Prevent older requests from replacing results for a newer query or location. Use request cancellation where available and correct query identity regardless of cancellation support.
- Apply search and filter semantics through the catalog contract. Filtering only a downloaded page must not be presented as a complete filtered result set.
- Document provider limitations. Unsupported filters and missing ranking signals must not produce misleading results or invented popularity.
- Keep successful discovery sections visible when another section fails. Refresh and pagination failures should preserve usable results with appropriate recovery actions.
- Configure app lifecycle and network connectivity integration centrally for TanStack Query. Connectivity signals do not replace handling actual request failures.

External provider integrations and private credentials belong on the backend. The mobile application queries the Mireqo API rather than individual providers. Saved membership and preferences remain local; this backend decision does not add accounts or synchronization.

### Local user data

Shared operations own saving, unsaving, preference updates, and local reads. SQLite stores this data behind those operations, with versioned migrations.

Saving follows this flow:

```text
Save control
  → shared saved-events operation
    → immediate shared UI update
    → SQLite transaction storing membership and event snapshot
    → confirm success, or reconcile state and report a recoverable failure
```

Saving and unsaving update every screen immediately. If persistence fails, restore the appropriate prior state without overwriting a newer user action. Coordinate overlapping operations so an older completion cannot undo the user's latest intent.

Remote refreshes may update event information, but never own saved membership. Refreshing an event and removing it from Saved must not accidentally recreate a saved entry.

### Offline behavior

- Cache Discover and Search results during the session and preserve useful loaded content when refresh fails.
- Persist enough event information with each saved entry to view it after restarting offline. A snapshot is last-known information, not a guarantee that the event is unchanged.
- Refresh saved snapshots when current information becomes available, without changing saved membership.
- If a provider removes an event, retain the saved entry and explain that current details are unavailable. Do not equate an unavailable response with cancellation.
- Retain the snapshot's last successful refresh timestamp. Communicate stale/offline information appropriately.
- Offline Saved must remain usable if remote images cannot load; use the shared image fallback. Downloading an entire city's catalog is outside the MVP.

## Backend catalog and imports

```text
External event sources
  → source adapters
  → validation and normalization
  → conservative duplicate matching
  → PostgreSQL/PostGIS catalog
  → Fastify REST API
  → mobile catalog operations
```

### Responsibilities and boundaries

- Source adapters handle provider-specific fetching and mapping into the shared backend event model. Preserve provider references and field provenance; validate external data at runtime.
- Import processing owns normalization, matching, and repeatable updates. Keep it separate from HTTP route handling. Every write of an event must set `order_key` with `orderKey()`: date filters read only that key, so a wrong key hides an event or lists it on a wrong day, and the database does not check it (see Catalog queries below).
- Catalog modules own event identity and selection rules. Database-access modules expose focused operations, such as searching events or upserting a source record.
- The API queries the stored catalog. `/v1/areas` lists the browse areas; events belong to exactly one of them. Pagination uses local schedule-date/time keys with stable event ID; date-only sorts before exact times on that date and unannounced last. `/v1/discovery/context` and `/v1/discovery/events` implement date/category/collection filtering. Additive `/v1/events/:eventId` supplies global-ID details independently of discovery eligibility. Additive `/v1/event-details?id=...&id=...` supplies the same details for 1 to 50 IDs from one SQL statement, together with the IDs that the catalog does not have; an event whose stored data is invalid is in neither list, and the API logs its ID. Its path is outside `/v1/events/`, where any name is a valid event ID. Additive `/v1/search/events` searches one area by keyword, date, categories, price and time of day, using discovery's signed context, calendar rules and catalog order; it matches text and counts in SQL before pagination. Both event listings check the request first and then send one SQL statement, so the area, the total and the page come from one snapshot in one trip to the database, without a transaction. Date conditions are ranges on the indexed `order_key`, so past events are not read; text conditions read the stored `search_text` column (see Catalog queries below). Geographic lookup and later ranking remain pending.
- Keep Kysely queries and explicit SQL inside backend data-access modules. Parameterize values and allowlist dynamic identifiers and ordering options. Group related writes into transactions.
- Versioned migrations define the database schema. Keep Kysely schema types aligned with migrations; type checking is not a substitute for testing actual PostgreSQL/PostGIS queries.

### Scheduled imports

Start with scheduled batches, without a dedicated queue service. Each source has an adapter and refresh schedule. Record import progress and failures in PostgreSQL. Repeated imports must safely update existing records rather than duplicate them; enforce at most one active import per source across worker instances. Failures and retries are independent per source.

The foundation uses session advisory locks on dedicated database connections and reconciles abandoned running records as interrupted after ownership is recovered. Provider-specific retry policies, batch sizes, schedules, stale-data thresholds, and any additional production recovery requirements must be settled in implementation planning against actual provider limits. Continue serving the stored catalog during source outages. Local fixtures support development without live provider access; they do not establish live-provider compatibility.

### Identity and duplicate matching

- Assign stable Mireqo IDs to catalog events. Retain each provider's event ID and source record separately, linked to the catalog event.
- Automatically merge only when strong evidence identifies the same event. Title alone is insufficient. Keep uncertain matches separate initially.
- Separate performances remain separate events even if their titles and venues match. Exact handling of multi-session source records remains open.
- Preserve field provenance. Define precise matching rules after examining selected providers' data.
- Verify permitted storage, reuse, and imagery handling for each source before integrating it.

### Conflicts and freshness

- Define source priority explicitly, with field-specific rules when needed. Fetch recency alone does not establish accuracy.
- Record each source record's last successful fetch and provider update timestamp when available.
- Preserve existing values when an import omits a field, unless the source explicitly indicates removal. The source adapter must distinguish omission from explicit removal according to provider semantics.
- Cancellation and postponement require explicit status evidence. Missing records and failed requests do not establish either status.
- Serve last-known catalog information during outages. Define refresh intervals and stale-data behavior per source after assessing capabilities and usage limits.

## API contracts

Use REST under `/v1`, with an OpenAPI specification. Shared request and response schemas in `packages/contracts` are the source for runtime validation, inferred TypeScript types, and API documentation. TypeBox supplies the shared runtime schemas and inferred types, the Fastify TypeBox provider connects route types to those schemas, and @fastify/swagger generates OpenAPI from the registered route schemas.

- Validate incoming requests on the backend and responses at the mobile data boundary.
- Expose stable Mireqo IDs and the public event model; keep provider records and database details internal.
- Use cursor-based pagination with deterministic ordering. Define cursor behavior and ordering for each listing contract.
- Use a consistent error format with a machine-readable code and readable message.
- Apply complete search and filter semantics on the backend, before pagination; mobile filtering of a downloaded page is not a complete result set.
- Plan API changes together with affected mobile consumers, validation, OpenAPI output, and compatibility implications. Do not assume all installed clients update at the same time.

## Shared event model

The exact schema will follow the catalog contract. Preserve these distinctions:

| Concept | Rule |
| --- | --- |
| Identity | Stable event ID; never derive identity from a title or list position |
| Schedule | Distinguish exact times, date-only schedules, and unannounced schedules; retain event time zone |
| Price | Explicit free, fixed, starting-at, range, and unknown states; include currency where applicable |
| Status | Keep cancellation/postponement separate from temporal classification such as upcoming or past |
| Missing fields | Represent absence explicitly; use shared presentation rules instead of fabricated values |
| Snapshot freshness | Retain the last successful refresh timestamp |

Date filters such as Today, Tomorrow, and This Weekend use the selected location's time zone. Event times display in the event's local time zone. Do not silently use the device's time zone for either rule.

Temporal classification, price interpretation, and other shared product rules belong in pure TypeScript functions. Keep the clock explicit in time-dependent rules so boundary cases can be tested deterministically.

Known end times classify an event as Past at end equality. With no end time, Past begins after the event-local day and is labeled Date passed; undated events stay in a separate Upcoming group. Cancellation/postponement remains independent. Multi-session identity is still deferred. Do not invent missing times.

## Navigation

Use Expo Router with this conceptual hierarchy:

```text
Root navigation
  Onboarding
  Main tabs
    Discover → Event lists
    Search
    Saved
    Settings → Preference screens
  Event Details
  Location selector
```

- Event Details is one shared route opened above the current browsing context. Back restores the originating screen, query, filters, and browsing position.
- A direct event link without browsing history has Discover as a fallback destination. Public link hosting and domain configuration remain undecided.
- A link that leads to no page shows `src/app/+not-found.tsx`, which is inside the root layout and so has Mireqo's colors and state. Expo Router's own list of pages, `/_sitemap`, is turned off in `app.json` because it closes a release build.
- Pass event IDs rather than complete event objects in routes. Validate incoming parameters and handle invalid or unavailable events gracefully.
- Preserve each tab's browsing state independently. State preservation must be implemented and tested, not assumed from the router.
- Keep filter selections in a draft until Apply. Dismissing the filter surface discards unapplied changes.
- Keep feature screens outside `src/app/`; route files and layouts are the only files placed there.
- Respect Android back behavior and iOS navigation gestures. Do not introduce additional primary destinations beyond the four specified tabs.

## UI and styling

- Define shared theme tokens for colors, spacing, typography, and shapes, including light and dark appearance.
- Build reusable primitives such as buttons, text, chips, and loading states.
- Compose shared event components such as `EventCard` and `EventResultCard` from those primitives.
- Keep screen-specific components inside their feature until reuse is demonstrated.
- Centralize formatting so dates, prices, and statuses read consistently across screens.
- Use platform-specific components where native interaction differs while preserving product behavior.
- Treat accessibility as part of component contracts: labels, selected states, text scaling, and touch targets.

### Worklets

`react-native-worklets` is installed (`package.json` lists it, and without that entry `react-native-drawer-layout` would bring it back) but left out of every bundle that Metro makes, development builds included. As soon as it loads, it starts a frame loop that never stops, also while the phone is locked. Mireqo does not use it, but on Android `expo-router` loads `@expo/ui`, which loads Worklets if it can. The iOS bundle never contained either; the rule applies there too, so that both platforms refuse the same imports. The block in `apps/mobile/metro.config.cjs` makes it "not installed": `@expo/ui` then works without it, and any import that must have it (Reanimated, `expo-router/drawer`) stops the build with a message.

Native stack, tabs, `Modal` and React Native's `Animated` do not need Worklets. A `no-restricted-syntax` lint rule in `apps/mobile/eslint.config.cjs` reports what would otherwise fail silently: `'worklet'` callbacks, an optional `require`, and any import of `@expo/ui`, some parts of which throw or do less without Worklets. An `@expo/ui` part that works without them may be allowed on its line with an ESLint comment; on iOS its native code is missing too (next section). To adopt Reanimated or Worklets, remove the block, the lint rule and `scripts/worklets.test.mjs`, and measure the idle cost again. Remove them too when Worklets no longer keeps an idle loop running. Their native code is also left out (next section), so take them off that list and build the native app again.

### Unused native modules

Expo autolinking builds the native half of every installed package into the app, even when the JavaScript bundle never loads it. `expo.autolinking` in `apps/mobile/package.json` leaves out those that the bundle does not use:

| Package | iOS | Android |
| --- | --- | --- |
| `@expo/ui` | Left out | Kept: `expo-router` loads it |
| `react-native-reanimated`, `react-native-worklets` | Left out | Left out |
| `react-native-gesture-handler` | Left out | Left out |

The packages stay installed, because `expo-router` and `react-native-drawer-layout` depend on them. On iOS, the pod of Gesture Handler requires that of Worklets whenever the package is installed, so putting Gesture Handler back means putting Worklets back too; otherwise `pod install` fails.

`apps/mobile/metro.config.cjs` reads the same list and refuses to bundle a left-out package on that platform, with a message that says what to change. An optional `require` gets "not installed", which is then true. To use one of the packages, remove it from the list and build the native app again; for Reanimated and Worklets, follow the previous section as well. The Worklets block there is separate on purpose: linking its native code again, for example for Gesture Handler, must not bring the frame loop back.

## Languages

Mireqo is in English and in the Spanish of Mexico, spoken to as "tú". `src/text/language.ts` takes the first of the phone's languages that Mireqo has; any Spanish counts, and without one of the two it is English. There is no switch in the app: the phone's settings change it, on iPhone and Android 13 or newer also for Mireqo alone.

- `src/text/en.ts` and `es.ts` hold the texts, grouped by screen, and every module may use them through `src/text`. `es.ts` has the type of `en.ts`, so a missing translation fails the type check. The lint rule `mireqo/text` reports a text written anywhere else.
- The language is fixed for as long as the JavaScript runs, so constants and stores may hold texts. iOS restarts an app whose language changes. Android does not, so `bootstrap/useLanguageRestart` loads the app again; stored data stays, and scheduled reminders are replaced because their text differs.
- Dates, times and prices are formatted with `locale` (`en-US` or `es-MX`). A format whose result is used to calculate or compare passes `'en-US'` and must not follow the language.
- The server sends area names and categories in English only. `domain/names` translates them when they are shown, also in events saved earlier, and shows an unknown name as it came. A new area or category needs its Spanish name there. Searching for a category's Spanish name as free text finds only events that contain the word.
- React Native says some roles and states itself. On an iPhone it has them only in English, so a control that is a radio button or checkbox, or that is checked, expanded or busy, passes them through `ui/spoken`.
- Events stay in the language of their source. The demo events are in Spanish.
- `app.json` declares both languages to the systems through the `expo-localization` plugin, and `apps/mobile/locales/es.json` holds the Spanish text of the iPhone's permission questions.

## Verification boundaries

Follow the proportionate verification policy in [implement_new_feature.md](implement_new_feature.md#verification-and-completion). The architecture should make these behaviors independently verifiable:

- Domain rules: time-zone boundaries, incomplete schedules, price states, and event status.
- Catalog adapters: runtime validation, stable identity, missing fields, query/filter semantics, and pagination.
- Backend: API validation/error contracts, combined filters and pagination, PostgreSQL/PostGIS queries, schema migrations, and mobile/API integration.
- Imports: normalization, repeatable updates, duplicate matching, conflict selection, source failures/retries, freshness, and prevention of overlapping imports.
- Local persistence: migrations, transactional saves, restart hydration, and failure handling without lost user intent.
- Feature integration: shared saved state, stale search responses, partial failures, and offline snapshots.
- Navigation and UI: tab/back continuity, direct event entry, filter drafts, appearance, accessibility, and relevant Android/iOS behavior.

## Open decisions

- Event sources, launch coverage, city lookup source, provider capabilities, and permitted data reuse.
- Production hosting and deployment; API operational limits and abuse controls.
- Further catalog contracts/schema and provider-specific dependencies. Foundation uses pg, TypeBox/Fastify Swagger, Kysely Migrator, and manually synchronized schema interfaces verified by integration tests.
- Source-specific matching/priority rules, schedules, stale-data thresholds, retry policies, and additional production recovery requirements beyond the implemented dedicated-session locks and interrupted-run reconciliation.
- Concrete API/schema details and remaining date/session semantics identified above.
- Public event-link domain and hosting, if used.
- Release distribution and physical-device signing workflow, tracked separately from the local foundation in [build.md](build.md).

Optional product features remain optional under the specs. These open decisions do not authorize adding authentication, synchronization, push notifications, or other deferred functionality.

## Technical references

- [Expo Router](https://docs.expo.dev/router/introduction/) and [route conventions](https://docs.expo.dev/router/basics/notation/).
- [TanStack Query React Native integration](https://tanstack.com/query/latest/docs/framework/react/react-native).
- [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/).

Consult documentation compatible with the versions pinned in the repository.

## Implemented backend foundation

The Fastify factory is separate from process startup. The worker has no live adapters. The advisory lock key is a hash of the source ID. If two sources ever share a hash, one can be skipped for a round while another worker process runs the other. Two imports of one source still cannot overlap. A job's data and its recorded success are saved in one transaction.

When a request fails with 503 or 500, the API logs the type, code and place of the original error, but not its message, which can hold stored data. The API and the worker log a lost database connection with the code `DATABASE_CONNECTION_LOST` and connect again for the next query.

## Implemented Discover slice

`bootstrap/AppProviders` owns Query lifecycle/connectivity and the SQLite preference store. When `expo-network` reports the connection back, failed requests of open screens are sent again once, unless the answer would be the same (refused or unreadable), the app is in the background or covered on iOS (returning to it renews them), or only a next page failed (it keeps its button). `bootstrap/DiscoverExperience` composes independent Discover and location features; routes remain thin. Responses are runtime-validated before Query cache insertion; query keys include area, cancellation prevents wasted requests, and serialized preference writes preserve the latest intent. Hydration finishes before event lookup. Unknown stored areas return to selection; failed local writes surface recovery. Event catalogs are not persisted; [State ownership](#state-ownership) lists what is.

Migration003 adds indexed exact area membership, JSON event summaries with identity/discriminant constraints, and stable demo source references. Explicit `db:seed:demo` transactionally updates only reserved demo identities. Serving and seeding refuse production and targets outside allowlisted local development/test databases. The empty worker source registry and operational import records remain unchanged. Original bundled art is illustrative, not provider imagery. Demo provenance and seed reference date appear on Discover; reads never advance fixture dates.

## Discover date and collection flow

Discover uses Today, Tomorrow, This Weekend and This Week in the selected area’s calendar. Default eligibility excludes exact starts before the browsing reference instant, includes date-only events through their full day, and places unannounced dates last. Explicit date filters include their complete local days and exclude unannounced schedules. Temporal collections appear only under the default date choice; Free Events and Music combine with the selected date. General results and the four initial categories remain reachable.

The backend issues an opaque signed context containing area/dataset identity, effective instant, local date and a 24-hour expiry. Section previews and full-list pages share that token. Cursors bind the complete filter context and a boundary row inside the filtered SQL result. API restarts, dataset changes and expiry require a fresh context. These process-local signing semantics apply to the single-process local demo API, not a production multi-instance deployment contract.

A session provider owns the Discover date and area context. Manual refresh, a return from the background and selected-area local midnight request a fresh server context. An app that was only covered on iOS, such as by Control Center or a permission dialog, asks for one only if a request on an open screen failed or is still under way. Midnight is that of the API's clock, estimated from the last context, and each new day is asked for once. Date/filter changes reset incompatible data identities; changing area retains the date choice. Independent section queries retain same-scope content with a stale message if a newer generation fails. Category and collection lists are native stack routes carrying validated identifiers, not event objects; the parent stays mounted with its position and date intact. Each full list begins at the first event, not the preview continuation. Previews and sections read `/v1/discovery/events`, except Recommended For You (see Interests); full lists read the search endpoint (see Discover list filters).

While a launch with a stored area loads `/v1/areas`, the session provider already asks for that area's context, so the sections wait for one round trip instead of two. The list of areas stays the authority: until it confirms the area, neither the early context nor its error is shown. An early context serves only the attempt at the areas it was asked with: each new attempt drops it first, and so does an answer that took over 30 seconds, because the app was away.

## Event Details and Saved Events

`AppProviders` composes one reactive saved store backed by namespaced SQLite tables in `mireqo.db`; preference tables remain separate and intact. Serialized atomic writes expose optimistic changes to every subscriber, track per-event intent revisions, and reconcile a latest failed write against confirmed persisted state with retry. Detail refresh cannot create membership, overwrite a newer membership intent or take the place of a removal that waits for its retry. A stored row that cannot be read stays on the phone, is counted in Saved until a write has replaced it, and does not hide the others. The store, the cards of lists and Event Details choose with the same rule (`newestEventSnapshot`): the event as last seen, with the newest known details that still fit its date and place. A stored time that is still to come was taken before the phone's clock was set back, so it counts as old. Lists and Search show a storage error once, below the content (`useSavedProblem`), not on each card. A card of Discover, a list or Search subscribes only to its own event (`useSavedEvent`), so saving draws only the cards of that event; Saved and Event Details read the whole state (`useSaved`). Snapshot validation uses shared contracts. Summary-only snapshots carry capture time; successful details carry their own refresh time. Errors keep prior snapshots and freshness.

A details response is accepted only for the requested event ID. Native sharing and HTTPS links are behind `data/event-actions`. Demo events link only to example.org, labeled `Open demo page`; location lookup requires venue and address.

Saved hydrates without remote area/context dependencies, defaults Upcoming with undated group, and presents Past in reverse chronological order. Temporal labels refresh at event boundaries and on return to the tab or the app. `useEventClock` compares the clock with the nearest boundary each second, so that a changed phone clock is noticed too, and renders only when an event changes state; it stops while Saved is behind another tab or the app is in the background. Behind an event opened from Saved it goes on, because swiping back on iOS shows Saved before it has focus. Its cards are memoized and draw again only for their own event. What follows from a snapshot alone, such as its place in the order, is computed once and kept with it, so replace snapshots instead of changing them. Reuse `Intl` formatters through `domain/formatters`, because building one is slow on phones. Saved refresh asks for the current saved IDs in batches of 50, one batch after another, and guards each event of a response with its membership revision at request start. An open Event Details page uses the revision at arrival instead, so that an event saved meanwhile gets its details too. The store applies a batch with one publication and one SQLite transaction; if that transaction fails, the whole batch returns to its stored state and can be retried. A failed batch, a missing event or an invalid item keeps the old snapshots and is counted. Each request has a 15-second limit of its own and is not repeated as described under Lost answers. A batch of more than 10 events that reaches it is asked for again, with new revisions, in batches of 10, which stay for the rest of that refresh; when a smaller request reaches the limit, the refresh ends and counts all remaining events as failed. So a slow link recovers and a dead server costs at most two limits in a row. Saved does not synchronize to the backend or download images.

## Lost answers

All catalog requests are GETs without side effects through `request()` in `data/catalog.ts`; keep it so, because it may send one twice. `data/patient-get` sends the same GET once more when no response headers have arrived after 8 seconds. The first complete answer wins, and a refusal (400, 404 and any other 4xx except 429) from either attempt is final. An attempt that fails (429, 5xx, a lost connection, a broken body) ends the request only when no other attempt is running; before the repeat that means at once, as without it. When the first request starts to answer with a success, the repeat is cancelled, so a slow link carries one body. After 30 seconds, body included, both attempts are cancelled and the screen shows its usual error with a retry. Shorter limits failed cold launches on links with a 5-second round trip that work with this one. The repeat relies on the API refusing a request that waits 1.5 seconds for a database connection: with an endless queue the repeats would make an overload worse, so look at them again before removing that limit.

The saved refresh keeps its own 15-second limit and its smaller second request instead: it passes `ownLimit`, and its requests are sent once.

## Catalog queries

`catalog_events.order_key` starts with the event's local date, and the existing `(area_id, order_key, id)` index serves both the order and the date conditions. Only today's exact times are compared with the context's instant. This relies on two rules: every write sets `order_key` with `orderKey()`, and events use the time zone of their area. The contract allows a single zone for both; a second zone needs a key in the area's zone first, and a unit test fails as a reminder.

Migration005 adds `search_text`, a stored generated column with the words of the title, venue, neighborhood, category and description, normalized by the same rule as the query (`normalizeSearchText`). PostgreSQL maintains it, so seeds and imports write events as before. Its SQL is frozen in the migration. Catalog queries name their columns, so the text never leaves the database. See [build guidance](build.md) for PostgreSQL upgrades.

## Mobile Search

Search is the middle tab, composed in `bootstrap/SearchExperience`. `bootstrap/AreaGate` gives Discover and Search the same area selection; the area and browsing context are shared, while the submitted query and applied filters are state of `features/search` and last until the app process ends. Each result request names the area, context and every condition; a response is accepted only when its area, context and query echo match. Loaded results are retained across a context renewal of the same selection only, and the first load in the new context asks for as many events as were loaded, over several requests when needed, so a renewal does not shorten the list (`data/search-results`). Header notices do not change while the header is out of view, and the pull spinner shows only for a pull, so an update does not move the rows being read. A custom date is applied only for the days that remain on the context's local date; once all have passed, it is left out and the screen says so. Screens keep the last known date while another area's context loads or fails. On every screen the pull spinner shows only for a pull (`ui/usePullRefresh`): on iOS, turning it on from code moves the content. In Saved and Event Details a tapped refresh shows on its button instead.

The calendar takes "today" from the browsing context. Recent searches (at most 8) are one row of the existing `mireqo_preferences` table, accessed with the selected area through `data/preference-sqlite`. That table and the saved events table are each created and versioned by `data/local-database`.

## Discover list filters

`features/discover/EventListScreen` reads `/v1/search/events` without a query, through the same `data` operation as Search. `domain/list-filters` turns the route scope into the condition the list is named after (for Recommended For You, the interests), which is fixed, and the starting filters, which include a date chosen on Discover. Applied filters are state of the mounted list: they are not in the route, do not reach Discover, Search or another list, and are discarded when the list is left. Cached results are keyed by browsing context, area and criteria, so identical requests from Search and a list share them. Context renewal and passed custom dates behave as in Search. A backend integration check holds the two endpoints to the same events and order for every Discover scope.

## Interests

`features/interests` is the selection screen, behind the thin `/interests` route above the tabs. `data/interests` stores the chosen categories in the `interests` row of `mireqo_preferences`; it, recent searches and the selected area share `data/preference-list` for loading, ordered writes and retry. Changes made before the stored list has loaded are kept and applied to it, except for the area, where they are dropped. The area is stored as plain text, not as JSON, because phones already hold it like that. Stored values are reduced to known categories in catalog order.

Recommendations are an ordinary category filter on `/v1/search/events`; the API stores nothing. An empty category list means every category there, so Discover asks only once stored interests have loaded and at least one is chosen. The two-event preview has its own `recommended` query key, outside the paged `search` entries, and builds its request with the same `domain/list-filters` rules as the full list. That list receives the interests as one validated route param and keeps them while open.

## Onboarding

`bootstrap/RootNavigator` owns the root stack and decides once per process which routes it has. It draws nothing until the stored area has been read; until then the phone shows the launch screen, which the root layout keeps (`expo-splash-screen`) and `RootNavigator` hides once the first screen is drawn. A successful read that finds no area makes the person new; a failed read does not, so the existing area selector and its retry are shown, and a later successful retry decides. The decision is kept outside React until onboarding ends, because step 2 stores the area while step 3 is still to come.

`Stack.Protected` gives a new person the `onboarding` stack (Welcome, area, interests) in place of the tabs, `/interests` and `/about`, and removes it from history when onboarding ends. `/event` is not protected, so event links open first; leaving one returns to Welcome. The steps reuse the location selector and the interests screen (`bootstrap/OnboardingExperience`); Welcome is in `features/onboarding`.

## Current location

`Use My Location` is part of `LocationSelector`, so it is on every screen where an area is chosen. `data/device-location` is the only user of `expo-location`: after a tap it asks for permission while the app is in use, looks once and gives up after 10 seconds. `domain/area-finder` compares the place with the boundaries in `domain/area-boundaries.json`, on the phone. The location must not be stored, logged or sent anywhere, because About promises that. An area found this way is chosen like one from the list; outside every area, the closest one is only offered.

`scripts/area-boundaries.mjs` writes the boundaries from INEGI's web service, simplified to within 50 meters. A new area in the backend's `areaIds` needs a line there too; `scripts/area-boundaries.test.mjs` fails until it has one. INEGI asks for credit, which About gives.

## Add to calendar

`domain/calendar-entry` turns a snapshot into the entry, or into nothing when the event has no sure date still to come. `data/device-calendar` is the only user of `expo-calendar` and opens the phone's own window for a new entry, which needs no permission on Android and since iOS 17; the button is not shown on iOS 16. Only `expo-calendar/legacy` has this window without a permission.

The package's plugin runs even when `app.json` does not name it, and adds the Android permissions to read and change the calendar. `android.blockedPermissions` takes them out again: keep it. The iPhone's texts for calendar and reminders are there only because Apple can ask for them; Mireqo never shows these questions.

A whole day is midnight to midnight for Android, in UTC and with the zone UTC in the request: without the zone, a calendar can read it in the zone of the phone, which is the day before in Mexico. An iPhone gets its own day.

## Settings and appearance

`features/settings` holds the Settings tab and the About screen, behind the thin `/(tabs)/settings` and `/about` routes. The tabs are Discover, Search, Saved and Settings. Settings is not behind the area gate, so it works without an area or connection; `bootstrap/SettingsExperience` gives it the area sheet (`bootstrap/AreaSheet`) that `AreaGate` uses too, and interests open the `/interests` route. Its Notifications group is for event reminders (below).

`data/appearance` keeps `system`, `light` or `dark` in the `appearance` row of `mireqo_preferences`, using `data/preference-list` (as a list of at most one). A missing or unknown value means `system`. It applies a choice with React Native's `Appearance.setColorScheme` (`unspecified` for `system`), so `useTheme`, native controls and the status bar follow; there is no separate theme context. The override lasts only for the process, so `bootstrap/AppearanceGate` renders no screen until the stored value is applied or its read fails. A failed read leaves the phone's appearance and offers a retry in Settings. The system launch screen still follows the phone.

The About privacy text describes current behavior. Review it when real event sources, accounts or anything else that changes what is stored or sent is added.

## Event reminders

Reminders are notifications scheduled on the phone with `expo-notifications`; there is no push, token or server part. `domain/reminders` turns saved snapshots, the chosen time and a clock into the changes to make, in each event's time zone, for the 50 soonest. `data/reminders` keeps the choice in the `reminders` row of `mireqo_preferences` (no row: never chosen) and applies those changes, one run at a time, after every change of the choice or saved events, at launch and on return to the app. It does nothing while either is unread, so that scheduled reminders are kept, except that Off removes them all without the saved events. The reminder of a saved event that could not be read is kept too. When loading saved events failed, reminders that are on are shown as failed, and `Try again` or the next return to the app loads them again. Each reminder's identifier is derived from its event ID, and only those are touched. One that is due but not yet delivered is left in place, because Android may deliver late.

`data/reminder-notifications` is the only user of the native module. Permission is asked only from `Turn on` in Saved and the Settings switch. On opening, events starting within 7 days are refreshed at most once an hour through `data/saved-refresh`, which the Saved refresh shares. `bootstrap/RootNavigator` opens a tapped reminder's event over Discover: it closes an open sheet (`ui/Sheet`), which iOS would keep on top, and returns to the Discover that is already open (`bootstrap/open-discover`), because navigating to `/` with a list open would add a second one.

`apps/mobile/without-push.cjs` removes the iOS push entitlement that the package adds. It is listed before `expo-notifications` in `app.json` so that it runs after it.
