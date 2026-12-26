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
  indexFonts,
  fontRows,
  searchFonts,
} from '../src/lib/fonts.js';
import { loadFace, releaseUnusedFonts } from '../src/lib/display-fonts.js';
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
test('the installed index merges favorites without reindexing and supports sparse access inside a large family', async () => {
  const fonts = Array.from({ length: 5000 }, (_, i) => ({
    family: 'Specimen',
    style: 'Style ' + String(i).padStart(4, '0'),
    postscriptName: 'Specimen-' + i,
  }));
  const groups = await indexFonts([
    ...fonts,
    fonts[1],
    { family: '.Private', postscriptName: 'Hidden' },
    { family: 'A', postscriptName: 'A' },
  ]);
  const key = localFace(fonts[6]);
  const all = groupFonts([key], false, groups);
  assert.equal(groups.length, 2);
  assert.equal(all[0].length, 5000);
  const compact = fontRows(all, '', key);
  assert.equal(compact.length, 2);
  assert.equal(compact.row(0).face.key, key);
  const expanded = fontRows(all, 'Specimen', key);
  assert.equal(expanded.length, 5001);
  assert.equal(expanded.row(7).face.style, 'Style 0007');
  assert.equal(expanded.row(4999).face.style, 'Style 4999');
  assert.equal(expanded.row(5000).face.family, 'A');
  assert.equal(expanded.row(5001), undefined);
  const collisions = groupFonts([
    'local:Number49999|Test Family 24999|Italic',
    'local:Other|Test Family 49999|Italic',
  ]);
  assert.equal(
    searchFonts(collisions, 'test family 49999 italic')[0][0].family,
    'Test Family 49999',
  );
});
test('slow, discarded, queued and failed previews never accumulate or unregister a project font', async (t) => {
  const pending = [],
    registered = new Set();
  const keys = Array.from(
    { length: 12 },
    (_, i) => 'local:Preview' + i + '|Preview ' + i + '|Regular',
  );
  globalThis.document = { fonts: registered };
  globalThis.FontFace = class {
    load() {
      return new Promise((resolve, reject) =>
        pending.push({ resolve, reject }),
      );
    }
  };
  t.after(() => {
    releaseUnusedFonts(new Set());
    delete globalThis.FontFace;
    delete globalThis.document;
  });
  const first = loadFace(keys[0]);
  assert.equal(first, loadFace(keys[0]));
  pending.shift().resolve();
  assert.equal(await first, true);
  const project = new Set([keys[0]]);
  const loads = keys.slice(1).map(loadFace);
  assert.equal(pending.length, 3);
  releaseUnusedFonts(project);
  assert.ok((await Promise.all(loads)).every((ok) => !ok));
  const retry = loadFace(keys[1]);
  for (const p of pending.splice(0)) p.resolve();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(registered.size, 1);
  assert.equal(pending.length, 1);
  pending.shift().reject(new Error('unavailable'));
  assert.equal(await retry, false);
  const chosen = loadFace(keys[1]);
  pending.shift().resolve();
  assert.equal(await chosen, true);
  releaseUnusedFonts(project, keys[1]);
  assert.equal(registered.size, 2);
  releaseUnusedFonts(project);
  assert.equal(registered.size, 1);
});
