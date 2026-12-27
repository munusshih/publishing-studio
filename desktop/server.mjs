import { installedFonts } from './fonts.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { choose, render, reveal, showInFinder } from './export.mjs';
import { createServer } from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import {
  validateDesk as validate,
  deskLimit,
  socialProject,
} from '../src/lib/publication.js';
import { capture } from '../server/capture.js';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const port = Number(process.argv[2] || 4175),
  host = 'localhost:' + port,
  base = __DESK_PATH__;
// The project can live in iCloud. Keep a local, disposable copy of verified media.
const cache = join(tmpdir(), 'studio-media-' + base.slice(1, 17));
fs.mkdirSync(cache, { recursive: true, mode: 0o700 });
async function media(file) {
  const local = join(cache, file.slice(7));
  const hit = await fs.promises.readFile(local).catch(() => null);
  const valid = (b) =>
    createHash('sha256').update(b).digest('hex') === file.slice(7, -4);
  if (hit && valid(hit)) return hit;
  const data = await fs.promises.readFile(file);
  if (!valid(data)) throw Error('A project file could not be verified.');
  fs.promises.writeFile(local, data, { mode: 0o600 }).catch(() => {});
  return data;
}
const json = (path) => JSON.parse(fs.readFileSync(path));
const put = (name, data) => {
  fs.writeFileSync(name + '.writing', data, { mode: 0o600, flush: true });
  fs.renameSync(name + '.writing', name);
};
const send = (res, status, body = '') => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};
async function body(req, limit) {
  let size = 0;
  const chunks = [];
  for await (const b of req) {
    size += b.length;
    if (size > limit) throw Error('Too large');
    chunks.push(b);
  }
  return Buffer.concat(chunks);
}
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const pathFor = (id) =>
  id ? 'projects/' + id + '/project.json' : 'project.json';
const summary = (id, state) => ({
  id,
  title: state.publication.title,
  slides: state.publication.slides.length,
  at: state.savedAt,
});
// Loading a picker must not block editing or saving while iCloud fetches a
// different project. Keep only labels and a cover in memory, never history.
const catalogCache = new Map();
async function catalogEntry(projectId, withMedia) {
  const file = pathFor(projectId);
  const stat = await fs.promises.stat(file);
  const tag = [stat.ino, stat.mtimeMs, stat.size].join(':');
  const cached = catalogCache.get(projectId);
  if (!withMedia && cached?.tag === tag) return cached.value;
  const { publication: p, savedAt } = JSON.parse(
    await fs.promises.readFile(file, 'utf8'),
  );
  const first = p.slides[0];
  const cover =
    first.materials?.find(Boolean)?.assetId ||
    first.backdrop?.assetId ||
    first.assetId ||
    first.artwork?.[0]?.assetId;
  const image = p.assets.find((a) => a.id === cover) || p.assets[0];
  const value = {
    id: p.id,
    projectId,
    title: p.title,
    at: savedAt,
    slides: p.slides.map((s) => ({ headline: s.headline })),
    assets: image ? [image] : [],
  };
  catalogCache.set(projectId, { tag, value });
  return withMedia ? { ...value, slides: [], assets: p.assets } : value;
}
async function catalog(path, res) {
  let ids = [];
  try {
    ids = (await fs.promises.readdir('projects')).filter((i) => uuid.test(i));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  const keys = ['', ...ids],
    projects = [],
    unavailable = [];
  // Bound concurrent reads for large libraries and stop on dismissal.
  let next = 0;
  async function worker() {
    while (next < keys.length && !res.destroyed) {
      const key = keys[next++];
      try {
        const p = await catalogEntry(key, path === 'library');
        projects.push(
          path === 'projects'
            ? { id: key, title: p.title, slides: p.slides.length, at: p.at }
            : p,
        );
      } catch {
        unavailable.push(key);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, keys.length) }, worker));
  return { projects: projects.sort((a, b) => b.at - a.at), unavailable };
}
// Immutable checkpoints live outside the working project. Keep a rolling
// window, including the first revision opened after each upgrade.
const recoveryRoot = join('..', 'Studio Backups', 'Recovery');
function checkpointFile(prev, contents) {
  if (!uuid.test(prev.publication.id)) throw Error('Invalid project id.');
  const dir = join(recoveryRoot, prev.publication.id);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const files = fs
    .readdirSync(dir)
    .filter((f) => /^\d+-\d+\.json$/.test(f))
    .sort();
  if (
    files.length &&
    Date.now() - Number(files.at(-1).split('-')[0]) < 15 * 60 * 1000
  )
    return;
  put(join(dir, Date.now() + '-' + prev.revision + '.json'), contents);
  for (const f of files.slice(0, -11)) fs.unlinkSync(join(dir, f));
}
function recoveryFiles(file) {
  const doc = json(file);
  if (!uuid.test(doc.publication.id)) throw Error('Invalid project id.');
  const dir = join(recoveryRoot, doc.publication.id);
  const files = fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((f) => /^\d+-\d+\.json$/.test(f))
        .sort()
        .reverse()
    : [];
  const index = new Map(files.map((f) => [f, join(dir, f)]));
  const previous = file.replace(/project\.json$/, 'previous.json');
  if (fs.existsSync(previous)) index.set('previous', previous);
  return index;
}
function fork(state) {
  const forkId = randomUUID();
  state.publication.id = forkId;
  state.publication.title =
    state.publication.title.slice(0, 60) + ' (recovered)';
  state.record.title = state.publication.title;
  state.base.id = forkId;
  state.savedAt = Date.now();
  state.revision = 1;
  verify(state.publication);
  verify(state.base);
  fs.mkdirSync('projects', { recursive: true, mode: 0o700 });
  fs.mkdirSync('projects/' + forkId, { mode: 0o700 });
  put(pathFor(forkId), JSON.stringify(state));
  return forkId;
}
function verify(doc) {
  validate(doc);
  if (
    doc.assets.some(
      (a) =>
        !/^assets\/[a-f0-9]{64}\.(jpg|mp4|png)$/.test(a.path) ||
        !fs.existsSync(a.path),
    )
  )
    throw Error('Check the project media.');
}
const server = createServer(async (req, res) => {
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  const url = req.url.split('?')[0],
    path = url.slice(base.length);
  const id =
    new URLSearchParams(req.url.slice(url.length)).get('project') ?? '';
  if (id && !uuid.test(id))
    return send(res, 404, { error: 'Unknown project.' });
  const file = pathFor(id);
  if (req.headers.host !== host) return send(res, 404);
  if (
    (url === '/desk' || /^\/desk\/(home|[a-f0-9]{8})$/.test(url)) &&
    req.method === 'GET' &&
    req.headers['sec-fetch-mode'] === 'navigate' &&
    req.headers.cookie
      ?.split(';')
      .some((v) => v.trim() === 'studio_desk_' + port + '=' + base.slice(1, -1))
  ) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Frame-Options', 'DENY');
    if (url !== '/desk') {
      const alias = url.slice(6);
      let project = '';
      if (alias !== 'home') {
        const matches = (
          await fs.promises.readdir('projects').catch(() => [])
        ).filter((id) => uuid.test(id) && id.startsWith(alias));
        if (matches.length !== 1)
          return send(res, 404, {
            error: 'Open Social and select the project again.',
          });
        project = matches[0];
      }
      const html = await fs.promises.readFile('editor.html', 'utf8');
      return res.end(
        html.replace(
          '<meta charset="utf-8">',
          '<meta charset="utf-8"><base href="' +
            base +
            '"><meta name="social-project" content="' +
            project +
            '">',
        ),
      );
    }
    return res.end(
      '<!doctype html><title>Studio</title><script>const path=' +
        JSON.stringify(base) +
        ';let last;try{last=sessionStorage.getItem("studio:last-local")}catch{}location.replace(last?.startsWith(path)||last?.startsWith("/desk/")?last:path)</script>',
    );
  }
  if (!url.startsWith(base)) return send(res, 404);
  try {
    const asset = /^assets\/[a-f0-9]{64}\.(jpg|mp4|png)$/.test(path);
    if (req.method === 'GET') {
      // A launch check must not enumerate or download the project library.
      if (path === 'ready') return send(res, 200, { ready: true });
      if (path === 'render') {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.end(
          '<!doctype html><meta charset="utf-8"><script src="./render.js"></script>',
        );
      }
      if (path === 'render.js') {
        res.setHeader('Content-Type', 'application/javascript');
        return res.end(await fs.promises.readFile('render.js'));
      }
      if (!path) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader(
          'Set-Cookie',
          'studio_desk_' +
            port +
            '=' +
            base.slice(1, -1) +
            '; Path=/desk; SameSite=Strict; HttpOnly',
        );
        return res.end(fs.readFileSync('editor.html'));
      }
      if (path === 'backups') {
        const list = [];
        for (const [id, name] of recoveryFiles(file)) {
          const { revision, savedAt } = json(name);
          if (!list.some((p) => p.revision === revision))
            list.push({ id, revision, at: savedAt });
        }
        return send(
          res,
          200,
          list.sort((a, b) => b.at - a.at),
        );
      }
      if (['catalog', 'library', 'projects'].includes(path)) {
        const result = await catalog(path, res);
        if (!res.destroyed) send(res, 200, result);
        return;
      }
      if (path === 'draft') {
        // The client parses and validates the draft. Avoid blocking the
        // server on a second parse of the entire undo and version history.
        const data = await fs.promises.readFile(file).catch((e) => {
          if (e.code === 'ENOENT') return null;
          throw e;
        });
        if (!data) return send(res, 404, { error: 'Project not found.' });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(data);
      }
      if (asset && fs.existsSync(path)) {
        const data = await media(path);
        const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
        const start = range ? Number(range[1]) : 0,
          end =
            range && range[2]
              ? Math.min(Number(range[2]), data.length - 1)
              : data.length - 1;
        res.setHeader(
          'Content-Type',
          { jpg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4' }[
            path.slice(-3)
          ],
        );
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Cache-Control', 'private, max-age=604800, immutable');
        if (range) {
          res.statusCode = 206;
          res.setHeader(
            'Content-Range',
            'bytes ' + start + '-' + end + '/' + data.length,
          );
        }
        res.setHeader('Content-Length', end - start + 1);
        return res.end(data.subarray(start, end + 1));
      }
    }
    if (req.headers.origin !== 'http://' + host) return send(res, 403);
    if (req.method === 'POST' && path === 'fonts') {
      res.setHeader('Cache-Control', 'no-store');
      return send(res, 200, await installedFonts());
    }
    if (req.method === 'POST' && path === 'choose')
      return send(res, 200, await choose());
    if (req.method === 'POST' && path === 'reveal-project') {
      // Use only the validated project id. Never accept a path from the page.
      if (!fs.existsSync(file))
        return send(res, 404, { error: 'Project not found.' });
      return send(res, 200, await showInFinder(file));
    }
    if (req.method === 'POST' && path === 'reveal')
      return send(
        res,
        200,
        await reveal(JSON.parse(await body(req, 1024)).token),
      );
    if (req.method === 'POST' && path === 'export')
      return await render(
        JSON.parse(await body(req, 2000000)),
        res,
        'http://' + host + base,
      );
    if (req.method === 'POST' && path === 'capture') {
      const controller = new AbortController();
      res.on('close', () => controller.abort());
      const options = JSON.parse(await body(req, 8192));
      const clip = await capture(options, controller.signal);
      if (options.inspect === true) return send(res, 200, clip);
      res.setHeader('Content-Type', 'video/mp4');
      return res.end(clip);
    }
    if (req.method === 'PUT' && asset) {
      const b = await body(req, 9000000);
      if (createHash('sha256').update(b).digest('hex') !== path.slice(7, -4))
        return send(res, 400);
      if (
        !fs.existsSync(path) ||
        createHash('sha256').update(fs.readFileSync(path)).digest('hex') !==
          path.slice(7, -4)
      )
        put(path, b);
      fs.promises
        .writeFile(join(cache, path.slice(7)), b, { mode: 0o600 })
        .catch(() => {});
      return send(res, 200, { ok: true });
    }
    if (req.method === 'POST' && path === 'projects') {
      const { title, copy, count, revision } = JSON.parse(
        await body(req, 4096),
      );
      if (
        typeof title !== 'string' ||
        title.length > 75 ||
        !title.trim() ||
        typeof copy !== 'boolean' ||
        !Number.isInteger(count) ||
        count < 1 ||
        count > deskLimit
      )
        throw Error('Choose a title and 1 to ' + deskLimit + ' slides.');
      const prev = json(file);
      if (copy && prev.revision !== revision)
        return send(res, 409, {
          error: 'This project changed. Reopen it before copying.',
        });
      const publication = copy
        ? prev.publication
        : socialProject(title.trim(), count);
      publication.id = randomUUID();
      publication.title = title.trim();
      verify(publication);
      const next = {
        revision: 1,
        savedAt: Date.now(),
        publication,
        base: publication,
        record: { slides: {}, assets: [], history: [], cursor: 0 },
        versions: [],
      };
      fs.mkdirSync('projects', { recursive: true, mode: 0o700 });
      fs.mkdirSync('projects/' + publication.id, { mode: 0o700 });
      put(pathFor(publication.id), JSON.stringify(next));
      return send(res, 201, summary(publication.id, next));
    }
    if (req.method === 'POST' && path === 'open-backup') {
      const { key } = JSON.parse(await body(req, 1024));
      const name = recoveryFiles(file).get(key);
      if (!name) throw Error('Choose an available backup.');
      const state = json(name);
      if (state.publication.id !== json(file).publication.id)
        throw Error('Unexpected backup.');
      state.base ??= json('base-data.json').doc;
      return send(res, 201, { id: fork(state) });
    }
    if (req.method === 'POST' && path === 'recover') {
      const {
        publication,
        record,
        base: seed,
      } = JSON.parse(await body(req, 12000000));
      const prev = json(file);
      if (
        publication.id !== prev.publication.id ||
        seed.id !== publication.id ||
        !Array.isArray(record.history) ||
        record.history.length > 24
      )
        throw Error('Invalid recovery data.');
      for (const a of prev.publication.assets) {
        if (!publication.assets.some((b) => a.id === b.id)) {
          publication.assets.push(a);
          if (!seed.assets.some((b) => a.id === b.id)) record.assets.push(a);
        }
      }
      return send(res, 201, {
        id: fork({ publication, record, base: seed, versions: prev.versions }),
      });
    }
    if (req.method === 'POST' && path === 'draft') {
      const { publication, record, revision, checkpoint } = JSON.parse(
        await body(req, 9000000),
      );
      // Preserve the exact prior revision for both recovery paths. Keep the
      // revision check and atomic replacement together without an async gap.
      const previous = fs.readFileSync(file);
      const prev = JSON.parse(previous);
      if (prev.revision !== revision) {
        // A retry after a lost response must never rewrite a newer project.
        if (
          prev.revision === revision + 1 &&
          JSON.stringify(prev.record) === JSON.stringify(record) &&
          JSON.stringify(prev.publication) === JSON.stringify(publication) &&
          (!checkpoint ||
            (prev.versions[0]?.at === prev.savedAt &&
              prev.versions[0].title === checkpoint))
        ) {
          return send(res, 200, {
            revision: prev.revision,
            savedAt: prev.savedAt,
            versions: checkpoint ? prev.versions : undefined,
          });
        }
        return send(res, 409, { revision: prev.revision });
      }
      verify(publication);
      if (
        publication.id !== prev.publication.id ||
        !Array.isArray(record.history) ||
        record.history.length > 24
      )
        throw Error('Check the project and history.');
      const next = {
        revision: revision + 1,
        savedAt: Date.now(),
        publication,
        record,
        versions: checkpoint ? prev.versions.slice() : prev.versions,
        base: prev.base,
      };
      if (checkpoint) {
        next.versions.unshift({
          title: String(checkpoint).slice(0, 64),
          at: next.savedAt,
          canvas: publication.canvas,
          slides: publication.slides,
        });
        next.versions = [
          ...next.versions.filter((v) => !v.pinned).slice(0, 12),
          ...next.versions.filter((v) => v.pinned),
        ];
      }
      let backupWarning = false;
      try {
        checkpointFile(prev, previous);
      } catch {
        backupWarning = true;
      }
      put(file.replace(/project\.json$/, 'previous.json'), previous);
      put(file, JSON.stringify(next));
      return send(res, 200, {
        revision: next.revision,
        savedAt: next.savedAt,
        backupWarning,
        versions: checkpoint ? next.versions : undefined,
      });
    }
    send(res, 404);
  } catch (e) {
    send(res, 400, { error: e.message.split('\n')[0] });
  }
});
const listen = () =>
  server.listen(port, '127.0.0.1', () => console.log('http://' + host + base));
if (process.argv[3] === '--standby') {
  console.log('Ready to switch');
  process.once('SIGUSR2', listen);
} else listen();
process.once('SIGTERM', () => server.close());
