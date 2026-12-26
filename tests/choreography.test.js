import test from 'node:test';
import assert from 'node:assert/strict';
import { motionNames, withType } from '../src/lib/choreography.js';
import {
  placements,
  layouts,
  validateLayout,
  setLayout,
} from '../src/lib/layouts.js';
import { materialAt, cropDelta } from '../src/lib/canvas-edit.js';

test('Each motion family can be sampled deterministically with sparse, short and long photo sets', () => {
  const ids = Object.keys(motionNames);
  assert.equal(ids.length, 12);
  assert.equal(ids.filter(withType).length, 3);
  for (const layout of ids)
    for (const n of [1, 2, 5, 10, 19]) {
      const assets = Array.from({ length: n }, (_, i) => ({ id: 'photo' + i }));
      const materials = assets.map(({ id }) => ({ assetId: id }));
      materials.splice(1, 0, null);
      const original = structuredClone(materials);
      const slide = { materials, duration: 10, motion: 'linear' };
      setLayout(slide, layout);
      validateLayout(slide, assets);
      assert.ok(layouts[layout].cycle);
      const seen = new Set();
      for (let i = 0; i <= 60; i++) {
        const shots = placements(slide, i / 60);
        assert.deepEqual(shots, placements(slide, i / 60));
        for (const s of shots) {
          assert.ok(materials[s.i], layout);
          seen.add(s.i);
          assert.ok(s.frame.every(Number.isFinite));
          if (s.quad) assert.ok(s.quad.flat().every(Number.isFinite));
        }
      }
      assert.equal(seen.size, n, layout);
      assert.deepEqual(materials, original);
    }
});
test('Canvas hit testing respects masks, front-to-back order and the scrub time', () => {
  const s = { materials: [{}, {}, {}, {}], layout: 'grid', duration: 10 };
  assert.equal(materialAt(s, 0, 680, 900).i, 3);
  s.layout = 'overlay';
  assert.equal(materialAt(s, 5, 500, 675).i, 0);
  assert.equal(materialAt(s, 5, 100, 1200).i, 2);
  s.layout = 'iris';
  assert.equal(materialAt(s, 0, 310, 320).i, 0);
  s.layout = 'orbit';
  assert.equal(materialAt(s, 0, 540, 934).i, 0);
  const hit = { i: 0, frame: [0, 0, 1080, 1350] };
  const src = { naturalWidth: 1600, naturalHeight: 900 };
  assert.deepEqual(cropDelta(s, hit, src, 4000, 0, false), { x: 0, y: 0.5 });
  assert.deepEqual(cropDelta(s, hit, src, 0, -700, true), { zoom: 2 });
});
test('Animated captions are bounded and validated', () => {
  const s = {
    layout: 'ticker',
    motionText: '開源客家',
    materials: [{ assetId: 'a', label: 'Pause' }],
  };
  validateLayout(s, [{ id: 'a' }]);
  for (const options of [
    { ink: 'red' },
    { typeface: 'unknown' },
    { motionText: 'x'.repeat(121) },
    { materials: [{ assetId: 'a', label: 5 }] },
  ])
    assert.throws(() => validateLayout({ ...s, ...options }, [{ id: 'a' }]));
});
