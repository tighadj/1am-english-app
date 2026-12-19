# Slice 2 — Persistence & Migration

## Added modules
- `src/storage/database.js`: database facade, schema version 1, nine required stores, and normalized storage errors.
- `src/storage/indexeddb-adapter.js`: browser IndexedDB backend; creates missing stores during the v1 upgrade and exposes CRUD and transaction operations.
- `src/storage/memory-adapter.js`: injectable in-memory backend for deterministic Node.js tests.
- `src/storage/repositories/`: profile, course progress, attempts, XP events, badges, and portfolio repositories. XP events use IndexedDB `add` semantics keyed by `eventId`, so duplicate IDs are rejected.
- `src/storage/migrations/`: read-only legacy v21 reader, migration manager, and v1 migration.
- `tests/storage-layer.test.js`: tests the required persistence and migration paths.

## Database contract
- Database: `1am-english-learning`
- `schemaVersion`: `1`
- Stores: `profiles`, `courseProgress`, `activityAttempts`, `xpEvents`, `badges`, `remediationResults`, `portfolioItems`, `settings`, `meta`.
- Store records use explicit stable keys (`profileId`, `progressId`, `attemptId`, `eventId`, `badgeId`, `itemId`, or `id` depending on store).

## Legacy migration
The reader only calls `getItem('1am_store_v21')`; it never calls `setItem` or `removeItem`. The legacy shape was confirmed in the existing app: `name`, `cls`, `xp`, `badges`, and `seq.seq1..seq3` with `correct` and `exam`. Unknown sequence keys and malformed data are routed to `NEEDS_REVIEW`. The migration writes the learner profile, sequence progress, and legacy XP/badge totals into settings, then verifies expected record counts and individual migrated keys before marking completion.

Statuses supported: `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`, `FAILED`, `NEEDS_REVIEW`.

## Tests
Run with Node.js 20+: `npm test`.

## Known boundaries
- Migration is additive and does not delete or rewrite the legacy localStorage key. The legacy app continues to own its original key until a separately approved cutover.
- IndexedDB behavior is browser-provided; Node tests use the same adapter contract through the in-memory backend. A real-browser quota/private-mode compatibility pass remains necessary before switching the live app to IndexedDB.
- `remediationResults` is created at database initialization but has no dedicated repository in this slice because the requested repository list did not include one.
- Migration records counts and status; it does not yet import historical attempt-level detail because the v21 model stores aggregate sequence counters/exam payloads only.
