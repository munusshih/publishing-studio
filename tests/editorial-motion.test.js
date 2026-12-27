import test from 'node:test';
import assert from 'node:assert/strict';
import { socialProject, validateDesk } from '../src/lib/publication.js';
import {
  frameAt,
  placements,
  playbackTime,
  changeMotion,
  setLayout,
  putMaterial,
} from '../src/lib/layouts.js';
import {
  optionsOf,
  controlsFor,
  setOptions,
} from '../src/lib/layout-options.js';
import { details, visibleMark } from '../src/lib/marks.js';
import { tint } from '../src/lib/photo-filters.js';
import { outputType } from '../src/lib/frames.js';

test('Opt in to numbering, rules and card outlines on new layouts', () => {
  const p = socialProject(),
    s = p.slides[0];
  for (const [id, marks] of Object.entries(details)) {
    setLayout(s, id);
    for (const key of marks.filter((k) =>
      ['counter', 'total', 'rule'].includes(k),
    ))
      assert.equal(visibleMark(optionsOf(s), key, s), false);
  }
  setLayout(s, 'deck');
  assert.equal(optionsOf(s).border, 0);
  setOptions(s, { border: 12 });
  setLayout(s, 'full');
  setLayout(s, 'deck');
  assert.equal(optionsOf(s).border, 12);
  validateDesk(p);
});

test('Revised motion patterns can be switched back, rendered in any ratio and frozen at the current frame', () => {
  const p = socialProject(),
    s = p.slides[0];
  s.materials = Array.from({ length: 7 }, (_, i) => ({ assetId: String(i) }));
  s.materials[3].hero = true;
  const ids = Object.keys(controlsFor).filter(
    (id) => controlsFor[id].variation,
  );
  assert.equal(ids.length, 18);
  for (const id of ids) {
    setLayout(s, id);
    assert.equal(optionsOf(s).variation, 1, id);
    for (const variation of [0, 1]) {
      setOptions(s, { variation });
      for (const size of [
        { width: 1920, height: 1080 },
        { width: 1080, height: 1920 },
      ]) {
        const seen = new Set();
        for (let j = 0; j <= 96; j++)
          for (const a of placements(s, j / 96, size)) {
            assert.ok(s.materials[a.i], id);
            seen.add(a.i);
            assert.ok(a.frame.every(Number.isFinite), id);
          }
        assert.equal(seen.size, 7, id);
      }
    }
    for (const mode of ['smooth', 'glide', 'linear', 'steps']) {
      s.speed = 1.25;
      changeMotion(s, mode);
      const expected = placements(s, playbackTime(s, frameAt(s, 2.94)) / 10);
      changeMotion(s, 'freeze', 2.94);
      assert.equal(outputType(p, s), 'png');
      assert.deepEqual(placements(s, frameAt(s, 8) / 10), expected, id);
      changeMotion(s, mode);
    }
  }
});
test('Shade preserves colour and alpha while keeping white type legible', () => {
  const rgba = new Uint8ClampedArray([255, 150, 100, 187]);
  tint(rgba, 'shade');
  assert.deepEqual([...rgba], [122, 72, 48, 187]);
});

test('B&W preserves alpha and the filter stays with the photo slot', () => {
  const rgba = new Uint8ClampedArray([210, 71, 38, 167]);
  tint(rgba, 'mono');
  assert.equal(rgba[3], 167);
  assert.equal(rgba[0], rgba[1]);
  assert.equal(rgba[1], rgba[2]);
  const p = socialProject(),
    s = p.slides[0];
  s.materials = [{ assetId: 'a', filter: 'ink' }];
  putMaterial(s, 0, { id: 'b', type: 'image/jpeg' });
  assert.equal(s.materials[0].filter, 'ink');
  putMaterial(s, 0, { id: 'c', type: 'video/mp4' });
  assert.equal(s.materials[0].filter, undefined);
  s.materials[0].filter = 'custom()';
  assert.throws(() => validateDesk(p), /material/);
});
