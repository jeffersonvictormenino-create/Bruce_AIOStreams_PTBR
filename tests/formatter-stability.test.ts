import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CustomFormatter } from '../node_modules/.cache/aiostreams-v2.39.3/packages/core/src/formatters/custom.ts';
import { validateTemplate } from '../node_modules/.cache/aiostreams-v2.39.3/packages/core/src/formatters/engine/parser.ts';

const formatterConfig = JSON.parse(fs.readFileSync(new URL('../Bruce_AIOStreams_PTBR.json', import.meta.url), 'utf8'));
for (const [name, template] of Object.entries(formatterConfig)) {
  assert.equal(typeof template, 'string', `Formatter ${name} must be a string`);
  assert.deepEqual(validateTemplate(template), [], `Official parser rejected ${name}`);
}

const clean = (value: string) => value.replace(/[\u180b-\u180d\u200b-\u200f\u2060-\u206f\ufeff]/g, '');
const baseStream = {
  type: 'debrid',
  filename: 'Stability.Regression.1080p.WEB-DL.mkv',
  size: 1_000_000_000,
  proxied: false,
  parsedFile: {},
  addon: { name: 'Formatter Stability Test' },
  service: { id: 'realdebrid', cached: true }
};

async function render(overrides: Record<string, any> = {}) {
  const engine = new CustomFormatter(formatterConfig.name, formatterConfig.description, {
    userData: { preferredLanguages: ['Portuguese'], requiredLanguages: [], includedLanguages: [] },
    queryType: 'movie',
    isAnime: false,
    maxSeScore: 100
  } as any);
  const rendered = await engine.format({ ...baseStream, ...overrides } as any);
  return clean(`${rendered.name}\n${rendered.description}`);
}

function count(text: string, value: string) {
  return text.split(value).length - 1;
}

const sparse = await render({ filename: undefined, size: undefined, parsedFile: {} });
assert.ok(!/undefined|null|NaN|unknown_(string|number)_modifier/i.test(sparse), `Sparse stream leaked a placeholder: ${sparse}`);
assert.ok(!sparse.includes('📃'), 'A missing filename must not produce a filename row');
console.log('PASS  sparse stream and missing filename');

const duplicateTracks = [
  { lang: 'Portuguese', tags: ['DD+'], codec: 'eac3', channels: '5.1', commentary: false, visualImpaired: false },
  { lang: 'Portuguese', tags: ['DD+'], codec: 'eac3', channels: '5.1', commentary: false, visualImpaired: false }
];
const duplicateAudio = await render({
  parsedFile: {
    mediaInfoQuality: 'probe',
    audioTracks: duplicateTracks,
    audioTags: ['AAC'],
    audioChannels: ['2.0'],
    languages: ['Portuguese', 'English']
  }
});
assert.equal(count(duplicateAudio, 'EAC3'), 1, `Duplicate audio codec/tag was rendered more than once: ${duplicateAudio}`);
assert.equal(count(duplicateAudio, '5.1'), 1, `Duplicate audio channels were rendered more than once: ${duplicateAudio}`);
assert.ok(!duplicateAudio.includes('AAC'), `Fallback audio metadata overrode available probed tracks: ${duplicateAudio}`);
console.log('PASS  duplicate audio tracks and conflicting fallback metadata');

const incompleteTrack = await render({
  parsedFile: {
    mediaInfoQuality: 'probe',
    audioTracks: [{ lang: 'Portuguese' }],
    audioTags: ['AAC'],
    audioChannels: ['2.0']
  }
});
assert.ok(incompleteTrack.includes('AAC'), `Fallback tags were lost when a probed track had no format fields: ${incompleteTrack}`);
assert.ok(incompleteTrack.includes('2.0'), `Fallback channels were lost when a probed track had no channel field: ${incompleteTrack}`);
assert.ok(!/undefined|null|NaN|unknown_(string|number)_modifier/i.test(incompleteTrack), `Incomplete track leaked a placeholder: ${incompleteTrack}`);
console.log('PASS  incomplete audio track with valid summary fallback');

const hiddenGroup = await render({
  releaseGroup: 'MUST_NOT_BE_RENDERED',
  parsedFile: { releaseGroup: 'MUST_NOT_BE_RENDERED' }
});
assert.ok(!hiddenGroup.includes('MUST_NOT_BE_RENDERED') && !hiddenGroup.includes('Grupo:'), 'Release group row must remain absent');
console.log('PASS  release-group row remains removed');

console.log('Formatter stability suite: 4 scenarios passed.');
console.log('Engine: official AIOStreams v2.39.3; this test requires the pinned local engine checkout.');
