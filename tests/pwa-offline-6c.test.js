import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, access } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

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

test("manifest-v1 is valid and declares the app entry point and existing icons", async () => {
  const manifest = JSON.parse(await read("manifest-v1.json"));
  assert.equal(manifest.name, "1AM English Platform");
  assert.equal(manifest.short_name, "1AM English");
  assert.equal(manifest.start_url, "./app.html");
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.theme_color, "#173B59");
  assert.equal(manifest.background_color, "#F7F8FA");
  assert.deepEqual(manifest.icons.map(icon => icon.src), ["./icon-192.png", "./icon-512.png"]);
  for (const icon of manifest.icons) await exists(icon.src.replace(/^\.\//, ""));
  await exists("app.html");
});

test("service worker defines three independently versioned cache stores", async () => {
  const source = await read("sw-v1.js");
  for (const cacheName of [
    "app-shell-v1.0.0",
    "course-english-1am-v1.0.0",
    "media-english-1am-v1.0.0"
  ]) assert.ok(source.includes(cacheName), "missing cache " + cacheName);
  assert.match(source, /addEventListener\(["']install["']/);
  assert.match(source, /addEventListener\(["']activate["']/);
  assert.match(source, /async function cacheFirst/);
  assert.match(source, /async function networkFirst/);
});

test("precache covers app shell, all course files and the schema without broken paths", async () => {
  const source = await read("sw-v1.js");
  const shellMatch = source.match(/const APP_SHELL_FILES = \[([\s\S]*?)\];/);
  const courseMatch = source.match(/const COURSE_FILES = \[([\s\S]*?)\];/);
  assert.ok(shellMatch, "APP_SHELL_FILES must be declared");
  assert.ok(courseMatch, "COURSE_FILES must be declared");
  const shell = [...shellMatch[1].matchAll(/["'](\.\/[^"']+)["']/g)].map(match => match[1]);
  const course = [...courseMatch[1].matchAll(/["'](\.\/[^"']+)["']/g)].map(match => match[1]);
  assert.ok(shell.includes("./app.html"));
  for (const path of [
    "./data/courses/english/1am/course.json",
    "./data/courses/english/1am/sequences/sequence-1.json",
    "./data/courses/english/1am/sequences/sequence-2.json",
    "./data/courses/english/1am/sequences/sequence-3.json",
    "./data/schemas/data-schema-v1.json"
  ]) assert.ok(course.includes(path), "missing course precache path " + path);
  for (const path of [...shell, ...course]) await exists(path.replace(/^\.\//, ""));
  const actualStyles = (await walk("styles")).filter(path => path.endsWith(".css")).sort();
  const cachedStyles = shell.filter(path => path.startsWith("./styles/")).map(path => path.replace(/^\.\//, "")).sort();
  assert.deepEqual(cachedStyles, actualStyles, "all local stylesheets must be precached");
  const actualModules = (await walk("src")).filter(path => path.endsWith(".js")).sort();
  const cachedModules = shell.filter(path => path.startsWith("./src/")).map(path => path.replace(/^\.\//, "")).sort();
  assert.deepEqual(cachedModules, actualModules, "all local ES modules must be precached");
});

test("service worker does not access learner databases or clear browser storage", async () => {
  const source = await read("sw-v1.js");
  assert.doesNotMatch(source, /\\bindexedDB\\s*(?:\\.|\\[)|\\blocalStorage\\s*(?:\\.|\\[)|\\bsessionStorage\\s*(?:\\.|\\[)/i);
  assert.match(source, /caches\.delete\(name\)/);
  assert.match(source, /VERSIONED_CACHES\.includes\(name\)/);
});

test("app entry registers the isolated worker and exposes an offline banner", async () => {
  const html = await read("app.html");
  assert.match(html, /manifest-v1\.json/);
  assert.match(html, /navigator\.serviceWorker\.register\(["']\.\/sw-v1\.js["']/);
  assert.match(html, /offline-banner/);
  assert.match(html, /addEventListener\(["']offline["']/);
  assert.match(html, /addEventListener\(["']online["']/);
});

test("app entry and styles contain no required Google Fonts or external CDN references", async () => {
  const html = await read("app.html");
  const styles = await walk("styles");
  const contents = [html, ...await Promise.all(styles.filter(path => path.endsWith(".css")).map(read))].join("\n");
  assert.doesNotMatch(contents, /fonts\.googleapis\.com|fonts\.gstatic\.com|@import\s+url\s*\(|https?:\/\//i);
  assert.doesNotMatch(contents, /cdnjs\.cloudflare\.com|jsdelivr\.net|unpkg\.com/i);
});
