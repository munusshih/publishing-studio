// Run on a clean content checkout before deploying, or after a manual source edit.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { blobId, catalogPath, serialize } from '../server/catalog.js';
import { summary } from '../src/lib/catalog.js';
const root = process.argv[2];
if (!root) throw Error('Pass the private content repository directory.');
const path = join(root, catalogPath);
const previous = await readFile(path, 'utf8').catch((e) => {
  if (e.code !== 'ENOENT') throw e;
  return '[]';
});
const rows = JSON.parse(previous);
const projects = [];
let size = 0;
for (const id of (await readdir(join(root, 'publications'))).sort()) {
  if (!/^[a-f0-9-]{36}$/.test(id)) continue;
  const source = await readFile(join(root, 'publications', id, 'source.json'));
  const p = JSON.parse(source);
  if (p.id !== id) throw Error('Mismatched project ID.');
  const sha = blobId(source);
  size += source.length;
  const old = rows.find((r) => r.id === id && r.revision === sha);
  projects.push(summary(p, sha, old?.updatedBy, old?.updatedAt));
}
const data = serialize(projects);
if (previous !== data) await writeFile(path, data);
console.log(
  projects.length,
  'projects,',
  size,
  'bytes of source,',
  Buffer.byteLength(data),
  'bytes of catalog',
);
