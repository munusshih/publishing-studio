import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editions } from '../src/lib/editions.js';
import {
  layouts,
  framesOf,
  validateLayout,
  placements,
  renderFit,
} from '../src/lib/layouts.js';
import { depthAt } from '../src/lib/gallery.js';
import { cropDelta, materialAt } from '../src/lib/canvas-edit.js';
import { formats, fitShot } from '../src/lib/size.js';

const materials = Array.from({ length: 6 }, (_, i) => ({ assetId: 'm' + i })),
  assets = materials.map((m) => ({ id: m.assetId }));
test('New photo sequences use every supplied image and have distinct compositions', () => {
  const paths = new Set();
  for (const layout of Object.keys(editions)) {
    assert.ok(layouts[layout]);
    const slide = { layout, motion: 'linear', materials, duration: 10 };
    validateLayout(slide, assets);
    const seen = new Set();
    for (const t of [
      0, 0.014, 0.054, 0.127, 0.174, 0.32, 0.4, 0.55, 0.67, 0.78, 0.902, 1,
    ])
      for (const s of placements(slide, t)) seen.add(s.i);
    assert.equal(seen.size, 6, layout);
    paths.add(JSON.stringify([0, 0.18, 0.39].map((t) => placements(slide, t))));
  }
  assert.equal(paths.size, Object.keys(editions).length);
});
test('Individual layer edits survive reorder and fit safely in landscape', () => {
  const slide = { layout: 'layers', materials: structuredClone(materials) };
  const first = framesOf(slide)[0];
  assert.equal(first[0] + first[2] / 2, 540);
  assert.equal(first[1] + first[3] / 2, 675);
  const hit = materialAt(slide, 0, 540, 675);
  assert.equal(hit.i, 0);
  assert.deepEqual(cropDelta(slide, hit, null, 108, -135, false), {
    layerX: 10,
    layerY: -10,
  });
  Object.assign(slide.materials[0], {
    layerX: 10,
    radius: 50,
    border: 4,
    stroke: '#fff123',
    rotation: -15,
  });
  slide.materials.reverse();
  validateLayout(slide, assets);
  assert.equal(placements(slide, 0)[0].angle, (-15 * Math.PI) / 180);
  for (const [key, value] of Object.entries({
    border: -1,
    layerX: -170,
    rotation: 250,
    radius: 75,
    stroke: 'blue',
  })) {
    assert.throws(() =>
      validateLayout(
        { ...slide, materials: [{ assetId: 'm0', [key]: value }] },
        assets,
      ),
    );
  }
  assert.equal(
    renderFit({ layout: 'full', materials }, 0, 1920, 1080, 800, 1600),
    'contain',
  );
  assert.equal(
    renderFit(
      { layout: 'full', materials: [{ ...materials[0], fit: 'cover' }] },
      0,
      1920,
      1080,
      800,
      1600,
    ),
    'cover',
  );
  const rows = fitShot({ frame: [0, 0, 1080, 675] }, 'rows', formats.wide);
  assert.deepEqual(rows.frame, [0, 0, 960, 1080]);
});
test('Depth selection follows the frontmost projected corner at overlapping poses', () => {
  for (const layout of ['gallery', 'reel', 'orbit', 'drum', 'domino']) {
    const slide = {
      layout,
      materials,
      motion: 'linear',
      duration: 10,
      layoutOptions: { [layout]: { spread: 62, size: 138 } },
    };
    let overlaps = 0;
    for (const size of [formats.wide, formats.feed])
      for (const t of [0.21, 0.58, 1.45]) {
        const shots = placements(slide, t / 10);
        for (let x = 30; x < 1080; x += 113)
          for (let y = 80; y < 1350; y += 121) {
            const visible = shots
              .slice()
              .reverse()
              .map((s) => ({ s, d: depthAt(s, x, y, size) }))
              .filter((a) => isFinite(a.d))
              .sort((a, b) => b.d - a.d);
            if (visible.length >= 2) {
              overlaps++;
              assert.equal(
                materialAt(slide, t, x, y, null, size)?.i,
                visible[0].s.i,
              );
            }
          }
      }
    assert.ok(overlaps > 0, layout);
  }
});

test('Selecting through a rounded 3D corner reaches the exposed neighbor', () => {
  const slide = {
    layout: 'gallery',
    duration: 10,
    motion: 'linear',
    layoutOptions: { gallery: { size: 138, spread: 62 } },
    gap: 20,
    materials: materials.map((m) => ({ ...m, fit: 'contain', radius: 35 })),
  };
  const source = () => ({ naturalWidth: 240, naturalHeight: 300 });
  const pick = (x, y) =>
    materialAt(slide, 0.05, x, y, source, { width: 540, height: 675 })?.i;
  assert.equal(pick(110, 225), 5);
  assert.equal(pick(105, 355), 0);
  assert.equal(pick(105, 135), undefined);
  slide.materials[0].radius = 0;
  assert.equal(pick(110, 225), 0);
});
