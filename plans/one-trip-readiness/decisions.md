# One-trip readiness decisions

No open questions. Choices within the plan:

- **Breakage tests change the test schema inside a transaction and undo it.** PostgreSQL undoes dropped tables, columns and extensions too, so no extra database is needed. The proof with real, committed breakage ran separately.
- **They check the error code,** so a test cannot pass because of some other failure.
- **One statement is checked in a unit test** with Kysely's own dummy driver, because CI does not run the integration tests.
