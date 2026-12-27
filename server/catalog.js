import { createHash } from 'node:crypto';
import { summary } from '../src/lib/catalog.js';

// GitHub identifies the revision by the exact stored bytes, including newlines.
export function blobId(bytes) {
  return createHash('sha1')
    .update('blob ' + Buffer.byteLength(bytes) + '\0')
    .update(bytes)
    .digest('hex');
}

export const catalogPath = 'catalog.json';
export const serialize = (value) => JSON.stringify(value) + '\n';

// Repository snapshots are immutable. Reuse the hash lookup for the
// preflight and the save, releasing it when the snapshot is discarded.
const assetIndexes = new WeakMap();
export function sharedAssets(state) {
  if (assetIndexes.has(state)) return assetIndexes.get(state);
  const index = new Map();
  for (const e of state.entries) {
    const path = e.path.match(
      /^publications\/[a-f0-9-]{36}\/(assets\/[a-f0-9]{64}\.(?:jpg|png|mp4|svg))$/,
    );
    if (path && e.type === 'blob') index.set(path[1], e.sha);
  }
  assetIndexes.set(state, index);
  return index;
}

// Compare against the pinned tree on write. Missing or externally changed
// rows are rebuilt from that commit, including when bootstrapping an old repo.
export async function reconcile(state, read) {
  const rows = (await read(state, catalogPath))?.value || [];
  const known = new Map(rows.map((p) => [p.id, p]));
  const result = [];
  for (const { path, sha } of state.entries) {
    const match = path.match(/^publications\/([a-f0-9-]{36})\/source\.json$/);
    if (!match) continue;
    const row = known.get(match[1]);
    result.push(
      row?.revision === sha
        ? row
        : summary((await read(state, path)).value, sha),
    );
  }
  return result;
}

export async function saveProject(git, state, body, user, upload) {
  const { publication, id, revision } = body;
  const base = 'publications/' + id + '/';
  const path = base + 'source.json';
  const content = serialize(publication);
  const sha = blobId(content);
  const row = summary(publication, sha, user.name, Date.now());
  const paths = new Set(
    publication.assets.filter((a) => a.source !== 'library').map((a) => a.path),
  );
  const uploaded = new Map();
  const invalid = (message) => {
    throw Object.assign(new Error(message), { status: 400 });
  };
  for (const file of body.assets || []) {
    if (!paths.has(file.path) || uploaded.has(file.path))
      invalid('Invalid asset path.');
    uploaded.set(file.path, file);
  }
  const prepared = new Map();
  for (let attempt = 0; ; attempt++) {
    const exists = new Set(state.entries.map((e) => e.path));
    // A retry after a lost response can be acknowledged without another commit.
    if (state.entries.some((e) => e.path === path && e.sha === sha)) {
      const items = await reconcile(state, git.read);
      return items.find((item) => item.id === id);
    }
    git.checkRevision(state, path, revision);

    const files = [];
    for (const name of paths) {
      if (exists.has(base + name)) continue;
      let hash = sharedAssets(state).get(name) || prepared.get(name);
      if (!hash) {
        if (!uploaded.has(name))
          invalid(
            'Missing asset upload. Reconnect the original file and try again.',
          );
        hash = await upload(uploaded.get(name), id, user);
        prepared.set(name, hash);
      }
      files.push({ path: base + name, sha: hash });
    }
    const rows = (await reconcile(state, git.read)).filter((p) => p.id !== id);
    rows.push(row);
    files.push(
      { path, content },
      { path: catalogPath, content: serialize(rows) },
    );
    try {
      await git.commit(state, files, 'Save ' + publication.title);
      return row;
    } catch (error) {
      // Another project can move the branch between the read and the PATCH.
      // Rebuild both the index and tree, never rebase edits to this project.
      if (error.status !== 409 || attempt) throw error;
      state = await git.head();
    }
  }
}
