# bentoad

A calm square-building puzzle designed for touch. Use every piece to fill the board, with no gaps or overlaps. Three hundred levels grow from 3×3 to 8×8, with every piece already facing its fitting direction.

## Approved brand direction

The new brand is **bentoad**, using **01 Soft toad**: the rounded toad mascot, lowercase rounded wordmark, blue, navy and chalk. The approved reference and exact palette are recorded in [`brand/identity.json`](brand/identity.json). Its reference image selects the left column only. This supersedes the block-toad and yellow-green explorations. Version 1.6.0 applies this identity to the game header, browser and home-screen icons, chalk surfaces and blue interface accents. The puzzle piece colours remain familiar.

## Play

[Play bentoad](https://bentoad.leolune.fun/)

Open `standalone.html` in a browser for the complete self-contained game. `dist/` is the website, with a 12-puzzle demo at `/demo/` and full campaign at `/play/`. The game has no external runtime assets. Or serve it locally:

```sh
python3 -m http.server 4173 --directory dist
```

Visit `http://localhost:4173`. For a phone on the same network, bind the server to the computer's LAN interface and visit its LAN address. A localhost address on a phone refers to the phone itself.

Drag pieces onto the square. Pieces keep a fixed orientation; drag them into place. Tap placement and keyboard controls are also available. Hints respect compatible pieces already on the board. More complex partial boards are searched in a background worker; if the search cannot finish promptly, the hint suggests returning a piece to the tray. Undo and restart are unlimited. Local storage saves progress and sound preference; private browsing may limit persistence.

Sound uses quiet synthesized notes. Haptics use the browser vibration API where available; iOS browsers generally do not expose this API. Reduced-motion preferences are respected.

Existing progress remains under its original `squared-save-v1` key. On the first visit to `bentoad.leolune.fun`, a same-browser bridge imports progress from `squared.leolune.fun`. Completed squares are merged, newer destination boards take priority, and original saves remain on the old origin. A popup retry is offered if embedded storage is blocked. Save versions, stable IDs, per-level arrangements, Undo histories and sound preferences are retained.

## Desktop layout

At 700px wide and 600px tall, the game expands into a tabletop: a square up to 520px on the left, fixed piece homes on the right, controls below, and a wider five-column level picker. Smaller screens retain the mobile layout. Keyboard selection, arrow-key positioning and Enter placement remain available. Resizing retains the same arrangement and updates active hints and previews.

## Motion

Pickup grows over 120ms while preserving the visible grabbed cell. Drag movement follows the pointer directly. Legal placements settle over 150ms; rejected drops return over 180–260ms. A quiet board halo replaces confetti, with completion available after 520ms. New gestures, Undo, Restart and resizing interrupt travel cleanly. Reduced motion uses immediate movement and no halo. See `MOTION.md` for the audit, interaction specifications and working rules.

## Campaign

Five phases contain sixty puzzles each: Learn (1–60), Connect (61–120), Compare (121–180), Plan (181–240), and Master (241–300). Each phase contains three chapters of twenty. Boards grow from 3×3 to 8×8, with up to nine pieces. Each phase introduces its larger board or piece count gently, then increases structural ambiguity.

All 100 existing puzzle layouts retain stable IDs. Legacy completion marks and the current square migrate to those IDs even when the displayed level number changes. Unfinished arrangements and up to eighty Undo steps are saved separately for each visited puzzle. A legacy player retains access to their former current square and the newly inserted puzzles before it.

Five shuffled fixed-orientation exact-cover searches, concavity, rectangular clues and placement ambiguity inform the ordering. These are structural design aids rather than measured human difficulty ratings. Final calibration needs real-player sessions.

Release playthroughs use `?playtest=1`, which seeds a separate session save from the player’s progress and never writes to the campaign save.

## Edit and verify

Source files are in `src/`. Rebuild the standalone file and GitHub Pages output with:

```sh
python3 build.py
```

With Node installed, run the solver and geometry checks:

```sh
node tests/engine.test.mjs
node tests/mobile.test.mjs
node tests/progression.test.mjs
node tests/fixed-orientation.test.mjs
node tests/campaign.test.mjs
node tests/motion.test.mjs
node tests/layout.test.mjs
node tests/transfer.test.mjs
node tests/experience.test.mjs
```

The grid engine accepts every valid tiling, rather than checking against a single prescribed solution. The web game has no accounts, external analytics, ad SDK or payment SDK. Local service-worker caching enables offline play. The origin-transfer bridge contacts the old site on first use of the new domain. Optional native services are isolated in `native/`.

## Hosting and verification

GitHub Pages publishes `main:/` from [leolunelove/bentoad](https://github.com/leolunelove/bentoad). The main domain is `bentoad.leolune.fun`. Rebuild with `python3 build.py` and commit the source, root `index.html` and root `CNAME` together. `dist/` and `docs/` contain identical website copies. `standalone.html` contains the single-file full game. The new domain is configured in Pages but DNS still needs completion before the game is reachable there. The old `leolunelove/squared` Pages site retains `squared.leolune.fun`, serving the save bridge and the original game at `/classic.html`. Only switch its index to the generated `legacy/index.html` after the new domain and transfer are verified.

Browser layout and interaction checks are recorded in `verification.json`. Physical phone feel, audio, and haptics still require device testing.

## Full-game alpha 2.0

The campaign is now 300 puzzles across five phases and fifteen chapters. The website has separate demo and full-game routes, installable manifests, offline caches, chapter browsing, progress backup/import and optional piece assists. Existing free Hint, Undo and Restart remain unlimited. Native iOS/iPadOS and Android projects and test-ad/reward/purchase adapters are in [`native/`](native/README.md). Real ads and purchases are not active. See [`FULL-GAME-PLAN.md`](FULL-GAME-PLAN.md) for observed checks, remaining store work and ranked launch priorities.
