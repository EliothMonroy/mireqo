import { sql, type Kysely } from 'kysely';

// The text that search matches, kept by PostgreSQL on every write: the words of
// normalizeSearchText (packages/contracts), each with a space before it. This SQL
// is part of an applied migration, so it is written out here and never edited; a
// changed rule needs a new migration that replaces the column. normalize() and
// pg_c_utf8 can change with a PostgreSQL major version: build.md tells how to fill
// the column again. Adding it rewrites the table, which is locked meanwhile.
export async function up(db: Kysely<unknown>) {
  await sql`alter table catalog_events add column search_text text not null generated always as (
    ' ' || regexp_replace(replace(lower(normalize(regexp_replace(normalize(
      coalesce(summary->>'title', '') || ' ' || coalesce(summary->>'venue', '') || ' ' ||
      coalesce(summary->>'neighborhood', '') || ' ' || coalesce(summary->>'category', '') || ' ' ||
      coalesce(details->>'description', ''),
    NFD), '[\\u0300-\\u036f\\u1ab0-\\u1aff\\u1dc0-\\u1dff\\u20d0-\\u20ff\\u3099\\u309a\\ufe20-\\ufe2f]', '', 'g'), NFC)
    collate "pg_c_utf8"), 'ς', 'σ'), '[^[:alpha:]0-9]+', ' ', 'g')
  ) stored`.execute(db);
}
