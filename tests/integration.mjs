// Explicit local integration check: signed fixture session, real private GitHub repo.
// Does not test the human Google popup. Never installs a test-login endpoint.
import { SignJWT } from 'jose';
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import {unzipSync} from 'fflate';
import { example } from '../src/lib/example.js';
if (process.env.RUN_SHARED_INTEGRATION !== '1')
  throw new Error('Set RUN_SHARED_INTEGRATION=1 for real repository writes.');
const env = Object.fromEntries(
  (await readFile('.env', 'utf8'))
    .split('\n')
    .filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
);
const token = await new SignJWT({
  name: 'Integration fixture',
  email: 'fixture@example.invalid',
})
  .setProtectedHeader({ alg: 'HS256' })
  .setSubject('integration-fixture')
  .setIssuer('studio')
  .setAudience(env.APP_ORIGIN)
  .setIssuedAt()
  .setExpirationTime('10m')
  .sign(new TextEncoder().encode(env.SESSION_SECRET));
async function request(action, body, expected = 200) {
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
await request(
  'save',
  { id: p.id, publication: p, revision: null, assets: [] },
  409,
);
const loaded = await request(`load&id=${p.id}`);
assert.deepEqual(loaded.value, p);
const fixtureFiles=unzipSync(await readFile('test-results/coassembly-feed-series.zip'));
const image=Buffer.from(fixtureFiles['feed-01.jpg']).toString('base64');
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
const history = await request(`history&id=${p.id}`);
assert.equal(history.length, 1);
assert.deepEqual(history[0], snapshot);
assert.notEqual(history[0].caption, p.caption);
assert.equal(history[0].files.length, 5);
const media = await fetch(
  `${env.APP_ORIGIN}/api/studio?action=file&id=${p.id}&path=${encodeURIComponent(record.files[0].path)}`,
  { headers: { Cookie: `studio_session=${token}` } },
);
assert.equal(media.status, 200);
assert.equal(Buffer.from(await media.arrayBuffer()).toString('base64'), image);
console.log(
  'Real private-repository save/load, stale-save rejection, exact export files, publication snapshot and unchanged history after source edit passed. Fixture ID:',
  p.id,
);
