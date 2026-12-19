import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadCourse, ContentValidationError } from "../src/content/course-loader.js";
import { StorageDatabase, InMemoryAdapter, STORE_NAMES, MigrationManager, MIGRATION_STATUS, LEGACY_STORAGE_KEY } from "../src/storage/index.js";
import { parseRoute } from "../src/app/router.js";

const root = new URL("../", import.meta.url);
const readText = async path => readFile(new URL(path, root), "utf8");
const readJson = async path => JSON.parse(await readText(path));
const coursePath = "data/courses/english/1am/course.json";
const schemaPath = "data/schemas/data-schema-v1.json";
const courseUrl = "https://unit.test/data/courses/english/1am/course.json";
const schemaUrl = "https://unit.test/data/schemas/data-schema-v1.json";
const makeFetch = async (overrides = {}) => async url => {
  const path = new URL(url).pathname.replace(/^\//, "");
  if (Object.hasOwn(overrides, path)) {
    const value = overrides[path];
    if (value instanceof Error) throw value;
    if (typeof value === "string") return { ok: true, json: async () => JSON.parse(value) };
    if (value === null) return { ok: false, status: 404, json: async () => null };
    return { ok: true, json: async () => structuredClone(value) };
  }
  try { return { ok: true, json: async () => await readJson(path) }; }
  catch { return { ok: false, status: 404, json: async () => null }; }
};
const makeDb = async options => StorageDatabase.open({ adapter: new InMemoryAdapter({ stores: STORE_NAMES, ...options }) });
const makeStorage = value => {
  let current = value;
  return {
    getItem(key) { assert.equal(key, LEGACY_STORAGE_KEY); return current; },
    setItem(key, next) { assert.equal(key, LEGACY_STORAGE_KEY); current = next; },
    snapshot() { return current; }
  };
};

test("loads manifest and all three sequences in manifest order", async () => {
  const manifest = await readJson(coursePath);
  manifest.sequences.reverse();
  const loaded = await loadCourse({ courseUrl, schemaUrl, fetchImpl: await makeFetch({ [coursePath]: manifest }) });
  assert.equal(loaded.course.courseId, "english-1am");
  assert.deepEqual(loaded.sequences.map(item => item.sequenceId), ["sequence-1", "sequence-2", "sequence-3"]);
  assert.deepEqual(loaded.sequences.map(item => item.learningStages.length), [9, 9, 9]);
});

test("rejects malformed JSON and missing sequence files", async () => {
  await assert.rejects(loadCourse({ courseUrl, schemaUrl, fetchImpl: await makeFetch({ [coursePath]: "{" }) }), /Invalid JSON/);
  await assert.rejects(loadCourse({ courseUrl, schemaUrl, fetchImpl: await makeFetch({ "data/courses/english/1am/sequences/sequence-2.json": null }) }), /HTTP 404/);
});

test("rejects invalid resource references", async () => {
  const bad = await readJson("data/courses/english/1am/sequences/sequence-1.json");
  bad.learningStages[0].activities[0].resourceIds = ["missing-resource"];
  await assert.rejects(loadCourse({ courseUrl, schemaUrl, fetchImpl: await makeFetch({ "data/courses/english/1am/sequences/sequence-1.json": bad }) }), ContentValidationError);
});

test("rejects duplicate sequence and activity identifiers across manifest sequences", async () => {
  const first = await readJson("data/courses/english/1am/sequences/sequence-1.json");
  const second = await readJson("data/courses/english/1am/sequences/sequence-2.json");
  const duplicateSequence = structuredClone(second);
  duplicateSequence.sequenceId = first.sequenceId;
  await assert.rejects(loadCourse({ courseUrl, schemaUrl, fetchImpl: await makeFetch({ "data/courses/english/1am/sequences/sequence-2.json": duplicateSequence }) }), ContentValidationError);
  const duplicateActivity = structuredClone(second);
  duplicateActivity.learningStages[0].activities[0].activityId = first.learningStages[0].activities[0].activityId;
  await assert.rejects(loadCourse({ courseUrl, schemaUrl, fetchImpl: await makeFetch({ "data/courses/english/1am/sequences/sequence-2.json": duplicateActivity }) }), ContentValidationError);
});

test("learn routes retain selected sequence identity", () => {
  assert.deepEqual(parseRoute("#/learn/sequence-3"), { name: "learn", params: { sequenceId: "sequence-3" } });
  assert.deepEqual(parseRoute("#/activity/sequence-2/activity-1"), { name: "activity", params: { sequenceId: "sequence-2", activityId: "activity-1" } });
});

test("migrates legacy profile, per-sequence progress and historical stats without mutating source", async () => {
  const db = await makeDb();
  const original = JSON.stringify({ name: "Learner", cls: "1AM 2", xp: 120, badges: 3, seq: { seq1: { correct: 4 }, seq2: { correct: 2, exam: { score: 5 } } } });
  const storage = makeStorage(original);
  const manager = new MigrationManager({ db, storage });
  const result = await manager.run();
  assert.equal(result.status, MIGRATION_STATUS.COMPLETED);
  assert.equal((await db.get("profiles", "current")).name, "Learner");
  assert.equal((await db.get("courseProgress", "anonymous:sequence-1")).legacyCorrectCount, 4);
  assert.equal((await db.get("courseProgress", "anonymous:sequence-2")).legacyExam.score, 5);
  assert.deepEqual((await db.get("settings", "legacy-stats")).value, { xp: 120, badgesCount: 3, source: "1am_store_v21", importedAt: result.legacyStats.importedAt });
  assert.equal(storage.snapshot(), original);
  assert.equal(await db.count("xpEvents"), 0);
  assert.equal(await db.count("badges"), 0);
});

test("empty legacy storage completes safely without creating learner data", async () => {
  const db = await makeDb();
  const result = await new MigrationManager({ db, storage: makeStorage(null) }).run();
  assert.equal(result.status, MIGRATION_STATUS.COMPLETED);
  assert.equal(result.sourceFound, false);
  assert.equal(await db.count("profiles"), 0);
});

test("corrupt legacy JSON is marked NEEDS_REVIEW and source remains intact", async () => {
  const db = await makeDb();
  const original = "{broken-json";
  const storage = makeStorage(original);
  const result = await new MigrationManager({ db, storage }).run();
  assert.equal(result.status, MIGRATION_STATUS.NEEDS_REVIEW);
  assert.equal(storage.snapshot(), original);
  assert.equal(await db.count("profiles"), 0);
});

test("completed migration is not repeated on subsequent startup", async () => {
  const db = await makeDb();
  const storage = makeStorage(JSON.stringify({ name: "Once", xp: 1, badges: 0, seq: { seq1: { correct: 1 } } }));
  const manager = new MigrationManager({ db, storage });
  await manager.run();
  const first = await db.get("courseProgress", "anonymous:sequence-1");
  storage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ name: "Changed", xp: 99, badges: 9, seq: { seq1: { correct: 99 } } }));
  const second = await manager.run();
  assert.equal(second.alreadyMigrated, true);
  assert.deepEqual(await db.get("courseProgress", "anonymous:sequence-1"), first);
  assert.equal((await db.get("profiles", "current")).name, "Once");
});

test("failed database writes never report migration completion", async () => {
  const db = await makeDb({ failWrites: true });
  const storage = makeStorage(JSON.stringify({ name: "Failure", xp: 0, badges: 0, seq: {} }));
  const result = await new MigrationManager({ db, storage }).run();
  assert.equal(result.status, MIGRATION_STATUS.FAILED);
  assert.notEqual((await db.get("meta", "migration-v21"))?.status, MIGRATION_STATUS.COMPLETED);
  assert.equal(storage.snapshot(), JSON.stringify({ name: "Failure", xp: 0, badges: 0, seq: {} }));
});


class FakeElement {
  constructor(tag) { this.tagName = tag; this.children = []; this.listeners = {}; this.attributes = {}; this.textContent = ""; this.className = ""; this.hidden = false; this.disabled = false; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = [...nodes]; }
  addEventListener(type, callback) { this.listeners[type] = callback; }
  setAttribute(name, value) { this.attributes[name] = value; }
  click() { if (!this.disabled) this.listeners.click?.(); }
}
function collect(node, predicate = () => true) {
  const found = predicate(node) ? [node] : [];
  for (const child of node.children || []) found.push(...collect(child, predicate));
  return found;
}
function withFakeDocument(callback) {
  const previous = globalThis.document;
  globalThis.document = { createElement: tag => new FakeElement(tag) };
  return Promise.resolve().then(callback).finally(() => { globalThis.document = previous; });
}
const translate = value => typeof value === "string" ? value : (value?.ar || value?.en || "");

test("home renders all three sequences with independent progress and navigates to each", async () => {
  const [{ renderHome }, loaded] = await Promise.all([
    import("../src/ui/renderers/home.js"),
    loadCourse({ courseUrl, schemaUrl, fetchImpl: await makeFetch() })
  ]);
  await withFakeDocument(async () => {
    const routes = [];
    const root = new FakeElement("main");
    const progressMap = new Map([
      ["anonymous:sequence-1", { completedActivityIds: ["a1"] }],
      ["anonymous:sequence-2", { completedActivityIds: ["a1", "a2"] }]
    ]);
    const state = {
      ...loaded, learnerId: "anonymous",
      repositories: {
        progress: { get: async key => progressMap.get(key) },
        xpEvents: { list: async () => [] },
        badges: { list: async () => [] }
      }
    };
    await renderHome(root, state, { t: translate, navigate: route => routes.push(route) });
    const buttons = collect(root, node => node.tagName === "button");
    assert.equal(buttons.length, 3);
    assert.ok(collect(root, node => node.textContent === "1 / 16 نشاط مكتمل").length === 1);
    assert.ok(collect(root, node => node.textContent === "2 / 16 نشاط مكتمل").length === 1);
    buttons.forEach(button => button.click());
    assert.deepEqual(routes, ["learn/sequence-1", "learn/sequence-2", "learn/sequence-3"]);
  });
});

test("learn renderer shows nine stages for each selected sequence and activity links keep both IDs", async () => {
  const { renderLearn } = await import("../src/ui/renderers/learn.js");
  const loaded = await loadCourse({ courseUrl, schemaUrl, fetchImpl: await makeFetch() });
  await withFakeDocument(async () => {
    for (const sequence of loaded.sequences) {
      const root = new FakeElement("main");
      const routes = [];
      await renderLearn(root, { ...loaded }, { t: translate, navigate: route => routes.push(route), sequenceId: sequence.sequenceId });
      assert.equal(collect(root, node => node.className === "content-card section").length, 9);
      const firstActivity = sequence.learningStages.flatMap(stage => stage.activities)[0];
      const activityButton = collect(root, node => node.tagName === "button" && node.textContent === translate(firstActivity.title))[0];
      assert.ok(activityButton, "first activity is rendered");
      activityButton.click();
      assert.deepEqual(routes, ["activity/" + sequence.sequenceId + "/" + firstActivity.activityId]);
    }
  });
});

test("activity renderer resolves an activity from the selected non-default sequence", async () => {
  const { renderActivity } = await import("../src/ui/renderers/activity.js");
  const loaded = await loadCourse({ courseUrl, schemaUrl, fetchImpl: await makeFetch() });
  const sequence = loaded.sequences[1];
  const activity = sequence.learningStages.flatMap(stage => stage.activities).find(item =>
    !["speaking", "speech", "pronunciation"].includes(item.activityType) &&
    !["speech", "speech-to-text"].includes(item.interaction?.responseType)
  );
  assert.ok(activity);
  await withFakeDocument(async () => {
    const root = new FakeElement("main");
    const calls = [];
    const state = {
      ...loaded, learnerId: "anonymous", services: {},
      engines: { activityEngine: { start: (selected, options) => { calls.push({ selected, options }); return { sessionId: "test-session" }; } } }
    };
    await renderActivity(root, state, { sequenceId: sequence.sequenceId, activityId: activity.activityId }, { t: translate, navigate() {} });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].selected.activityId, activity.activityId);
    assert.equal(calls[0].options.sequenceId, "sequence-2");
    assert.ok(collect(root, node => node.textContent === translate(activity.title)).length >= 1);
  });
});

test("progress records remain isolated by learner and sequence", async () => {
  const { ProgressEngine } = await import("../src/engines/progress-engine.js");
  const db = await makeDb();
  const { ProgressRepository } = await import("../src/storage/index.js");
  const engine = new ProgressEngine({ progressRepository: new ProgressRepository(db) });
  await engine.update({ learnerId: "learner-a", sequenceId: "sequence-1", activityId: "a1" });
  await engine.update({ learnerId: "learner-a", sequenceId: "sequence-2", activityId: "b1" });
  await engine.update({ learnerId: "learner-b", sequenceId: "sequence-1", activityId: "c1" });
  assert.deepEqual((await db.get("courseProgress", "learner-a:sequence-1")).completedActivityIds, ["a1"]);
  assert.deepEqual((await db.get("courseProgress", "learner-a:sequence-2")).completedActivityIds, ["b1"]);
  assert.deepEqual((await db.get("courseProgress", "learner-b:sequence-1")).completedActivityIds, ["c1"]);
});
