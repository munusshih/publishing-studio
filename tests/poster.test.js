import assert from 'node:assert/strict';
import test from 'node:test';
import {
  captionProgress,
  posterFrame,
  rotatePoint,
  validatePoster,
  lineOffset,
} from '../src/lib/poster-motion.js';
import { drawType } from '../src/lib/choreography.js';
import { formats } from '../src/lib/size.js';
import { outputType } from '../src/lib/frames.js';
import { validatePaper } from '../src/lib/backdrop.js';
import { printStyles } from '../src/lib/print.js';
import { photoFilters, tint } from '../src/lib/photo-filters.js';
import { setLayout, placements } from '../src/lib/layouts.js';

test('A held photo can exchange captions continuously without changing text scale', () => {
  const beat = { start: 0.3, end: 0.5 };
  const phase = (t) => captionProgress(t, beat, 10);
  assert.equal(phase(0.4), 0);
  assert.equal(phase(0.5), 1);
  const frames = Array.from({ length: 60 }, (_, i) => phase(0.3 + i / 300));
  assert.ok(frames.filter((x) => x > 0 && x < 1).length >= 24);
  assert.ok(frames.every((v, i) => !i || v >= frames[i - 1]));
  const noop = () => {};
  const calls = [];
  const ctx = {
    save: noop,
    restore: noop,
    scale: noop,
    translate: noop,
    beginPath: noop,
    rect: noop,
    clip: noop,
    measureText: (t) => ({
      width: t.length * 22,
      actualBoundingBoxAscent: 16,
      actualBoundingBoxDescent: 14,
    }),
    fillText(t, x, y) {
      calls.push({ t, y, font: this.font });
    },
  };
  const slide = {
    layout: 'headline',
    typeMotion: 'rise',
    materials: [{ label: 'Irises' }, { label: 'Roses' }],
  };
  function draw(progress) {
    calls.length = 0;
    drawType(
      ctx,
      slide,
      '#ffddaa',
      { i: 0, nextLabel: 'Roses', progress },
      formats.feed,
    );
    return [...calls];
  }
  assert.deepEqual(
    draw(0).map((c) => c.t),
    ['Irises'],
  );
  const [old] = draw(0.25),
    [incoming] = draw(0.75);
  assert.equal(old.t, 'Irises');
  assert.equal(incoming.t, 'Roses');
  assert.equal(old.y, 0);
  assert.equal(incoming.y, 0);
  assert.equal(old.font, incoming.font);
  assert.deepEqual(
    draw(1).map((c) => c.t),
    ['Roses'],
  );
});
test('Image-led layouts only reveal anchored type once, regardless of the image speed', () => {
  for (const layout of [
    'programme',
    'headline',
    'layers',
    'specimen',
    'interleaf',
  ]) {
    for (const typeMotion of [
      'pivot',
      'belt',
      'rise',
      'glide',
      'lift',
      'tighten',
      'step',
      'reveal',
    ]) {
      const slide = {
        layout,
        typeMotion,
        duration: 10,
        materials: [{ assetId: 'photo' }],
        textLayers: [{ x: 21, y: 100, text: 'Book fair', rotation: 20 }],
      };
      const frame = posterFrame(slide, 0.27, 0.5);
      assert.equal(frame.typeMotion, 'reveal');
      assert.equal(frame.typeReveal, 1);
      assert.equal(frame.textLayers, slide.textLayers);
      assert.equal(posterFrame(slide, 0.18, 0).typeReveal, 0);
      assert.equal(posterFrame(slide, 0.18, 1).typeReveal, 0);
      assert.equal(posterFrame(slide, 0, 0.38).typeReveal, 1);
      assert.equal(
        posterFrame({ ...slide, motion: 'freeze' }, 0).typeReveal,
        undefined,
      );
      assert.equal(
        posterFrame({ ...slide, edit: { key: 'title' } }, 0).typeReveal,
        undefined,
      );
      assert.equal(slide.typeMotion, typeMotion);
    }
  }
});
test('Text layers animate independently, stay editable at wide ratios and return to rest', () => {
  const layer = { x: -240, y: 200, rotation: 18, text: 'Start here' };
  const s = {
    layout: 'layers',
    motion: 'smooth',
    duration: 10,
    materials: [],
    typeMotion: 'pivot',
    textLayers: [layer],
  };
  assert.equal(outputType({ assets: [] }, s), 'mp4');
  assert.equal(outputType({ assets: [] }, { ...s, motion: 'freeze' }), 'png');
  assert.equal(posterFrame(s, 0.5).textLayers[0].rotation, 0);
  assert.deepEqual(posterFrame(s, 1).textLayers, s.textLayers);
  assert.equal(layer.rotation, 18);
  const r = { deg: 18, ratio: 0.45, cx: 300, cy: 875 };
  const [x, y] = rotatePoint(...rotatePoint(135, 800, r), r, true);
  assert.ok(Math.abs(x - 135) + Math.abs(y - 800) < 1e-8);
  for (const mode of ['glide', 'rise', 'tighten']) {
    const shift = (t) => lineOffset(mode, t, 1, 60, 420, 165);
    assert.deepEqual(shift(0), shift(1));
    assert.notDeepEqual(shift(0.4), shift(0));
  }
  for (const patch of [
    { detailZoom: 81 },
    { typeMotion: 'random' },
    { cutPose: 100 },
  ]) {
    assert.throws(() => validatePoster(patch));
  }
});
test('Pose holds move on the cut and clear when changing layout', () => {
  const s = {
    layout: 'carousel',
    motion: 'smooth',
    duration: 10,
    cutPose: 35,
    materials: [{ assetId: 'a' }, { assetId: 'b' }],
  };
  assert.deepEqual(placements(s, 0.1), placements(s, 0.4));
  assert.notDeepEqual(placements(s, 0.1), placements(s, 0.55));
  setLayout(s, 'vertical');
  assert.equal(s.cutPose, undefined);
});
test('Print accepts only known screens, controls and still sources', () => {
  const assets = [
    { id: 'a', type: 'image/jpeg' },
    { id: 'b', type: 'video/mp4' },
  ];
  const paper = {
    style: 'media',
    assetId: 'a',
    effect: 'print',
    colors: ['#c1a7b7', '#fbd6e6'],
  };
  assert.ok(Object.keys(printStyles).length >= 13);
  for (const screen of Object.keys(printStyles)) {
    const backdrop = {
      ...paper,
      screen,
      pitch: 13,
      density: 70,
      movement: 'push',
      animated: true,
      cycles: 2,
    };
    validatePaper(backdrop, assets);
    assert.equal(
      outputType({ assets }, { layout: 'layers', materials: [], backdrop }),
      'mp4',
    );
  }
  for (const patch of [
    { screen: 'constructor' },
    { pitch: 0 },
    { density: 181 },
    { cycles: 0 },
    { movement: 'fade' },
    { assetId: 'b' },
  ])
    assert.throws(() => validatePaper({ ...paper, ...patch }, assets));
});
test('Photo treatments retain alpha, leave source dimensions alone and give distinct proofs', () => {
  const sample = Uint8ClampedArray.from({ length: 256 }, (_, i) =>
    i % 4 === 3 ? 149 : (i * 19) % 256,
  );
  const seen = new Set();
  for (const key of Object.keys(photoFilters)) {
    const values = sample.slice();
    if (key !== 'original') tint(values, key, 8);
    assert.ok(values.every((v, i) => i % 4 !== 3 || v === 149));
    seen.add(values.join());
  }
  assert.equal(seen.size, Object.keys(photoFilters).length);
});
