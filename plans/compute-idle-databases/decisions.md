# Decisions

- The start period is 3 minutes, because creating PostGIS took over 20 s on a busy host.
- A database that stops responding is now reported as unhealthy after about 3 minutes instead of 1. Nothing in the repository reacts to that state.
- The user asked for one pull request for each saving. All of them would add the first line of `changelog.md` and conflict after every merge, so the entry is left out here and added once after merging.
- The check uses TCP, because PostgreSQL's first-time setup already answers on the local socket before it restarts.
