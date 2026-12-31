import assert from 'node:assert/strict';
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import { CustomFormatter } from '../node_modules/.cache/aiostreams-v2.39.3/packages/core/src/formatters/custom.ts';
import { validateTemplate } from '../node_modules/.cache/aiostreams-v2.39.3/packages/core/src/formatters/engine/parser.ts';

const config = JSON.parse(fs.readFileSync(new URL('../Bruce_AIOStreams_PTBR.json', import.meta.url), 'utf8'));
for (const [name, template] of Object.entries(config)) {
  assert.equal(typeof template, 'string', `Formatter ${name} must be a string`);
  assert.deepEqual(validateTemplate(template), [], `Official parser rejected ${name}`);
}

const context = {
  userData: { preferredLanguages: ['Portuguese'], requiredLanguages: [], includedLanguages: [] },
  queryType: 'movie',
  isAnime: false,
  maxSeScore: 100
} as any;

const base = {
  type: 'debrid',
  filename: 'Performance.Benchmark.1080p.WEB-DL.mkv',
  size: 1_500_000_000,
  proxied: false,
  parsedFile: {},
  addon: { name: 'Formatter Performance Benchmark' },
  service: { id: 'realdebrid', cached: true }
};

const common = {
  ...base,
  parsedFile: {
    quality: 'WEB-DL',
    resolution: '1080p',
    encode: 'HEVC',
    visualTags: ['HDR10'],
    mediaInfoQuality: 'probe',
    audioTracks: [
      { lang: 'Portuguese', tags: ['DD+'], codec: 'eac3', channels: '5.1', commentary: false, visualImpaired: false },
      { lang: 'English', tags: ['AAC'], codec: 'aac', channels: '2.0', commentary: false, visualImpaired: false }
    ],
    subtitleTracks: [{ lang: 'Portuguese', forced: false }]
  }
};

const stressTracks = Array.from({ length: 40 }, (_, index) => ({
  lang: index % 2 === 0 ? 'Portuguese' : 'English',
  tags: [index % 3 === 0 ? 'DD+' : 'AAC', ...(index % 4 === 0 ? ['Atmos'] : [])],
  codec: index % 3 === 0 ? 'eac3' : 'aac',
  channels: index % 2 === 0 ? '5.1' : '2.0',
  commentary: index % 5 === 0,
  visualImpaired: index % 7 === 0,
  title: index % 5 === 0 ? 'Commentary' : undefined
}));

const scenarios = [
  { name: 'minimal', stream: base },
  { name: 'typical-audio', stream: common },
  { name: 'many-audio-tracks', stream: { ...common, parsedFile: { ...common.parsedFile, audioTracks: stressTracks } } }
];

async function render(formatter: CustomFormatter, stream: any) {
  const result = await formatter.format(stream as any);
  return `${result.name}\\n${result.description}`;
}

// First-use latency includes constructor-triggered template compilation,
// ParseValue conversion and rendering. The official runtime's static LRU cache
// means later formatter instances can reuse compiled templates.
const coldFormatter = new CustomFormatter(config.name, config.description, context);
const coldStart = performance.now();
const coldOutput = await render(coldFormatter, common);
const coldFirstFormatMs = Number((performance.now() - coldStart).toFixed(3));
assert.ok(coldOutput.length > 0, 'Cold first render returned an empty output');

const WARMUP = 40;
const ITERATIONS = 200;
const ROUNDS = 5;

async function measure(
  scenario: { name: string; stream: any },
  mode: 'reused-instance' | 'new-instance-cache-hit'
) {
  const samples: number[] = [];
  let outputLength = 0;
  for (let round = 0; round < ROUNDS; round++) {
    const start = performance.now();
    for (let i = 0; i < ITERATIONS; i++) {
      const formatter = mode === 'reused-instance'
        ? coldFormatter
        : new CustomFormatter(config.name, config.description, context);
      const output = await render(formatter, scenario.stream);
      if (round === 0 && i === 0) {
        assert.ok(!/undefined|null|NaN|unknown_(string|number)_modifier/i.test(output), `${scenario.name}: placeholder leaked into output`);
        outputLength = output.length;
      }
    }
    samples.push(performance.now() - start);
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const medianMs = sorted[Math.floor(sorted.length / 2)];
  return {
    scenario: scenario.name,
    mode,
    audioTrackCount: scenario.stream.parsedFile?.audioTracks?.length ?? 0,
    medianTotalMs: Number(medianMs.toFixed(2)),
    medianMsPerRender: Number((medianMs / ITERATIONS).toFixed(4)),
    rendersPerSecond: Math.round((ITERATIONS / medianMs) * 1000),
    outputCharacters: outputLength
  };
}

// Warm the compiled-template cache and each scenario before collecting samples.
for (const scenario of scenarios) {
  for (let i = 0; i < WARMUP; i++) {
    await render(coldFormatter, scenario.stream);
    await render(new CustomFormatter(config.name, config.description, context), scenario.stream);
  }
}

const results = [];
for (const scenario of scenarios) {
  results.push(await measure(scenario, 'reused-instance'));
  results.push(await measure(scenario, 'new-instance-cache-hit'));
}

const filterExpression = "stream.audioTracks::where('!title~commentary|audio description|audio-description|audio_description','!commentary','!visualImpaired')";
const filterOccurrences = config.description.split(filterExpression).length - 1;
assert.equal(filterOccurrences, 14, 'Benchmark metric drifted: expected all 14 audio filters to use the optimized predicate order');

console.log(JSON.stringify({
  engine: 'AIOStreams v2.39.3',
  node: process.version,
  note: 'Cold first format includes compilation + conversion + rendering. Warm measurements use the official shared compiled-template cache; timings are diagnostic, not pass/fail thresholds.',
  coldFirstFormatMs,
  warmupRendersPerScenario: WARMUP,
  iterationsPerRound: ITERATIONS,
  rounds: ROUNDS,
  audioTrackFilterOccurrences: filterOccurrences,
  results
}, null, 2));
