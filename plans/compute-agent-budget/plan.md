# Compute budget for agents

## Goal

Agents working on Mireqo repeat heavy work and compete for the same machine. Give the workflow explicit limits.

## Evidence

- The host's load average was 100 to 614 for long parts of 2026-12-24, with 6.9 of 8 GB of swap in use. Much of that came from other projects.
- One tester spent about 20 minutes only waiting for the load to fall.
- The Search tab change needed no native build, yet its implementer built iOS and then Android in a new worktree while the load was 150 to 350.
- By a transcript heuristic, about 8 of 35 full checks ran on files that had not changed since the previous full check.
- A batch of 24 deliberate faults, each running four suites, was still unfinished after about 12 minutes.
- Four worktrees left about 2 GB each of Xcode DerivedData.

## Scope

- A Compute budget section in `implement_new_feature.md`, and one pointer to it in each persona.

Out of scope: Changing who verifies or reviews, removing a required verification, and changes to CI.

## Acceptance criteria

- Each rule addresses a problem observed in the history.
- No required verification is removed. The tester may cite the implementer's full check only for the identical state; CI still runs everything on every pull request.
