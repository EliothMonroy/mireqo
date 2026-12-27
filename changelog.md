2026-12-27 — Load what failed without a connection as soon as the phone is online again, without pressing Retry. A failed next page of a list keeps its button. The "Retry refresh" message now leaves once the content has been renewed.
2026-12-27 — Stop the Android app from waking the phone's processor 50 to 60 times a second after pressing Home or with the phone locked, by leaving out an animation package that Mireqo does not use. Nothing gets faster on screen, and iOS never had this. After updating, clean an existing local Android release build once.
2026-12-27 — Stop endless loading when the server's answer gets lost: the app asks once more after 8 seconds, and shows the usual error with a retry if nothing complete has arrived after 30. On extremely slow connections, content that needs longer than that now ends with the error.
2026-12-27 — Stop Saved from sorting and drawing all saved events again every second, also behind other tabs: it now changes only when an event ends or its day passes. Opening and changing a long Saved list and planning reminders take less work too.
2026-12-26 — Prepare search and date filters for a larger catalog: the words of each event are stored once instead of being worked out on every request, and past events are skipped. With today's demo events there is no noticeable difference. Run `pnpm db:migrate` before starting the new API.
2026-12-26 — Refresh saved events in groups of up to 50 instead of one by one, so that 20 or more saved events update about 10 times sooner on a slow connection, and a refresh ends when the server does not answer.
2026-12-26 — Give Mireqo its own app icon on iOS (light and dark) and Android (including themed icons) instead of the empty or default one.
2026-12-26 — Add event reminders: turn them on in Saved or Settings, choose 1 day before, on the day or 2 hours before, and tap one to open the event. They are scheduled on your phone and are off until you ask for them.
2026-12-26 — Add onboarding for a first launch: a Welcome screen, a choice of area and optional interests, then Discover. People who already chose an area go straight to Discover.
2026-12-26 — Complete the privacy information in About: what is kept on the phone may be in its backups, and the server is asked for the events you open or have saved.
2026-12-25 — Add a Settings tab to change your area and interests, choose a light, dark or system appearance, and read what Mireqo does with your data and which version you have.
2026-12-25 — Tell coding agents to run slow work in the background, wait for the actual condition instead of a guessed time, and report commands that finish without exiting.
2026-12-25 — Let the database integration tests pass on a busy machine by giving their connections longer limits than the API's, and end the run with the cause when its lock process fails to start.
2026-12-25 — Add `pnpm run android:ui`, which taps, types, reads and waits on the running Android app from one command, many times faster than `uiautomator dump` for each look at the screen.
2026-12-25 — Add Interests: choose the kinds of events you like from Discover, see them first under Recommended For You, and open the full list with filters. Choices stay on the phone.
2026-12-25 — Keep loaded events and the scroll position in Search and Discover's lists when returning to the app or refreshing, remove a chosen date once it has passed with a short notice, and fix a blank Search on Android after changing the area.
2026-12-24 — Fix the iOS app stopping at launch on iOS 27 when built with Xcode 27, by turning on Expo's scene support, and update the Expo packages within SDK 57.
2026-12-24 — Add filters to Discover's event lists: date, category, price and time of day, with removable chips and a count of matching events. The condition a list is named after stays fixed.
2026-12-24 — Add a Search tab on Android and iOS with keyword search, recent searches, and date, category, price and time-of-day filters including a custom date range.
2026-12-24 — Add a backend search API that finds events in an area by keyword and combines date, category, price and time-of-day filters, with totals and stable paging.
2026-12-24 — Run the full repository check on every pull request and push to main, fix the formatting that made it fail, and stop one Discover test from timing out on slow machines.
2026-09-30 — Center the large-screen product page so the headline and screenshots form one balanced column and the header spans the window.
2026-09-26 — Widen the product page on large screens so the intro and screenshots grow past the 1120px cap instead of sitting as a small centered block.
2026-09-19 — Compose the product website intro on large screens so hero copy sits beside start-aligned screenshot previews instead of leaving empty space and stretched card gaps.
2026-09-19 — Publish only apps/website/public to GitHub Pages after website page tests, instead of uploading the repository root.
2026-09-19 — Add a static mobile-first Mireqo product website in apps/website, using the approved Open City logo and in-app screenshot previews, with a local preview command and page tests.
2026-09-19 — Add the mobile-first Mireqo website brief, in-app screenshots, and approved Open City logo assets in shared root assets directories, referenced by the website handoff.
2026-09-18 — Add shared Event Details and local Saved Events with offline snapshots, consistent save controls, truthful event timing, native sharing and external demo/location actions, backed by additive catalog details and verified Android/iOS journeys.
2026-09-18 — Add Discover date shortcuts, categories and collections with context-bound backend filtering, paginated event lists, accessible loading placeholders and resilient Android/iOS browsing.
2026-09-08 — Add Discover area selection and persistent preferences, backend-served local demo catalogs with cursor pagination, truthful event cards, and recoverable loading/offline states on Android and iOS.
2026-09-07 — Establish the pnpm backend workspace with Fastify health/readiness/OpenAPI, shared contracts, PostgreSQL/PostGIS migrations and isolated tests, and a transactional import-worker foundation while preserving Android/iOS launch behavior.
2026-09-06 — Establish the Expo mobile foundation with pinned local tooling, architecture checks, automated tests, and verified Android/iOS development builds.
