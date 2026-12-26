import { filePrefix } from '../src/lib/size.js';
import { templates } from '../src/templates/index.js';
import * as git from './git.js';
import { member, signIn, cookie, firebaseConfig } from './auth.js';
import { validate } from '../src/lib/publication.js';
import { createUploads } from './upload.js';
const { stage, upload } = createUploads(
  git,
  new TextEncoder().encode(import.meta.env.SESSION_SECRET || ''),
);
const idPattern = /^[a-f0-9-]{36}$/;
async function bodyJson(request) {
  const text = await request.text();
  if (text.length > (import.meta.env.DEV ? 12_000_000 : 4_000_000))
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
    if (action === 'capture' && request.method === 'POST') {
      if (
        !import.meta.env.DEV ||
        !['localhost', '127.0.0.1'].includes(url.hostname)
      )
        fail(
          'Use the local Studio to record websites. Saved clips play anywhere.',
          400,
        );
      const options = await bodyJson(request);
      try {
        const { capture } = await import('./capture.js');
        const bytes = await capture(options, request.signal);
        if (options.inspect === true) return json(bytes);
        return new Response(bytes, {
          headers: { 'Content-Type': 'video/mp4', 'Cache-Control': 'no-store' },
        });
      } catch (e) {
        fail(e.message.split('\n')[0]);
      }
    }
    if (action === 'stage' && request.method === 'POST') {
      const file = await bodyJson(request);
      if (!idPattern.test(file.id)) fail('Invalid publication ID.');
      return json(await stage(file, file.id, user));
    }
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
        !/^(assets\/[a-f0-9]{64}\.(jpg|png|svg|mp4)|exports\/[a-f0-9-]{36}\/(?:feed|story|square|wide|portrait|landscape|print|photo|\d{3,4}x\d{3,4})-\d{2}\.(jpg|mp4|png))$/.test(
          body.path,
        )
      )
        fail('Invalid media path.');
      const entry = state.entries.find(
        (e) => e.path === `${base}/${body.path}`,
      );
      if (!entry) fail('File not found.', 404);
      const data = await git.bytes(entry.sha);
      // Keep large, authenticated media responses streamed by the serverless adapter.
      return new Response(new Blob([data]).stream(), {
        headers: {
          'Content-Type': {
            jpg: 'image/jpeg',
            png: 'image/png',
            mp4: 'video/mp4',
            svg: 'image/svg+xml',
          }[body.path.slice(-3)],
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
        if (
          !file.path ||
          !body.publication.assets.some(
            (a) => a.path === file.path && a.source !== 'library',
          )
        )
          fail('Invalid asset path.');
        if (!state.entries.some((e) => e.path === base + '/' + file.path))
          files.push({
            path: base + '/' + file.path,
            sha: await upload(file, body.id, user),
          });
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
        const format = file.format || 'jpg';
        if (file.path !== undefined || !['jpg', 'png', 'mp4'].includes(format))
          fail('Invalid export type.');
        files.push({
          path:
            base +
            '/exports/' +
            exportId +
            '/' +
            filePrefix(source) +
            String(i + 1).padStart(2, '0') +
            '.' +
            format,
          sha: await upload({ ...file, format }, body.id, user),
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
          layout: s.layout || 'project',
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
