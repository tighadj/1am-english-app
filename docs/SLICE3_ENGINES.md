# Slice 3 — Learning Engines

## Modules
- `answer-evaluator.js`: pure evaluation for choice, blank, ordering, matching, text, self-assessment and audio response types; no DOM or UI dependencies.
- `feedback-engine.js`: ordered hints, retry limits, and delayed explanation/example reveal.
- `xp-engine.js`: policy-based XP with capped points and deterministic event IDs recorded through the Slice 2 XP repository.
- `badges-engine.js`: evidence-based badge predicates; XP totals and self-report alone cannot qualify.
- `activity-engine.js`: start/submit/evaluate/feedback/attempt persistence/reward/progress lifecycle.
- `progress-engine.js`: per-learner sequence progress and verified skill evidence.
- `remediation-engine.js`: recommends suitable scaffolded activities after repeated errors or weak-skill evidence.
- `index.js`: public exports.

## Rules enforced
- Speech recognition errors are technical failures, never successful evidence of mastery or XP eligibility.
- Audio recognition alone is marked for human review; it is not accepted as pronunciation mastery.
- Self-assessment is recorded as self-reported and is not mastery evidence.
- XP is awarded only for a correct completed activity, with first-attempt/correction bonuses and an activity cap. Duplicate deterministic event IDs are ignored.
- The answer evaluator and engines contain no DOM access or HTML rendering.

## Tests
Run `npm test` with Node.js 20+. The learning-engine suite uses the Slice 2 in-memory adapter and repositories.

## Known boundaries
- Long-text answers not matching explicit accepted answers are flagged for review; no automatic semantic/NLP grading is attempted.
- The current badge evidence contract is conservative. Later slices may supply richer sequence- and skill-level evidence, but must not relax mastery requirements into XP-only awards.
- The remediation engine suggests activities from a supplied activity catalogue; it does not invent content.
- Browser speech capture and pronunciation assessment are outside this logic-only slice.
