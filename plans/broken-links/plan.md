# Broken links plan

Status: approved on 2026-12-29. Tasks are in [tasks.md](tasks.md), choices in [decisions.md](decisions.md).

## Goal

A link that leads to no page of Mireqo shows a page of Mireqo's own, with a way to Discover. Today it shows Expo Router's black "Unmatched Route" page, whose "Sitemap" link closes a release build.

References: ui-spec section 68 (an entry from outside must not end in an unusable navigation stack), feature-spec "All features should behave consistently when data is … missing", and architecture.md, "Navigation".

## Existing implementation

- Expo Router adds two pages of its own, `+not-found` and `/_sitemap`, beside the app's root layout. They have neither Mireqo's colors nor its providers.
- `/_sitemap` reads `window.location.origin`, which does not exist in a release build, so the app closes. It is reached from the "Unmatched Route" page and by the link `mireqo:///_sitemap`.
- An event link with an invalid ID already has its own message in `src/app/event.tsx`.

## Behavior

- The page has a title, one sentence and one button, in Mireqo's light or dark colors.
- The button is `Go to Discover` and leads to Discover with nothing behind it.
- Before onboarding has ended there is no Discover. The button is then `Continue` and leads to Welcome, or to the step that was open.
- The phone's own Back returns to the screen that was open before the link.
- `mireqo:///_sitemap` is a link that leads nowhere, like any other.

## Approach

- `src/app/+not-found.tsx`, a thin route inside the root layout, and `src/features/not-found/NotFoundScreen.tsx`.
- Turn off Expo Router's list of pages with its own option `sitemap: false` in `app.json`. It changes no native code. The fingerprint of the build cache changes with `app.json`, so the next native build compiles once more.
- No new packages. Backend, contracts, database, worker and stored data are not affected.

## Not included

- Guessing the page that was meant, or searching for it.
- Public web links and their domain (undecided in architecture.md).
- The message for an event link with an invalid ID.

## Acceptance criteria

| ID   | Criterion                                                                                                              |
| ---- | ---------------------------------------------------------------------------------------------------------------------- |
| AC01 | An unknown link, at any depth, shows Mireqo's page instead of Expo Router's, on a cold start and while the app is open |
| AC02 | `Go to Discover` shows Discover, and Back does not return to the broken page                                           |
| AC03 | For a new person, `Continue` leads to Welcome, or back to the open step with its choices kept                          |
| AC04 | `/_sitemap` shows the same page and closes nothing, also in a release build                                            |
| AC05 | The launch screen leaves on a cold start with a broken link                                                            |
| AC06 | The page is readable in light and dark and with the largest text; the title is a header and the button is a button     |
| AC07 | Links to existing pages work as before, and the full check passes                                                      |

## Verification

- **Implementer:** tests with the real router for AC01 to AC05, and one full check.
- **Tester:** the same criteria independently, including a planted fault for each important one.
- **Coordinator:** the page on the existing iPhone 17 simulator and `Medium_Phone`, with the installed development builds and Metro. AC04 in a release build is only needed on the iPhone, where the fault was seen.

Results on devices are in [devices.md](devices.md).
