import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formats } from '../src/lib/size.js';
import { studies } from '../src/lib/studies.js';
import {
  socialProject,
  validate,
  validateDesk,
  deskLimit,
} from '../src/lib/publication.js';
import {
  photoScale,
  duplicateLayer,
  addFrontLayers,
  pinLayers,
  moveMaterial,
  framesOf,
  placements,
  layouts,
} from '../src/lib/layouts.js';
import { materialAt } from '../src/lib/canvas-edit.js';
test('Mac projects can retain source credits for a large photo library', () => {
  const doc = socialProject('Photo studies', 20);
  doc.assets = Array.from({ length: 500 }, (_, i) => {
    const id = i.toString(16).padStart(64, '0');
    return {
      id,
      path: 'assets/' + id + '.jpg',
      type: 'image/jpeg',
      originalName: 'Island.jpg',
      attribution: 'a'.repeat(240),
    };
  });
  validateDesk(doc);
  assert.throws(() => validate(doc), /too large/);
  doc.assets[0].attribution = 'a'.repeat(1_000_000);
  assert.throws(() => validateDesk(doc), /too large/);
});

const photos = (n) =>
  Array.from({ length: n }, (_, i) => ({ assetId: String(i), fit: 'cover' }));

test('Mac projects can hold every selectable motion. Shared limits are independent.', () => {
  const ids = Object.keys(layouts).filter((id) => id !== 'project');
  assert.equal(ids.length, 81);
  const doc = socialProject('Review', ids.length);
  validateDesk(doc);
  assert.throws(() => validate(doc), /1 and 20/);
  validateDesk(socialProject('Full', deskLimit));
  assert.throws(
    () => validateDesk(socialProject('Too many', deskLimit + 1)),
    /1 and 100/,
  );
});
test('Twenty new studies respond to time in each format and keep valid material indices', () => {
  assert.equal(Object.keys(studies).length, 20);
  for (const layout of Object.keys(studies)) {
    const slide = {
      layout,
      materials: photos(7),
      duration: 10,
      motion: 'linear',
    };
    for (const size of Object.values(formats)) {
      const seen = new Set();
      for (let k = 0; k < 45; k++) {
        const shots = placements(slide, k / 45, size);
        for (const shot of shots) {
          assert.ok(slide.materials[shot.i], layout);
          assert.ok(
            shot.frame.every(Number.isFinite) &&
              shot.frame.slice(2).every((v) => v >= 0),
            layout,
          );
          if (shot.polygon)
            assert.ok(shot.polygon.flat().every(Number.isFinite));
        }
        seen.add(JSON.stringify(shots));
      }
      assert.ok(seen.size >= 7, layout);
    }
  }
});
test('Reflect the diagonal clip and hit region together on both axes of a wide or tall canvas', () => {
  for (const size of [formats.story, formats.wide])
    for (const direction of [0, 1]) {
      const slide = {
        layout: 'diagonal',
        layoutOptions: { diagonal: { direction, angle: 25 } },
        materials: photos(2),
        duration: 10,
        motion: 'linear',
      };
      const hit = (x, y) => materialAt(slide, 2.5, x, y, undefined, size).i;
      assert.equal(hit(30, 675), direction);
      assert.equal(hit(1050, 675), 1 - direction);
      assert.equal(hit(540, 100), 0);
      assert.equal(hit(540, 1250), 1);
    }
});
test('Adding and reordering layers keeps existing frames. Copies start centered and editable.', () => {
  const s = {
    layout: 'layers',
    materials: [{ assetId: 'first', layerX: 13, layerY: -4, radius: 8 }],
  };
  const [old] = framesOf(s);
  pinLayers(s);
  s.materials.push({ assetId: 'new' });
  assert.equal(addFrontLayers(s, 1), 0);
  assert.deepEqual(framesOf(s)[1], old);
  moveMaterial(s, 1, 0);
  assert.deepEqual(framesOf(s)[0], old);
  duplicateLayer(s, 0);
  const [x, y, w, h] = framesOf(s)[0];
  assert.equal(x + w / 2, 540);
  assert.equal(y + h / 2, 675);
  assert.deepEqual(framesOf(s)[1], old);
  s.materials[0].radius = 16;
  assert.equal(s.materials[1].radius, 8);
});
test('Automatic framing eases across crop thresholds while explicit Fill and Fit are exact', () => {
  const s = { layout: 'full', materials: [{ assetId: 'a' }] };
  const scale = (w) => photoScale(s, 0, w, 100, 100, 100);
  for (const threshold of [45, 178, 250])
    assert.ok(
      Math.abs(scale(threshold - 0.001) - scale(threshold + 0.001)) < 0.0001,
    );
  assert.equal(scale(400), 1);
  s.materials[0].fit = 'cover';
  assert.equal(scale(400), 4);
  s.materials[0].fit = 'contain';
  assert.equal(scale(155), 1);
});
