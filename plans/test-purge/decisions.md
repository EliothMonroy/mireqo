# Test purge: decisions

| ID  | Decision                                                                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D01 | No quota. The guess that half of the tests could go was checked and is wrong here: a cleanup on the same day (#52) had already removed about 2,600 lines of tests. 34 of 731 went.                                                   |
| D02 | A good test is never deleted or weakened. All 60 random orders of the saved store stay, because 30 of them are good tests and half of those are above 30.                                                                            |
| D03 | The coordinator decides, not the agents. Small agents marked every remaining test, others tried to refute each cut, and a cut stands only if another test notices the same planted fault or no fault can make the test fail.         |
| D04 | Node goes from 24.20.0 to 24.24.0. The old version sometimes crashes in its garbage collector (nodejs/node#62393, fixed in 24.22.0). One of the ten baseline runs ended that way. More test processes would make that more frequent. |
| D05 | On GitHub, Jest uses three workers. Locally it still runs one file at a time, because agents share the computer. The switch is `GITHUB_ACTIONS`, not `CI`, which local commands set too.                                             |
| D06 | The three workers come from the parked local branch `t3/parallel-mobile-tests-in-ci`, which waited for the Node fix. That branch is left as it is.                                                                                   |
| D07 | GitHub keeps the Jest and Prettier caches between runs. Without them each run translated React Native and Expo again. The key holds the lockfile and `mise.toml`, and both tools compare content.                                    |
