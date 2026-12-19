# Slice 5 — Speech Service, Fallback & Full Portfolio

## Scope
Adds isolated Web Speech services, learner-safe fallbacks, a speech activity renderer, repository-backed portfolio CRUD, print styling, and local JSON backup export.

## Six fallback states
1. Browser speech recognition unsupported.
2. Offline/network failure.
3. Microphone permission denied.
4. No microphone device.
5. No speech/no match.
6. Speech synthesis failure; visible text remains available.

Speech recognition returns a transcript only. It does not assess pronunciation quality or mastery. The speech service never invokes XP or progress engines, so technical failures cannot award or deduct XP.

## Portfolio
The service reads portfolio, attempt, badge, progress, and XP repositories. Writing CRUD is restricted to portfolio items; historical attempts are read-only. JSON export is generated locally. Printing opens the browser print dialog with A4 styles.

## Verification
Run npm test with Node.js 20+. The added tests cover fallback mapping, technical-failure XP isolation, writing CRUD isolation from attempts, and export JSON shape.

The legacy index.html, sw.js, manifest.json, and icons are unchanged. src/content, src/storage, and src/engines are unchanged.
