import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layouts, placements } from '../src/lib/layouts.js';
import {
  familyOf,
  typeSection,
  menuSections,
  samplePosition,
  descriptions,
} from '../src/lib/layout-menu.js';

import { controlsFor, fieldGroup } from '../src/lib/layout-options.js';

test('inspector ownership follows what a control changes, including shared field names', () => {
  for (const id of typeSection[1]) {
    for (const key of Object.keys(controlsFor[id]))
      assert.equal(fieldGroup(id, key), 'type');
  }
  for (const [layout, key, group] of [
    ['ticker', 'textDirection', 'type'],
    ['ticker', 'speed', 'type'],
    ['ticker', 'band', 'type'],
    ['ticker', 'direction', 'motion'],
    ['chapter', 'pause', 'type'],
    ['chapter', 'direction', 'motion'],
    ['bookmark', 'direction', 'arrangement'],
    ['corner', 'direction', 'arrangement'],
    ['corner', 'split', 'motion'],
    ['gate', 'split', 'arrangement'],
    ['pan', 'zoom', 'arrangement'],
    ['punch', 'zoom', 'motion'],
  ]) {
    assert.ok(Object.hasOwn(controlsFor[layout], key));
    assert.equal(fieldGroup(layout, key), group);
  }
});
const photos = (n) => ({
  layout: 'full',
  materials: Array.from({ length: n }, (_, i) => ({ assetId: String(i) })),
});
const ids = (s, all = false, assets = []) =>
  menuSections(s, assets, all).flatMap(([, ids]) => ids);
test('every saved layout opens in exactly one family with the original variant selected', () => {
  const media = ids(photos(1), true);
  const type = typeSection[1];
  assert.ok(type.every((id) => !media.includes(id)));
  const roots = [...media, ...type];
  const options = roots.flatMap((id) =>
    Object.keys(familyOf(id).variants || { [id]: 1 }),
  );
  const all = Object.keys(layouts).filter((id) => id !== 'project');
  assert.deepEqual(options.sort(), all.sort());
  for (const layout of all) {
    const slide = { ...photos(5), layout };
    const copy = structuredClone(slide);
    const choices = [...ids(slide, true), ...type];
    assert.ok(choices.includes(layout));
    assert.equal(new Set(choices.map((id) => familyOf(id).name)).size, 66);
    assert.ok(descriptions[layout]);
    assert.deepEqual(slide, copy);
  }
});
test('shortlist respects the number of photos and foreground websites', () => {
  assert.deepEqual(ids(photos(1)), [
    'full',
    'layers',
    'folio',
    'pan',
    'poster',
    'specimen',
  ]);
  for (const [n, grid] of [
    [2, 'columns'],
    [3, 'trio'],
    [4, 'grid'],
    [5, 'shuffle'],
  ]) {
    assert.ok(ids(photos(n)).includes(grid));
    assert.equal(ids(photos(n)).length, 6);
    assert.ok(
      ids(photos(n), false, [{ id: '0', website: {} }])[0] === 'layers',
    );
  }
});
test('the motion thumbnails catch the transition even at slow speeds and with a hero image', () => {
  for (const layout of [
    'echo',
    'shutters',
    'iris',
    'carousel',
    'vertical',
    'pivot',
    'slices',
    'domino',
  ]) {
    for (const motion of ['smooth', 'linear', 'glide', 'steps']) {
      const s = {
        ...photos(3),
        layout,
        motion,
        duration: 30,
        transition: 0.25,
      };
      s.materials[0].hero = true;
      const t = samplePosition(s);
      assert.ok(t > 0 && t < 1);
      assert.notDeepEqual(placements(s, 0), placements(s, t));
    }
  }
});
