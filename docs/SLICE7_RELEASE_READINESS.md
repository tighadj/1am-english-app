# Slice 7 — Release Readiness & Safe Cutover

## 1. Scope and release gate

Slice 7 prepares the V1.0 application entry-point cutover, records the legacy backups, and adds automated release-readiness checks.

- Working branch: `feat/v1-modular-architecture`
- Target release: `V1.0`
- Primary entry point: `index.html`
- Compatibility entry point: `app.html`
- Merge policy: **do not merge into `main` until the release owner explicitly approves.**

This document records repository-level implementation and automated verification. Browser-only checks listed in the final QA section remain pending until performed against the cutover build.

## 2. Legacy backup verification

The required backups were created **before** changing `index.html`, `sw-v1.js`, or `manifest-v1.json`.

| Original file | Backup file | Original blob SHA | Backup blob SHA | Result |
|---|---|---|---|---|
| `index.html` | `legacy/index-v0.html` | `ad6b287c179e339afb352f2df0b3608825664861` | `ad6b287c179e339afb352f2df0b3608825664861` | Identical |
| `sw.js` | `legacy/sw-v0.js` | `8159849e8faecec204e7f27b1ee6fdc00ef942c0` | `8159849e8faecec204e7f27b1ee6fdc00ef942c0` | Identical |
| `manifest.json` | `legacy/manifest-v0.json` | `3042e22cd40ec5ef7ee78bed5950a010c4f2b490` | `3042e22cd40ec5ef7ee78bed5950a010c4f2b490` | Identical |

The three source/backup blob SHA values match exactly. The backups are retained as immutable V0 reference files.

## 3. Safe cutover details

### Files changed

| File | Change |
|---|---|
| `index.html` | Replaced the legacy entry-point content with the modular application entry from `app.html`. |
| `sw-v1.js` | Added `./index.html` to the application-shell precache; retained `./app.html` for compatibility; changed navigation fallback to `./index.html`; incremented all three cache versions to `v1.0.1`. |
| `manifest-v1.json` | Changed `start_url` from `./app.html` to `./index.html`. |
| `README.md` | Added V1.0 product, architecture, local-run, testing, and content-authoring documentation. |
| `docs/SLICE7_RELEASE_READINESS.md` | Added this cutover and release QA record. |
| `tests/pwa-offline-6c.test.js` | Updated the existing PWA assertions for the new `index.html` start URL and `v1.0.1` cache versions. |
| `tests/release-readiness-7.test.js` | Added regression checks for backups, entry-point/manifest alignment, precache paths, storage isolation, local profile/Portfolio persistence contracts, and documentation. |

### Files intentionally retained

- `app.html` remains as a compatibility entry point.
- `sw.js` remains unchanged; it is the legacy V0 service worker and is not registered by the new entry point.
- `manifest.json` remains unchanged; it is the legacy V0 manifest.
- `icon-192.png` and `icon-512.png` remain unchanged.
- Existing `src/content/`, `src/storage/`, `src/engines/`, `src/services/`, `src/ui/`, and course content were not modified for the entry-point cutover.

### PWA behavior after cutover

- `index.html` links to `manifest-v1.json` and registers `sw-v1.js` with root scope.
- `manifest-v1.json` declares `./index.html` as `start_url`.
- The app-shell cache precaches both `./index.html` and the retained `./app.html`.
- Navigation fallback serves the cached `./index.html`.
- The three caches now use `app-shell-v1.0.1`, `course-english-1am-v1.0.1`, and `media-english-1am-v1.0.1`.
- The application shell precache contains 62 paths (the previous 61 plus the new primary entry point); the course cache contains 5 paths. The media cache is created empty and filled by same-origin media requests.

The version increment causes the new service worker to install a fresh set of versioned caches. During activation it removes only obsolete caches belonging to the three application cache families. It does not clear unrelated caches.

## 4. Data preservation and service-worker isolation

The service worker contains no references to or operations on:

- IndexedDB APIs
- `localStorage` or `sessionStorage`
- The legacy `1am_store_v21` key

Its deletion operation is limited to obsolete Cache Storage entries whose names belong to the explicitly managed application cache families. It does not delete the legacy database or learner records.

The profile and Portfolio repositories continue to use the local storage abstraction backed by IndexedDB in the browser. These APIs do not require network connectivity. Automated release-readiness coverage verifies their local repository read/write contract; a real-browser profile/Portfolio persistence check remains on the manual QA list.

## 5. Offline behavior review

- **Offline indicator:** `index.html` retains the accessible `#offline-banner`. It initializes from `navigator.onLine` and updates on `online` and `offline` events.
- **Uncached resources:** the service worker checks available caches after a failed network request and returns a readable HTTP 503 response with an offline message if no cached response exists.
- **Navigation:** failed navigation requests fall back to cached `index.html`.
- **Cold restart:** the app shell and course data are precached during service-worker installation. Browser restart behavior still requires a manual close/reopen test.
- **External dependencies:** the entry point and local styles do not require Google Fonts, external stylesheets, or a CDN.

## 6. Automated test and CI evidence

### Baseline before Slice 7

At the approved Slice 6C baseline (commit `992ce731`), the project had **54/54 automated tests passing**, with 0 failures and 0 skipped tests, locally and on GitHub Actions.

### Slice 7 release-readiness suite

The new `tests/release-readiness-7.test.js` adds checks for:

- Existence and integrity markers of all three `legacy/` backups.
- `index.html` as the modular entry point and manifest link.
- Manifest `start_url` and service-worker navigation fallback alignment.
- Existence of every app-shell and course precache path.
- Absence of learner-storage APIs and `1am_store_v21` references in the service worker.
- Offline banner event wiring and HTTP 503 fallback.
- Local profile and Portfolio repository read/write behavior.
- Presence of this release document and the root README.

Final Slice 7 verification on commit `cf98ed7d96acf72fb718d05779cdcee64ac8114e`:

- `npm test` on GitHub Actions (Node.js 20.20.2): **62 tests, 62 passed, 0 failed, 0 skipped**.
- GitHub Actions Run [#25](https://github.com/tighadj/1am-english-app/actions/runs/50677210137): **success**.
- The run was triggered by a push to `feat/v1-modular-architecture`.
- A separate local `npm test` execution on the release owner's Windows machine has not yet been recorded for Slice 7.

## 7. Manual pre-merge / pre-release QA checklist

The core offline scenario was previously exercised manually against the Slice 6C `app.html` entry point. The following checks must be repeated or completed against the new `index.html` cutover before release sign-off.

### Core PWA cutover

- [ ] Open `http://localhost:8000/` or the HTTPS deployment and confirm `index.html` loads.
- [ ] Confirm `sw-v1.js` is installed and activated for the root scope.
- [ ] Confirm all three `v1.0.1` cache stores exist.
- [ ] Confirm the app shell includes `index.html`, styles, modules, manifest, and icons.
- [ ] Confirm all five course/schema files are cached.
- [ ] Enable Offline in DevTools and reload the root URL.
- [ ] Confirm navigation and activity completion work offline.

### Remaining Slice 6C / Slice 7 verification

- [ ] Confirm the Offline indicator appears after connectivity is lost.
- [ ] Confirm the Offline indicator disappears after connectivity is restored.
- [ ] Request a deliberately uncached same-origin resource while offline and confirm the readable HTTP 503 response.
- [ ] Read and save learner Profile data while offline; reload and confirm it remains intact.
- [ ] Read, create, update, and delete a Portfolio writing item while offline; reload and confirm persistence.
- [ ] Close Chrome completely, reopen it, disable connectivity, and confirm the installed app launches from the cached `index.html`.
- [ ] Restore connectivity and confirm the app returns to normal operation.

## 8. Pre-merge hard stop

- [ ] Review the complete Slice 7 diff and the legacy backups.
- [ ] Confirm all automated tests pass locally.
- [x] Confirm GitHub Actions succeeds on the Slice 7 verification commit (`cf98ed7d96acf72fb718d05779cdcee64ac8114e`); rerun after any further file changes.
- [ ] Complete the manual QA checklist or explicitly document accepted exceptions.
- [ ] Obtain the release owner's explicit approval to open the Pull Request and merge.

**STOP:** This slice does not authorize a merge. Do not run `git merge`, do not update `main`, and do not create or merge a Pull Request without a separate explicit instruction from the release owner.
