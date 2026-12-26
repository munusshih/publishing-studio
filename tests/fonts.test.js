import test from 'node:test';
import assert from 'node:assert/strict';
import {
  faces,
  chineseFaces,
  validFace,
  describeFace,
  fontName,
  fontFamily,
  localFace,
  groupFonts,
  searchFonts,
} from '../src/lib/fonts.js';
import { slideFaces, trialFont, missingMessage } from '../src/lib/font-use.js';
import { socialProject, validate } from '../src/lib/publication.js';
const heavy = localFace({
  family: 'Sample Grotesk',
  style: 'Bold',
  postscriptName: 'SampleGrotesk-Bold',
});
const italic = localFace({
  family: 'Sample Grotesk',
  style: 'Bold Italic',
  postscriptName: 'SampleGrotesk-BoldItalic',
});
test('search matches family, style, PostScript identifier and Traditional Chinese names', () => {
  const groups = groupFonts([
    ...Object.keys(faces),
    ...chineseFaces,
    italic,
    heavy,
    heavy,
  ]);
  assert.equal(searchFonts(groups, 'dm sans')[0].length, 3);
  assert.equal(searchFonts(groups, 'SAMPLE bold')[0][0].key, heavy);
  assert.equal(
    searchFonts(groups, 'sample-grotesk-bolditalic')[0][0].key,
    italic,
  );
  assert.equal(searchFonts(groups, 'grotesk italic')[0][0].key, italic);
  assert.equal(searchFonts(groups, '中文').length, 2);
  assert.equal(searchFonts(groups, '蘋方')[0][0].family, 'PingFang TC');
  assert.equal(searchFonts(groups, '宋體')[0][0].family, 'Songti TC');
  assert.equal(searchFonts(groups, 'unrelated').length, 0);
  assert.equal(fontName(heavy), 'Sample Grotesk Bold');
  assert.equal(describeFace(italic).style, 'Bold Italic');
  assert.equal(fontName('serif', true), 'Georgia');
});
test('font identifiers survive save and validation without accepting raw CSS', () => {
  for (const key of [
    undefined,
    'toString',
    'local:foo|Bar',
    'local:x");url(a)|Family|Bold',
    'local:name|A|B\n',
    'local:Test|A|B|C',
    'https://example.org/demo.woff',
  ])
    assert.equal(validFace(key), false);
  assert.equal(
    fontFamily('local:Example|A";url(attack)|Bold'),
    'SocialLocal-Example',
  );
  const doc = socialProject('Trial', 1);
  doc.settings.font = 'fraunces';
  const slide = doc.slides[0];
  slide.settings = { font: heavy };
  slide.textLayers = [
    { typeface: italic, text: 'Hello', ink: '#FF0000', x: 5, y: 60, size: 80 },
  ];
  validate(JSON.parse(JSON.stringify(doc)));
  const copy = trialFont(slide, 'layer0', 'dm');
  assert.equal(copy.textLayers[0].typeface, 'dm');
  assert.equal(slide.textLayers[0].typeface, italic);
  assert.deepEqual(slideFaces(doc, slide), [italic]);
  assert.match(
    missingMessage(doc, [{ slide, keys: [italic] }]),
    /Slide 1 needs Sample Grotesk Bold Italic/,
  );
  slide.textLayers[0].typeface = 'local:a |B|C';
  assert.throws(() => validate(doc));
});
test('all-card preview respects other overrides and never changes source or inactive text', () => {
  const slide = {
    layout: 'typeLoop',
    textCards: ['One', 'Two'],
    lettering: {
      cards: { typeface: 'dm' },
      card1: { typeface: heavy, x: 22 },
      title: { typeface: italic },
    },
  };
  const before = structuredClone(slide);
  const preview = trialFont(slide, 'cards', 'plex');
  assert.deepEqual(slideFaces({}, preview), ['plex']);
  assert.equal(preview.lettering.card1.x, 22);
  assert.deepEqual(slideFaces({}, slide), ['dm', heavy]);
  assert.deepEqual(slide, before);
  assert.deepEqual(
    slideFaces(
      {},
      { layout: 'full', materials: [], lettering: slide.lettering },
    ),
    [],
  );
  assert.deepEqual(
    slideFaces(
      { settings: { font: heavy } },
      trialFont({ layout: 'project' }, 'font', italic),
    ),
    [italic],
  );
});
