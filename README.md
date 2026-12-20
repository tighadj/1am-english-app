# 1AM English App

**An offline-first English learning platform for Algerian first-year middle-school learners (1AM).**

1AM English App provides a structured digital learning space aligned with the Algerian 1AM English curriculum. Its architecture separates course content, learning logic, learner persistence, services, and interface rendering so that educational content can evolve without coupling it to the application runtime.

The V1.0 foundation uses **Vanilla HTML, CSS, and JavaScript ES Modules**. It does not require a heavy front-end framework, external CDN, or remotely hosted font to run. The application is designed **Offline-First**: the application shell and the three course sequences are precached, while learner data is stored locally in the browser.

## Product and learning vision

The platform aims to make curriculum-based English learning accessible and reliable, including in low-connectivity environments. Learners can navigate the three course sequences, complete interactive activities, receive explanatory feedback, build progress and mastery evidence, use supported speech capabilities with fallbacks, and keep a local learning Portfolio.

The current course contains:

1. **Habits & Preferences**
2. **School Life**
3. **Past Holidays & Trips**

## Architecture

| Area | Responsibility |
|---|---|
| `index.html` | Primary application entry point for V1.0. |
| `app.html` | Compatibility entry point retained alongside `index.html`. |
| `sw-v1.js` | Versioned service worker for application-shell, course, and media caches. |
| `manifest-v1.json` | Installable PWA metadata; `start_url` is `./index.html`. |
| `src/app/` | Application bootstrap, startup orchestration, and hash-based routing. |
| `src/content/` | Course loading, schema validation, and cross-reference validation. |
| `src/storage/` | IndexedDB abstraction, repositories, and legacy migration. |
| `src/engines/` | Activity lifecycle, answer evaluation, feedback, XP, badges, progress, and remediation. |
| `src/services/` | Speech, Portfolio, printing, and JSON export services. |
| `src/ui/` | DOM helpers, navigation, and feature renderers. |
| `styles/` | Design tokens, typography, layout, components, feature styles, print, and responsive rules. |
| `data/courses/english/1am/` | Course manifest and the three independent sequence JSON files. |
| `data/schemas/` | Versioned JSON schema for course content. |
| `tests/` | Node.js automated tests for content, storage, migration, engines, UI, speech, Portfolio, and PWA behavior. |
| `docs/` | Slice implementation notes and release-readiness evidence. |
| `legacy/` | Exact V0 backups of the original entry point, service worker, and manifest. |

### Learner data and migration safety

Learner data is stored in browser **IndexedDB** using database schema version 1 and nine object stores. The legacy `1am_store_v21` localStorage value is read by the migration layer and preserved as the source of migration; it is not deleted by the service worker or by the V1.0 entry-point cutover.

The service worker manages Cache Storage only. It does not open, migrate, clear, or delete IndexedDB, localStorage, or learner records.

### Offline cache layout

The service worker maintains three independently versioned cache stores:

- `app-shell-v1.0.1` — application entry points, local styles, JavaScript modules, manifest, and icons.
- `course-english-1am-v1.0.1` — course manifest, three sequences, and course schema.
- `media-english-1am-v1.0.1` — same-origin media requested at runtime.

The app shell and course files are precached during installation. Other same-origin GET requests use a network-first strategy with cache fallback and a readable HTTP 503 response when an uncached resource cannot be retrieved offline. Navigation falls back to the cached `index.html`.

## Requirements

- Node.js **20 or newer** for the automated test suite.
- A local static HTTP server for browser testing. Service workers require `localhost` or HTTPS; opening the HTML file directly with `file://` is not supported.
- A modern browser with Service Worker, Cache Storage, and IndexedDB support.

There are no project runtime npm dependencies to install.

## Run locally

From the repository root, start a local server.

### Option A — Python

If Python is installed:

```bash
python -m http.server 8000
```

### Option B — Node.js (no package installation)

Run this one-line static server from the repository root:

```bash
node -e "const http=require('node:http'),fs=require('node:fs'),path=require('node:path');const root=process.cwd(),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};http.createServer((req,res)=>{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname),relative=pathname==='/'?'index.html':pathname.slice(1),file=path.resolve(root,relative);if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);return res.end('Forbidden');}fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);return res.end('Not Found');}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(data);});}).listen(8000,()=>console.log('Serving at http://localhost:8000'));"
```

Then open:

```text
http://localhost:8000/
```

For a first offline test, keep the browser online until the service worker has installed and the three caches have been populated. Then use DevTools → Application → Service Workers / Cache Storage and DevTools → Network → Offline.

Stop the local server with **Ctrl+C** in the terminal running it.

## Run automated tests

The project uses Node's built-in test runner and does not need a test framework dependency.

```bash
npm test
```

On Windows PowerShell environments where the npm script shim is blocked by the execution policy, use:

```powershell
npm.cmd test
```

The test command runs `node --test` across the `tests/` directory. The Slice 6C baseline passed **54/54 tests**. Slice 7 adds release-readiness coverage; use the latest local and GitHub Actions results as the authoritative V1.0 count.

## Add a learning sequence or educational material

1. Create a new sequence JSON file under `data/courses/english/1am/sequences/`.
2. Follow the structure and constraints in `data/schemas/data-schema-v1.json`. Keep the approved nine-stage order and use stable, unique identifiers.
3. Add the sequence to `data/courses/english/1am/course.json` in the intended display order.
4. Ensure every resource and activity reference resolves, and avoid duplicate sequence, activity, and resource IDs.
5. Add the new sequence file to `COURSE_FILES` in `sw-v1.js` so it is available offline. Increment the relevant cache version when changing precached assets.
6. Add or update automated tests for schema validation, cross-references, sequence ordering, and offline precaching.
7. Run `npm test` and verify the sequence in a browser both online and offline before proposing the change.

The application architecture defines the content contract; each new educational sequence supplies content that must pass validation before it is used by the learner interface.

## Release and contribution safety

- Work on `feat/v1-modular-architecture` for the V1.0 readiness work.
- Do not merge into `main` without explicit release-owner approval.
- Keep the original V0 assets in `legacy/`; do not overwrite those backups.
- Never delete `1am_store_v21` or clear learner data as part of a service-worker update.
- Keep dynamic UI rendering free of `innerHTML`.
- Re-run automated tests and the manual offline QA checklist before release sign-off.

See [Slice 7 Release Readiness](docs/SLICE7_RELEASE_READINESS.md) for the cutover record and remaining pre-merge checks.
