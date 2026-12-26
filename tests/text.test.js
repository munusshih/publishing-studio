import test from 'node:test';
import assert from 'node:assert/strict';
import {
  initialCards,
  drawKinetic,
  drawLayers,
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

import {
  letters,
  pen,
  reorderCardStyles,
  setTextFit,
  setLetters,
} from '../src/lib/lettering.js';
import { drawType } from '../src/lib/choreography.js';
import { formats } from '../src/lib/size.js';
import { setOptions } from '../src/lib/layout-options.js';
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
    frameLabel: 'Social',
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

function surface() {
  const marks = [];
  const noop = () => {};
  const ctx = {
    save: noop,
    restore: noop,
    beginPath: noop,
    rect: noop,
    clip: noop,
    scale: noop,
    translate: noop,
    measureText: (s) => ({ width: s.length * 42 }),
    fillRect(...args) {
      marks.push(['line', this.fillStyle, ...args]);
    },
    strokeText(t) {
      marks.push(['stroke', t, this.strokeStyle, this.lineWidth]);
    },
    fillText(t) {
      marks.push(['fill', t, this.fillStyle]);
    },
  };
  return { ctx, marks };
}

test('Word roll and Type loop can reproduce their default or use a member style', () => {
  for (const layout of ['wordRoll', 'typeLoop']) {
    const source = composeIntroduction(example()),
      slide = source.slides[4];
    slide.layout = layout;
    const { ctx, marks } = surface();
    const draw = () => drawKinetic(ctx, slide, '#ff6035', 0, formats.feed);
    const before = draw();
    assert.ok(before.some((b) => b.outline) && before.some((b) => !b.outline));
    assert.ok(before.every((b) => b.h > 0));
    setLetters(slide, 'cards', { mode: 'fill' });
    assert.ok(draw().every((b) => !b.weight));
    marks.length = 0;
    setLetters(slide, 'card0', {
      mode: 'both',
      stroke: '#0055ff',
      weight: 9,
      typeface: 'mono',
      x: 15,
    });
    draw();
    assert.ok(
      marks.some(
        ([method, t, c, v]) =>
          method === 'stroke' &&
          t === 'A project?' &&
          c === '#0055ff' &&
          v === 9,
      ),
    );
    setLetters(slide, 'cards', { mode: 'outline' });
    assert.ok(draw().every((b) => b.outline));
    assert.equal(slide.lettering.card0.x, 15);
    assert.equal(slide.lettering.card0.mode, undefined);
    validate(source);
    setLetters(slide, 'cards', { mode: 'alternate', edge: '#654321' });
    assert.equal(
      pen(letters(slide, 'card1', '#ff6035'), true).stroke,
      '#654321',
    );
    assert.equal(pen(letters(slide, 'card1', '#ff6035')).weight, 0);
  }
});

test('Editing fitted text preserves scale and anchor until automatic sizing is requested', () => {
  const { ctx } = surface();
  const slide = {
    layout: 'splitType',
    textCards: ['OPEN\nSOURCE', 'ART'],
    lettering: { card0: { typeface: 'barlow', x: -27, y: 12, scale: 89 } },
  };
  const card = () =>
    drawKinetic(ctx, slide, '#ffffff', 0, formats.feed).find(
      (b) => b.key === 'card0',
    );
  const first = card();
  setTextFit(slide, 'card0', 0, first.fit);
  slide.textCards[0] = 'NEW\nTYPE';
  const edited = card();
  assert.equal(edited.size, first.size);
  assert.equal(edited.typeface, first.typeface);
  assert.equal(edited.y, first.y);
  assert.equal(edited.x + edited.w / 2, first.x + first.w / 2);
  validateText(slide);
  slide.textCards[0] = 'INDEPENDENT PUBLISHING';
  assert.ok(card().size < first.size);
  slide.textCards[0] = 'NEW\nTYPE';
  setTextFit(slide, 'card0', 0, undefined);
  assert.ok(card().size > first.size);
  assert.deepEqual(slide.lettering.card0, {
    typeface: 'barlow',
    x: -27,
    y: 12,
    scale: 89,
  });
  setTextFit(slide, 'card0', 0, { layout: 'splitType', sizes: [-1] });
  assert.throws(() => validateText(slide), /Invalid lettering/);
});

test('Shorter text stays on the first line of a left aligned display title', () => {
  const { ctx } = surface();
  const slide = {
    layout: 'headline',
    materials: [],
    motionText: 'The Long Tide',
  };
  const box = () =>
    drawType(
      ctx,
      slide,
      '#ffffff',
      { i: 0, p: 0, k: 0, n: 1 },
      formats.feed,
    ).find((b) => b.key === 'title');
  const before = box();
  setTextFit(slide, 'title', 0, before.fit);
  slide.motionText = 'A';
  assert.deepEqual(
    [box().x, box().y, box().size],
    [before.x, before.y, before.size],
  );
});

test('Distinct card overrides follow matching words on reorder and removal', () => {
  const s = {
    textCards: ['A', 'A', 'B'],
    lettering: {
      cards: { mode: 'fill' },
      card0: { weight: 8 },
      card1: { weight: 2 },
      card2: { x: -22 },
    },
  };
  reorderCardStyles(s, [1, 0, 2]);
  assert.deepEqual(s.lettering.card0, { weight: 2 });
  reorderCardStyles(s, [0, 2]);
  s.textCards.splice(1, 1);
  assert.deepEqual(s.lettering, {
    cards: { mode: 'fill' },
    card0: { weight: 2 },
    card1: { x: -22 },
  });
  validateText(s);
  for (const entry of [
    { mode: 'other' },
    { weight: 0 },
    { stroke: 'blue' },
    { x: 3000 },
    { scale: 0 },
    { text: 'wrong' },
  ]) {
    assert.throws(
      () => validateText({ ...s, lettering: { card1: entry } }),
      /lettering/,
    );
  }
  assert.throws(
    () => validateText({ ...s, lettering: { card2: {} } }),
    /lettering/,
  );
});

test('Split type counter, total and progress line have separate editable bounds and automatic values', () => {
  const p = composeIntroduction(example()),
    s = p.slides[1];
  const { ctx } = surface();
  const draw = () => drawKinetic(ctx, s, '#2326c7', 0, formats.feed);
  const find = (key) => draw().find((b) => b.key === key);
  for (const key of ['counter', 'total', 'rule'])
    assert.equal(find(key), undefined);
  setOptions(s, { count: 0, total: 0, rule: 0 });
  assert.equal(find('counter').value, '01');
  assert.equal(find('total').value, '03');
  assert.equal(draw().filter((b) => b.key === 'card0').length, 1);
  const start = find('rule').y;
  setLetters(s, 'counter', { text: 'Fig. 1', typeface: 'mono' });
  setOptions(s, { total: 1, ruleY: -80 });
  assert.equal(find('counter').value, 'Fig. 1');
  assert.equal(find('total'), undefined);
  assert.equal(find('rule').y, start - 80);
  setLetters(s, 'counter', { text: undefined });
  setOptions(s, { rule: 1 });
  assert.equal(find('counter').value, '01');
  assert.equal(find('rule'), undefined);
  validate(p);
});

test('Independent layer, title and caption pens survive duplication and a change of format', () => {
  const p = composeIntroduction(example()),
    s = p.slides[2];
  const { ctx } = surface();
  s.materials[0].label = 'Detail';
  Object.assign(s.textLayers[0], {
    mode: 'both',
    typeface: 'mono',
    weight: 10,
    stroke: '#77cdef',
  });
  setLetters(s, 'title', { mode: 'outline', weight: 7 });
  setLetters(s, 'caption', { ink: '#990000', mode: 'fill' });
  const copy = p.slides[duplicateSlide(p, 2)];
  for (const size of [formats.feed, formats.story, formats.wide]) {
    const boxes = drawType(
      ctx,
      copy,
      '#abcdef',
      { i: 0, p: 0, k: 0, n: 2 },
      size,
    );
    assert.deepEqual(
      boxes.map((b) => b.key),
      ['title', 'caption'],
    );
    assert.equal(boxes[0].outline, true);
    assert.equal(boxes[1].color, '#990000');
    assert.equal(drawLayers(ctx, copy, '#abcdef', size)[0].stroke, '#77cdef');
  }
  validate(p);
});
