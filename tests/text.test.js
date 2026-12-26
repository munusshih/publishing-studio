import test from 'node:test';
import assert from 'node:assert/strict';
import {
  initialCards,
  kineticNames,
  validateText,
} from '../src/lib/kinetic.js';
import { setLayout, framesOf, validateLayout } from '../src/lib/layouts.js';
import { outputType } from '../src/lib/frames.js';
import { addMaterials } from '../src/lib/materials.js';
import {
  addSlide,
  duplicateSlide,
  newPublication,
  socialProject,
  validate,
} from '../src/lib/publication.js';

import { composeIntroduction, example } from '../src/lib/example.js';

test('Fresh Social projects and the shared introduction open in the same layout editor', () => {
  const blank = socialProject('Series', 3);
  validate(blank);
  assert.equal(blank.templateId, 'media');
  assert.equal(new Set(blank.slides.map((s) => s.id)).size, 3);
  assert.ok(
    blank.slides.every((s) => s.layout === 'cadence' && s.duration === 10),
  );
  const original = example(),
    doc = composeIntroduction(original);
  validate(doc);
  assert.equal(original.templateId, 'together');
  assert.equal(doc.id, original.id);
  assert.equal(doc.caption, original.caption);
  assert.deepEqual(
    doc.slides.map((s) => s.layout),
    ['strip', 'splitType', 'poster', 'carousel', 'wordRoll'],
  );
  for (const [i, s] of doc.slides.entries()) {
    for (const key of ['id', 'headline', 'body', 'artwork', 'alt'])
      assert.deepEqual(s[key], original.slides[i][key]);
    assert.equal(outputType(doc, s), 'mp4');
    assert.equal(s.duration, 10);
    assert.ok(
      s.textLayers.length &&
        s.materials.every((m) =>
          doc.assets.some((a) => a.id === m.assetId && a.source === 'library'),
        ),
    );
  }
});

test('Type-only slides move with zero media and retain independent content across copies and layout changes', () => {
  const p = newPublication();
  p.title = 'Open Source Hakka BINGO';
  const s = p.slides[0];
  assert.deepEqual(initialCards({ motionText: '一起看展' }), [
    '一',
    '起',
    '看',
    '展',
  ]);
  assert.deepEqual(initialCards({ headline: 'Open Source\nHakka BINGO' }), [
    'Open Source',
    'Hakka BINGO',
  ]);
  for (const layout of Object.keys(kineticNames)) {
    setLayout(s, layout, p.title);
    assert.deepEqual(framesOf(s), []);
    assert.equal(outputType(p, s), 'mp4');
    assert.equal(outputType(p, { ...s, motion: 'freeze' }), 'png');
    assert.deepEqual(s.textCards, ['Open', 'Source', 'Hakka', 'BINGO']);
    validateLayout(s, []);
  }
  const added = addSlide(p, 0);
  assert.deepEqual(s.textCards, p.slides[added].textCards);
  const copy = duplicateSlide(p, 0);
  p.slides[copy].textCards[0] = 'Changed';
  setLayout(s, 'full');
  setLayout(s, 'typeLoop');
  assert.equal(s.textCards[0], 'Open');
});

test('Invalid text, layer geometry and excessive counts fail validation', () => {
  const layer = {
    text: '開放',
    x: 0,
    y: 320,
    size: 80,
    typeface: 'sans',
    ink: '#dddddd',
  };
  validateText({ textLayers: [layer] });
  for (const textLayers of [
    [null],
    [{ ...layer, x: Infinity }],
    [{ ...layer, size: 221 }],
    [{ ...layer, ink: 'red' }],
    Array(13).fill(layer),
  ])
    assert.throws(() => validateText({ textLayers }));
  for (const textCards of [
    [],
    [null],
    [123],
    Array(21).fill('hello'),
    ['x'.repeat(121)],
  ])
    assert.throws(() => validateText({ textCards }));
});

test('A retake replaces only the recording, retaining all slot edits', async () => {
  const old = { id: 'old', website: { url: 'https://example.org' } };
  const next = { id: 'next', website: { url: 'https://example.org/page' } };
  const edits = {
    fit: 'contain',
    x: 0.9,
    y: 0,
    zoom: 1.2,
    label: 'Click',
    hero: true,
    browserFrame: true,
  };
  const s = { layout: 'sequence', materials: [{ assetId: 'old', ...edits }] };
  await addMaterials(
    { assets: [old] },
    s,
    0,
    [{ asset: next }],
    async () => {},
  );
  assert.deepEqual(s.materials[0], { assetId: 'next', ...edits });
});
