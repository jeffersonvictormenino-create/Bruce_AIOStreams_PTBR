import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CustomFormatter } from '../node_modules/.cache/aiostreams-v2.39.3/packages/core/src/formatters/custom.ts';
import { validateTemplate } from '../node_modules/.cache/aiostreams-v2.39.3/packages/core/src/formatters/engine/parser.ts';

const config = JSON.parse(fs.readFileSync(new URL('../Bruce_AIOStreams_PTBR.json', import.meta.url), 'utf8'));
const fixtures = JSON.parse(fs.readFileSync(new URL('./subtitle-regression.fixtures.json', import.meta.url), 'utf8'));
const optimized = "stream.audioTracks::where('!title~commentary|audio description|audio-description|audio_description','!commentary','!visualImpaired')";
const previous = "stream.audioTracks::where('!commentary','!visualImpaired','!title~commentary|audio description|audio-description|audio_description')";
const occurrences = config.description.split(optimized).length - 1;
assert.equal(occurrences, 14, 'Expected all 14 audio filters to use the optimized predicate order');
assert.equal(config.description.split(previous).length - 1, 0, 'Previous predicate order remains in production');
assert.deepEqual(validateTemplate(config.description), [], 'Official parser rejected production description');

const referenceConfig = { ...config, description: config.description.replaceAll(optimized, previous) };
assert.deepEqual(validateTemplate(referenceConfig.description), [], 'Official parser rejected reference description');
const ctx = { userData: { preferredLanguages: ['Portuguese'], requiredLanguages: [], includedLanguages: [] }, queryType: 'movie', isAnime: false, maxSeScore: 100 };
const make = (cfg: any) => new CustomFormatter(cfg.name, cfg.description, ctx as any);
const reference = make(referenceConfig);
const production = make(config);
const baseStream = { type: 'debrid', filename: 'AB.Audio.Test.1080p.WEB-DL.mkv', size: 1500000000, proxied: false, addon: { name: 'Audio Filter Regression' }, service: { id: 'realdebrid', cached: true } };

for (const fixture of fixtures.cases) {
  const stream = { ...baseStream, parsedFile: fixture.parsedFile } as any;
  assert.deepEqual(await production.format(stream), await reference.format(stream), 'Subtitle output changed for fixture: ' + fixture.id);
}
console.log('PASS optimized audio filter order preserves all ' + fixtures.cases.length + ' subtitle fixture outputs');

const audioCases = [
  { id: 'no-tracks', tracks: [] },
  { id: 'portuguese-english', tracks: [
    { lang: 'Portuguese', tags: ['DD+'], codec: 'eac3', channels: '5.1' },
    { lang: 'English', tags: ['AAC'], codec: 'aac', channels: '2.0' }
  ] },
  { id: 'commentary-flag', tracks: [
    { lang: 'Portuguese', tags: ['AAC'], codec: 'aac', channels: '2.0' },
    { lang: 'English', tags: ['EAC3'], codec: 'eac3', channels: '5.1', commentary: true }
  ] },
  { id: 'visual-impaired-flag', tracks: [
    { lang: 'Portuguese', tags: ['AAC'], codec: 'aac', channels: '2.0' },
    { lang: 'English', tags: ['AC3'], codec: 'ac3', channels: '2.0', visualImpaired: true }
  ] },
  { id: 'commentary-title', tracks: [
    { lang: 'Portuguese', tags: ['AAC'], codec: 'aac', channels: '2.0' },
    { lang: 'English', tags: ['EAC3'], codec: 'eac3', channels: '5.1', title: 'Director Commentary' }
  ] },
  { id: 'audio-description-title', tracks: [
    { lang: 'Portuguese', tags: ['AAC'], codec: 'aac', channels: '2.0' },
    { lang: 'English', tags: ['AC3'], codec: 'ac3', channels: '2.0', title: 'Audio Description' }
  ] },
  { id: 'audio-description-separators', tracks: [
    { lang: 'Portuguese', tags: ['DD+'], codec: 'eac3', channels: '5.1' },
    { lang: 'English', tags: ['AAC'], codec: 'aac', channels: '2.0', title: 'Audio-Description' },
    { lang: 'English', tags: ['AAC'], codec: 'aac', channels: '2.0', title: 'Audio_Description' }
  ] },
  { id: 'mixed-retained-and-excluded', tracks: [
    { lang: 'Portuguese', tags: ['DD+'], codec: 'eac3', channels: '5.1' },
    { lang: 'English', tags: ['AAC'], codec: 'aac', channels: '2.0', commentary: true },
    { lang: 'English', tags: ['AC3'], codec: 'ac3', channels: '2.0', title: 'Audio Description' },
    { lang: 'Japanese', tags: ['DTS'], codec: 'dts', channels: '5.1' }
  ] }
];

for (const testCase of audioCases) {
  const stream = { ...baseStream, parsedFile: { mediaInfoQuality: 'probe', audioTracks: testCase.tracks } } as any;
  assert.deepEqual(await production.format(stream), await reference.format(stream), 'Audio output changed for case: ' + testCase.id);
}
console.log('PASS optimized audio filter order preserves all ' + audioCases.length + ' audio filter case outputs');
const semanticCases: Array<{ id: string; tracks: any[]; include: string[]; exclude: string[] }> = [
  { id: 'commentary-flag', tracks: audioCases.find(x => x.id === 'commentary-flag')!.tracks, include: ['AAC'], exclude: ['EAC3'] },
  { id: 'visual-impaired-flag', tracks: audioCases.find(x => x.id === 'visual-impaired-flag')!.tracks, include: ['AAC'], exclude: ['AC3'] },
  { id: 'commentary-title', tracks: audioCases.find(x => x.id === 'commentary-title')!.tracks, include: ['AAC'], exclude: ['EAC3'] },
  { id: 'audio-description-title', tracks: audioCases.find(x => x.id === 'audio-description-title')!.tracks, include: ['AAC'], exclude: ['AC3'] },
  { id: 'audio-description-separators', tracks: audioCases.find(x => x.id === 'audio-description-separators')!.tracks, include: ['EAC3'], exclude: ['AAC'] },
  { id: 'mixed-retained-and-excluded', tracks: audioCases.find(x => x.id === 'mixed-retained-and-excluded')!.tracks, include: ['EAC3', 'DTS'], exclude: ['AAC', 'AC3'] }
];
for (const testCase of semanticCases) {
  const result = await production.format({
    ...baseStream,
    parsedFile: { mediaInfoQuality: 'probe', audioTracks: testCase.tracks }
  } as any);
  const output = `${result.name}\\n${result.description}`;
  for (const expected of testCase.include) {
    assert.ok(output.includes(expected), `${testCase.id}: expected retained audio marker ${expected}. Output: ${output}`);
  }
  for (const forbidden of testCase.exclude) {
    const escaped = forbidden.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\  for (const forbidden of testCase.exclude) {
    assert.ok(!output.includes(forbidden), `${testCase.id}: excluded track marker ${forbidden} leaked into output. Output: ${output}`);
  }');
    const wholeToken = new RegExp(`(^|[^A-Z0-9])${escaped}([^A-Z0-9]|$)`, 'i');
    assert.ok(!wholeToken.test(output), `${testCase.id}: excluded track marker ${forbidden} leaked into output. Output: ${output}`);
  }
}
console.log('PASS direct audio filtering semantics for commentary, audio description and visual-impaired tracks');
console.log('Audio filter order regression suite: 29 parity cases + 6 semantic cases passed.');
