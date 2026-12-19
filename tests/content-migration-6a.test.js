import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateSequenceSchema } from "../src/content/schema-validator.js";
import { validateCrossReferences, EXPECTED_STAGE_IDS } from "../src/content/cross-reference-validator.js";

const root = new URL("../", import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, root), "utf8"));
const schema = await readJson("data/schemas/data-schema-v1.json");
const ids = ["sequence-1", "sequence-2", "sequence-3"];
const sequences = await Promise.all(ids.map((id) => readJson(`data/courses/english/1am/sequences/${id}.json`)));

test("all three migrated sequences satisfy the approved schema", () => {
  for (const sequence of sequences) assert.deepEqual(validateSequenceSchema(sequence, schema), { valid: true, errors: [] }, sequence.sequenceId);
});
test("all sequences contain the exact nine stages in approved order", () => {
  for (const sequence of sequences) {
    assert.deepEqual(sequence.learningStages.map((stage) => stage.stageId), EXPECTED_STAGE_IDS);
    assert.deepEqual(sequence.learningStages.map((stage) => stage.stageOrder), [1,2,3,4,5,6,7,8,9]);
  }
});
test("resource references resolve and IDs are unique within and across sequences", () => {
  const resourceIds = new Set(), activityIds = new Set();
  for (const sequence of sequences) {
    assert.deepEqual(validateCrossReferences(sequence), { valid: true, errors: [] }, sequence.sequenceId);
    for (const resource of sequence.resources) {
      assert.equal(resourceIds.has(resource.resourceId), false, `duplicate resourceId: ${resource.resourceId}`);
      resourceIds.add(resource.resourceId);
    }
    for (const stage of sequence.learningStages) for (const activity of stage.activities) {
      assert.equal(activityIds.has(activity.activityId), false, `duplicate activityId: ${activity.activityId}`);
      activityIds.add(activity.activityId);
      for (const resourceId of activity.resourceIds || []) assert.ok(sequence.resources.some((r) => r.resourceId === resourceId));
    }
  }
});
test("each migrated sequence contains source content across all populated source categories", () => {
  for (const sequence of sequences) {
    const types = new Set(sequence.resources.map((resource) => resource.type));
    for (const type of ["vocabulary","grammar","pronunciation","text","language_function"]) assert.ok(types.has(type), `${sequence.sequenceId}: missing ${type}`);
    assert.equal(sequence.learningStages.reduce((sum, stage) => sum + stage.activities.length, 0), 16);
    assert.equal(sequence.learningStages[8].activities.length, 0, "source contains no remediation activity");
  }
});
test("course manifest lists all three migrated sequence files in order", async () => {
  const course = await readJson("data/courses/english/1am/course.json");
  assert.equal(course.courseId, "english-1am");
  assert.deepEqual(course.sequences.map((item) => item.sequenceId), ids);
  assert.deepEqual(course.sequences.map((item) => item.sequenceOrder), [1,2,3]);
});
