# Onboarding review

## Verdict: Successful

Reviewed the change on base `d210443` against [plan.md](plan.md), [decisions.md](decisions.md) and [testing.md](testing.md).

- AC01 to AC11 have host or device evidence. The final state passed the full check.
- A new person is recognized only by a successful read that finds no area. Nothing new is stored, and a failed read keeps the existing selector and retry.
- The router removes onboarding from history itself, so no screen has to guard against going back.
- The area selector and interests screen are shared, not copied. Without the new optional properties they are unchanged.
- No backend, contract, dependency, permission, database or native change. The privacy text stays accurate.

Three small changes were made after independent testing and are listed in [implementation.md](implementation.md). The tester did not repeat its run for them; they are covered by the full check, one added test and the device runs below.

## Device runs

By the coordinator on 2026-12-26, with development builds, on a temporary read-only copy of `Medium_Phone` (Android 17) and the existing iPhone 17 simulator (iOS 27.3).

| Check                                                          | Android | iPhone  |
| -------------------------------------------------------------- | ------- | ------- |
| First launch opens Welcome, recorded in light and dark         | Pass    | Pass    |
| Returning launch opens Discover without the area selector      | Pass    | Pass    |
| Three steps, `Skip` and `Continue`, Recommended For You        | Pass    | Pass    |
| Back or swipe between steps keeps choices                      | Pass    | Pass    |
| Back after finishing does not return; from Welcome it leaves   | Pass    | Pass¹   |
| Closed after choosing an area: next launch opens Discover      | Pass    | Pass    |
| Event link while onboarding is open, and back                  | Pass    | Pass    |
| Event link from a cold start                                   | Pass    | Not run |
| No connection, then retry                                      | Pass    | Not run |
| Failed read, retried from Discover and from the Settings sheet | Pass    | Not run |
| Rotation, and light to dark while on step 3                    | Pass    | Not run |
| Largest text                                                   | Pass    | Pass²   |

¹ iPhone has no system Back from Welcome. ² After capping the Welcome sentence.

Not verified: physical devices, release builds, and VoiceOver or TalkBack by ear.

## Accepted limits

- An area name still breaks inside the word at the largest iPhone text size, as in the existing selector.
- Android recreating the screen during onboarding starts again at Welcome with the choices kept.
- The message for an invalid event link names Discover also during onboarding.
- `mireqo://onboarding/interests` typed by hand on a new phone can end onboarding without an area; the existing selector then appears.

## Follow-up outside this change

- The rounding that cut the Welcome sentence can affect any long text on iOS. It may explain the clipped Discover text after changing the text size, which was recorded with Interests.
