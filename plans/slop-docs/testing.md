# Testing: Remove old evidence and outdated documents

**Result on 2026-12-28: passed.** The first test found three small text errors, and later readings found six more passages that were wrong or had lost a case. All are corrected and tested again. No defect is open.

- Tested: the uncommitted changes in `.worktrees/slop-docs`, branch `codex/slop-docs`, base `6771e47`.
- State without Markdown: `f4f18e8d3ee2d1b58ddbebe013f3b19cd6f32d97`, equal to `implementation.md`. Its full check is cited and was not repeated.

## What was checked

| Check                   | Result                                                                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Deleted files           | 182 files, 94,324,253 bytes, 2,118 text lines, as recorded: 140 images in `plans/`, 3 website copies, 39 other files                     |
| Deleted text            | Read or compared with the kept records. No decision, known limit or test result is lost                                                  |
| Checksum lists          | All 49, 73, 91 and 109 entries match the commits named in the records                                                                    |
| Archived drafts         | They differ from the kept plans only in old status and ownership text                                                                    |
| Website screenshots     | The three deleted files are equal to those in `apps/website/public/screenshots/`                                                         |
| Links, images, anchors  | Own script over all Markdown and HTML files, run again after the last corrections: 265 checked, none broken                              |
| Other mentions          | No code, test, script or workflow names a deleted file. Every record that names one says that it was removed                             |
| Parked plans            | `real-events` and `launch-screen` name no deleted file, and the sections they cite exist                                                 |
| Workflow and persona    | The removed delivery steps are all in `reviewer.md`. The removed delegation rules are all in `implement_new_feature.md`. No rule changed |
| Architecture and build  | Changed sentences compared with code, manifests, Compose file and the OpenAPI output. They are true                                      |
| Brand files             | All logo, wordmark, mark, icon, favicon and splash files are present and unchanged                                                       |
| Files outside Markdown  | Only `.prettierignore` changed. No source, test, manifest or lockfile changed                                                            |
| `pnpm run format:check` | Passed, also after the last corrections                                                                                                  |
| Tests that read files   | Script tests 43 passed, website tests 8 passed                                                                                           |

## Second test, after the corrections

Outside this folder, only the lines below had changed since the first test.

- `architecture.md:89`: the table of stored data now names the reminder choice. The code stores nothing on the phone that the table leaves out.
- `build.md:209`: only a reseed with another date ends a context, and the app shows a button to ask for a new one. Both match the code.
- `build.md:114` and `:221`: the rules are those of `6771e47`. An older native folder must be regenerated clean, with `pod install` for iOS. The development build must be made again, unless the list of left-out native modules only grew. This test missed that native dependencies were not named; see the third test.
- `plans/mireqo-webpage/plan.md:30` and `decisions.md:16`: both say that `assets/screenshots/` was removed, and why.
- `implementation.md`, section "After testing": its statements are true.

## Third test, after the review

The first two tests missed six passages: the wrong import lock and the missing native dependencies, which the reviewer found, and four that the implementer found. Each corrected passage was compared with the code and with the text at `6771e47`, for new claims and for lost cases. Nothing else outside this folder had changed.

| Passage               | Result                                                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `architecture.md:313` | True. The worker does not wait for a taken lock: it skips the source until its next round. Two imports of one source cannot overlap                                                         |
| `architecture.md:333` | True for one event and for a batch: an answer for another event is not used. The old rule is back                                                                                           |
| `build.md:114`        | Native dependencies are named again, next to `app.json`, config plugins and the list. The exception for a longer list is the old one                                                        |
| `build.md:209`        | True. The seed has every kind of schedule, price and status, and one event per area has no date. After a refused context, loaded events stay and the button asks for a new context          |
| `build.md:213`        | True. `from` and `to` are required for a custom date, refused for any other, and cover at most 366 days with both ends counted. The limits of `q` are in the text and in the OpenAPI output |
| `assets/README.md:7`  | True. The app icons come from `assets/brand/`; the notification icon does not                                                                                                               |

One rule is wider than at `6771e47`: `build.md:114` now asks for a clean native folder after any native dependency change. The old text asked for this only for some changes. It costs time, and hand edits in the folder are lost, as `build.md:112` warns.

## Remark, not a defect

The website brief no longer says which captures the three screenshots came from. Only Git has this now.

## Limits

- The deleted images were not compared one by one with the words in the records.
- Two host test logs, one loading summary and most of one file list were not read line by line. Their results are in the kept records.
- Mobile, contract and backend tests were not repeated, because the code state is the recorded one.
- Database integration tests and native builds were not run, because no code changed. The build rules were compared as text and not tried.
