import { test } from 'node:test';
import assert from 'node:assert/strict';
import { photoPlane } from '../src/lib/gallery.js';
import { example } from '../src/lib/example.js';
import { validate, duplicateSlide } from '../src/lib/publication.js';
import { outputType } from '../src/lib/frames.js';
import {
  beatsOf,
  placements,
  videoTime,
  frameAt,
  framesOf,
  materialTime,
  putMaterial,
  moveMaterial,
  playbackTime,
  setLayout,
  durationOf,
  drawLayout,
} from '../src/lib/layouts.js';
import { checkFile } from '../server/upload.js';
import { websiteUrl } from '../server/capture.js';

function fixture() {
  const doc = example(),
    slide = doc.slides[0];
  const assets = ['jpg', 'jpg', 'jpg', 'jpg', 'mp4'].map((ext, i) => {
    const id = String(i).repeat(64);
    return {
      id,
      type: ext === 'mp4' ? 'video/mp4' : 'image/jpeg',
      path: 'assets/' + id + '.' + ext,
    };
  });
  doc.assets = assets;
  return { doc, slide, assets };
}
test('material moves carry crops and timing, and keep intervening layers in order', () => {
  const { doc, slide, assets } = fixture();
  setLayout(slide, 'reel');
  assets.forEach((a, i) => putMaterial(slide, i, a));
  const first = { ...slide.materials[0], zoom: 1.4, hero: true, hold: 3 };
  slide.materials[0] = first;
  assert.equal(moveMaterial(slide, 0, 3), true);
  assert.deepEqual(
    slide.materials.map((x) => x.assetId),
    [1, 2, 3, 0, 4].map((i) => assets[i].id),
  );
  assert.deepEqual(slide.materials[3], first);
  assert.equal(moveMaterial(slide, 0, 5), false);
  assert.equal(moveMaterial(slide, 0, -1), false);
  validate(doc);
});
test('speed scales playback without changing the output duration', () => {
  const { doc, slide, assets } = fixture();
  for (const name of ['arc', 'deck', 'reel', 'gallery']) {
    setLayout(slide, name);
    assets.forEach((a, i) => putMaterial(slide, i, a));
    for (const motion of ['glide', 'linear']) {
      Object.assign(slide, { duration: 8, speed: 1.5, motion });
      assert.equal(durationOf(slide), 8);
      assert.equal(playbackTime(slide, 6), 1);
      assert.equal(outputType(doc, slide), 'mp4');
      validate(doc);
    }
  }
  setLayout(slide, 'grid');
  slide.cuts = true;
  assert.equal(framesOf(slide).length, 5);
  assert.deepEqual(framesOf(slide)[3], framesOf(slide)[4]);
});
test('slide layout, motion and media can be swapped independently', () => {
  const { doc, slide, assets } = fixture();
  const before = structuredClone(slide);
  setLayout(slide, 'rows');
  putMaterial(slide, 0, assets[0]);
  putMaterial(slide, 1, { ...assets[4], duration: 2 });
  assert.equal(durationOf(slide), 6);
  slide.motion = 'steps';
  assert.equal(outputType(doc, slide), 'mp4');
  setLayout(slide, 'center');
  assert.equal(outputType(doc, slide), 'png');
  assert.equal(slide.materials.length, 2);
  setLayout(slide, 'project');
  assert.equal(outputType(doc, slide), 'jpg');
  assert.equal(slide.headline, before.headline);
  assert.deepEqual(slide.artwork, before.artwork);
  setLayout(slide, 'rows');
  assert.equal(outputType(doc, slide), 'mp4');
  const i = duplicateSlide(doc, 0);
  doc.slides[i].materials.reverse();
  assert.equal(slide.materials[0].assetId, assets[0].id);
  validate(doc);
});
test('stepped frames and one image per cut match preview and export timing', () => {
  const { doc, slide, assets } = fixture();
  setLayout(slide, 'sequence');
  assets.forEach((a, i) => putMaterial(slide, i, a));
  Object.assign(slide, { duration: 3, motion: 'steps' });
  slide.materials[4].hold = 2;
  assert.deepEqual(
    beatsOf(slide).map((b) => b.i),
    [0, 1, 2, 3, 4],
  );
  assert.equal(videoTime(slide, 4, 2, 8), 0);
  assert.ok(Math.abs(videoTime(slide, 4, 2.5, 8) - 4) < 0.0001);
  assert.ok(Math.abs(materialTime(slide, 3) - 1.75) < 1e-8);
  assert.equal(frameAt(slide, 0.74), 0.5);
  assert.equal(frameAt(slide, 3), 2.75);
  const rendered = [];
  const ctx = {
    fillRect() {},
    save() {},
    beginPath() {},
    rect() {},
    clip() {},
    restore() {},
    drawImage(src) {
      rendered.push(src.id);
    },
  };
  drawLayout(
    ctx,
    slide,
    assets.map((a, id) => ({ id, width: 300, height: 200 })),
    '#fff',
    1.5,
  );
  assert.deepEqual(rendered, [3]);
  slide.layout = 'rows';
  slide.cuts = true;
  assert.deepEqual(
    beatsOf(slide).map((b) => b.i),
    [1, 2, 3, 4],
  );
  assert.equal(framesOf(slide).length, 5);
  slide.output = 'png';
  assert.equal(outputType(doc, slide), 'png');
  validate(doc);
});
test('motion layouts keep every material, ignore empty slots and loop', () => {
  const { doc, slide, assets } = fixture();
  setLayout(slide, 'pan');
  putMaterial(slide, 0, assets[0]);
  assert.equal(outputType(doc, slide), 'mp4');
  assert.notDeepEqual(placements(slide, 0.1), placements(slide, 0.8));
  putMaterial(slide, 2, assets[1]);
  putMaterial(slide, 3, assets[2]);
  for (const layout of [
    'sequence',
    'carousel',
    'vertical',
    'gallery',
    'strip',
    'fan',
    'helix',
    'echo',
    'shutters',
    'shuffle',
    'pan',
    'reverse',
  ]) {
    setLayout(slide, layout);
    assert.equal(framesOf(slide).length, 4);
    assert.equal(outputType(doc, slide), 'mp4');
    for (const index of [0, 2, 3]) {
      const t = materialTime(slide, index) / durationOf(slide);
      const shot = placements(slide, t);
      assert.ok(
        shot.some((p) => p.i === index),
        layout,
      );
      assert.ok(shot.every((p) => p.i !== 1));
    }
    if (layout === 'carousel' || layout === 'vertical') {
      const axis = layout === 'carousel' ? 0 : 1;
      const [a, b] = placements(slide, 0.26);
      assert.ok(a.frame[axis] < 0);
      assert.equal(a.frame[axis] + a.frame[axis + 2], b.frame[axis]);
      assert.equal(placements(slide, 0.99)[1].i, 0);
    }
    validate(doc);
  }
  slide.motion = 'freeze';
  assert.equal(outputType(doc, slide), 'png');
});
test('the carousel keeps separate photos on either side of the center', () => {
  const slide = {
    layout: 'gallery',
    materials: [{}, {}, {}],
    motion: 'smooth',
  };
  const shots = placements(slide, 0);
  assert.deepEqual(
    shots
      .slice()
      .sort((a, b) => a.offset - b.offset)
      .slice(0, 3)
      .map((p) => p.i),
    [2, 0, 1],
  );
  const [a, b] = photoPlane(0);
  assert.equal(a.h, b.h);
  assert.ok(photoPlane(-1)[1].h < a.h);
  assert.ok(photoPlane(-1)[1].x > 0);
  for (let i = 0; i <= 100; i++)
    assert.ok(photoPlane(-i / 100)[1].x < photoPlane(1 - i / 100)[0].x);
});
test('the foreground remains above hard cuts for the entire loop', () => {
  const slide = {
    layout: 'overlay',
    materials: [{}, {}, {}],
    motion: 'smooth',
    duration: 10,
  };
  assert.equal(framesOf(slide).length, 3);
  assert.deepEqual(
    beatsOf(slide).map((b) => b.i),
    [1, 2],
  );
  assert.equal(videoTime(slide, 0, 5, 8), 4);
  for (const t of [0.01, 0.48, 0.99])
    assert.equal(placements(slide, t).at(-1).i, 0);
  assert.deepEqual(
    placements(slide, 0.499).map((b) => b.i),
    [1, 0],
  );
  assert.deepEqual(
    placements(slide, 0.5).map((b) => b.i),
    [2, 0],
  );
  slide.materials[2].dockBottom = true;
  assert.ok(placements(slide, 0.6)[1].frame[1] > 700);
});
test('pans ease at both ends and hero shots hold for twice as long', () => {
  const slide = {
    layout: 'pan',
    motion: 'smooth',
    materials: [{ hero: true }, {}],
  };
  assert.equal(beatsOf(slide)[0].end, 2 / 3);
  const pan = (t) => placements(slide, (t * 2) / 3)[0].pan;
  assert.ok(pan(0.1) < 0.04 && pan(0.9) > 0.96);
  assert.equal(pan(0.5), 0.5);
  slide.layout = 'sequence';
  assert.equal(placements(slide, 0.6666).length, 1);
  assert.equal(placements(slide, 0.667)[0].i, 1);
});
test('ping-pong reverses without repeating either end', () => {
  const slide = { layout: 'reverse', materials: [{}, {}, {}, {}] };
  assert.deepEqual(
    beatsOf(slide).map((b) => b.i),
    [0, 1, 2, 3, 2, 1],
  );
});
test('unknown media, invalid timing and unsafe website addresses are rejected', () => {
  const { doc, slide } = fixture();
  setLayout(slide, 'full');
  for (const patch of [
    { duration: 1 },
    { layout: 'unknown' },
    { rate: 0 },
    { motion: 'unknown' },
    { materials: [{ assetId: 'absent' }] },
  ]) {
    const value = structuredClone(doc);
    Object.assign(value.slides[0], patch);
    assert.throws(() => validate(value));
  }
  for (const address of [
    'file:///photo.jpg',
    'http://example.org',
    'https://user:secret@example.org',
    'https://localhost:3000',
  ])
    assert.throws(() => websiteUrl(address));
  assert.throws(() => checkFile({ format: 'mp4', base64: 'Zm9v' }));
  assert.throws(() => checkFile({ format: 'png', base64: 'Zm9v' }));
});
