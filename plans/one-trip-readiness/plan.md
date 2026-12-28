# One-trip readiness plan

Approved plan, as given by the coordinating agent (planner role) on 2026-12-28.

`ready()` in `apps/backend/src/db/database.ts` sends five statements (four tables and `postgis_version()`). Send one. Baseline: 5 trips, 70 ms at 10 ms per trip. It serves `/v1/ready` and the start of the worker.

An independent skeptic could not break this. Constraints:

- Use Kysely's typed form so that column names stay type-checked: `db.selectNoFrom` with `eb.exists(...)` for each table and `postgis_version()`. The same columns as today: `import_runs.id`, `browse_areas.id`, `catalog_events` `id`, `details` and `search_text`, `catalog_source_records.event_id`.
- It must still succeed on migrated but empty tables, and still reject when any of the tables, columns or PostGIS is missing. Prove each breakage against a temporary database on the test server and drop it afterwards; put a compact version in the integration tests if they do not already cover it.
- Prove one trip with a test only if it is cheap and clear.
- Leave `connect()` and the pool settings alone: another agent has them.

Measure with the coordinator's tool (`trips.mjs`) at delays 0 and 10 ms.
