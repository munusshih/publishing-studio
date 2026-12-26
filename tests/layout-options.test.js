import test from 'node:test';
import assert from 'node:assert/strict';
import {
  placements,
  layouts,
  validateLayout,
  setLayout,
  beatsOf,
} from '../src/lib/layouts.js';
import {
  controlsFor,
  optionsOf,
  setOptions,
} from '../src/lib/layout-options.js';
import { photoPlane } from '../src/lib/gallery.js';
import { textOnly } from '../src/lib/kinetic.js';
import { materialAt } from '../src/lib/canvas-edit.js';

const assets = Array.from({ length: 6 }, (_, i) => ({ id: 'photo' + i }));
const materials = assets.map(({ id }) => ({ assetId: id }));
test('All media layouts have bounded controls, even at both ends of the range', () => {
  assert.deepEqual(
    Object.keys(controlsFor).sort(),
    Object.keys(layouts)
      .filter((id) => id !== 'project')
      .sort(),
  );
  for (const [layout, specs] of Object.entries(controlsFor)) {
    for (const k of ['min', 'max']) {
      const slide = { layout, materials, motion: 'linear' };
      const values = Object.fromEntries(
        Object.entries(specs).map(([key, s]) => [key, s[k]]),
      );
      setOptions(slide, values);
      validateLayout(slide, assets);
      for (let j = 0; j <= 50; j++) {
        const shots = placements(slide, j / 50);
        if (textOnly(slide)) assert.deepEqual(shots, []);
        else assert.ok(shots.length, layout);
        for (const shot of shots) {
          assert.ok(materials[shot.i], layout);
          assert.ok(shot.frame.every(Number.isFinite), layout);
          if (shot.quad)
            assert.ok(shot.quad.flat().every(Number.isFinite), layout);
          if (shot.angle != null)
            assert.ok(Number.isFinite(shot.angle), layout);
        }
      }
    }
  }
});
test('Tuning one composition keeps the others and rejects malformed state', () => {
  const s = { materials, layout: 'orbit' };
  setOptions(s, { direction: 1, spread: 95, titleY: -180, angle: 43 });
  setLayout(s, 'gallery');
  setOptions(s, { angle: 12, depth: 0 });
  assert.equal(optionsOf(s).angle, 12);
  setLayout(s, 'orbit');
  assert.deepEqual(optionsOf(s), {
    direction: 1,
    spread: 95,
    titleY: -180,
    angle: 43,
  });
  setOptions(s, { angle: undefined });
  assert.equal(optionsOf(s).spread, 95);
  for (const bad of [
    { orbit: { angle: Infinity } },
    { gallery: { depth: 101 } },
    { grid: { row: -4 } },
    { full: { direction: 1 } },
    { unknown: {} },
    { orbit: { titleY: 1501 } },
  ])
    assert.throws(() => validateLayout({ ...s, layoutOptions: bad }, assets));
  assert.throws(() =>
    validateLayout({ ...s, textPositions: { headline: [null, 0] } }, assets),
  );
});
test('3D geometry and pointer targeting agree when reversing the carousel', () => {
  const s = { materials, layout: 'gallery', duration: 6, motion: 'linear' };
  const base = placements(s, 0.075);
  setOptions(s, { direction: 1, size: 65, depth: 45, spread: 115, angle: 50 });
  const now = placements(s, 0.075);
  for (const shot of now) {
    const before = base.find((b) => b.i === shot.i);
    assert.equal(shot.offset, -before.offset);
    const [l, r] = photoPlane(
      shot.offset,
      shot.scale,
      shot.landscape,
      shot.opt,
    );
    const x = (l.x + r.x) / 2;
    if (x < 0 || x >= 1080) continue;
    assert.equal(materialAt(s, 0.45, x, 675)?.i, shot.i);
    assert.ok(l.x < r.x);
  }
  assert.deepEqual(
    beatsOf(s),
    beatsOf({ layout: 'gallery', materials, motion: 'linear' }),
  );
  assert.notDeepEqual(photoPlane(0.7), photoPlane(0.7, 1, false, optionsOf(s)));
});
test('Split layout sizing and swapped order apply without changing import order', () => {
  const s = { layout: 'columns', materials };
  setOptions(s, { split: 25 });
  assert.equal(materialAt(s, 0, 280, 400).i, 1);
  assert.equal(materialAt(s, 0, 230, 400).i, 0);
  setLayout(s, 'sequence');
  setOptions(s, { order: 1 });
  assert.equal(placements(s, 0)[0].i, 5);
  assert.equal(s.materials[0].assetId, assets[0].id);
});
