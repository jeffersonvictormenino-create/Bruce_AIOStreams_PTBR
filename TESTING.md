# Bruce Formatter tests

This test suite validates the Bruce JSON with the **official AIOStreams Custom Formatter runtime**. Kanso is used only as a reference for the test-harness pattern and regression-case coverage; no Kanso Formatter code is imported or copied.

## Run

Requirements: Node.js 24 or newer, Git, and network access for the one-time official-engine checkout.

```sh
node scripts/setup-test-engine.mjs
npx --yes tsx tests/subtitle-regression.test.ts
```

The official runtime is checked out at tag `v2.39.3` under `node_modules/.cache/`; the test script verifies that exact tag and refuses to use a modified cached checkout. The Bruce Formatter itself is read from `Bruce_AIOStreams_PTBR.json`.

## Subtitle coverage

The fixtures cover Portuguese normal and forced tracks, language-code aliases, English-only tracks, missing or contradictory metadata, filename-only language hints, indexer/addon provenance, and cross-track forced-flag isolation. A probed Portuguese `subtitleTracks` entry is authoritative even when the parallel `subtitles` list is missing or inconsistent; the list is no longer a second gate.

One fixture is deliberately marked as a **documented known limitation**: after two independent metadata sources have already been merged into identical `subtitles` and `subtitleTracks` values, the Formatter receives no field that identifies their original file provenance. The test records that current boundary rather than pretending it has been fixed. A real `debug.jsonf` from the affected stream is still needed to identify the exact merge path in the user's case.

This suite tests the official Formatter parser and renderer. It does not replace a live preview on the user's AIOStreams instance or playback testing in Nuvio.
