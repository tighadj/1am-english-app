# Slice 1 — Foundation & Content Engine

## Scope
Introduces the first modular content-engine boundary without replacing or modifying the legacy \`index.html\`, \`sw.js\`, or \`manifest.json\`.

## Files
- \`src/content/schema-validator.js\`: dependency-free validator for the JSON Schema keywords currently used by the course schema; validates a sequence against \`$defs.sequence\`.
- \`src/content/cross-reference-validator.js\`: validates unique resource/activity IDs, resource references, and the approved nine-stage order.
- \`src/content/course-loader.js\`: fetches the sequence and schema, validates both, and returns content only when valid.
- \`data/schemas/data-schema-v1.json\`: Draft 2020-12 schema copied from the project reference artifact.
- \`data/courses/english/1am/sequences/sequence-1.json\`: compact Sequence 1 fixture containing \`res-s1-present-simple\` and \`s1-habits-frequency-01\`.
- \`tests/content-engine.test.js\`: Node built-in tests; no third-party runtime or test dependency.

## Validation boundary
The validator supports the schema keywords used by the current project schema. It is intentionally project-scoped and is not a complete general-purpose JSON Schema 2020-12 implementation. Any new schema keywords must be accompanied by validator tests or a separately reviewed standards-compliant validator.

## Run tests
Requires Node.js 20 or newer: \`npm test\`.

## Safety
The legacy application files are retained unchanged. Persistence, UI, speech, and service-worker migration are outside Slice 1.
