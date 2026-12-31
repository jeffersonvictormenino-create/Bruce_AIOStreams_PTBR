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

async function renderWithContext(contextOverrides: Record<string, any>, streamOverrides: Record<string, any> = {}) {
  const engine = new CustomFormatter(formatterConfig.name, formatterConfig.description, {
    userData: { preferredLanguages: ['Portuguese'], requiredLanguages: [], includedLanguages: [] },
    queryType: 'movie',
    isAnime: false,
    maxSeScore: 100,
    ...contextOverrides
  } as any);
  const rendered = await engine.format({ ...baseStream, ...streamOverrides } as any);
  return clean(`${rendered.name}\\n${rendered.description}`);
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
assert.ok(formatterConfig.description.includes('🇧🇷 Português'), 'Portuguese audio label must retain the Brazilian flag');
assert.ok(!formatterConfig.description.includes('🗣️'), 'Audio language label must not include the speaking emoji');
console.log('PASS  audio language uses only the Brazilian flag');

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

const cachedDebrid = await render({ service: { id: 'realdebrid', name: 'Real-Debrid', shortName: 'RD', cached: true } });
assert.ok(cachedDebrid.includes('⚡'), `Cached debrid status was not rendered: ${cachedDebrid}`);
assert.ok(/⚡\s+Real-Debrid/.test(cachedDebrid), `Full Debrid service name was not rendered beside cache status: ${cachedDebrid}`);
assert.ok(!cachedDebrid.includes('🧲 RD'), `Legacy short service label remains: ${cachedDebrid}`);
console.log('PASS  cached debrid status and service short name');

const uncachedDebrid = await render({ service: { id: 'realdebrid', name: 'Real-Debrid', shortName: 'RD', cached: false } });
assert.ok(/⏳\s+Real-Debrid/.test(uncachedDebrid), `Uncached status and full service name were not rendered together: ${uncachedDebrid}`);
console.log('PASS  uncached debrid status');

const debridWithoutCacheMetadata = await render({
  service: { id: 'realdebrid', name: 'Real-Debrid', shortName: 'RD' }
});
assert.ok(debridWithoutCacheMetadata.includes('Real-Debrid'), `Full Debrid service name disappeared without cache metadata: ${debridWithoutCacheMetadata}`);
assert.ok(!debridWithoutCacheMetadata.includes('🧲 RD'), `Legacy short Debrid label remains: ${debridWithoutCacheMetadata}`);
assert.ok(!debridWithoutCacheMetadata.includes('⚡') && !debridWithoutCacheMetadata.includes('⏳'), `Missing cache metadata was incorrectly presented as cached/uncached: ${debridWithoutCacheMetadata}`);
console.log('PASS  missing Debrid cache metadata does not invent a cache state');

const usenetWithoutCacheMetadata = await render({
  type: 'usenet',
  service: { id: 'provider', shortName: 'NZB' }
});
assert.ok(usenetWithoutCacheMetadata.includes('Usenet'), `Usenet label disappeared without cache metadata: ${usenetWithoutCacheMetadata}`);
assert.ok(!usenetWithoutCacheMetadata.includes('⚡') && !usenetWithoutCacheMetadata.includes('⏳'), `Missing Usenet cache metadata was incorrectly presented as cached/uncached: ${usenetWithoutCacheMetadata}`);
console.log('PASS  missing Usenet cache metadata does not invent a cache state');

const torboxCached = await render({ service: { id: 'torbox', name: 'TorBox', shortName: 'TB+', cached: true } });
assert.ok(torboxCached.includes('⚡ TB+'), `Cached TorBox marker was not rendered: ${torboxCached}`);
assert.ok(!torboxCached.includes('☁️'), `Legacy TorBox cloud marker remains: ${torboxCached}`);
assert.equal(count(torboxCached, 'TB+'), 1, `TorBox label was duplicated: ${torboxCached}`);
assert.equal(count(torboxCached, '⚡'), 1, `TorBox cache status was duplicated: ${torboxCached}`);
assert.ok(!torboxCached.includes('🧲 TorBox'), `TorBox was rendered with a duplicate generic service label: ${torboxCached}`);
const torboxUncached = await render({ service: { id: 'torbox', name: 'TorBox', shortName: 'TB+', cached: false } });
assert.ok(torboxUncached.includes('⏳ TB+'), `Uncached TorBox marker was not rendered: ${torboxUncached}`);
assert.ok(!torboxUncached.includes('☁️'), `Legacy TorBox cloud marker remains: ${torboxUncached}`);
assert.equal(count(torboxUncached, 'TB+'), 1, `TorBox label was duplicated: ${torboxUncached}`);
assert.equal(count(torboxUncached, '⏳'), 1, `TorBox uncached status was duplicated: ${torboxUncached}`);
const torboxUnknownCache = await render({ service: { id: 'torbox', name: 'TorBox', shortName: 'TB+', cached: null } });
assert.ok(torboxUnknownCache.includes('TB+'), `TorBox label disappeared with unknown cache state: ${torboxUnknownCache}`);
assert.ok(!torboxUnknownCache.includes('⚡') && !torboxUnknownCache.includes('⏳'), `Unknown TorBox cache state was presented as known: ${torboxUnknownCache}`);
assert.equal(count(torboxUnknownCache, 'TB+'), 1, `TorBox label was duplicated with unknown cache state: ${torboxUnknownCache}`);
console.log('PASS  TorBox cache state replaces the legacy cloud/TB+ marker');

const http = await render({ type: 'http', service: { id: 'none', cached: false } });
assert.ok(http.includes('HTTP'), `HTTP stream type was not rendered: ${http}`);
assert.ok(!http.includes('Web'), `Legacy Web label remains in HTTP output: ${http}`);
console.log('PASS  HTTP keeps the approved HTTP label');

const visibleGroup = await render({
  releaseGroup: 'BRUCE_GROUP_TEST',
  parsedFile: { releaseGroup: 'BRUCE_GROUP_TEST' }
});
assert.ok(visibleGroup.includes('Grupo: BRUCE_GROUP_TEST'), `Release group row was not rendered: ${visibleGroup}`);
console.log('PASS  release-group row is restored');


const emptyAudioTracks = await render({
  parsedFile: {
    mediaInfoQuality: 'probe',
    audioTracks: [],
    audioTags: ['AAC'],
    audioChannels: ['2.0']
  }
});
assert.ok(emptyAudioTracks.includes('AAC'), `Summary codec was lost with an empty track list: ${emptyAudioTracks}`);
assert.ok(emptyAudioTracks.includes('2.0'), `Summary channels were lost with an empty track list: ${emptyAudioTracks}`);
console.log('PASS  empty audio track list with valid summary fallback');

const httpWithoutService = await render({ type: 'http', service: undefined });
assert.ok(httpWithoutService.includes('HTTP'), `HTTP label disappeared when service metadata was absent: ${httpWithoutService}`);
assert.ok(!/undefined|null|NaN|unknown_(string|number)_modifier/i.test(httpWithoutService), `Missing service leaked a placeholder: ${httpWithoutService}`);
console.log('PASS  HTTP stream without service metadata');

const nullFilename = await render({ filename: null });
assert.ok(!nullFilename.includes('📃'), 'A null filename must not produce a filename row');
assert.ok(!/undefined|null|NaN|unknown_(string|number)_modifier/i.test(nullFilename), `Null filename leaked a placeholder: ${nullFilename}`);
console.log('PASS  null filename is omitted cleanly');

const zeroSize = await render({ size: 0 });
assert.ok(!zeroSize.includes('🗄️'), 'A zero-byte size must not produce a storage row');
console.log('PASS  zero-byte size is omitted');

const usenet = await render({
  type: 'usenet',
  service: { id: 'provider', shortName: 'NZB', cached: true }
});
assert.ok(usenet.includes('⚡'), `Cached Usenet status was not rendered: ${usenet}`);
assert.ok(usenet.includes('Usenet'), `Usenet type label was not rendered: ${usenet}`);
console.log('PASS  cached Usenet stream label');

const debridWithoutService = await render({ service: undefined });
assert.ok(!debridWithoutService.includes('⚡') && !debridWithoutService.includes('⏳'), `A stream without service metadata received a cache state: ${debridWithoutService}`);
assert.ok(!debridWithoutService.includes('🧲'), `A stream without service metadata received an empty service label: ${debridWithoutService}`);
console.log('PASS  Debrid without service metadata stays neutral');

const debridWithoutShortName = await render({
  // Use an unknown provider ID: the official runtime derives RD for known Real-Debrid IDs.
  service: { id: 'unknown-provider', cached: true }
});
assert.ok(debridWithoutShortName.includes('⚡'), `Known cache state disappeared without a short name: ${debridWithoutShortName}`);
assert.ok(!debridWithoutShortName.includes('🧲'), `Missing short name produced an empty service label: ${debridWithoutShortName}`);
console.log('PASS  missing service short name is omitted');

const p2p = await render({ type: 'p2p', service: undefined });
assert.ok(p2p.includes('P2P'), `P2P type label was not rendered: ${p2p}`);
console.log('PASS  P2P stream label');

const youtube = await render({ type: 'youtube', service: undefined });
assert.ok(youtube.includes('YT'), `YouTube type label was not rendered: ${youtube}`);
console.log('PASS  YouTube stream label');

const live = await render({ type: 'live', service: undefined });
assert.ok(live.includes('Ao Vivo'), `Live stream label was not rendered: ${live}`);
console.log('PASS  live stream label');

const unknownType = await render({
  type: 'unknown',
  service: undefined,
  resolution: '999p'
});
assert.ok(!unknownType.includes('HTTP') && !unknownType.includes('P2P') && !unknownType.includes('Usenet'), `Unknown stream type received a false type label: ${unknownType}`);
assert.ok(!/undefined|null|NaN|unknown_(string|number)_modifier/i.test(unknownType), `Unknown stream type leaked a placeholder: ${unknownType}`);
console.log('PASS  unknown stream type does not invent a label');

const movieMetadata = await renderWithContext(
  { type: 'movie', title: 'Movie Title', episodeTitles: ['Must Not Appear'], absoluteEpisode: 4 },
  { filename: 'Movie.File.mkv', parsedFile: { seasons: [1], episodes: [4], seasonPack: true } }
);
assert.ok(movieMetadata.includes('🎬 Movie Title'), `Movie title was not rendered: ${movieMetadata}`);
assert.ok(!movieMetadata.includes('🗃️') && !movieMetadata.includes('Must Not Appear'), `Movie received series-only metadata: ${movieMetadata}`);
assert.ok(movieMetadata.indexOf('🎬 Movie Title') < movieMetadata.indexOf('📃Movie.File.mkv'), `Movie title must appear above filename: ${movieMetadata}`);
console.log('PASS  movie metadata never renders season or episode rows');

const seriesMetadata = await renderWithContext(
  { type: 'series', title: 'Series Title', episodeTitles: ['Episode Title'], absoluteEpisode: 4 },
  { filename: 'Series.File.mkv', parsedFile: { seasons: [1], episodes: [4] } }
);
assert.ok(seriesMetadata.includes('🎬 Series Title'), `Series title was not rendered: ${seriesMetadata}`);
assert.ok(seriesMetadata.includes('📺 Episode Title'), `Series episode title was not rendered: ${seriesMetadata}`);
assert.ok(seriesMetadata.indexOf('🎬 Series Title') < seriesMetadata.indexOf('📺 Episode Title'), `Series title must appear above episode title: ${seriesMetadata}`);
assert.ok(seriesMetadata.indexOf('📺 Episode Title') < seriesMetadata.indexOf('📃Series.File.mkv'), `Episode title must appear above filename: ${seriesMetadata}`);
console.log('PASS  series title and episode title ordering');

const adjacentFilename = await render({ filename: 'Adjacent.File.mkv' });
assert.ok(adjacentFilename.includes('📃Adjacent.File.mkv'), `File icon must be directly adjacent to filename: ${adjacentFilename}`);
console.log('PASS  filename icon has no separating space');

const portugueseAudio = await render({
  parsedFile: {
    mediaInfoQuality: 'probe',
    audioTracks: [{ lang: 'Portuguese', commentary: false, visualImpaired: false }]
  }
});
assert.ok(portugueseAudio.includes('🇧🇷 Português'), `Portuguese-only audio label was not rendered: ${portugueseAudio}`);
assert.ok(!portugueseAudio.includes('Dual') && !portugueseAudio.includes('🗣️'), `Portuguese-only audio was mislabeled: ${portugueseAudio}`);
console.log('PASS  Portuguese-only audio language label');

const dualAudio = await render({
  parsedFile: {
    mediaInfoQuality: 'probe',
    audioTracks: [
      { lang: 'Portuguese', commentary: false, visualImpaired: false },
      { lang: 'English', commentary: false, visualImpaired: false }
    ]
  }
});
assert.ok(dualAudio.includes('🇧🇷 Português 🔀 Dual'), `Portuguese + English audio was not labeled Dual: ${dualAudio}`);
assert.equal(count(dualAudio, 'Dual'), 1, `Dual audio label was duplicated: ${dualAudio}`);
console.log('PASS  Portuguese + English audio is labeled Dual');

const englishOnlyAudio = await render({
  parsedFile: {
    mediaInfoQuality: 'probe',
    audioTracks: [{ lang: 'English', commentary: false, visualImpaired: false }]
  }
});
assert.ok(!englishOnlyAudio.includes('🇧🇷 Português') && !englishOnlyAudio.includes('Dual'), `English-only audio received a Portuguese/Dual label: ${englishOnlyAudio}`);
console.log('PASS  English-only audio does not receive a Portuguese label');

console.log('Formatter stability suite: 27 scenarios passed.');
console.log('Engine: official AIOStreams v2.39.3; this test requires the pinned local engine checkout.');
