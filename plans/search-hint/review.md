# Search hint review

2026-12-31. **Successful.** On Android, the hint in the search field is whole in English and Spanish. Nothing must be fixed.

Reviewed: the uncommitted changes in `.worktrees/search-hint`, base `ad7b009`, state `3d62971673fc315bc620b968ef67ced137eab9d5`, the one in [testing.md](testing.md).

## Assessment

- **It solves the fault simply.** One small function chooses among texts that exist already. There is no new text, package or native code, and `architecture.md` needs no change.
- **The numbers are right.** 84 and 48 match the styles of the page, the field and the button. The page's limit of 680 is not in the rule, and does not need to be: up to text size 2.0, every hint fits in that width.
- **The comments, the records and the new line in `ui-spec.md` match the code and the pictures.**

## Acceptance criteria

| ID   | Judgment                                                                                                                                                                                                                     |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC01 | Met. All 36 pictures after the change show a whole, centered hint. The present rule changes two of these cases, both to a shorter text that other pictures show whole in less room, or at the same size on a narrower screen |
| AC02 | Met. The four pictures of the emptied field are whole, and the present rule gives the same texts there. The other sizes rest on the calculation and the tests                                                                |
| AC03 | Met. The full hint shows at 360 and 411 with text size 1.0, in the pictures and in the tests                                                                                                                                 |
| AC04 | Met in the code: anything but Android gets the old text at once, and a test covers it. No iPhone was looked at                                                                                                               |
| AC05 | Met. The log of the full check ends with 77 suites and 715 tests passed. The state is the same, so it was not repeated                                                                                                       |

## Findings

None that must be fixed. One is optional: the new Spanish test puts the platform and the window back only when it passes. `testing.md` says this too, and it does not hide a fault.

## Accepted gaps

- The present rule was not run on a device. The pictures show the first rule, but which text is chosen is plain arithmetic, and each text was seen whole.
- The rule is an estimate. A font much wider than Android's own, a text size above 2.0, or a split screen with the system buttons at its side could still cut the hint off.
- Near the limit, the shorter hint appears although the full one would just fit, for example in English at 320 with text size 1.0. AC03 allows this.
- Android 13 and older, and a real phone, were not tried.

## Checks by the reviewer

Read the code, the records and the log; looked at the five sheets of pictures; and calculated both rules again for the 36 cases with and without the clear button, and the present one for widths from 280 to 1000. That gave the same changed cases and the same 11% to spare as the records. The two changed test files pass (23 tests). No device was used.

## Delivery

Done by the coordinator on 2026-12-31: commit on `fix/search-hint`, pushed, and a pull request against `main`. Merging waits for the user. The branch and worktree stay until then.
