# Development environment and builds

Mireqo uses local Expo development builds for Android and iOS. The workspace provides the commands below, including the first Discover slice and its explicit local demo catalog. Application boundaries are in [architecture.md](architecture.md), and code-change responsibilities are in [implement_new_feature.md](implement_new_feature.md).

## Toolchain and installation

Install [mise 2026.9.1](https://mise.jdx.dev/getting-started.html) once at user level and put its executable on PATH. No system-wide Node, pnpm, Expo CLI, Ruby gems, or JDK installation is required. Mise stores runtimes in its managed user directory; package and gem dependencies live in the checkout. Do not use global project-tool installations or commands that implicitly download unpinned tools.

| Tool                                               | Version authority                                        |
| -------------------------------------------------- | -------------------------------------------------------- |
| Node 24.20.0, Ruby 3.4.8, Temurin JDK 17.0.18+8    | `mise.toml`                                              |
| pnpm 12.3.4                                        | `package.json` `packageManager`, read by mise            |
| Expo 57.0.20, React Native 0.86.3, React 19.2.3    | `apps/mobile/package.json` and root `pnpm-lock.yaml`     |
| TypeScript 6.0.3, ESLint, Jest and Testing Library | `apps/mobile/package.json` and root `pnpm-lock.yaml`     |
| Prettier                                           | Root `package.json` and `pnpm-lock.yaml`                 |
| CocoaPods 1.16.2 and its dependencies              | `Gemfile` and `Gemfile.lock`                             |
| Bundler 2.6.9                                      | Bundled with the pinned Ruby; recorded in `Gemfile.lock` |

From the repository root:

```sh
mise trust
mise install
mise exec -- pnpm install --frozen-lockfile
```

For iOS, install the repository-local gem bundle:

```sh
mise exec -- bundle config set --local path vendor/bundle
mise exec -- bundle install
```

Keep mise on PATH during native extension builds. No shell activation is required for the explicit `mise exec --` commands. `mise.toml` is the only Node pin; do not add `.nvmrc` or `.node-version`. `packageManager` is the only pnpm pin. Intentional dependency updates may use `pnpm add`; commit the resulting lockfile. Fresh checkouts and CI use `--frozen-lockfile`. CocoaPods dependency changes likewise update `Gemfile.lock` deliberately.

## Host prerequisites

- **Android:** Android SDK platform 36, build-tools 36.0.0, platform-tools, and an emulator with a suitable system image or a connected development device. Gradle obtains additional pinned native components such as the NDK on first build; accepted Android SDK licenses and network access are required. Use Android Studio's SDK Manager for initial SDK/device setup.
- **Android SDK path:** set `ANDROID_HOME` (or `ANDROID_SDK_ROOT`) when needed. Native commands default to `~/Library/Android/sdk` on this macOS setup. Other hosts must configure their SDK path explicitly.
- **Java:** mise selects JDK 17 and provides `JAVA_HOME`; no manual system JDK symlink is necessary.
- **iOS:** macOS, Xcode 26.4 or newer, command-line tools selected for that Xcode, completed first-launch setup, and an installed simulator runtime compatible with Xcode. The validation host uses Xcode 27.3 with iOS SDK 27.3. Xcode's installed SDK and an entry under “Other Installed Platforms” are not sufficient if Platform Support is missing. In Xcode Settings > Components, install the iOS entry under **Platform Support**. `xcodebuild -downloadPlatform` may install only the runtime; verify Platform Support if destinations remain ineligible.
- **iOS 27:** an app built with Xcode 27 must adopt the UIScene life cycle, or iOS 27 stops it at launch. `ios.enableSceneSupport` of `expo-build-properties` in `apps/mobile/app.json` turns this on. An `ios/` project generated before this setting must be regenerated clean: `mise exec -- pnpm --filter @mireqo/mobile exec expo prebuild --platform ios --no-install`, then the `pod install` command below. Remove the setting when upgrading to Expo SDK 58 or later.
- **Physical devices:** may require signing, trust, developer mode, or USB debugging. Simulator/emulator validation does not establish physical-device signing readiness.

Initial setup downloads runtimes, dependencies, native artifacts, and possibly emulator images. Subsequent local builds reuse caches. Cloud builds and Expo accounts are not prerequisites.

## Repository commands

Run commands through `mise exec --`, for example `mise exec -- pnpm run check`.

| Command                           | Behavior                                                                                                   |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `pnpm run doctor`                 | Read-only basic prerequisite report for JavaScript, Android and iOS; exits nonzero if any group is unready |
| `pnpm run doctor javascript`      | Report all groups but require only JavaScript readiness                                                    |
| `pnpm run doctor android` / `ios` | Require JavaScript and the selected native platform prerequisites                                          |
| `pnpm run dev`                    | Start Metro for the installed development app                                                              |
| `pnpm run android`                | Check prerequisites, generate native files if absent, compile/install/launch Android locally               |
| `pnpm run ios`                    | Check prerequisites and run the iOS build/install/launch under the repository CocoaPods bundle             |
| `pnpm run android:ui STEP...`     | Tap, type, read and wait on the running Android app; see "Driving the Android app" below                   |
| `pnpm run lint`                   | ESLint conventions and architecture import boundaries                                                      |
| `pnpm run typecheck`              | Strict TypeScript checking without emission                                                                |
| `pnpm run format:check`           | Prettier check without edits                                                                               |
| `pnpm run format`                 | Apply formatting to maintained application/tooling documents and code                                      |
| `pnpm run test`                   | Node tooling tests and Jest/Testing Library component tests, once                                          |
| `pnpm run check`                  | Build, lint, typecheck, format check, then tests; stops on failure; skips steps that already passed        |
| `pnpm run website`                | Serve the static product page from `apps/website/public` on 127.0.0.1:4173                                 |

GitHub Actions runs the full `check` on every pull request and push to `main` through `.github/workflows/check.yml`, installing only Node and pnpm from the repository pins with the mise release above; database integration tests and native builds are not part of that job.

`check` needs no simulator. Passing it does not prove native compilation or launch. Doctor never installs, repairs, regenerates, or changes shell configuration. It checks basic executable/SDK prerequisites, not Xcode Platform Support registration, every native build failure, or device availability. An iOS basic-prerequisite pass still requires the manual Platform Support check above.

Native commands forward arguments to Expo, for example:

```sh
mise exec -- pnpm run ios --device '<simulator UUID>' --no-bundler
mise exec -- pnpm run android --device '<device name>' --no-bundler
mise exec -- pnpm run dev
```

With `--no-bundler`, start Metro separately. For an Android emulator, `adb reverse tcp:8081 tcp:8081` connects its localhost to Metro when needed. A simulator can reach host localhost; a physical device needs an appropriate reachable network address. Use the default Metro listener for both platforms. With this Node/Expo combination, `--localhost` can bind only IPv6 while the generated bundle URL uses IPv4; avoid that flag if the app cannot reach Metro. The first native command installs the development build. JavaScript-only edits normally use Metro; rebuild after native dependency or configuration changes.

### Reusing native builds

`apps/mobile/build-cache.cjs` is an Expo build cache provider. After a Debug build for a simulator or an Android device, `pnpm ios` and `pnpm android` keep a copy in `~/Library/Caches/mireqo-native-builds` (`~/.cache/mireqo-native-builds` outside macOS). Later runs in any worktree with the same native inputs install that copy instead of compiling. The key is Expo's fingerprint of `app.json`, the app icons and autolinking (Android's one-color icon and notification icon are added here, because Expo leaves them out), every installed package version, and the Xcode version for iOS or the device architecture for Android. The app's own JavaScript is not part of it because Metro serves it. The two most recently used builds are kept for each platform.

- `--no-build-cache` ignores the copy and compiles. Use it after editing generated native files by hand.
- Release builds and `--scheme` builds always compile.
- A build is shared only if `pnpm ios` or `pnpm android` generated its `ios/` or `android/` project, and neither the native inputs nor that project have changed since. After a configuration change with an existing native project, regenerate the project as described below; the build then works as before but is not shared. To share it, delete the ignored `ios/` or `android/` directory first and let the command generate it.
- Direct `xcodebuild` and `gradlew` calls bypass this. Use `--device generic` with `pnpm ios` to build without a simulator.
- When connected Android devices have different architectures, the build is compiled and not shared, unless `--all-arch` is used.

### Driving the Android app

`scripts/android-ui.mjs` reads and operates the screen of a running emulator or development device, for native verification. Each argument is one step, and steps run in order until one fails:

```sh
mise exec -- node scripts/android-ui.mjs 'tap Filters' 'wait Apply filters' 'tap Price: Free' 'tap Apply filters' 'gone Apply filters' ls
```

Run it without arguments for the list of steps. Use it instead of `adb shell uiautomator dump`, which spends seconds on a new process for every read, and `wait` or `gone` instead of a fixed `sleep`. Put the steps of a journey in one command. `tap` waits for the element and for it to stop moving. `ls` right after an input step waits up to 5 seconds for something on screen to change. That can be the first of several changes, so put a `wait` for the expected content before it. Do the same before `shot`, which does not wait. `--timeout SECONDS` changes the 10-second limit of each step, and `ANDROID_SERIAL` selects a device when several are connected.

The first use compiles `scripts/android-ui/Driver.java` with the pinned JDK and Android SDK into `node_modules/.cache/mireqo` and starts it on the device from `/data/local/tmp`; it installs no app. It holds Android's only UiAutomation connection until 10 idle minutes pass, so run the `stop` step before using `uiautomator`, Maestro or instrumented tests. `type` accepts ASCII only. iOS has no equivalent yet.

## Native configuration and environment

`apps/mobile/app.json` and config plugins own lasting native settings. Generated `android/` and `ios/` are ignored. Ordinary native commands create missing projects but do not silently clean existing ones. After configuration changes, explicitly run:

```sh
mise exec -- pnpm --filter @mireqo/mobile exec expo prebuild --no-clean --no-install
(cd apps/mobile && mise exec -- bundle exec pod install --project-directory=ios)
```

SDK 57 `expo prebuild` cleans native directories by default. Omit `--no-clean` only deliberately after checking for manual native changes; the default deletes and regenerates native directories. Represent required changes in configuration/plugins first. Generated Podfiles/Gradle files are not the place for lasting edits.

`apps/mobile/.env.example` documents the optional public API URL; root `.env.example` documents backend settings. No credentials or provider configuration are required to launch. Local environment files are ignored. Anything bundled into the mobile app is public; private provider credentials belong on a future backend. Never commit caches, downloaded tools, build artifacts, `.bundle/`, `vendor/bundle/`, or secrets.

## Verification policy

Tests cover diagnostic readiness/mismatch handling, import boundaries, shared catalog validation, local preference serialization and recovery, Query area races/refresh/pagination, truthful event formatting and Discover recovery actions. Native verification remains separate from host tests.

ESLint enforces feature isolation and shared-layer imports. TypeScript uses strict mode and checked indexed access. Prettier excludes generated files and pre-existing guidance/specification documents to avoid unrelated formatting changes.

Native verification must record the actual emulator/simulator, OS, build command, launch result, and light/dark and enlarged-text checks. Device tests remain separate from host `check`. Physical-device, store signing, release distribution are outside local foundation scope. Current feature-specific results live in [implementation notes](plans/project-foundation/implementation.md) and independent testing records when available.

## Workspace and backend

The workspace contains `apps/mobile`, `apps/backend`, `apps/website`, and `packages/contracts`. Root mobile commands forward arguments to Expo from its application directory. Gemfile and the local bundle stay at root; native wrappers set BUNDLE_GEMFILE explicitly. Install from root with the frozen lockfile. `pnpm build` compiles contracts before backend and does not build the website. `pnpm check` builds, lints, checks types/format, and runs tooling, contracts, mobile, backend HTTP, and website page tests. Its build already type-checks contracts and backend with the same compiler options, so its typecheck step covers only the other packages; `pnpm typecheck` still covers all of them. The format check reuses Prettier's content-keyed cache in `node_modules/.cache/prettier`.

`pnpm check` records each step that passes, keyed by the content of the files it reads, the Node version and the installed packages, in `node_modules/.cache/mireqo-check`. Running it again on the same files repeats only the build and names the steps it did not run, with the time they passed. A change to Markdown repeats only the format check; any other change repeats every step. The record belongs to one worktree, so CI and new worktrees always run everything. Use `pnpm run check --force` to run every step, for example when looking for an unreliable test. Quote a skipped step as an earlier pass, not as a new run.

### Product website

`apps/website` is a static introduction page. Preview it with `mise exec -- pnpm run website` and open `http://127.0.0.1:4173/`. Website tests read the delivered HTML, CSS, and copied assets, start the preview server once on a free port, and do not require the API, database, or a native app. GitHub Pages publishes only `apps/website/public` through `.github/workflows/static.yml` after those page tests pass. Do not treat local `pnpm run website` as a production deploy.

Backend packages are pinned in their manifests: Fastify 5.12.3, Kysely 0.29.5 with pg 8.23.0, TypeBox 0.33.24 (compatible with the provider peer range), its Fastify provider 5.2.0, and Swagger 9.8.1. TypeScript remains 6.0.3. The pinned image currently reports PostgreSQL 17.5 and PostGIS 3.5.2. Node's built-in TypeScript stripping runs development commands; `pnpm build` produces executable JavaScript in package-local ignored dist directories. Contracts export platform-neutral source for Metro and built JavaScript for Node. Build contracts before standalone backend commands.

### Local services

Install Colima, Docker CLI, and Compose as host prerequisites. The verified host uses Colima 0.10.3, Docker CLI 29.8.0, Compose 5.5.1, and engine 29.5.2. On Apple Silicon start the dedicated profile with:

```sh
colima start --profile mireqo --vm-type vz --vz-rosetta --cpu 2 --memory 2 --disk 20
docker context use colima-mireqo
mise exec -- pnpm db:up
mise exec -- pnpm db:test:up
mise exec -- pnpm build
mise exec -- pnpm db:migrate
mise exec -- pnpm db:seed
```

`infrastructure/compose.yaml` pins official PostGIS 17-3.5 by immutable digest, using linux/amd64 and VZ/Rosetta on this host. Ports bind loopback only. Development uses port 54329 and persistent volume `mireqo_development`; isolated tests use port 54330, separate credentials/database, and disposable tmpfs storage. Example credentials are local development values only.

Two running databases use about 0.5 GB inside the VM, so 2 GB is enough. An existing profile keeps its size until it is stopped and started with the new value. Health checks run every second only while a container starts, then once a minute: each one starts an emulated process, and polling every two seconds kept a fifth of a core busy on an idle host. When no more database work is planned, run `mise exec -- pnpm db:test:stop` and `mise exec -- pnpm db:stop`, then `colima stop --profile mireqo` to return the VM's memory. Development data is kept. Check first that no other agent or worktree is using them.

| Command                                         | Behavior                                                                                              |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `pnpm db:up` / `pnpm db:stop`                   | Start/wait for or stop development database, preserving data                                          |
| `pnpm db:test:up`                               | Start isolated integration database                                                                   |
| `pnpm db:test:stop`                             | Stop the integration database; its data is disposable                                                 |
| `pnpm db:migrate`                               | Apply versioned Kysely migrations explicitly                                                          |
| `pnpm db:seed`                                  | Insert deterministic operational fixture seed if absent                                               |
| `pnpm db:reset --delete-local-development-data` | Destructively remove the fixed local development container and volume; recreate and migrate afterward |
| `pnpm api`                                      | Start API with optional root .env                                                                     |
| `pnpm worker`                                   | Start worker with optional root .env; no live sources                                                 |
| `pnpm test:integration`                         | Reset only allowlisted test schema; run real PostGIS/migration/import tests                           |

Copy `.env.example` to `.env` if overrides are needed. API defaults to 127.0.0.1:3000. `/v1/health` is database-independent, `/v1/ready` returns 503 until the database and migrations are ready, and `/v1/openapi.json` serves schema-generated OpenAPI. Common errors contain `error.code` and `error.message`; internal details are not returned. The local demo catalog exposes `/v1/areas` and `/v1/events?areaId=coacalco&limit=6`; responses include explicit demo provenance/reference date. Event limits default to 6 and cap at 30. Cursors bind area, order boundary and dataset version. Malformed/stale/cross-area cursors return 400, unknown areas 404 and catalog/database unavailability 503.

For mobile API use, iOS simulator reaches host localhost, Android emulator uses 10.0.2.2 or `adb reverse tcp:3000 tcp:3000`, and physical devices need a reachable host address plus deliberately configured HOST binding. Discover validates and consumes this API; it never replaces failures with local fake events. `EXPO_PUBLIC_API_URL` defaults to `http://localhost:3000`. EXPO_PUBLIC values are public; provider secrets never belong there.

The worker uses an empty source registry by default. Set WORKER_FIXTURE=success or fail deliberately to exercise a synthetic job; WORKER_INTERVAL_MS controls its local loop, not production provider policy. Session advisory locks serialize each source across worker processes; connection loss releases ownership and the next owner marks abandoned runs interrupted. Job writes are transactional and failures recorded without exception details. Graceful signals stop scheduling and close connections after active work.

### Schema and verification

Kysely migrations are authoritative; never edit applied migrations. Keep explicit database interfaces synchronized and verify real selected/inserted columns. Migrations and seeds never run implicitly on API/worker startup. Migration003 adds browse areas, catalog events and stable demo source records alongside existing operational import records/fixture counters. Explicit catalog seeding is separate from the operational seed and never runs on API or worker startup.

Start both databases, migrate/seed development, then run integration tests. Tests refuse non-loopback, wrong port/user/database, and URL override parameters before destructive SQL. They verify fresh and repeated migrations, upgrade preservation, spatial distance, transactional failure, independent source work, cross-process exclusion and crash recovery, readiness, and unchanged development records. Their connections allow 60 seconds per statement instead of the API's 2, so a busy machine slows them down without failing them. Test database reset destroys only test schema data; development reset requires the separate explicit flag above.

`pnpm check` does not require containers or devices; `pnpm test:integration` does require running databases. Native compilation and launch remain separate checks after workspace/native changes. Real integration tests cover exact area membership and tied cursor pages, invalid/stale cursors, migration upgrades, demo repeatability and rollback, unrelated-row preservation, contract/OpenAPI and catalog outage responses. Live providers and production hosting remain unverified and outside this slice.

## References

- [Expo SDK compatibility](https://docs.expo.dev/versions/latest/): SDK 57 targets React Native 0.86 and Android SDK 36.
- [Expo local development](https://docs.expo.dev/guides/local-app-development/) and [native generation](https://docs.expo.dev/workflow/continuous-native-generation/).
- [mise Node/package-manager configuration](https://mise.jdx.dev/mise-cookbook/nodejs.html).
- [CocoaPods Gemfile workflow](https://guides.cocoapods.org/using/a-gemfile.html).
- [Expo unit testing](https://docs.expo.dev/develop/unit-testing/).

Validate upgrades against the pinned SDK's compatibility data and repeat the relevant checks/native builds before changing the supported toolchain.

## Discover local demo workflow

After `pnpm build` and `pnpm db:migrate`, explicitly seed the catalog and start the API:

```sh
mise exec -- pnpm db:seed:demo 2026-09-18
mise exec -- pnpm api
```

The optional ISO reference date makes fixtures reproducible. Omitting it uses the Mexico City local date at this explicit invocation. API reads never reseed or move dates. Same-date reseeding preserves stable identities/content; changing the date invalidates old cursors so mobile can refresh. Only allowlisted loopback development54329 and test54330 database identities are accepted, with `NODE_ENV` other than production. Catalog routes return503 on other/production configurations. These are synthetic demonstration events, never production/live listings.

TanStack Query5.102.8, Expo SQLite57.0.2 and Expo Network57.0.1 are exactly pinned; SQLite/network versions match Expo57.0.20 bundled compatibility data. Rebuild both native apps after installing these additions. AppState focus and native connectivity are wired centrally; an HTTP failure alone never claims device offline. SQLite uses `mireqo.db` with a namespaced versioned migration and selected-area preference; catalog content persists only for the session. Artwork origins and native verification are recorded in [feature implementation](plans/discover-area-browsing/implementation.md) and [artwork notes](plans/discover-area-browsing/artwork.md).

### Discover collections and date-filter development

Stage 2 adds `/v1/discovery/context?areaId=coacalco` and `/v1/discovery/events?areaId=coacalco&context=<token>&date=default`. Discovery events accept optional category or collection, plus limit/cursor. Context responses provide the backend reference instant/local date and expiry; obtain one context and reuse it for all section/list calls in a browsing generation. Date values are `default`, `today`, `tomorrow`, `weekend` and `week`; initial categories are `music`, `market`, `art`, `outdoors`; collections are `today`, `weekend`, `free`, `music`. Category and collection are exclusive, and temporal collections require default date. The legacy `/v1/events` endpoint remains unchanged. Generated OpenAPI documents both interfaces.

The explicit demo seed now creates 198 records (66 per area) spanning a 14-day horizon, plus the original schedule/price/status variants. Reseed explicitly with a suitable reference date for native relative-date testing; old fixture dates do not roll with API reads. A refreshed context is required after reseeding or restarting the API, or after 24 hours. Mobile provides recovery while retaining loaded same-context content. Existing workspace install and native binaries remain compatible because this slice adds no dependency or native configuration changes.

`pnpm check` includes mobile session/filter/section/navigation-context tests and deterministic backend calendar/contract checks. `pnpm test:integration` also covers actual PostgreSQL combined filtering before pagination, context-bound cursors, exact/day/undated eligibility, expiry/clock changes, stable preview-to-list ordering, legacy compatibility and existing operational safeguards. See [implementation evidence](plans/discover-collections/implementation.md) for the native verification performed for this change.

### Search API development

`GET /v1/search/events?areaId=coacalco&context=<token>` accepts a context from `/v1/discovery/context`. Optional `q` (at most 80 characters with at least 2 letters or digits), `date` (`any`, `today`, `tomorrow`, `weekend`, `week`, `next-week`, or `custom` with `from` and `to` covering at most 366 days), repeated `category`, `price` (`any`, `free`, `paid`), `time` (`any`, `morning`, `afternoon`, `evening`, `night`), `limit` and `cursor`. Responses add `total` and the normalized `query`. Each query word must start a word of the title, venue, neighborhood, category or description, ignoring case and accents; only ASCII digits count as digits. Matching needs a UTF8 database with PostgreSQL 17's builtin `pg_c_utf8` collation, which the pinned image provides.

PostgreSQL keeps each event's normalized words in the generated column `catalog_events.search_text` (migration005), so apply `pnpm db:migrate` before starting the API; readiness checks the column. A text search compares the stored words of the events left by the area and date conditions. There is no text index: with about 40,000 upcoming events in one area (100,000 in the catalog) a search took 0.1 to 0.3 seconds, but on a very busy machine some passed the 2-second statement timeout. Near that size, consider a GIN index on stored words, which makes rare words fast at the price of more storage and slower writes (see [measurements](plans/search-index/implementation.md)). Migration005 rewrites the table and blocks its reads and writes meanwhile: the catalog answers 503 for less than a second with the demo events and for 21 to 46 seconds with 100,000. It also waits for, and then holds up, anything that is reading the table, so run it at a quiet moment. `pnpm db:migrate` therefore allows 10 minutes per statement instead of the API's 2 seconds.

The stored words follow the Unicode rules of the PostgreSQL version that wrote them. `normalize()` and `pg_c_utf8` belong to PostgreSQL itself and may change in a major version; `pg_upgrade` copies the old values, while a dump and restore computes them again. After a major upgrade with `pg_upgrade`, run `update catalog_events set summary = summary; vacuum analyze catalog_events;` and then the integration tests, which compare the stored words with the shared rule. A change to `normalizeSearchText` needs a new migration that replaces the column in the same release.

The mobile Search tab and Discover's full event lists consume this endpoint. It adds no dependency or native configuration, so an installed development build only needs Metro to serve the new JavaScript. Host tests cover its filter, calendar, recent-search, response-matching, screen-state and tab-navigation behavior; see [Search testing](plans/search-and-filters/testing.md) for the native results.

### Event Details and Saved Events development

Stage 3 adds `GET /v1/events/:eventId`, with colon-containing demo IDs URL-encoded, for example `/v1/events/demo%3Acoacalco%3A01`. Apply migration004 explicitly with `pnpm db:migrate` before API startup; readiness checks its new nullable details column. Existing rows remain readable with null details. Explicit `pnpm db:seed:demo 2026-09-18` supplies v3 synthetic metadata while preserving all198 IDs; reads never seed. Old cursors invalidate on deliberate v3 reseed. No dependency, lockfile or native configuration change requires a shell rebuild.

The mobile app now includes Discover and Saved tabs and `/event?id=...`. Saved uses namespaced `mireqo_saved_migrations` and `mireqo_saved_events` tables alongside selected-area preferences in `mireqo.db`. Core host checks cover temporal rules, saved write ordering/failure/retry, stale enrichment, detail/offline screens, control independence and safe native-action adapters. The saved refresh uses `GET /v1/event-details?id=<id>&id=<id>` for up to 50 IDs; an API started before that endpoint existed still works, one event at a time. Real SQL integration covers additive migration preservation and all198 detail responses, strict legacy compatibility and404/400/503 boundaries. Native persistence, tab/back behavior, share sheets and external launch remain separate checks recorded in [stage3 implementation](plans/event-details-saved/implementation.md).

### App icon

`apps/mobile/app.json` takes the app icons from `assets/brand/`; there are no copies in `apps/mobile`. Both development builds have to be made again once. A native folder generated before this change must be regenerated clean (`expo prebuild --platform <ios|android> --no-install`).

### Event reminders development

`expo-notifications` is a native dependency and `app.json` sets its Android icon and color, so both development builds have to be made again once. iOS needs no push capability: `apps/mobile/without-push.cjs` removes it, and no Firebase file is used. A native folder generated before this change must be regenerated clean (`expo prebuild --platform <ios|android> --no-install`). Jest replaces the native module in `apps/mobile/jest.setup.cjs`.

### Native modules left out

`expo.autolinking` in `apps/mobile/package.json` leaves unused native modules out of the app (see [architecture.md](architecture.md#unused-native-modules)). A development build made before a change to that list keeps working as long as the list only grew; after removing a package from it, make the build again. A native folder generated before the change must be regenerated clean (`expo prebuild --platform <ios|android> --no-install`), then `pod install` for iOS.

After upgrading Expo, React Native or a native dependency, check that the packages on the list are still unused. CI neither bundles nor builds the app, so make both bundles (`mise exec -- pnpm --filter @mireqo/mobile exec expo export --platform ios --platform android`) and both native builds, and open the main screens.

Archived helper handoff documents are excluded from formatting so historical evidence remains unchanged; all current source and feature records remain checked.
