# Retry on reconnect plan

## Goal

When requests failed because the connection dropped, the app asks again by itself once the phone is online. Today a person stays on an error until they press Retry, on Discover once for each section. Cause: `networkMode: 'always'` in `bootstrap/AppProviders` turns TanStack Query's reconnect refetch off.

## Approach

Set `refetchOnReconnect` for failed queries only. Settle by evidence:

1. The phone's network state reaches `onlineManager` on iOS and Android. If not, stop for a decision.
2. Which failures a person can see end in `status: 'error'`, and which should be covered.
3. A failed next page must not reload the loaded pages if a simple condition avoids it.
4. No request storm: a changing connection, a request already running, the app in the background, hidden screens. No repeat of permanent errors.
5. The change from error to loading to content breaks no focus or notice rule.

## Specifications

`spec/feature-spec.md` (error and offline states: never fail silently, recovery actions, keep usable content), `spec/ui-spec.md` 61 and 62.

## Limits

No new dependency. `data/patient-get.ts`, `catalog.ts`, `event-details.ts`, `saved-refresh.ts`, `search-results.ts`, `EventListScreen` and `SearchScreen` belong to other work in progress.

## Verification

Tests with the real `AppProviders`, routes and data modules that fail on `abcf721`; before and after with the real screens at 100 and 400 ms; one full check.
