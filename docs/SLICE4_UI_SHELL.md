# Slice 4 — Design System & Core UI Shell

## Scope
Adds a separate `app.html` entry point, responsive design tokens and styles, hash router, bottom navigation, bootstrap wiring, and Home / Learn / Activity / Portfolio / Profile renderers. The legacy `index.html`, `sw.js`, `manifest.json`, and icon assets are intentionally untouched.

## Architecture
- Vanilla HTML, CSS, and JavaScript ES modules only.
- UI renderers use DOM creation and `textContent`; no dynamic `innerHTML`.
- UI does not open IndexedDB directly and delegates persistence and evaluation to repositories and Slice 3 engines.
- Arabic is the default RTL language. The header toggle switches the document to English LTR. English lesson content is rendered LTR.
- Mobile bottom navigation contains exactly Home, Learn, Portfolio, Profile.
- Portfolio and Profile show explicit empty states when no records exist.

## Run locally
From the repository root, use Python's built-in server:

```powershell
python -m http.server 8000
```

Open `http://localhost:8000/app.html`. The app requires a browser with IndexedDB and ES module support. Stop the server with Ctrl+C.

## Validation
Run `npm.cmd test` on Windows PowerShell (or `npm test` where script execution is permitted). The UI shell tests cover hash routing, safe fallback, the no-innerHTML rule in UI renderers, and app entry references.

## Deferred
Speech service, speech fallbacks, advanced portfolio export/printing, and richer portfolio workflows remain in Slice 5. Only Sequence 1 contains a runnable activity in the current content dataset; the other sequence cards are placeholders, not invented course content.

## Known limitation
The UX architecture document referenced in the brief is not currently tracked in the repository. Tokens follow the exact palette supplied in the Slice 4 brief.
