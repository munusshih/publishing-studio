import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blobId,
  reconcile,
  saveProject,
  serialize,
  sharedAssets,
} from '../server/catalog.js';
import { summary } from '../src/lib/catalog.js';
import { socialProject } from '../src/lib/publication.js';
import { Conflict, checkRevision, updatedIndex } from '../server/git.js';

const pathFor = (p) => 'publications/' + p.id + '/source.json';
const user = { name: 'Alice', email: 'not-in-catalog@example.invalid' };
const path = 'assets/' + 'a'.repeat(64) + '.jpg';
const src = (p, sha) => ({ path: pathFor(p), sha });
const entry = {
  type: 'blob',
  path: 'publications/' + crypto.randomUUID() + '/' + path,
  sha: 'existing',
};

test('Project picker metadata is independent of the slide count and file count', () => {
  const p = socialProject('Shared 集合', 91);
  p.assets = Array.from({ length: 440 }, (_, i) => ({
    id: String(i),
    path,
    type: 'image/jpeg',
    originalName: 'private',
  }));
  p.slides[0].materials = [{ assetId: '21' }];
  p.slides[0].headline = 'Private copy';
  const row = summary(p, 'version', user.name);
  assert.equal(row.cover.id, '21');
  assert.equal(summary(p, 'version', user.email).updatedBy, undefined);
  assert.equal(row.slideCount, 91);
  assert.doesNotMatch(serialize(row), /private|@|materials|slides/i);
  assert.ok(Buffer.byteLength(serialize(row)) < 500);
  assert.equal(blobId('hello\n'), 'ce013625030ba8dba906f756967f9e9ca394464a');
  assert.equal(blobId(serialize(p)), blobId(Buffer.from(serialize(p))));
});

test('Rebuilding a catalog reads only changed documents and excludes fixtures', async () => {
  const a = socialProject('A'),
    b = socialProject('B');
  const state = {
    entries: [
      src(a, 'same'),
      src(b, 'new'),
      { path: 'development-fixtures/' + pathFor(a) },
    ],
  };
  const read = async (_, path) => {
    if (path === 'catalog.json')
      return { value: [summary(a, 'same'), summary(b, 'old')] };
    assert.equal(path, pathFor(b));
    return { value: b };
  };
  const rows = await reconcile(state, read);
  assert.deepEqual(
    rows.map((r) => r.revision),
    ['same', 'new'],
  );
  assert.equal(
    sharedAssets({
      entries: [{ ...entry, path: 'development-fixtures/' + entry.path }],
    }).size,
    0,
  );
});

test('Concurrent saves to different projects keep both rows and reuse verified assets', async () => {
  const a = socialProject('A'),
    b = socialProject('B');
  a.assets = [{ path }];
  const state = { entries: [entry] };
  const changed = { entries: [entry, src(b, 'from-b')] };
  let attempts = 0;
  const git = {
    checkRevision,
    head: async () => changed,
    read: async (state, key) => (key === 'catalog.json' ? null : { value: b }),
    async commit(_, files) {
      if (++attempts === 1) throw new Conflict();
      const [media, source, catalog] = files;
      assert.equal(media.sha, 'existing');
      assert.equal(source.path, pathFor(a));
      const rows = JSON.parse(catalog.content);
      assert.equal(rows[0].revision, 'from-b');
      assert.equal(rows[1].revision, blobId(source.content));
      assert.equal(rows[1].updatedBy, 'Alice');
      assert.doesNotMatch(catalog.content, /@/);
    },
  };
  await saveProject(git, state, { publication: a, id: a.id }, user, () =>
    assert.fail('existing file was uploaded'),
  );
  assert.equal(attempts, 2);
});

test('An intervening edit to the same project is never overwritten on retry', async () => {
  const a = socialProject('A');
  let attempts = 0;
  const git = {
    checkRevision,
    head: async () => ({ entries: [src(a, 'new')] }),
    read: async () => null,
    async commit() {
      attempts++;
      throw new Conflict();
    },
  };
  await assert.rejects(
    saveProject(git, { entries: [] }, { publication: a, id: a.id }, user),
    { status: 409 },
  );
  assert.equal(attempts, 1);
});

test('an acknowledged commit keeps the parent intact and indexes only paths and blob IDs', () => {
  const publication = socialProject('發佈');
  const key = pathFor(publication);
  const parent = {
    entries: [entry, { path: key, sha: 'before', type: 'blob' }],
  };
  const content = serialize(publication);
  const mediaPath = 'assets/' + 'b'.repeat(64) + '.mp4';
  const next = {
    entries: updatedIndex(parent, [
      { path: key, content },
      {
        path: 'publications/' + publication.id + '/' + mediaPath,
        sha: 'new-media',
      },
    ]),
  };
  assert.equal(sharedAssets(parent).has(mediaPath), false);
  assert.equal(sharedAssets(next).get(mediaPath), 'new-media');
  assert.equal(sharedAssets(next).get(path), 'existing');
  assert.equal(next.entries.length, 3);
  assert.ok(next.entries.every((e) => !('content' in e)));
  checkRevision(parent, key, 'before');
  checkRevision(next, key, blobId(content));
  assert.throws(() => checkRevision(next, key, 'before'), { status: 409 });
});
