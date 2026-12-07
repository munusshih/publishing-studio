import { templates } from '../src/templates/index.js';
import * as git from './git.js';
import { member, signIn, cookie, firebaseConfig } from './auth.js';
import { validate } from '../src/lib/publication.js';
import { createHash } from 'node:crypto';
const idPattern = /^[a-f0-9-]{36}$/;
async function bodyJson(request) {
  const text = await request.text();
  if (text.length > 4_000_000)
    fail('Request exceeds 4 MB. Use smaller optimized media.', 413);
  try {
    return JSON.parse(text);
  } catch {
    fail('Invalid JSON.');
  }
}
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
function fail(message, status = 400) {
  const e = new Error(message);
  e.status = status;
  throw e;
}
export async function handle(request) {
  try {
    const url = new URL(request.url),
      action = url.searchParams.get('action') || 'session',
      user = await member(request);
    if (action === 'session' && request.method === 'GET')
      return json({ user, config: firebaseConfig() });
    if (
      request.method === 'POST' &&
      request.headers.get('origin') !== import.meta.env.APP_ORIGIN
    )
      fail('Invalid origin.', 403);
    if (action === 'login' && request.method === 'POST') {
      const body = await bodyJson(request);
      const result = await signIn(body.token);
      if (!result)
        fail('Sign in with an active Protocol member Google account.', 403);
      return json({ user: result.user }, 200, { 'Set-Cookie': result.cookie });
    }
    if (action === 'logout' && request.method === 'POST')
      return json({ ok: true }, 200, { 'Set-Cookie': cookie() });
    if (!user)
      fail(
        'Sign in to access the shared workspace. Your local draft is safe.',
        401,
      );
    const state = await git.head();
    if (action === 'list') {
      const paths = state.entries.filter((e) =>
        /^publications\/[^/]+\/source.json$/.test(e.path),
      );
      return json(
        await Promise.all(
          paths.map(async (e) => {
            const data = await git.read(state, e.path);
            return { ...data.value, revision: data.revision };
          }),
        ),
      );
    }
    const body =
      request.method === 'POST'
        ? await bodyJson(request)
        : Object.fromEntries(url.searchParams);
    if (!idPattern.test(body.id)) fail('Invalid publication ID.');
    const base = `publications/${body.id}`;
    if (action === 'load') {
      const data = await git.read(state, `${base}/source.json`);
      if (!data) fail('Publication not found.', 404);
      return json(data);
    }
    if (action === 'history') {
      return json(
        await Promise.all(
          state.entries
            .filter(
              (e) =>
                e.path.startsWith(`${base}/snapshots/`) &&
                e.path.endsWith('.json'),
            )
            .map(async (e) => (await git.read(state, e.path)).value),
        ),
      );
    }
    if (action === 'file') {
      if (
        !/^(assets\/[a-f0-9]{64}\.(jpg|svg)|exports\/[a-f0-9-]{36}\/feed-\d{2}\.jpg)$/.test(
          body.path,
        )
      )
        fail('Invalid media path.');
      const entry = state.entries.find(
        (e) => e.path === `${base}/${body.path}`,
      );
      if (!entry) fail('File not found.', 404);
      return new Response(await git.bytes(entry.sha), {
        headers: {
          'Content-Type': body.path.endsWith('.svg')
            ? 'image/svg+xml'
            : 'image/jpeg',
          'Content-Security-Policy': "default-src 'none'; sandbox",
          'Cache-Control': 'private, max-age=86400',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
    if (request.method !== 'POST') fail('Method not allowed.', 405);
    if (action === 'save') {
      try {
        validate(body.publication);
      } catch (e) {
        fail(e.message);
      }
      if (body.publication.id !== body.id) fail('Mismatched ID.');
      git.checkRevision(state, `${base}/source.json`, body.revision);
      const files = [];
      for (const file of body.assets || []) {
        if (!/^assets\/[a-f0-9]{64}\.(jpg|svg)$/.test(file.path))
          fail('Invalid asset path.');
        const data = Buffer.from(file.base64, 'base64');
        if (data.length > 2_500_000) fail('Image exceeds 2.5 MB.');
        if (
          createHash('sha256').update(data).digest('hex') !==
          file.path.slice(7, -4)
        )
          fail('Asset hash mismatch.');
        files.push({ path: `${base}/${file.path}`, sha: await git.blob(data) });
      }
      for (const asset of body.publication.assets)
        if (
          asset.source !== 'library' &&
          !state.entries.some((e) => e.path === `${base}/${asset.path}`) &&
          !files.some((e) => e.path === `${base}/${asset.path}`)
        )
          fail('Missing asset upload.');
      const result = await git.commit(
        state,
        [...files, { path: `${base}/source.json`, value: body.publication }],
        `Save ${body.publication.title}`,
      );
      return json({ revision: result.at(-1).sha });
    }
    if (action === 'export') {
      git.checkRevision(state, `${base}/source.json`, body.revision);
      const source = (await git.read(state, `${base}/source.json`)).value;
      const exportId = crypto.randomUUID();
      if (
        !Array.isArray(body.files) ||
        body.files.length !== source.slides.length
      )
        fail('Export every slide.');
      const files = [];
      for (const [i, file] of body.files.entries()) {
        const data = Buffer.from(file.base64, 'base64');
        if (data.length > 2_500_000 || data[0] !== 255 || data[1] !== 216)
          fail('Invalid JPEG.');
        files.push({
          path: `${base}/exports/${exportId}/feed-${String(i + 1).padStart(2, '0')}.jpg`,
          sha: await git.blob(data),
        });
      }
      const record = {
        id: exportId,
        publicationId: body.id,
        title: source.title,
        sourceRevision: body.revision,
        source,
        caption: source.caption,
        templates: source.slides.map((s) => ({
          slideId: s.id,
          id: source.templateId,
          version:
            templates.find((t) => t.id === source.templateId)?.version || '1',
        })),
        exportedAt: new Date().toISOString(),
        exportedBy: user,
        files: files.map((f, i) => ({
          path: f.path.slice(base.length + 1),
          sha: f.sha,
          slideId: source.slides[i].id,
          alt: source.slides[i].alt || source.alt,
        })),
      };
      await git.commit(
        state,
        [
          ...files,
          { path: `${base}/exports/${exportId}/manifest.json`, value: record },
        ],
        `Preserve export ${source.title}`,
      );
      return json(record);
    }
    if (action === 'publish') {
      if (!idPattern.test(body.exportId)) fail('Invalid export.');
      const record = await git.read(
        state,
        `${base}/exports/${body.exportId}/manifest.json`,
      );
      if (!record) fail('Export not found.', 404);
      const snapshot = {
        ...record.value,
        id: crypto.randomUUID(),
        exportId: body.exportId,
        publishedAt: new Date().toISOString(),
        publishedBy: user,
        platformId: String(body.platformId || '').slice(0, 500),
      };
      await git.commit(
        state,
        [{ path: `${base}/snapshots/${snapshot.id}.json`, value: snapshot }],
        `Record manual publication ${snapshot.title}`,
      );
      return json(snapshot);
    }
    fail('Unknown action.', 404);
  } catch (error) {
    console.error('Studio API:', error.message);
    return json(
      {
        error: error.status
          ? error.message
          : 'The service could not complete the request. Check server configuration.',
      },
      error.status || 503,
    );
  }
}
