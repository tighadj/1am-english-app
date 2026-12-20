import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  StorageDatabase,
  STORE_NAMES,
  InMemoryAdapter,
  ProfileRepository,
  PortfolioRepository
} from "../src/storage/index.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = path => readFile(join(root, path), "utf8");
const exists = path => access(join(root, path));
const walk = async directory => {
  const entries = await readdir(join(root, directory), { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else files.push(path.replaceAll("\\", "/"));
  }
  return files;
};

test("all required V0 backup files exist and retain the original legacy assets", async () => {
  const legacyIndex = await read("legacy/index-v0.html");
  const legacyWorker = await read("legacy/sw-v0.js");
  const legacyManifest = JSON.parse(await read("legacy/manifest-v0.json"));
  assert.match(legacyIndex, /1AM English App v2\.1/);
  assert.match(legacyWorker, /1am-english-v2\.1/);
  assert.equal(legacyManifest.start_url, "./index.html");
  await Promise.all([
    exists("legacy/index-v0.html"),
    exists("legacy/sw-v0.js"),
    exists("legacy/manifest-v0.json")
  ]);
});

test("index.html is the modular primary entry and app.html remains a compatibility entry", async () => {
  const [index, compatibility] = await Promise.all([read("index.html"), read("app.html")]);
  assert.equal(index, compatibility);
  assert.match(index, /manifest-v1\.json/);
  assert.match(index, /serviceWorker\.register\(["']\.\/sw-v1\.js["']/);
  assert.match(index, /id="offline-banner"/);
});

test("manifest start_url and service-worker navigation fallback target index.html", async () => {
  const manifest = JSON.parse(await read("manifest-v1.json"));
  const worker = await read("sw-v1.js");
  assert.equal(manifest.start_url, "./index.html");
  assert.match(worker, /const APP_SHELL_FILES = \[[\s\S]*?"\.\/index\.html"/);
  assert.match(worker, /const APP_SHELL_FILES = \[[\s\S]*?"\.\/app\.html"/);
  assert.match(worker, /shell\.match\(["']\.\/index\.html["']\)/);
  for (const name of ["app-shell-v1.0.1", "course-english-1am-v1.0.1", "media-english-1am-v1.0.1"]) {
    assert.ok(worker.includes(name), "missing cache version " + name);
  }
});

test("all service-worker precache paths exist in the repository", async () => {
  const worker = await read("sw-v1.js");
  const shellMatch = worker.match(/const APP_SHELL_FILES = \[([\s\S]*?)\];/);
  const courseMatch = worker.match(/const COURSE_FILES = \[([\s\S]*?)\];/);
  assert.ok(shellMatch);
  assert.ok(courseMatch);
  const shell = [...shellMatch[1].matchAll(/["'](\.\/[^"']+)["']/g)].map(match => match[1]);
  const course = [...courseMatch[1].matchAll(/["'](\.\/[^"']+)["']/g)].map(match => match[1]);
  assert.equal(shell.length, 62);
  assert.equal(course.length, 5);
  for (const path of [...shell, ...course]) await exists(path.replace(/^\.\//, ""));
});

test("service worker cannot access learner storage or the legacy v21 key", async () => {
  const worker = await read("sw-v1.js");
  assert.doesNotMatch(worker, /\\bindexedDB\\s*(?:\\.|\\[)|\\blocalStorage\\s*(?:\\.|\\[)|\\bsessionStorage\\s*(?:\\.|\\[)|1am_store_v21/i);
  assert.match(worker, /caches\.delete\(name\)/);
  assert.match(worker, /VERSIONED_CACHES\.includes\(name\)/);
});

test("offline indicator events and uncached-resource fallback are implemented", async () => {
  const [index, worker] = await Promise.all([read("index.html"), read("sw-v1.js")]);
  assert.match(index, /addEventListener\(["']offline["']/);
  assert.match(index, /addEventListener\(["']online["']/);
  assert.match(index, /navigator\.onLine/);
  assert.match(worker, /status:\s*503/);
  assert.match(worker, /OFFLINE_MESSAGE/);
});

test("profile and Portfolio repositories support local read/write without network access", async () => {
  const adapter = new InMemoryAdapter({ stores: STORE_NAMES });
  const db = await StorageDatabase.open({ adapter });
  const profiles = new ProfileRepository(db);
  const portfolio = new PortfolioRepository(db);

  await profiles.saveProfile({ displayName: "Offline Learner", grade: "1AM" });
  assert.deepEqual(await profiles.getCurrent(), {
    displayName: "Offline Learner",
    grade: "1AM",
    profileId: "current"
  });

  await portfolio.saveItem({
    itemId: "offline-writing-1",
    kind: "writing",
    title: "Offline draft",
    content: "I practise English offline."
  });
  assert.equal((await portfolio.get("offline-writing-1")).title, "Offline draft");
  assert.equal((await portfolio.list()).length, 1);
});

test("release documentation and README exist and contain required sections", async () => {
  const [readme, release] = await Promise.all([
    read("README.md"),
    read("docs/SLICE7_RELEASE_READINESS.md")
  ]);
  assert.match(readme, /Architecture/);
  assert.match(readme, /Run locally/);
  assert.match(readme, /Run automated tests/);
  assert.match(readme, /Add a learning sequence/);
  assert.match(release, /Legacy backup verification/);
  assert.match(release, /Safe cutover details/);
  assert.match(release, /Manual pre-merge \/ pre-release QA checklist/);
  assert.match(release, /do not merge into `main`/i);
});
