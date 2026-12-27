import test from 'node:test';
import assert from 'node:assert/strict';
import { socialProject, normalizePublication } from '../src/lib/publication.js';
import { reviewChanges } from '../src/lib/merge.js';
import { artworkDefaults } from '../src/lib/asset-library.js';

const doc = (count = 3) =>
  normalizePublication(socialProject('Workshop', count));
const branches = (p) => [structuredClone(p), structuredClone(p)];
const order = (p) => p.slides.map((s) => s.id);
const photo = (c) => ({
  id: c.repeat(64),
  path: 'assets/' + c.repeat(64) + '.jpg',
  type: 'image/jpeg',
  originalName: c + '.jpg',
});

test('independent settings and copy follow a moved slide and inputs stay intact', () => {
  const p = doc();
  const [a, b] = branches(p);
  a.slides[1].headline = 'Bring a book';
  a.slides[1].settings.background = '#234631';
  b.slides[1].settings.font = 'serif';
  b.slides.unshift(b.slides.splice(1, 1)[0]);
  a.updatedAt = 600;
  b.updatedAt = 500;
  const plan = reviewChanges(p, a, b);
  assert.deepEqual(plan.conflicts, []);
  const { publication: r, dirty } = plan.resolve();
  assert.ok(dirty);
  assert.deepEqual(order(r), order(b));
  assert.equal(r.slides[0].headline, 'Bring a book');
  assert.deepEqual(r.slides[0].settings, {
    background: '#234631',
    font: 'serif',
  });
  assert.equal(b.slides[0].headline, '');
  assert.equal(p.slides[1].settings.background, '#fbfbf8');
});

test('same change in either order is already shared, irrespective of dates', () => {
  const p = doc(),
    [a, b] = branches(p);
  a.title = b.title = 'Together';
  a.updatedAt = 30;
  b.updatedAt = 25;
  b.settings = Object.fromEntries(Object.entries(b.settings).reverse());
  const plan = reviewChanges(p, a, b);
  assert.equal(plan.conflicts.length, 0);
  assert.equal(plan.resolve().dirty, false);
});

test('two competing text changes need choices and one choice cannot hide another', () => {
  const p = doc(),
    [a, b] = branches(p);
  a.title = 'Evening';
  b.title = 'Afternoon';
  a.slides[0].headline = '我的文案';
  b.slides[0].headline = 'Both versions';
  const plan = reviewChanges(p, a, b);
  assert.deepEqual(
    plan.conflicts.map((c) => c.name),
    ['Project / Title', 'Slide 1 / Headline'],
  );
  assert.equal(plan.conflicts[1].mine, '我的文案');
  assert.throws(() => plan.resolve(['mine']), /Choose/);
  const r = plan.resolve(['team', 'mine']).publication;
  assert.equal(r.title, b.title);
  assert.equal(r.slides[0].headline, a.slides[0].headline);
  assert.equal(plan.resolve(['team', 'team']).dirty, false);
});

test('deleting an unchanged slide succeeds, deleting an edited slide needs consent', () => {
  const p = doc(),
    [a, b] = branches(p);
  a.slides.splice(0, 2);
  b.slides[1].headline = 'Keep me';
  const plan = reviewChanges(p, a, b);
  assert.equal(plan.conflicts.length, 1);
  assert.equal(plan.conflicts[0].mine, 'Removed');
  assert.deepEqual(order(plan.resolve(['mine']).publication), order(a));
  assert.deepEqual(
    order(plan.resolve(['team']).publication),
    order(p).slice(1),
  );
});

test('same gap insertions keep both runs, Shared first', () => {
  const p = doc(),
    [a, b] = branches(p),
    x = doc(2),
    y = doc(2);
  a.slides.splice(1, 0, ...x.slides);
  b.slides.splice(1, 0, ...y.slides);
  const r = reviewChanges(p, a, b).resolve().publication;
  assert.deepEqual(order(r), [
    order(p)[0],
    ...order(y),
    ...order(x),
    ...order(p).slice(1),
  ]);
});

test('choosing a conflicting order preserves new slides and edits from both sides', () => {
  const p = doc(),
    [a, b] = branches(p);
  a.slides.reverse();
  b.slides.push(b.slides.shift());
  a.slides.push(doc(1).slides[0]);
  b.slides.unshift(doc(1).slides[0]);
  a.slides[0].headline = 'Local';
  b.slides.find((s) => s.id === a.slides[0].id).body = 'Remote';
  const plan = reviewChanges(p, a, b);
  assert.equal(plan.conflicts[0].name, 'Slide order');
  for (const choice of ['mine', 'team']) {
    const r = plan.resolve([choice]).publication;
    const expected = choice === 'mine' ? a : b;
    assert.deepEqual(new Set(order(r)), new Set([...order(a), ...order(b)]));
    assert.deepEqual(
      order(r).filter((id) => order(expected).includes(id)),
      order(expected),
    );
    assert.equal(r.slides.find((s) => s.headline === 'Local').body, 'Remote');
  }
});

test('matching artwork uses its own stable ID and independent properties', () => {
  const p = doc();
  p.slides[0].artwork = ['coa-mor', 'coa-munus'].map(artworkDefaults);
  const [a, b] = branches(p);
  a.slides[0].artwork[0].scale = 1.5;
  b.slides[0].artwork[0].rotation = 20;
  b.slides[0].artwork.reverse();
  const item = reviewChanges(p, a, b).resolve().publication.slides[0]
    .artwork[1];
  assert.equal(item.scale, 1.5);
  assert.equal(item.rotation, 20);
});

test('new uploads on two slides survive, duplicate media references share one hash', () => {
  const p = doc(),
    [a, b] = branches(p);
  a.assets.push(photo('a'), photo('c'));
  b.assets.push(photo('b'), photo('c'));
  a.slides[0].materials = [{ assetId: photo('a').id }];
  b.slides[1].materials = [{ assetId: photo('b').id }];
  const r = reviewChanges(p, a, b).resolve().publication;
  assert.equal(r.assets.length, 3);
  assert.equal(r.slides[0].materials[0].assetId, photo('a').id);
  assert.equal(r.slides[1].materials[0].assetId, photo('b').id);
});

test('do not mix a reordered media list with a crop for another photo', () => {
  const p = doc();
  p.assets = [photo('a'), photo('b')];
  p.slides[1].materials = p.assets.map((a) => ({ assetId: a.id }));
  const [a, b] = branches(p);
  a.slides[1].materials[0].zoom = 1.5;
  b.slides[1].materials[0].label = 'Book fair';
  assert.equal(
    reviewChanges(p, a, b).resolve().publication.slides[1].materials[0].zoom,
    1.5,
  );
  b.slides[1].materials.reverse();
  const plan = reviewChanges(p, a, b);
  assert.equal(plan.conflicts.length, 1);
  assert.match(plan.conflicts[0].team, /b.jpg/);
  assert.deepEqual(
    plan.resolve(['team']).publication.slides[1].materials,
    b.slides[1].materials,
  );
});

test('card styles cannot silently move onto the wrong word', () => {
  const p = doc();
  p.slides[1].textCards = ['One', 'Two'];
  const [a, b] = branches(p);
  a.slides[1].textCards.reverse();
  b.slides[1].lettering = { card0: { ink: '#ff2211' } };
  const plan = reviewChanges(p, a, b);
  assert.equal(plan.conflicts.length, 1);
  assert.equal(
    plan.resolve(['team']).publication.slides[1].lettering.card0.ink,
    '#ff2211',
  );
  assert.equal(
    plan.resolve(['mine']).publication.slides[1].lettering?.card0,
    undefined,
  );
});

test('reject unrelated revisions and invalid merged slide counts without trimming data', () => {
  const p = doc(2),
    [a, b] = branches(p);
  assert.throws(() => reviewChanges(p, doc(), b), /format/);
  a.slides.pop();
  b.slides.shift();
  assert.throws(() => reviewChanges(p, a, b).resolve(), /slides/);
  a.slides.push(...doc(99).slides);
  b.slides.push(...doc(99).slides);
  assert.throws(() => reviewChanges(p, a, b).resolve(), /slides/);
});

test('a later shared change compares against the reviewed revision', () => {
  const p = doc(),
    [a, b] = branches(p);
  a.slides[0].body = 'Unsent';
  b.title = 'Workshop tonight';
  const first = reviewChanges(p, a, b).resolve().publication;
  const c = structuredClone(b);
  c.title = 'Workshop tomorrow';
  const next = reviewChanges(b, first, c).resolve().publication;
  assert.equal(next.title, c.title);
  assert.equal(next.slides[0].body, 'Unsent');
});

test('both editors can append different images to a sequence', () => {
  const p = doc(),
    [a, b] = branches(p);
  a.assets.push(photo('a'));
  b.assets.push(photo('b'));
  for (const doc of [a, b])
    doc.slides[1].materials.push({ assetId: doc.assets[0].id });
  const plan = reviewChanges(p, a, b);
  assert.deepEqual(plan.conflicts, []);
  assert.deepEqual(
    plan.resolve().publication.slides[1].materials.map((m) => m.assetId),
    [photo('b').id, photo('a').id],
  );
});

test('a single frame with two new photos needs a choice and excludes declined uploads', () => {
  const p = doc();
  p.slides[0].layout = 'center';
  const [a, b] = branches(p);
  a.assets.push(photo('a'));
  b.assets.push(photo('b'));
  for (const doc of [a, b])
    doc.slides[0].materials.push({ assetId: doc.assets[0].id });
  const plan = reviewChanges(p, a, b);
  assert.equal(plan.conflicts.length, 1);
  assert.equal(plan.resolve(['team']).dirty, false);
  assert.deepEqual(plan.resolve(['team']).publication.assets, b.assets);
  assert.equal(plan.resolve(['mine']).publication.assets.length, 2);
});
