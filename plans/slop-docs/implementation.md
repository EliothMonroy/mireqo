# Implementation: Remove old evidence and outdated documents

No source, test, manifest or lockfile changed. The status of each finding is in [tasks.md](tasks.md).

## What went

182 files, 94.3 MB (94,324,253 bytes), of which 2,118 lines of text:

| Files                                                                                                   | Count | Size    |
| ------------------------------------------------------------------------------------------------------- | ----- | ------- |
| Screenshots in `plans/`                                                                                 | 140   | 91.6 MB |
| Copies of the website screenshots in `assets/screenshots/`                                              | 3     | 2.5 MB  |
| Checksum lists, test logs, replaced drafts, old handoffs, session notes, brand checksum list and report | 39    | 0.2 MB  |

All of them are in Git at `6771e47`, so the size of a clone does not change. A checkout becomes smaller.

Wrong or repeated text went from `architecture.md`, `build.md`, `implement_new_feature.md`, `implementer.md`, `backlog_ideas.md`, `assets/README.md`, the brand guide and the website brief.

## Checked before deleting

- No script, test, configuration or workflow reads a deleted file. The parked plans of `real-events` and `launch-screen` name none of them; the sections that those plans cite are still there.
- Every entry of the four checksum lists matches the delivered commit: 49 at `37c8077`, 73 at `b3ef0fa`, 91 at `dee988f` and 109 at `63e1306`.
- The archived drafts differ from the final plans only in old status text.
- The three deleted website screenshots are equal to those in `apps/website/public/screenshots`.

## What was kept, and why

- Facts that only a deleted file had moved to a kept record: the results of the first native builds, the durations of the iOS runs of Event Details, the failed Android repeat of that tester, and the measured safe circle of the Android icon.
- Records that name a removed file say so once, below the title, with the commit that has it. Their links to it are now plain text.
- All brand images, including the splash images, stay.
- The website rules in the brand guide stay, because the website still follows them.

## Checks

- Relative Markdown links, images and anchors: 247 checked, none broken. The base had 323, with 9 broken ones, all in a deleted archive.
- `mise exec -- pnpm run check`: exit 0, once, because `.prettierignore` changed. Tests passed: scripts 43, website 8, contracts 13, backend 8, mobile 546 in 64 suites.
- State covered by that check, Markdown excluded and deleted files left out: `f4f18e8d3ee2d1b58ddbebe013f3b19cd6f32d97`. Only Markdown changed after it, and `pnpm run format:check` passed again.
- Not run: database integration tests and native builds, because no code changed.

## After testing

The tester found three wrong or missing statements. All three were confirmed in the code and corrected:

- The state table in `architecture.md` now has the reminder choice. The app stores nothing else that is missing there: its database holds the saved events and the rows for area, interests, appearance, recent searches and reminders.
- `build.md` now says that only a reseed with another date ends a context, and that the app shows a button to ask for a new one.
- The plan and decision D07 of `mireqo-webpage` now say that `assets/screenshots/` was removed.

`build.md` also no longer contradicts itself about the list of left-out native modules: an older development build keeps working when the list only grew, but an older native folder must be regenerated before the next build.

The reviewer then found two more sentences, F01 and F02 in [review.md](review.md). Both were confirmed and corrected: a taken import lock skips a source instead of making it wait, and the rule about native folders and development builds names native dependencies again. A second reading of all shortened passages found four more, also corrected:

- `architecture.md` had lost the rule that a details response must be for the requested event.
- `build.md` had lost that `from` and `to` belong only to a custom date.
- `build.md` had lost that the app keeps loaded events when a context is refused, and said that all demo events have a date.
- `assets/README.md` said that all icons of the app come from there; the notification icon does not.

Only Markdown changed, so the recorded state still applies.
