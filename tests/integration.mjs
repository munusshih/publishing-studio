// Explicit local integration check: signed fixture session, real private GitHub repo.
// Does not test the human Google popup. Never installs a test-login endpoint.
import { SignJWT } from 'jose';
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { example } from '../src/lib/example.js';
if (process.env.RUN_SHARED_INTEGRATION !== '1')
  throw new Error('Set RUN_SHARED_INTEGRATION=1 for real repository writes.');
const env = Object.fromEntries(
  (await readFile('.env', 'utf8'))
    .split('\n')
    .filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
);
if (
  !env.CONTENT_BRANCH ||
  ['main', 'master'].includes(env.CONTENT_BRANCH) ||
  new URL(env.APP_ORIGIN).hostname !== 'localhost'
)
  throw Error(
    'Use the isolated localhost server and a disposable content branch for these writes.',
  );
const makeSession = async (id) =>
  new SignJWT({
    name: 'Integration fixture',
    email: 'fixture@example.invalid',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(id)
    .setIssuer('studio')
    .setAudience(env.APP_ORIGIN)
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(new TextEncoder().encode(env.SESSION_SECRET));
const first = await makeSession('integration-fixture');
const second = await makeSession('integration-reader');
async function request(action, body, expected = 200, token = first) {
  const response = await fetch(
    `${env.APP_ORIGIN}/api/studio?action=${action}`,
    {
      method: body ? 'POST' : 'GET',
      headers: {
        Cookie: `studio_session=${token}`,
        Origin: env.APP_ORIGIN,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  const data = await response.json();
  assert.equal(response.status, expected, JSON.stringify(data));
  return data;
}
const unauthorized = await fetch(`${env.APP_ORIGIN}/api/studio?action=list`);
assert.equal(unauthorized.status, 401);
const p = example();
p.id = crypto.randomUUID();
p.title = 'TEST / Snapshot integration fixture';
await writeFile(
  'test-results/integration-fixture.json',
  JSON.stringify({ id: p.id }),
);
const saved = await request('save', {
  id: p.id,
  publication: p,
  revision: null,
  assets: [],
});
assert.ok(saved.revision);
const catalog = await request('catalog', undefined, 200, second);
const row = catalog.find((r) => r.id === p.id);
assert.equal(row.revision, saved.revision);
assert.equal(row.updatedBy, 'Integration fixture');
assert.equal(row.slideCount, p.slides.length);
assert.equal(row.slides, undefined);
assert.equal(row.assets, undefined);
await request(
  'save',
  {
    id: p.id,
    publication: { ...p, caption: 'Stale change' },
    revision: null,
    assets: [],
  },
  409,
);
const loaded = await request(`load&id=${p.id}`, undefined, 200, second);
assert.equal(loaded.revision, saved.revision);
assert.deepEqual(loaded.value, p);
const fixtureFiles = unzipSync(
  await readFile('test-results/coassembly-feed-series.zip'),
);
const image = Buffer.from(fixtureFiles['feed-01.jpg']).toString('base64');
const record = await request('export', {
  id: p.id,
  revision: saved.revision,
  files: p.slides.map(() => ({ base64: image })),
});
const snapshot = await request('publish', {
  id: p.id,
  exportId: record.id,
  platformId: 'integration-fixture-only',
});
p.caption = 'Edited after publication';
const changed = await request('save', {
  id: p.id,
  publication: p,
  revision: saved.revision,
  assets: [],
});
assert.notEqual(changed.revision, saved.revision);
await request(
  'save',
  {
    id: p.id,
    publication: { ...p, caption: 'Stale member' },
    revision: saved.revision,
  },
  409,
  second,
);
const latest = await request('load&id=' + p.id, undefined, 200, second);
assert.equal(latest.revision, changed.revision);
assert.equal(latest.value.caption, p.caption);
const history = await request(`history&id=${p.id}`);
assert.equal(history.length, 1);
assert.deepEqual(history[0], snapshot);
assert.notEqual(history[0].caption, p.caption);
assert.equal(history[0].files.length, 5);
const media = await fetch(
  `${env.APP_ORIGIN}/api/studio?action=file&id=${p.id}&path=${encodeURIComponent(record.files[0].path)}`,
  { headers: { Cookie: `studio_session=${first}` } },
);
assert.equal(media.status, 200);
assert.equal(Buffer.from(await media.arrayBuffer()).toString('base64'), image);
console.log(
  'Real private-repository save/load, stale-save rejection, exact export files, publication snapshot and unchanged history after source edit passed. Fixture ID:',
  p.id,
);

// Reuse the same verified file in a different project without sending it again.
const bytes = Buffer.from(image, 'base64');
const hash = Buffer.from(await crypto.subtle.digest('SHA-256', bytes)).toString(
  'hex',
);
const asset = { id: hash, path: 'assets/' + hash + '.jpg', type: 'image/jpeg' };
p.assets.push(asset);
const withAsset = await request('save', {
  id: p.id,
  publication: p,
  revision: changed.revision,
  assets: [{ path: asset.path, base64: image }],
});
assert.ok(withAsset.revision);
const copy = { ...p, id: crypto.randomUUID() };
assert.deepEqual(
  (await request('missing', { id: copy.id, paths: [asset.path] }, 200, second))
    .paths,
  [],
);
await request(
  'save',
  { id: copy.id, publication: copy, assets: [] },
  200,
  second,
);
const response = await fetch(
  env.APP_ORIGIN +
    '/api/studio?action=file&id=' +
    copy.id +
    '&path=' +
    asset.path,
  { headers: { Cookie: 'studio_session=' + first, Range: 'bytes=0-31' } },
);
assert.equal(response.status, 206);
assert.deepEqual(
  Buffer.from(await response.arrayBuffer()),
  bytes.subarray(0, 32),
);
console.log(
  'Two members, compact catalog, exact revision checks and cross-project file reuse passed.',
);
