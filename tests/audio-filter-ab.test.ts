import assert from 'node:assert/strict';
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import { CustomFormatter } from '../node_modules/.cache/aiostreams-v2.39.3/packages/core/src/formatters/custom.ts';
import { validateTemplate } from '../node_modules/.cache/aiostreams-v2.39.3/packages/core/src/formatters/engine/parser.ts';

const config = JSON.parse(fs.readFileSync(new URL('../Bruce_AIOStreams_PTBR.json', import.meta.url), 'utf8'));
const fixtures = JSON.parse(fs.readFileSync(new URL('./subtitle-regression.fixtures.json', import.meta.url), 'utf8'));
const original = "stream.audioTracks::where('!commentary','!visualImpaired','!title~commentary|audio description|audio-description|audio_description')";
const reordered = "stream.audioTracks::where('!title~commentary|audio description|audio-description|audio_description','!commentary','!visualImpaired')";
const candidate = { ...config, description: config.description.replaceAll(original, reordered) };
const occurrences = config.description.split(original).length - 1;
assert.equal(occurrences, 14, 'Unexpected baseline filter count');
assert.equal(candidate.description.split(reordered).length - 1, occurrences, 'Candidate replacement count mismatch');
assert.deepEqual(validateTemplate(candidate.description), [], 'Candidate rejected by official parser');

const ctx = { userData: { preferredLanguages: ['Portuguese'], requiredLanguages: [], includedLanguages: [] }, queryType: 'movie', isAnime: false, maxSeScore: 100 };
const make = (cfg) => new CustomFormatter(cfg.name, cfg.description, ctx as any);
const baseline = make(config);
const variant = make(candidate);
const baseStream = { type: 'debrid', filename: 'AB.Audio.Test.1080p.WEB-DL.mkv', size: 1500000000, proxied: false, addon: { name: 'A/B Test' }, service: { id: 'realdebrid', cached: true } };

for (const fixture of fixtures.cases) {
  const stream = { ...baseStream, parsedFile: fixture.parsedFile } as any;
  const a = await baseline.format(stream);
  const b = await variant.format(stream);
  assert.deepEqual(b, a, 'Output changed for fixture: ' + fixture.id);
}
console.log('PASS exact output parity across ' + fixtures.cases.length + ' subtitle fixtures');

const audioCases = [
  { id: 'audio-no-tracks', tracks: [] },
  { id: 'audio-portuguese-english', tracks: [
    { lang: 'Portuguese', tags: ['DD+'], codec: 'eac3', channels: '5.1' },
    { lang: 'English', tags: ['AAC'], codec: 'aac', channels: '2.0' }
  ] },
  { id: 'audio-commentary-flag', tracks: [
    { lang: 'Portuguese', tags: ['AAC'], codec: 'aac', channels: '2.0' },
    { lang: 'English', tags: ['EAC3'], codec: 'eac3', channels: '5.1', commentary: true }
  ] },
  { id: 'audio-visual-impaired-flag', tracks: [
    { lang: 'Portuguese', tags: ['AAC'], codec: 'aac', channels: '2.0' },
    { lang: 'English', tags: ['AC3'], codec: 'ac3', channels: '2.0', visualImpaired: true }
  ] },
  { id: 'audio-commentary-title', tracks: [
    { lang: 'Portuguese', tags: ['AAC'], codec: 'aac', channels: '2.0' },
    { lang: 'English', tags: ['EAC3'], codec: 'eac3', channels: '5.1', title: 'Director Commentary' }
  ] },
  { id: 'audio-description-title', tracks: [
    { lang: 'Portuguese', tags: ['AAC'], codec: 'aac', channels: '2.0' },
    { lang: 'English', tags: ['AC3'], codec: 'ac3', channels: '2.0', title: 'Audio Description' }
  ] },
  { id: 'audio-description-hyphen-variants', tracks: [
    { lang: 'Portuguese', tags: ['DD+'], codec: 'eac3', channels: '5.1' },
    { lang: 'English', tags: ['AAC'], codec: 'aac', channels: '2.0', title: 'Audio-Description' },
    { lang: 'English', tags: ['AAC'], codec: 'aac', channels: '2.0', title: 'Audio_Description' }
  ] },
  { id: 'audio-mixed-kept-and-excluded', tracks: [
    { lang: 'Portuguese', tags: ['DD+'], codec: 'eac3', channels: '5.1' },
    { lang: 'English', tags: ['AAC'], codec: 'aac', channels: '2.0', commentary: true },
    { lang: 'English', tags: ['AC3'], codec: 'ac3', channels: '2.0', title: 'Audio Description' },
    { lang: 'Japanese', tags: ['DTS'], codec: 'dts', channels: '5.1' }
  ] }
];
for (const testCase of audioCases) {
  const stream = { ...baseStream, parsedFile: { mediaInfoQuality: 'probe', audioTracks: testCase.tracks } } as any;
  const a = await baseline.format(stream);
  const b = await variant.format(stream);
  assert.deepEqual(b, a, 'Audio output changed for case: ' + testCase.id);
}
console.log('PASS exact output parity across ' + audioCases.length + ' audio filter cases');

const stressTracks = Array.from({ length: 40 }, (_, i) => ({
  lang: i % 2 ? 'English' : 'Portuguese',
  tags: [i % 3 ? 'AAC' : 'DD+'], codec: i % 3 ? 'aac' : 'eac3',
  channels: i % 2 ? '2.0' : '5.1', commentary: i % 5 === 0,
  visualImpaired: i % 7 === 0, title: i % 5 === 0 ? 'Commentary' : undefined
}));
const scenarios = [
  { name: 'minimal', stream: { ...baseStream, parsedFile: {} } },
  { name: 'typical-audio', stream: { ...baseStream, parsedFile: { mediaInfoQuality: 'probe', audioTracks: [
    { lang: 'Portuguese', tags: ['DD+'], codec: 'eac3', channels: '5.1' },
    { lang: 'English', tags: ['AAC'], codec: 'aac', channels: '2.0' }
  ] } } },
  { name: '40-audio-tracks', stream: { ...baseStream, parsedFile: { mediaInfoQuality: 'probe', audioTracks: stressTracks } } }
];
const WARMUP = 60, ITERATIONS = 300, ROUNDS = 7;
const samples: Record<string, number[]> = { baseline: [], reordered: [] };
async function batch(engine: CustomFormatter, stream: any) {
  for (let i = 0; i < WARMUP; i++) await engine.format(stream);
  const times = [];
  for (let r = 0; r < ROUNDS; r++) {
    const start = performance.now();
    for (let i = 0; i < ITERATIONS; i++) await engine.format(stream);
    times.push(performance.now() - start);
  }
  times.sort((a,b) => a-b);
  return Number((times[Math.floor(times.length / 2)] / ITERATIONS).toFixed(4));
}
const results = [];
for (const scenario of scenarios) {
  // Alternate order to reduce systematic first-run bias.
  const first = await batch(baseline, scenario.stream);
  const second = await batch(variant, scenario.stream);
  const third = await batch(variant, scenario.stream);
  const fourth = await batch(baseline, scenario.stream);
  const baseMs = Number(((first + fourth) / 2).toFixed(4));
  const candidateMs = Number(((second + third) / 2).toFixed(4));
  results.push({ scenario: scenario.name, baselineMsPerRender: baseMs, reorderedMsPerRender: candidateMs,
    changePercent: Number((((candidateMs / baseMs) - 1) * 100).toFixed(2)) });
}
console.log(JSON.stringify({ engine: 'AIOStreams v2.39.3', candidate: 'same AND predicates, reordered to evaluate title exclusion first',
  note: 'Diagnostic only. No production template changed.', subtitleFixtureCount: fixtures.cases.length, audioFilterCaseCount: audioCases.length,
  filterOccurrences: occurrences, iterationsPerBatch: ITERATIONS, roundsPerBatch: ROUNDS, results }, null, 2));
