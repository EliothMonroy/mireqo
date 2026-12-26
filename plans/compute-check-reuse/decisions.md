# Decisions

- The build always runs: its output is ignored by Git and could be stale.
- Depends on `codex/compute-check-duplicates`, because both change the same script line.
- Ignored files such as `.env` and environment variables are not part of the key. No host test reads `.env`.
- The user asked for one pull request for each saving. All of them would add the first line of `changelog.md` and conflict after every merge, so the entry is left out here and added once after merging.
