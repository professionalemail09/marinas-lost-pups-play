# Ralph cleanup checklist

Cleanup only. Player-visible behavior stays the same: no new features, and no visual or design changes.

Each item is done only when `npm test` passes, including the 7-screen `360×700` / `412×915` mobile QA gate, with zero console or page errors, zero horizontal overflow, and zero hitbox collisions. Screenshots must match the pre-cleanup look. The service worker update check must still report `loads: 2`. If a precached file is renamed or removed, `sw15.js` must match.

Max 2 tries per item. A failed item is reverted and the reason is written beside it.

## Checklist

- [x] 1. Remove unused named park photographs in `assets/parks/` (`acadia.jpg` and the other non-`ph-*.jpg` files). Park Hunt loads `ph-01.jpg` through `ph-63.jpg` only. Pass: those named JPEGs are gone, every `ph-*.jpg` remains, `tests/parkhunt-no-name.test.js` passes, and the mobile QA gate is green.
- [x] 2. Remove unused mode SVG tiles in `assets/modes/`. The menu loads the matching `.webp` files. Pass: no `assets/modes/*.svg` remain, every mode `.webp` remains, and the mobile QA gate is green with the same menu look.
- [x] 3. Remove unused full-size character PNGs (`bear-80s.png`, `kenai-80s.png`, `marina-80s.png`, `trio-80s.png`). Runtime portraits load the WebP files. Keep the avatar PNG fallbacks that `sw15.js` precaches. Pass: those four PNGs are gone, tests that opened them read the WebP files instead, and the mobile QA gate is green.
- [x] 4. Remove leftover `.netlify` local deploy metadata. It is not loaded by the game. Pass: `.netlify` is gone and `npm test` plus the mobile QA gate stay green.
- [x] 5. Drop the unused `assets/characters/80s/gear/meta.json` precache entry only if runtime reads `meta.js` alone and tests still pass from the JSON file on disk. Pass: the game still dresses Bear, Kenai, and Marina, `tests/gear-contact.test.js` passes, and `sw15.js` no longer precaches a file the page does not request. If the page or a test fetch requires the precache entry, leave it and record why.
- [x] 6. Remove unreachable online-room leftovers that the no-online gate already blocks, without changing same-device or nearby play. Pass: `tests/no-online.test.js` and `tests/nearby-lan.test.js` pass, and the mobile QA gate is green.
- [x] 7. Split a self-contained data block out of `app.v0-6-0.js` into its own script, loaded before the game, with the service worker precache updated. Pass: `app.v0-6-0.js` is smaller, the new file is precached, and the mobile QA gate is green with the same screens.
- [x] 8. Remove overwritten dead navigation helpers that no longer run, if the live 3-tab bar and every flagship screen stay the same. Pass: the mobile QA gate is green and Home, Story, and Wardrobe still show Map, Modes, and Home.

## Log

Baseline before any cleanup: shipped JS and assets measured on `main` at `3f1cd5a`.

All 8 items landed. No item was skipped.
