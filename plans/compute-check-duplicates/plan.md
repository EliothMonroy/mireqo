# Remove duplicate work from the check

## Goal

Make each `pnpm check` cheaper without checking less.

## Evidence

- `check` built contracts and backend with `tsc`, then type-checked the same files with the same options again.
- Prettier formatted every file again on every run.

## Scope

- Exclude contracts and backend from the typecheck step inside `check`; `pnpm typecheck` is unchanged.
- Use Prettier's cache, keyed by file content.

Out of scope: An ESLint cache. It would save about 6 CPU seconds, but import rules read other files, so a cached file could hide a new error.

## Acceptance criteria

- A type error in backend or contracts still fails `check`.
- A badly formatted file still fails, also when it was cached as correct before.
- A new workspace package is type-checked by default.
