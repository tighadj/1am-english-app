/* Independent offline runtime for app.html. Does not access learner storage. */
const CACHE_PREFIX = "1am-pwa-";
const APP_SHELL_CACHE = "app-shell-v1.0.0";
const COURSE_CACHE = "course-english-1am-v1.0.0";
const MEDIA_CACHE = "media-english-1am-v1.0.0";

const APP_SHELL_FILES = [
  "./app.html",
  "./manifest-v1.json",
  "./icon-192.png",
  "./icon-512.png",
  "./styles/tokens.css",
  "./styles/reset.css",
  "./styles/typography.css",
  "./styles/global.css",
  "./styles/layout.css",
  "./styles/components.css",
  "./styles/dashboard.css",
  "./styles/activities.css",
  "./styles/portfolio.css",
  "./styles/print.css",
  "./styles/responsive.css",
  "./src/app/app-bootstrap.js",
  "./src/app/main.js",
  "./src/app/router.js",
  "./src/content/course-loader.js",
  "./src/content/cross-reference-validator.js",
  "./src/content/schema-validator.js",
  "./src/engines/activity-engine.js",
  "./src/engines/answer-evaluator.js",
  "./src/engines/badges-engine.js",
  "./src/engines/feedback-engine.js",
  "./src/engines/index.js",
  "./src/engines/progress-engine.js",
  "./src/engines/remediation-engine.js",
  "./src/engines/xp-engine.js",
  "./src/services/export-service.js",
  "./src/services/portfolio-service.js",
  "./src/services/print-service.js",
  "./src/services/speech/index.js",
  "./src/services/speech/microphone-service.js",
  "./src/services/speech/speech-fallback.js",
  "./src/services/speech/speech-recognition.js",
  "./src/services/speech/speech-service.js",
  "./src/services/speech/speech-synthesis.js",
  "./src/storage/database.js",
  "./src/storage/index.js",
  "./src/storage/indexeddb-adapter.js",
  "./src/storage/memory-adapter.js",
  "./src/storage/migrations/legacy-v21-reader.js",
  "./src/storage/migrations/migration-manager.js",
  "./src/storage/migrations/migration-v1.js",
  "./src/storage/repositories/attempts-repository.js",
  "./src/storage/repositories/badges-repository.js",
  "./src/storage/repositories/base-repository.js",
  "./src/storage/repositories/portfolio-repository.js",
  "./src/storage/repositories/profile-repository.js",
  "./src/storage/repositories/progress-repository.js",
  "./src/storage/repositories/xp-events-repository.js",
  "./src/ui/navigation/bottom-nav.js",
  "./src/ui/renderers/activity.js",
  "./src/ui/renderers/dom.js",
  "./src/ui/renderers/home.js",
  "./src/ui/renderers/learn.js",
  "./src/ui/renderers/portfolio-renderer.js",
  "./src/ui/renderers/portfolio.js",
  "./src/ui/renderers/profile.js",
  "./src/ui/renderers/speech-activity-renderer.js"
];

const COURSE_FILES = [
  "./data/courses/english/1am/course.json",
  "./data/courses/english/1am/sequences/sequence-1.json",
  "./data/courses/english/1am/sequences/sequence-2.json",
  "./data/courses/english/1am/sequences/sequence-3.json",
  "./data/schemas/data-schema-v1.json"
];

const VERSIONED_CACHES = [APP_SHELL_CACHE, COURSE_CACHE, MEDIA_CACHE];
const OFFLINE_MESSAGE = "هذا المورد غير متاح دون اتصال. اتصل بالإنترنت ثم أعد المحاولة.";

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const shell = await caches.open(APP_SHELL_CACHE);
    await shell.addAll(APP_SHELL_FILES);
    const course = await caches.open(COURSE_CACHE);
    await course.addAll(COURSE_FILES);
    await caches.open(MEDIA_CACHE);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const existing = await caches.keys();
    const ready = await Promise.all(VERSIONED_CACHES.map(async name => {
      const cache = await caches.open(name);
      return (await cache.keys()).length >= 0;
    }));
    if (!ready.every(Boolean)) return;
    await self.clients.claim();
    await Promise.all(existing
      .filter(name => name.startsWith("app-shell-") || name.startsWith("course-english-1am-") || name.startsWith("media-english-1am-"))
      .filter(name => !VERSIONED_CACHES.includes(name))
      .map(name => caches.delete(name)));
  })());
});

async function matchAnyCache(request) {
  for (const name of VERSIONED_CACHES) {
    const cache = await caches.open(name);
    const response = await cache.match(request);
    if (response) return response;
  }
  return undefined;
}

function isMediaRequest(url) {
  return /\.(?:avif|gif|jpe?g|png|svg|webp|mp3|m4a|ogg|wav|mp4|webm)(?:$|\?)/i.test(url.pathname + url.search);
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    return await matchAnyCache(request) || new Response(OFFLINE_MESSAGE, {
      status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
  }
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok && request.method === "GET") {
      const cache = await caches.open(isMediaRequest(new URL(request.url)) ? MEDIA_CACHE : COURSE_CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await matchAnyCache(request);
    if (cached) return cached;
    if (request.mode === "navigate") {
      const shell = await caches.open(APP_SHELL_CACHE);
      const app = await shell.match("./app.html");
      if (app) return app;
    }
    return new Response(OFFLINE_MESSAGE, {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
    });
  }
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  const isShell = APP_SHELL_FILES.some(file => new URL(file, self.registration.scope).pathname === path);
  const isCourse = COURSE_FILES.some(file => new URL(file, self.registration.scope).pathname === path);

  if (isShell) {
    event.respondWith(cacheFirst(request, APP_SHELL_CACHE));
  } else if (isCourse) {
    event.respondWith(cacheFirst(request, COURSE_CACHE));
  } else if (isMediaRequest(url)) {
    event.respondWith(cacheFirst(request, MEDIA_CACHE));
  } else {
    event.respondWith(networkFirst(request));
  }
});
