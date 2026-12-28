# One trip listings decisions

From the plan: the statement's shape, the order of checks, and the accepted 400/404 instead of 503 when the database is broken and the request is bad too.

Made during implementation:

- **The time zone is a subquery of its own, not `area.timezone` as in the prototype.** With `area.timezone` the count refers to the outer row, and PostgreSQL repeats it for every event of the page. The changed cost test shows it: a search by time of day read 462 rows (7 times 66). At most 31 repeats were possible.
- **`eventPage` returns the area and demo fields too,** because it is now the only place that reads them. It counts only for search, so discovery does no extra work.
- **The dataset version is compared after the query.** An outdated context therefore costs one full statement instead of a short one. This happens only after a reseed.
