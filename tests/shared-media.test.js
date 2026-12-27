import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'fflate';
import { allowedMedia, mediaResponse } from '../server/media.js';
import { readCarousel } from '../src/lib/import.js';
import { digest } from '../src/lib/media.js';
import { socialProject } from '../src/lib/publication.js';

test('shared files are restricted to known assets and numbered export paths', () => {
  const prefix = 'exports/' + crypto.randomUUID() + '/feed-';
  assert.ok(allowedMedia('assets/' + 'a'.repeat(64) + '.jpg'));
  assert.ok(allowedMedia(prefix + '91.mp4'));
  assert.ok(allowedMedia(prefix + '100.png'));
  for (const path of [
    '../source.json',
    'assets/../source.json',
    prefix + '101.png',
    prefix + '01.mp4?ref=other',
    'source.json',
    null,
  ])
    assert.equal(allowedMedia(path), false);
});

test('private media supports byte requests and seeking near the end of a clip', async () => {
  const source = new Blob(['0123456789']);
  const read = (range) => mediaResponse(source, 'clip.mp4', range);
  const full = read();
  assert.equal(full.status, 200);
  assert.match(full.headers.get('cache-control'), /private/);
  assert.equal(full.headers.get('content-type'), 'video/mp4');
  assert.equal(await full.text(), '0123456789');
  for (const [query, value] of [
    ['0-1', '01'],
    ['6-', '6789'],
    ['-3', '789'],
    ['7-100', '789'],
  ]) {
    const part = read('bytes=' + query);
    assert.equal(part.status, 206);
    assert.equal(Number(part.headers.get('content-length')), value.length);
    assert.equal(
      part.headers.get('content-range'),
      'bytes ' + value[0] + '-' + value.at(-1) + '/10',
    );
    assert.equal(await part.text(), value);
  }
  for (const query of ['10-', '7-2', '-0'])
    assert.equal(read('bytes=' + query).status, 416);
});

test('importing large editable projects keeps the slide order and verifies every payload', async () => {
  const doc = socialProject('Studies', 91);
  const bytes = new Uint8Array(300000).fill(11);
  const id = await digest(new Blob([bytes]));
  const path = 'assets/' + id + '.jpg';
  doc.assets.push({ id, path, type: 'image/jpeg' });
  doc.slides[90].materials.push({ assetId: id, fit: 'cover' });
  const source = strToU8(JSON.stringify(doc));
  const archive = (level) =>
    new Blob([zipSync({ 'source.json': source, [path]: bytes }, { level })]);
  for (const level of [0, 6]) {
    const { publication, entries } = await readCarousel(archive(level));
    assert.notEqual(publication.id, doc.id);
    assert.deepEqual(
      publication.slides.map((s) => s.id),
      doc.slides.map((s) => s.id),
    );
    assert.deepEqual(
      publication.slides[90].materials,
      doc.slides[90].materials,
    );
    assert.equal(entries[0].blob.type, 'image/jpeg');
    assert.equal(entries[0].blob.size, bytes.length);
  }
  bytes[0] = 5;
  await assert.rejects(readCarousel(archive(0)), /damaged/);
  await assert.rejects(
    readCarousel(new Blob([zipSync({ 'source.json': source })])),
    /missing media/,
  );
});
