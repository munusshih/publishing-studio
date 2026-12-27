import assert from 'node:assert/strict';
import test from 'node:test';
import {
  captionProgress,
  revealFor,
  typeMotionOf,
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
import { validateText } from '../src/lib/kinetic.js';
import { setLetters, reorderCardStyles } from '../src/lib/lettering.js';
import { setLayout, placements, validateLayout } from '../src/lib/layouts.js';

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
      const reveal = (f) => revealFor(f, typeMotionOf(f, 'layer0'));
      assert.equal(reveal(frame), 1);
      assert.equal(frame.textLayers, slide.textLayers);
      assert.equal(reveal(posterFrame(slide, 0.18, 0)), 0);
      assert.equal(reveal(posterFrame(slide, 0.18, 1)), 0);
      assert.equal(reveal(posterFrame(slide, 0, 0.38)), 1);
      assert.equal(
        reveal(posterFrame({ ...slide, motion: 'freeze' }, 0)),
        undefined,
      );
      assert.equal(
        reveal(posterFrame({ ...slide, edit: { key: 'title' } }, 0)),
        0,
        'Editing the title must not interrupt a different layer',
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
test('Type motion belongs to the selected text, including opt-outs on earlier slides', () => {
  const s = {
    layout: 'headline',
    motionText: 'Sunday',
    typeMotion: 'rise',
    lettering: { title: { typeMotion: 'none' } },
    materials: [{ assetId: 'a', label: '10 am', labelMotion: 'in' }],
    textLayers: [{ text: 'Open', typeMotion: 'out' }],
  };
  const content = { assets: [{ id: 'a', type: 'image/jpeg' }] };
  assert.equal(outputType(content, s), 'mp4');
  assert.equal(typeMotionOf(s, 'title'), undefined);
  for (const [time, entry, exit] of [
    [0, 0, 1],
    [0.4, 1, 1],
    [1, 1, 0],
  ]) {
    const f = posterFrame(s, time);
    assert.equal(revealFor(f, typeMotionOf(f, 'caption', 0)), entry);
    assert.equal(revealFor(f, typeMotionOf(f, 'layer0')), exit);
  }
  s.materials[0].labelMotion = 'none';
  s.textLayers[0].typeMotion = 'none';
  assert.equal(outputType(content, s), 'png');
  delete s.lettering.title.typeMotion;
  assert.equal(typeMotionOf(s, 'title'), 'reveal');
  assert.equal(outputType(content, s), 'mp4');
  const layer = {
    text: 'A',
    rotation: 10,
    x: 25,
    y: 40,
    size: 100,
    ink: '#131313',
    typeface: 'serif',
  };
  const page = {
    layout: 'layers',
    materials: [],
    textLayers: [{ ...layer, typeMotion: 'pivot' }, layer],
  };
  assert.deepEqual(
    posterFrame(page, 0.5).textLayers.map((l) => l.rotation),
    [0, 10],
  );
  validateText(page);
  assert.throws(() =>
    validateText({ ...page, textLayers: [{ ...layer, typeMotion: 'bad' }] }),
  );
  const post = { layout: 'poster', materials: s.materials };
  validateLayout(post, content.assets);
  post.materials[0].labelMotion = 'glide';
  assert.throws(() => validateLayout(post, content.assets));
});
test('Card motion inherits, moves with a card and resets independently of color', () => {
  const s = { layout: 'wordRoll', textCards: ['Sun', 'Mon'] };
  setLetters(s, 'cards', { typeMotion: 'in' });
  setLetters(s, 'card0', { typeMotion: 'none', ink: '#aa0000' });
  assert.equal(typeMotionOf(s, 'card0'), undefined);
  assert.equal(typeMotionOf(s, 'card1'), 'in');
  reorderCardStyles(s, [1, 0]);
  assert.equal(typeMotionOf(s, 'card1'), undefined);
  setLetters(s, 'cards', { typeMotion: 'out' });
  assert.equal(typeMotionOf(s, 'card1'), 'out');
  assert.equal(s.lettering.card1.ink, '#aa0000');
  validateText(s);
  setLetters(s, 'card0', { typeMotion: 'bad' });
  assert.throws(() => validateText(s));
});
test('Ticker scroll is selectable per title, independent of other lettering', () => {
  const slide = {
    layout: 'ticker',
    typeMotion: 'reveal',
    materials: [],
    textLayers: [{ text: 'Day', typeMotion: 'in' }],
  };
  assert.equal(typeMotionOf(slide, 'title'), 'scrollReveal');
  setLetters(slide, 'title', { typeMotion: 'none' });
  assert.equal(typeMotionOf(slide, 'title'), undefined);
  assert.equal(typeMotionOf(slide, 'layer0'), 'in');
  setLetters(slide, 'title', { typeMotion: 'scroll' });
  assert.equal(typeMotionOf(slide, 'title'), 'scroll');
  assert.equal(
    typeMotionOf({ ...slide, layout: 'headline' }, 'title'),
    undefined,
  );
  setLetters(slide, 'title', { typeMotion: 'scrollReveal' });
  assert.equal(
    typeMotionOf({ ...slide, layout: 'headline' }, 'title'),
    'reveal',
  );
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
