import { SignJWT } from 'jose';
import { createPrivateKey } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
export class Conflict extends Error {
  constructor() {
    super(
      'A newer revision was saved. Your draft is safe. Reopen the shared version before saving again.',
    );
    this.status = 409;
  }
}
let cached;
async function token() {
  if (import.meta.env.DEV && import.meta.env.LOCAL_GITHUB_CLI === 'true')
    return (await run('gh', ['auth', 'token'])).stdout.trim();
  if (cached?.until > Date.now() + 60000) return cached.token;
  const key = createPrivateKey(
    import.meta.env.GITHUB_APP_PRIVATE_KEY.replace(/\\n/g, '\n'),
  );
  const jwt = await new SignJWT({})
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(import.meta.env.GITHUB_APP_ID)
    .setIssuedAt(Math.floor(Date.now() / 1000) - 30)
    .setExpirationTime('5m')
    .sign(key);
  const response = await fetch(
    `https://api.github.com/app/installations/${import.meta.env.GITHUB_INSTALLATION_ID}/access_tokens`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${jwt}`,
        Accept: 'application/vnd.github+json',
      },
      body: JSON.stringify({
        repositories: [import.meta.env.CONTENT_REPO],
        permissions: { contents: 'write' },
      }),
    },
  );
  if (!response.ok) throw new Error('GitHub App access failed.');
  const data = await response.json();
  cached = { token: data.token, until: Date.parse(data.expires_at) };
  return data.token;
}
async function api(path, method = 'GET', body, raw = false) {
  const response = await fetch(
    `https://api.github.com/repos/${import.meta.env.CONTENT_OWNER}/${import.meta.env.CONTENT_REPO}${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${await token()}`,
        Accept: raw
          ? 'application/vnd.github.raw'
          : 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    },
  );
  if (!response.ok) {
    if (raw && response.status === 404)
      throw Object.assign(new Error('File not found.'), { status: 404 });
    if (method === 'PATCH' && [409, 422].includes(response.status))
      throw new Conflict();
    throw new Error(`Repository request failed (${response.status}).`);
  }
  return raw ? response.blob() : response.json();
}
// Asset hashes and archived export paths are immutable. A read does not
// need to fetch the branch head, commit and recursive tree for each tile.
export function media(path) {
  const branch = encodeURIComponent(import.meta.env.CONTENT_BRANCH || 'main');
  return api(`/contents/${path}?ref=${branch}`, 'GET', undefined, true);
}
export async function head() {
  const ref = await api(
      `/git/ref/heads/${import.meta.env.CONTENT_BRANCH || 'main'}`,
    ),
    commit = await api(`/git/commits/${ref.object.sha}`),
    tree = await api(`/git/trees/${commit.tree.sha}?recursive=1`);
  if (tree.truncated) throw new Error('Repository listing truncated.');
  return { sha: ref.object.sha, tree: commit.tree.sha, entries: tree.tree };
}
export async function bytes(sha) {
  const data = await api(`/git/blobs/${sha}`);
  return Buffer.from(data.content.replace(/\s/g, ''), 'base64');
}
export async function read(state, path) {
  const entry = state.entries.find((e) => e.path === path);
  return entry
    ? {
        value: JSON.parse((await bytes(entry.sha)).toString()),
        revision: entry.sha,
      }
    : null;
}
export async function blob(data) {
  return (
    await api('/git/blobs', 'POST', {
      content: Buffer.from(data).toString('base64'),
      encoding: 'base64',
    })
  ).sha;
}
export function checkRevision(state, path, expected) {
  if (
    (state.entries.find((e) => e.path === path)?.sha || null) !==
    (expected || null)
  )
    throw new Conflict();
}
export async function commit(state, files, message) {
  const entries = [];
  for (const file of files)
    entries.push({
      path: file.path,
      mode: '100644',
      type: 'blob',
      sha:
        file.sha ||
        (await blob(Buffer.from(JSON.stringify(file.value, null, 2) + '\n'))),
    });
  const tree = await api('/git/trees', 'POST', {
    base_tree: state.tree,
    tree: entries,
  });
  const commit = await api('/git/commits', 'POST', {
    message,
    tree: tree.sha,
    parents: [state.sha],
  });
  await api(
    `/git/refs/heads/${import.meta.env.CONTENT_BRANCH || 'main'}`,
    'PATCH',
    { sha: commit.sha, force: false },
  );
  return entries;
}
