import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHash, randomBytes } from 'node:crypto';
import { uploadBatch } from '../src/lib/shared.js';
import { partBytes, maxFileBytes } from '../src/lib/upload-limits.js';
import { createUploads } from '../server/upload.js';

function storage() {
  const files = new Map();
  const git = {
    blob: async (bytes) => {
      const sha = randomUUID();
      files.set(sha, bytes);
      return sha;
    },
    bytes: async (sha) => files.get(sha),
  };
  return { ...createUploads(git, randomBytes(32)), files };
}
const owner = { id: randomUUID() },
  id = randomUUID();

test('a large project stages media when its source would overflow a single save', async (t) => {
  const data = new Blob([new Uint8Array(2_600_000)]);
  const progress = [];
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    assert.equal(url, '/api/studio?action=stage');
    assert.ok(Buffer.byteLength(body) < 4_000_000);
    return Response.json({ receipt: 'verified' });
  });
  const assets = await uploadBatch(id, [{ blob: data, format: 'jpg' }], {
    source: { credits: '學'.repeat(200_000) },
    onProgress: (i, count) => progress.push([i, count]),
  });
  assert.deepEqual(progress, [[1, 1]]);
  assert.deepEqual(assets, [{ format: 'jpg', receipt: 'verified' }]);
});

test('Hosted saves split large media within request limits and reconstruct the original bytes', async (t) => {
  const { stage, upload, files } = storage();
  const sizes = [];
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    assert.equal(url, '/api/studio?action=stage');
    sizes.push(Buffer.byteLength(body));
    const f = JSON.parse(body);
    return Response.json(await stage(f, f.id, owner));
  });
  const data = randomBytes(maxFileBytes);
  data.write('ftyp', 4);
  const path =
    'assets/' + createHash('sha256').update(data).digest('hex') + '.mp4';
  const [asset, exported] = await uploadBatch(id, [
    { path, blob: new Blob([data]) },
    { format: 'jpg', blob: new Blob([new Uint8Array([255, 216, 255])]) },
  ]);
  assert.equal(sizes.length, 5);
  assert.ok(sizes.every((s) => s < 4_000_000));
  assert.deepEqual(files.get(await upload(asset, id, owner)), data);
  assert.equal(files.get(await upload(exported, id, owner)).length, 3);
  await assert.rejects(upload({ ...exported, format: 'mp4' }, id, owner));
  await assert.rejects(upload(asset, randomUUID(), owner));
  await assert.rejects(upload(asset, id, { id: randomUUID() }));
  await assert.rejects(
    uploadBatch(id, [{ path, blob: new Blob([data, 'x']) }]),
    /9 MB/,
  );
});
test('An unfinished upload cannot be saved, used for another file or continued by another member', async () => {
  const { stage, upload } = storage();
  const first = Buffer.alloc(partBytes);
  first.write('ftyp', 4);
  const path = 'assets/' + 'a'.repeat(64) + '.mp4';
  const { partial } = await stage(
    { path, base64: first.toString('base64'), more: true },
    id,
    owner,
  );
  await assert.rejects(upload({ path, receipt: partial }, id, owner));
  const end = { path, previous: partial, base64: 'YQ==' };
  await assert.rejects(stage(end, id, { id: randomUUID() }));
  await assert.rejects(
    stage({ ...end, path: path.replace('aaa', 'abc') }, id, owner),
  );
  await assert.rejects(stage(end, id, owner)); // The reassembled hash does not match.
});
