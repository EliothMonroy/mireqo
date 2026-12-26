# Testing

Verdict: **PASS**. Tested the uncommitted working tree on `ff2dbb7`, 2026-12-25. Temporary files were removed.

## Results

- `tsc --listFilesOnly` gives the same file list with and without `--noEmit` in backend and in contracts, so the build checks what the typecheck step checked.
- A type error in `packages/contracts/src` or `apps/backend/src` made `pnpm build` exit 1; one in `apps/mobile/src` made the filtered typecheck exit 1.
- A temporary new workspace package was included in the filtered typecheck, and its failure was reported.
- The filtered typecheck runs only the mobile package on the current tree.
- Prettier cache: a file cached as correct, then changed to bad formatting with the same size and modification time, was reported. Changing `.prettierrc.json` made 150 warning lines appear, so cached passes were not reused for other options.

## Not verified

- No full check was run here. `compute-check-reuse` contains the same steps, and its forced full check passed.
