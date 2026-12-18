import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateSequenceSchema } from "../src/content/schema-validator.js";
import { validateCrossReferences } from "../src/content/cross-reference-validator.js";
import { loadSequence, ContentValidationError } from "../src/content/course-loader.js";

const sequence = JSON.parse(await readFile(new URL("../data/courses/english/1am/sequences/sequence-1.json", import.meta.url), "utf8"));
const schema = JSON.parse(await readFile(new URL("../data/schemas/data-schema-v1.json", import.meta.url), "utf8"));

test("sample sequence conforms to the sequence schema definition", () => {
  assert.deepEqual(validateSequenceSchema(sequence, schema), { valid: true, errors: [] });
});

test("cross references resolve and stages remain in approved order", () => {
  assert.deepEqual(validateCrossReferences(sequence), { valid: true, errors: [] });
});

test("unknown resource IDs are rejected", () => {
  const invalid = structuredClone(sequence);
  invalid.learningStages[0].activities[0].resourceIds = ["missing-resource"];
  const result = validateCrossReferences(invalid);
  assert.equal(result.valid, false);
  assert.match(result.errors.join("\n"), /unknown resourceId missing-resource/);
});

test("duplicate activity IDs are rejected", () => {
  const invalid = structuredClone(sequence);
  invalid.learningStages[1].activities = [structuredClone(invalid.learningStages[0].activities[0])];
  const result = validateCrossReferences(invalid);
  assert.equal(result.valid, false);
  assert.match(result.errors.join("\n"), /Duplicate activityId/);
});

test("course loader returns validated sequence data", async () => {
  const docs = new Map([["/sequence.json", sequence], ["/schema.json", schema]]);
  const fetchImpl = async (url) => ({
    ok: docs.has(url), status: docs.has(url) ? 200 : 404,
    json: async () => structuredClone(docs.get(url))
  });
  const loaded = await loadSequence({ sequenceUrl: "/sequence.json", schemaUrl: "/schema.json", fetchImpl });
  assert.equal(loaded.sequenceId, "sequence-1");
});

test("course loader rejects invalid cross references", async () => {
  const invalid = structuredClone(sequence);
  invalid.learningStages[0].activities[0].resourceIds = ["missing-resource"];
  const fetchImpl = async (url) => ({
    ok: true, status: 200,
    json: async () => structuredClone(url === "/sequence.json" ? invalid : schema)
  });
  await assert.rejects(
    loadSequence({ sequenceUrl: "/sequence.json", schemaUrl: "/schema.json", fetchImpl }),
    ContentValidationError
  );
});
