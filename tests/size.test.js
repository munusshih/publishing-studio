import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formats,
  fitShot,
  ratioLabel,
  sizeOf,
  filePrefix,
  artworkTransform,
} from '../src/lib/size.js';
import { newPublication, validate } from '../src/lib/publication.js';
import { layouts, placements } from '../src/lib/layouts.js';
import { paperCrop } from '../src/lib/backdrop.js';
import { materialAt, cropDelta, paperDelta } from '../src/lib/canvas-edit.js';

test('Older projects keep their size and custom dimensions are validated before rendering', () => {
  const doc = newPublication();
  assert.equal(ratioLabel(sizeOf(doc)), '4:5');
  assert.equal(filePrefix(doc), 'feed-');
  for (const canvas of [
    ...Object.values(formats),
    { width: 1200, height: 628 },
  ]) {
    validate({ ...doc, canvas });
    assert.deepEqual(sizeOf({ canvas }), canvas);
  }
  assert.equal(filePrefix({ canvas: formats.story }), 'story-');
  assert.equal(ratioLabel(formats.wide), '16:9');
  for (const canvas of [
    null,
    {},
    { width: '1080', height: 1920 },
    { width: 1201, height: 628 },
    { width: 0, height: 0 },
    { width: 2160, height: 320 },
    { width: 4000, height: 4000 },
  ])
    assert.throws(() => validate({ ...doc, canvas }), /pixel|ratio/);
});

test('Grid edges meet and all layouts project to finite frames without editing materials', () => {
  const materials = Array.from({ length: 6 }, (_, i) => ({
    assetId: 'm' + i,
    x: 0.1 * i,
    zoom: 1.2,
  }));
  for (const size of [
    ...Object.values(formats),
    { width: 1200, height: 628 },
  ]) {
    const a = fitShot({ frame: [0, 0, 377, 1350] }, 'columns', size);
    const b = fitShot({ frame: [377, 0, 703, 1350] }, 'columns', size);
    assert.equal(a.frame[2], b.frame[0]);
    assert.equal(b.frame[0] + b.frame[2], size.width);
    for (const layout of Object.keys(layouts)) {
      const slide = { layout, materials, duration: 10, motion: 'smooth' };
      const before = structuredClone(slide);
      for (const t of [0, 0.185, 0.42, 0.99]) {
        for (const shot of placements(slide, t)) {
          const projected = fitShot(shot, layout, size);
          assert.ok(projected.frame.every(Number.isFinite), layout);
          if (projected.mask) assert.ok(projected.mask.every(Number.isFinite));
          if (projected.circle)
            assert.ok(projected.circle.every(Number.isFinite));
        }
      }
      assert.deepEqual(slide, before);
    }
  }
});

test('Pointer edits and paper crops use native geometry while stored positions stay relative', () => {
  const size = formats.wide;
  const slide = { layout: 'full', materials: [{ assetId: 'a' }] };
  const source = { naturalWidth: 1000, naturalHeight: 1000 };
  const hit = materialAt(slide, 0, 540, 675, () => source, size);
  assert.deepEqual(hit.frame, [0, 0, 1920, 1080]);
  assert.deepEqual(cropDelta(slide, hit, source, 0, 262.5, false, size), {
    x: 0.5,
    y: 0.25,
  });
  assert.equal(paperCrop({}, source, size).travelY, -840);
  assert.deepEqual(paperDelta({}, source, 0, 262.5, false, size), {
    x: 50,
    y: 25,
  });
  const inset = fitShot({ i: 1, frame: [60, 195, 960, 960] }, 'inset', size);
  assert.equal(inset.frame[2], inset.frame[3]);
  assert.equal(inset.frame[0] + inset.frame[2] / 2, 960);
  assert.equal(
    artworkTransform({ x: 390, y: 525, scale: 1, rotation: 0 }, size),
    'translate(810px,390px) rotate(0deg) scale(0.8)',
  );
});
