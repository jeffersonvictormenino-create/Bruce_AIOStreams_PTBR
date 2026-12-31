# Bruce Formatter tests

This test suite validates the Bruce JSON with the **official AIOStreams Custom Formatter runtime**. Kanso is used only as a reference for the test-harness pattern and regression-case coverage; no Kanso Formatter code is imported or copied.

## Run

Requirements: Node.js 24 or newer, pnpm 11 or newer, Git, and network access for the one-time official-engine checkout.

```sh
node scripts/setup-test-engine.mjs
pnpm --dir node_modules/.cache/aiostreams-v2.39.3 install --filter @aiostreams/core... --frozen-lockfile
npx --yes tsx tests/formatter-stability.test.ts
npx --yes tsx tests/subtitle-regression.test.ts
npx --yes tsx tests/audio-filter-order.test.ts
npx --yes tsx tests/formatter-performance.bench.ts
```

The repository GitHub Actions workflow runs the same suites for pull requests and pushes to `main`, using Node.js 24 and the pinned official AIOStreams runtime. The performance benchmark is a smoke/diagnostic step, not a timing gate.

The official runtime is checked out at tag `v2.39.3` under `node_modules/.cache/`; the test script verifies both the exact tag and pinned commit SHA (`8b3ca2afeda1c77427ee762bcd2ac1df572a006d`), and refuses to use a modified or mismatched cached checkout. The Bruce Formatter itself is read from `Bruce_AIOStreams_PTBR.json`.

## Performance benchmark

The benchmark measures the first cold `format()` call (which includes asynchronous template compilation, stream-to-parse-value conversion and rendering), then compares a reused formatter instance against new formatter instances that hit the official runtime's shared compiled-template cache. It repeats this for minimal streams, typical audio metadata, and a 40-track stress case, reporting median time, throughput, output size and the 14 audio-filter occurrences. The official runtime caches compiled templates globally in a bounded LRU, so constructing a new formatter does not necessarily mean recompiling its templates. The public API does not expose conversion and rendering as separately measurable stages; this benchmark therefore does not pretend to isolate them. Timings are diagnostic only, not CI pass/fail thresholds, and should be compared on the same device/runtime. It does not measure addon/network fetching, metadata acquisition, UI startup, or Nuvio loading.

## Subtitle coverage

The fixtures cover Portuguese normal and forced tracks, language-code aliases, English-only tracks, missing or contradictory metadata, filename-only language hints, indexer/addon provenance, and cross-track forced-flag isolation. Probed `subtitleTracks` take priority; when there are no probed tracks, Portuguese `subtitles` metadata is accepted for `probe`, `indexer`, or `addon` provenance. Forced status is only shown when the Portuguese track itself is marked forced.

One fixture is deliberately marked as a **documented known limitation**: after two independent metadata sources have already been merged into identical `subtitles` and `subtitleTracks` values, the Formatter receives no field that identifies their original file provenance. The test records that boundary rather than pretending it has been fixed.

This suite tests the official Formatter parser and renderer. It does not replace a live preview on the user's AIOStreams instance or playback testing in Nuvio.
