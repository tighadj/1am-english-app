# Slice 6B — Migration Integration

## Scope
Integrates the course manifest and ordered sequence files with the runtime UI, and connects the legacy \`1am_store_v21\` migration to application bootstrap. Offline caching and service-worker changes are excluded; Slice 6C remains out of scope.

## Course loading
- \`loadCourse()\` reads \`data/courses/english/1am/course.json\`, validates the manifest, loads the schema once, and fetches sequence files in \`sequenceOrder\`.
- Each sequence is checked with \`validateSequenceSchema\` and \`validateCrossReferences\`.
- Manifest/file identity must match. Duplicate sequence IDs and activity IDs across the course are rejected.
- Sequence paths must remain relative to the course directory; absolute paths, backslashes, and origin/path escapes are rejected.
- The existing \`loadSequence()\` API remains available.

## Runtime integration
- Bootstrap opens IndexedDB schema version 1, runs migration, then loads the course manifest and all sequences.
- State exposes \`course\`, \`sequences\`, and \`sequence\` (first-sequence compatibility alias).
- Home displays all sequences and reads progress independently using \`<learnerId>:<sequenceId>\`.
- Learn routes support \`#/learn/<sequenceId>\`; activity routes resolve both sequence and activity IDs against the complete course.
- Activity sessions and progress updates receive the selected sequence ID and learner ID.
- DOM creation and \`textContent\` are used; no dynamic \`innerHTML\` is introduced.

## Legacy migration map
Source key: \`localStorage["1am_store_v21"]\`. It is read only and is never removed or rewritten.

| Legacy field | Destination | Policy |
|---|---|---|
| \`name\` | \`profiles/current.name\` | Preserved as profile name |
| \`cls\` | \`profiles/current.className\` | Preserved as class |
| \`seq.seq1\` | \`courseProgress/anonymous:sequence-1\` | Legacy correct count and optional exam payload |
| \`seq.seq2\` | \`courseProgress/anonymous:sequence-2\` | Same mapping |
| \`seq.seq3\` | \`courseProgress/anonymous:sequence-3\` | Same mapping |
| \`xp\` | \`settings/legacy-stats.value.xp\` and compatibility key \`settings/legacy-xp.value\` | Historical reference only |
| \`badges\` | \`settings/legacy-stats.value.badgesCount\` and compatibility key \`settings/legacy-badges.value\` | Historical count only; no mastery badge is issued |

Legacy progress does not claim modern activity completion or mastery. Completion/mastery arrays start empty. XP is not copied to \`xpEvents\`; badge counts are not copied to \`badges\`. Existing current profile/progress records are not overwritten.

## Migration safety
- The manager checks \`meta/migration-v21\` first and skips source reads after \`COMPLETED\`.
- Malformed or unsupported legacy data is recorded as \`NEEDS_REVIEW\`; the original localStorage value remains untouched.
- Writes are transactional for profile, progress, and historical statistics.
- Record counts and migrated record contents are checked before writing \`COMPLETED\`.
- A failed write/verification returns \`FAILED\`, never \`COMPLETED\`; the source remains intact.
- An absent legacy key is recorded as a completed no-op migration.

## Files changed
- \`src/content/course-loader.js\`
- \`src/storage/migrations/migration-manager.js\`
- \`src/storage/migrations/migration-v1.js\`
- \`src/app/app-bootstrap.js\`
- \`src/app/router.js\`
- \`src/ui/renderers/home.js\`
- \`src/ui/renderers/learn.js\`
- \`src/ui/renderers/activity.js\`
- \`tests/migration-integration-6b.test.js\`
- \`docs/SLICE6B_MIGRATION_INTEGRATION.md\`

## Validation
Run \`npm test\` on Node.js 20. GitHub Actions workflow \`.github/workflows/tests.yml\` runs the same suite on pushes and pull requests targeting \`feat/v1-modular-architecture\`.

Coverage includes manifest/sequence ordering, malformed and missing files, invalid resource references, cross-course ID collisions, selected routes, migration of profile/progress/historical statistics, empty and malformed legacy storage, source preservation, idempotency, and failed writes.

## Explicit exclusions
- No changes to \`main\` and no merge.
- No changes to \`index.html\`, \`sw.js\`, \`manifest.json\`, \`icon-192.png\`, or \`icon-512.png\`.
- No Slice 6C work.
