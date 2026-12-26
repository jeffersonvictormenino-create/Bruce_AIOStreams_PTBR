import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CustomFormatter } from '../node_modules/.cache/aiostreams-v2.39.3/packages/core/src/formatters/custom.ts';
import { validateTemplate } from '../node_modules/.cache/aiostreams-v2.39.3/packages/core/src/formatters/engine/parser.ts';

const root = new URL('../', import.meta.url);
const formatterConfig = JSON.parse(fs.readFileSync(new URL('../Bruce_AIOStreams_PTBR.json', import.meta.url), 'utf8'));
const fixtureSet = JSON.parse(fs.readFileSync(new URL('./subtitle-regression.fixtures.json', import.meta.url), 'utf8'));
const clean = (value: string) => value.replace(/[\u180b-\u180d\u200b-\u200f\u2060-\u206f\ufeff]/g, '');
const templates = [ ['name', formatterConfig.name], ['description', formatterConfig.description] ] as const;

for (const [key, template] of templates) {
  assert.equal(typeof template, 'string', `Formatter ${key} must be a string`);
  const diagnostics = validateTemplate(template);
  assert.deepEqual(diagnostics, [], `Official AIOStreams parser rejected Formatter ${key}: ${JSON.stringify(diagnostics)}`);
}

let knownLimitations = 0;
for (const fixture of fixtureSet.cases) {
  const engine = new CustomFormatter(
    formatterConfig.name,
    formatterConfig.description,
    {
      userData: {
        preferredLanguages: ['Portuguese'],
        requiredLanguages: [],
        includedLanguages: []
      },
      queryType: 'movie',
      isAnime: false,
      maxSeScore: 100
    } as any
  );

  const stream = {
    type: 'debrid',
    filename: 'Subtitle.Regression.1080p.WEB-DL.mkv',
    size: 1_000_000_000,
    proxied: false,
    parsedFile: fixture.parsedFile,
    addon: { name: 'Subtitle Regression Fixture' },
    service: { id: 'realdebrid', cached: true }
  } as any;

  const rendered = await engine.format(stream);
  const description = clean(rendered.description);
  const portugueseLines = description.split('\\n').filter(line => line.includes('🗨️ Português'));
  const hasPortuguese = portugueseLines.length > 0;
  const hasForced = portugueseLines.some(line => line.includes('⚡ Forçadas'));

  assert.equal(hasPortuguese, fixture.expect.portuguese, `${fixture.id}: Portuguese subtitle expectation failed. Output: ${description}`);
  assert.equal(hasForced, fixture.expect.forced, `${fixture.id}: forced subtitle expectation failed. Output: ${description}`);
  assert.ok(portugueseLines.length <= 1, `${fixture.id}: duplicate Portuguese subtitle rows detected`);

  if (fixture.knownMergedMetadataLimitation) {
    knownLimitations += 1;
    console.log(`KNOWN LIMITATION  ${fixture.id} — ${fixture.note}`);
  } else {
    console.log(`PASS              ${fixture.id}`);
  }
}

console.log(`\\nSubtitle regression suite: ${fixtureSet.cases.length - knownLimitations} pass, ${knownLimitations} documented known limitation(s).`);
console.log('Engine: official AIOStreams v2.39.3; Formatter loaded directly from the Bruce JSON.');
