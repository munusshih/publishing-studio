import test from 'node:test';
import assert from 'node:assert/strict';
import {
  palettes,
  gradients,
  swatches,
  colorIdeas,
  similarColor,
  patterns,
  drawPaper,
  validatePaper,
  marginOf,
  paperTone,
  pairForTone,
} from '../src/lib/backdrop.js';
import { photoColors } from '../src/lib/photo-colors.js';
import { outputType } from '../src/lib/frames.js';
import { beatsOf, videoTime, frameAt, isMoving } from '../src/lib/layouts.js';
import { duplicateSlide } from '../src/lib/publication.js';
import {
  applyAppearance,
  applyTheme,
  rememberBackground,
} from '../src/lib/appearance.js';
import { materialAt, paperDelta } from '../src/lib/canvas-edit.js';

const assets = [
  { id: 'a', type: 'image/jpeg' },
  { id: 'b', type: 'video/mp4' },
];
const photo = { style: 'media', assetId: 'a' };
const video = { style: 'media', assetId: 'b' };
const slide = {
  layout: 'full',
  duration: 10,
  motion: 'smooth',
  materials: [{ assetId: 'a' }],
};
const colors = palettes[0];
test('a moving background animates a static or empty composition without a new beat', () => {
  const p = { assets };
  for (const style of [...Object.keys(gradients), ...Object.keys(patterns)]) {
    const backdrop = { style, colors };
    validatePaper(backdrop, assets);
    const s = { ...slide, backdrop };
    assert.equal(outputType(p, s), style in patterns ? 'mp4' : 'png');
    assert.equal(outputType(p, { ...s, output: 'png' }), 'png');
    assert.equal(outputType(p, { ...s, motion: 'freeze' }), 'png');
    assert.equal(isMoving(p, { backdrop }), style in patterns);
  }
  const s = { ...slide, backdrop: video };
  assert.equal(outputType(p, s), 'mp4');
  assert.equal(outputType(p, { ...s, backdrop: photo }), 'png');
  const sequence = {
    ...slide,
    layout: 'sequence',
    materials: [...slide.materials, ...slide.materials],
  };
  assert.deepEqual(
    beatsOf(sequence),
    beatsOf({ ...sequence, backdrop: video }),
  );
  assert.equal(videoTime({ ...sequence, backdrop: video }, -1, 7, 20), 14);
  assert.equal(frameAt({ ...s, motion: 'steps', rate: 4 }, 3.64), 3.5);
});
test('paper inputs only allow known assets, colors and bounded controls', () => {
  validatePaper(
    { ...video, effect: 'soft', x: 40, y: 32, zoom: 160, margin: 8 },
    assets,
  );
  validatePaper({ ...photo, effect: 'print', colors }, assets);
  validatePaper({ style: 'solid', margin: 80 }, assets);
  for (const bad of [
    { style: 'solid', margin: 201 },
    { style: 'solid', animated: true },
    { ...video, effect: 'print', colors },
    { ...photo, effect: 'print' },
    { ...photo, effect: 'print', colors: ['#000000', 'red'] },
    { ...photo, effect: 'dark', colors },
    null,
    [],
    {},
    { ...video, assetId: 'unknown' },
    { ...photo, zoom: 70 },
    { ...photo, effect: 'url(foo)' },
    { ...photo, x: NaN },
    { ...video, margin: 300 },
    { style: 'linear', colors: ['red', '#123456'] },
    { style: 'rings', colors, cycles: 0 },
    { style: 'linear', colors, angle: 370 },
    { style: 'toString', colors },
    { style: 'halo', colors, assetId: 'a' },
  ])
    assert.throws(() => validatePaper(bad, assets), /background/);
});
test('margin hit testing and media crops agree with the drawing surface', () => {
  const s = { ...slide, backdrop: photo };
  assert.equal(marginOf(slide), 0);
  assert.ok(marginOf(s) > 0);
  assert.equal(materialAt(s, 0, 10, 20), undefined);
  assert.equal(materialAt(s, 0, 540, 675).i, 0);
  assert.equal(
    materialAt({ ...s, backdrop: { ...photo, margin: 0 } }, 0, 10, 20).i,
    0,
  );
  assert.equal(
    marginOf({
      ...s,
      layout: 'orbit',
      materials: [...slide.materials, ...slide.materials],
    }),
    0,
  );
  const source = { naturalWidth: 2000, naturalHeight: 1000 };
  assert.deepEqual(paperDelta(photo, source, 162, -50, false), {
    x: 40,
    y: 50,
  });
  assert.deepEqual(paperDelta(photo, source, 0, -600, true), { zoom: 200 });
});
test('animated patterns loop seamlessly and accept an early animation timestamp', () => {
  const record = (style, t, animated) => {
    const commands = [];
    const ctx = new Proxy(
      {},
      {
        get:
          (_, key) =>
          (...args) => {
            if (key === 'arc') assert.ok(args[2] >= 0);
            commands.push([key, ...args]);
            return { addColorStop() {} };
          },
      },
    );
    drawPaper(ctx, { style, colors, animated }, '#ffffff', t);
    return JSON.stringify(commands);
  };
  assert.equal(record('drift', 0.3), record('halo', 0.3, true));
  for (const style of [...Object.keys(patterns), ...Object.keys(gradients)]) {
    for (const animated of [true, false]) {
      const backdrop = { style, colors, animated };
      validatePaper(backdrop, assets);
      assert.equal(
        outputType({ assets }, { ...slide, backdrop }),
        animated ? 'mp4' : 'png',
      );
      assert.equal(record(style, 0, animated), record(style, 1, animated));
      assert.equal(
        record(style, 0, animated) !== record(style, 0.3, animated),
        animated,
      );
    }
    assert.throws(() =>
      validatePaper({ style, colors, animated: 'false' }, assets),
    );
  }
  for (const style of Object.keys(patterns)) {
    assert.equal(record(style, 0), record(style, 1));
    assert.equal(record(style, 0), record(style, -0.00001));
    assert.notEqual(record(style, 0), record(style, 0.42));
  }
});
test('the sampled palette skips transparent pixels, has distinct values and leaves custom colors alone', () => {
  const { colors: pair } = photoColors(
    new Uint8ClampedArray([255, 0, 0, 0, 24, 45, 108, 255]),
  );
  assert.equal(photoColors(new Uint8ClampedArray(12)), undefined);
  assert.notEqual(pair[0], pair[1]);
  assert.notDeepEqual(pair, pairForTone(pair, paperTone('#ffffff')));
  assert.notDeepEqual(pair, pairForTone(pair, paperTone('#101010')));
  assert.deepEqual(pair, pairForTone(pair, paperTone('')));
});
test('print and gradient swatches follow slide color, photo brightness and title ink', () => {
  const darkPhoto = photoColors(
    new Uint8ClampedArray([12, 33, 42, 255, 0, 0, 0, 0]),
  );
  const lightPhoto = photoColors(
    new Uint8ClampedArray([214, 220, 222, 255, 0, 0, 0, 0]),
  );
  assert.ok(darkPhoto.dark);
  assert.ok(!lightPhoto.dark);
  for (const kind of ['print', 'gradient', 'solid']) {
    for (const tone of ['original', 'light', 'dark']) {
      const list = swatches(kind, '#688151', darkPhoto, tone);
      assert.ok(list.length <= 6);
      assert.ok(list.some((s) => s.label === 'From photo'));
      for (const s of list)
        validatePaper({ style: 'wash', colors: s.colors }, assets);
    }
  }
  assert.equal(
    swatches('print', '#688151', lightPhoto, 'original')[0].colors[1],
    '#688151',
  );
  assert.equal(
    swatches('gradient', '#688151', darkPhoto, 'original')[0].colors[0],
    '#688151',
  );
});
test('shuffle prioritizes photo colors and offers distinct papers with or without photos', () => {
  const sample = photoColors(new Uint8ClampedArray([20, 34, 112, 255]));
  assert.equal(
    colorIdeas('solid', [sample], 'original')[0][0],
    sample.colors[0],
  );
  for (const kind of ['solid', 'gradient', 'print']) {
    for (const samples of [[], [sample, sample]]) {
      for (const tone of ['dark', 'light', 'original']) {
        const ideas = colorIdeas(kind, samples, tone, [
          '#8a6507',
          '#8a6507',
          null,
        ]);
        assert.ok(ideas.length >= 6);
        for (const [i, pair] of ideas.entries()) {
          validatePaper({ style: 'wash', colors: pair }, []);
          assert.ok(
            !ideas
              .slice(0, i)
              .some(
                (prev) =>
                  similarColor(prev[0], pair[0]) &&
                  (kind === 'solid' || similarColor(prev[1], pair[1])),
              ),
          );
          for (const c of pair) {
            const [r, g, b] = c
              .slice(1)
              .match(/../g)
              .map((n) => parseInt(n, 16));
            const brightness = r * 0.299 + g * 0.587 + b * 0.114;
            if (tone === 'dark') assert.ok(brightness < 89);
            if (tone === 'light') assert.ok(brightness > 176);
          }
        }
      }
    }
  }
});
test('restoring shuffled backgrounds respects slide scope, inheritance and mixed series styles', () => {
  const p = {
    settings: { background: '#ab4321' },
    slides: [
      {
        id: 'a',
        settings: {},
        backdrop: { style: 'linear', colors, animated: true },
      },
      { id: 'b', settings: { background: '#010203' }, backdrop: video },
      { id: 'c', settings: {} },
    ],
  };
  for (const scope of ['slide', 'series']) {
    const original = structuredClone(p);
    const restore = rememberBackground(p, p.slides[0], scope === 'series');
    applyAppearance(p, 0, scope, { background: '#ff9021' });
    applyAppearance(p, 0, scope, { background: '#759c32' });
    p.slides[1].headline = 'Another edit';
    restore(p, p.slides[0]);
    original.slides[1].headline = 'Another edit';
    assert.deepEqual(p, original);
  }
});
test('copying or resetting a single background does not change another slide', () => {
  const p = { settings: {}, slides: [{ ...slide, settings: {} }] };
  applyAppearance(p, 0, 'slide', { backdrop: { style: 'drift', colors } });
  duplicateSlide(p, 0);
  p.slides[0].backdrop.colors[0] = '#000000';
  assert.equal(p.slides[1].backdrop.colors[0], colors[0]);
  applyTheme(p, 0, 'slide', 'ink');
  assert.equal(p.slides[0].backdrop, undefined);
  assert.equal(p.slides[1].backdrop.style, 'drift');
  applyAppearance(p, 0, 'series', { backdrop: photo });
  assert.deepEqual(
    p.slides.map((s) => s.backdrop),
    [photo, photo],
  );
  applyAppearance(p, 0, 'series', { background: '#ffaa55' });
  assert.equal(p.slides[1].backdrop, undefined);
});
