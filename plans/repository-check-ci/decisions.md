# Decisions

- The coordinator supplied a dedicated worktree on a `t3/` branch, so no separate `codex/` branch was created.
- `MISE_DISABLE_TOOLS=ruby,java` is set for the whole job, so neither installation nor later `pnpm` calls fetch the native-only tools.
- The mise release `2026.9.1` is written in the workflow. `build.md` is its only other authority and no repository file exposes it to the action.
- Non-pull-request runs use a unique concurrency group, so a newer `main` push cancels neither running nor pending runs.
- `jdx/mise-action` stays at v5.5.0 rather than the newest release: v5.7.0 was one day old, and a third-party action should have some public exposure before the repository runs it.
