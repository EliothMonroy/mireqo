# Search hint testing

Independent check on 2026-12-31 of the uncommitted work on `fix/search-hint`, base `ad7b009`, state `3d62971673fc315bc620b968ef67ced137eab9d5` (the same as in [implementation.md](implementation.md)).

**Result: passed.** The defect of the first round (F1) is fixed.

| ID   | How it was checked                                                                                                                                                                                                              | Result                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| AC01 | The 36 pictures after the change were measured and compared with the 36 before. They show the first version of the rule. The present rule was compared with it for the same cases, and calculated for all sizes from 1.0 to 2.0 | Passed. 34 cases are the same as in the pictures. The other two rest on pictures of the same texts in less room |
| AC02 | Four pictures (320 with 2.0, 411 with 1.3), which the present rule does not change, the tests and the calculation                                                                                                               | Passed                                                                                                          |
| AC03 | Pictures at 360 and 411, and the tests                                                                                                                                                                                          | Passed                                                                                                          |
| AC04 | Code read, and the iPhone test, which failed in the first round when the condition for Android was removed                                                                                                                      | Passed in the code. No iPhone was looked at                                                                     |
| AC05 | The run recorded for the same state: its log ends with 77 suites and 715 tests passed. Not run again                                                                                                                            | Passed                                                                                                          |

## F1, fixed

The first rule counted 7.5 for each letter. That was less than the short hints need, so on Android 13 and older they could be cut off at 320 after a search. The present rule counts 6.6 for each letter and 30 more:

| Text                              | Width in the pictures, at 1.0 | The rule counts | To spare |
| --------------------------------- | ----------------------------- | --------------- | -------- |
| Search events, artists, venues... | 223                           | 247.8           | 11%      |
| Eventos, artistas, lugares...     | 189                           | 221.4           | 17%      |
| Search events                     | 100                           | 115.8           | 16%      |
| Buscar eventos                    | 110                           | 122.4           | 11%      |

A calculation for every width from 280 to 1000, sizes from 1.0 to 2.0, with and without the button, found no hint that is cut off and at least 11% to spare. It covers text that grows in full (Android 13 and older) and less than in full (14 and newer), and the page's limit of 680. "Search" and "Buscar", which have no rule of their own, keep at least 45%. Bold text is about 2% wider, so about 9% is left with it.

## The two cases that changed

Both are in Spanish, as the implementation says:

- 320 with 2.0, now "Buscar": whole in the picture of the same width and size next to the clear button, in bold.
- 411 with 1.5, now "Buscar eventos": whole at the same size at 360, and at 411 with 1.8 and 2.0.

After a search, the shorter "Search" or "Buscar" now also appears at 360 with 2.0 and, in English, at 320 with 1.8. There are no pictures of these. They have more room or smaller text than 320 with 2.0, where both are whole.

## Tests

- The old rule fails the test of the clear button and the Spanish test. So do the rule without the 30, the text size ignored, and always the full hint. No room for the button fails the first of the two. In the first round, all of ten planted faults were caught. The file was restored byte for byte each time.
- The Spanish test puts the platform and the window back at its end. If it fails before that, they stay changed, but the only test after it still passes, as seen with the old rule. Other files are not affected.

## Not checked

The present rule on a device, Android 13 or older, a real phone, fonts of other makers, an iPhone, and a split screen on its side with the system buttons next to the app, which makes the field narrower than the rule expects.
