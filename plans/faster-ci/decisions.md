# Faster CI: decisions

- The user asked on 2026-12-28 for separate pull requests, and to be asked before anything is merged.
- `check` stays the only required check. It costs 5 to 7 s, because it waits for a small runner after the others. Requiring the four jobs directly would save that, but it changes the settings of the repository and ties them to the names of the jobs.
- Measured and left out, because the gain is too small:

| Idea                                                             | Result                                                                                                                              |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Three or four mobile jobs instead of two                         | No sooner: the longest file takes about 10 s in any job                                                                             |
| Splitting the longest test files                                 | At most 2 to 3 s, and `reconnect.test.tsx` shares 200 lines of state between its tests                                              |
| Keeping pnpm's check of the lockfile between runs                | About 1 s                                                                                                                           |
| Keeping the Prettier cache                                       | Nothing, now that Prettier runs beside lint                                                                                         |
| Skipping jobs that a change cannot affect                        | About 10 s for the one pull request in twelve that has only documents, for a rule that can wrongly skip                             |
| Not checking `main` again when it equals the merged pull request | Would skip three of four runs on `main`, but nobody waits for those, minutes are free, and they fill the cache of the pull requests |
