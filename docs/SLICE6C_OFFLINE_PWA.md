# Slice 6C — Offline-First PWA

## Scope and isolation

- Dedicated entry point: `app.html`.
- Dedicated web app manifest: `manifest-v1.json`.
- Dedicated service worker: `sw-v1.js`.
- The legacy `index.html`, `sw.js`, and `manifest.json` remain untouched.
- The worker does not access IndexedDB, localStorage, sessionStorage, learner progress, Portfolio records, or the legacy `1am_store_v21` key.
- No merge or Pull Request is part of this slice.

## Cache layout

| Cache | Strategy | Precached content |
|---|---|---|
| `app-shell-v1.0.0` | Cache-First | `app.html`, `manifest-v1.json`, both existing PNG icons, every stylesheet in `styles/`, and every JavaScript ES module in `src/`. |
| `course-english-1am-v1.0.0` | Cache-First | Course manifest, sequence-1, sequence-2, sequence-3, and `data-schema-v1.json`. |
| `media-english-1am-v1.0.0` | Cache-First with runtime fill | Local image/audio/video requests. No standalone local media assets existed in the repository when this slice was prepared, so this cache is created empty and populated as same-origin media is requested. |

Other same-origin GET requests use Network-First with cache fallback. If a request cannot be served from the network or any cache, the worker returns a clear HTTP 503 offline message. Navigation requests fall back to the cached `app.html`.

## Safe activation and storage preservation

The worker installs only after both application-shell and course precaches complete. During activation it verifies that the app-shell and course caches contain their complete precache sets and that the media cache can be opened, claims clients, then removes only obsolete caches belonging to these three versioned cache families. It does not enumerate, open, migrate, clear, or delete any learner database or browser storage.

To release a future cache version, increment the relevant cache name in `sw-v1.js`. Keep the cache families independent so course and media lifecycles can evolve separately.

## Offline audit

- Removed Google Fonts preconnect and stylesheet dependencies from `app.html`.
- Replaced remote font-family assumptions with system font stacks in `styles/typography.css` and `styles/global.css`.
- Added an accessible offline banner in `app.html`, driven by browser `online` / `offline` events.
- No required CDN, Google Fonts, or remote stylesheet imports remain in `app.html` or `styles/`.

## Automated verification

The independent `tests/pwa-offline-6c.test.js` verifies the manifest and icons, all three versioned caches, the complete app/course precache paths, absence of storage-destructive APIs in the worker, registration and offline UI wiring, and absence of external font/CDN dependencies.

Final verification on the implementation commit (GitHub Actions Run #12, commit `75830fd342d630585ebd90a98c1f6b36ee9639c2`): `npm test` completed with **54 tests, 54 passed, 0 failed, 0 skipped**. GitHub Actions conclusion: **success**. The final documentation-only commit is separately checked by the push workflow.

## Manual offline test

1. Open `app.html` through the project's HTTPS deployment or a localhost static server (service workers do not run from ordinary `file://` URLs).
2. Open browser DevTools → **Application** → **Service Workers** and confirm `sw-v1.js` is installed and activated.
3. In DevTools → **Application** → **Cache Storage**, confirm the three versioned cache names and their expected entries.
4. Visit the home page and each of the three course sequences while online once, allowing the initial service-worker installation and precache to finish.
5. Open DevTools → **Network**, enable **Offline**, then reload `app.html`.
6. Confirm the application shell and course content remain available, the offline banner appears, and a deliberately uncached same-origin resource receives the readable HTTP 503 offline message.
7. Restore network access and confirm the banner disappears.
8. Revisit the learner profile, progress, and Portfolio. Confirm existing learner data remains intact before and after a worker update.

## Final release evidence

- `npm test`: pending execution on the completed Slice 6C commit.
- GitHub Actions: pending push-triggered run for the completed Slice 6C commit.
- Commit SHA: pending final commit.
- Release gate: stop on `feat/v1-modular-architecture`; do not merge to `main`. Await manual verification and explicit user approval.
