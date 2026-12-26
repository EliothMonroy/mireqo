# Waiting for slow work plan

## Goal

Stop agents from idling on guessed sleeps and hung commands.

## Evidence

The user asked on 2026-12-25 for an audit of slow tool calls in past agent sessions.

- Four fixed sleeps ended 64 to 368 seconds after the job they waited for: 11.6 minutes in total. One slept 540 s for an Android build that had ended after 173 s.
- A test run that had finished but did not exit held a command for its full 600-second limit.

## Scope

A short section in `implement_new_feature.md`. No scripts. Waiting for the load average is left to the compute budget in `codex/compute-agent-budget`, to avoid two different rules.

## Acceptance criteria

| ID   | Criterion                                                      |
| ---- | -------------------------------------------------------------- |
| AC01 | Each rule answers a wait found in the sessions                 |
| AC02 | The rules do not weaken required verification or its reporting |
