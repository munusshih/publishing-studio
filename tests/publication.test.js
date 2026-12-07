import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePublication,
  addSlide,
  duplicateSlide,
  moveSlide,
  removeSlide,
  validate,
  slideText,
} from '../src/lib/publication.js';
import {
  applyAppearance,
  applyTheme,
  resolveAppearance,
} from '../src/lib/appearance.js';
import { example } from '../src/lib/example.js';
test('slide appearance changes leave content, project design and other slides intact', () => {
  const p = example(),
    before = structuredClone(p);
  applyAppearance(p, 1, 'slide', { background: '#ffeedd', font: 'sans' });
  assert.equal(resolveAppearance(p, p.slides[1]).background, '#ffeedd');
  assert.equal(resolveAppearance(p, p.slides[1]).font, 'sans');
  assert.deepEqual(p.slides[0], before.slides[0]);
  for (const key of ['headline', 'body', 'artwork', 'alt'])
    assert.deepEqual(p.slides[1][key], before.slides[1][key]);
  assert.equal(p.templateId, before.templateId);
});
test('whole-series theme clears conflicting color/font overrides and preserves artwork', () => {
  const p = example();
  const artwork = structuredClone(p.slides[0].artwork);
  applyAppearance(p, 0, 'slide', { background: '#ffffff', font: 'mono' });
  applyTheme(p, 0, 'series', 'ink');
  for (const s of p.slides) {
    const style = resolveAppearance(p, s);
    assert.equal(style.background, '#292e2a');
    assert.equal(style.font, 'sans');
  }
  assert.deepEqual(p.slides[0].artwork, artwork);
});
test('legacy publications migrate with their text and artwork preserved', () => {
  const p = example();
  p.schemaVersion = 1;
  for (const s of p.slides) {
    delete s.templateId;
    delete s.artwork;
    delete s.settings;
  }
  const next = normalizePublication(p);
  assert.equal(next.schemaVersion, 3);
  assert.equal(next.slides[0].artwork.length, 3);
  assert.equal(next.caption, p.caption);
  assert.equal(p.schemaVersion, 1);
  validate(next);
});
test('new slides are empty instead of repeating a publication headline', () => {
  const p = example();
  p.headline = 'Legacy shared headline';
  const i = addSlide(p, 0);
  assert.equal(slideText(p, p.slides[i]).headline, '');
  assert.equal(slideText(p, p.slides[i]).body, '');
});
test('carousel actions preserve content, assign new slide IDs and keep one slide', () => {
  const p = example();
  const first = p.slides[0].id;
  let i = duplicateSlide(p, 0);
  assert.notEqual(p.slides[i].id, first);
  assert.deepEqual(p.slides[i].artwork, p.slides[0].artwork);
  i = moveSlide(p, i, 1);
  assert.equal(i, 2);
  removeSlide(p, i);
  assert.equal(p.slides.length, 5);
  while (p.slides.length > 1) removeSlide(p, 0);
  removeSlide(p, 0);
  assert.equal(p.slides.length, 1);
  validate(p);
});
