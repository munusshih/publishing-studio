// Stage synchronously before navigating, after any new blobs commit.
import seed from 'desk-seed';
export const projectId =
  document.querySelector('meta[name=social-project]')?.content ??
  (new URLSearchParams(location.search).get('project') || '');
export const deskBase = new URL('.', document.baseURI).pathname;
export function displayProject() {
  if (location.protocol === 'file:') return;
  if (!document.querySelector('base')) {
    const base = document.createElement('base');
    base.href = deskBase;
    document.head.prepend(base);
  }
  history.replaceState(
    null,
    '',
    '/desk/' + (projectId.slice(0, 8) || 'home') + location.hash,
  );
}
export const suffix = projectId
  ? '?project=' + encodeURIComponent(projectId)
  : '';
const legacy =
  (seed.storagePrefix || 'social:edits:') +
  deskBase.split('/').filter(Boolean).pop() +
  suffix;
// Keep a detached snapshot beside its recovery string. Slider events update
// one slide without reparsing every asset and every previous undo entry.
let cached, snapshot;
function remember(record) {
  record.history ??= [];
  record.cursor ??= record.history.length;
  cached = JSON.stringify(record);
  snapshot = record;
  return cached;
}
function workingCopy() {
  const record = snapshot ?? current();
  return {
    ...record,
    slides: { ...record.slides },
    assets: record.assets.slice(),
    history: record.history.slice(),
  };
}
export function createProject(input) {
  return fetch('./projects' + suffix, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, revision: diskRev }),
  }).then(async (r) => {
    const data = await r.json();
    if (!r.ok) throw Error(data.error || 'Could not create the project.');
    return data.id;
  });
}
const key = legacy + ':saved';
const pendingKey = key + ':pending';
const online = location.protocol !== 'file:';
let diskRev = 0;
export const fileUrl = (a) => './' + a.path;
async function upload(asset, blob) {
  const r = await fetch(fileUrl(asset), { method: 'PUT', body: blob });
  if (!r.ok) throw new Error('Could not store ' + asset.originalName);
}
export async function connect(data, urls, isCurrent) {
  if (!online)
    throw Error('Open Social from the Mac launcher to save projects.');
  const response = await fetch('./draft' + suffix, { cache: 'no-store' });
  if (!response.ok)
    throw Error(
      response.status === 404
        ? 'Project not found. Open Projects and choose another project.'
        : 'Studio is offline.',
    );
  const state = await response.json();
  if (!isCurrent()) return null;
  if (projectId && (state.publication.id !== projectId || !state.base))
    throw Error('Check the project link.');
  if (projectId) data.doc = state.base;
  diskRev = state.revision;
  snapshot = cached = undefined;
  const old = localStorage.getItem(legacy),
    pending = localStorage.getItem(pendingKey);
  // Reload can interrupt the reply after the project has reached disk.
  const staged = pending && localStorage.getItem(key);
  const recover = !!staged && staged !== JSON.stringify(state.record);
  if (staged && !recover) {
    localStorage.removeItem(pendingKey);
    localStorage.removeItem(key);
  }
  if (recover && Number(pending) !== diskRev) diskRev = Number(pending);
  const edits = recover ? current() : state.record;
  let migrated = false;
  if (!recover && old && !localStorage.getItem(key + ':migration')) {
    const prior = JSON.parse(old);
    for (const a of prior.assets || []) {
      if (data.doc.assets.some((b) => b.id === a.id)) continue;
      await readFiles([a], urls);
      await upload(a, await (await fetch(urls.get(a.id))).blob());
      if (!edits.assets.some((b) => b.id === a.id)) edits.assets.push(a);
    }
    for (const [i, s] of Object.entries(prior.slides || {})) {
      const seed = data.prior?.[i] || data.doc.slides[i] || {};
      const merged = structuredClone(edits.slides[i] || data.doc.slides[i]);
      for (const [name, v] of Object.entries(s)) {
        if (name === 'fixedDuration' || equal(v, seed[name])) continue;
        if (name !== 'materials') merged[name] = v;
        else if (
          v.every(
            (m) =>
              !m ||
              [...data.doc.assets, ...edits.assets].some(
                (a) => a.id === m.assetId,
              ),
          )
        )
          merged[name] = v;
      }
      edits.slides[i] = merged;
      migrated = true;
    }
    localStorage.setItem(key + ':migration', 'done');
  }
  const text = remember(edits);
  // A different tab can have staged an edit between its write and its save.
  if (migrated) {
    localStorage.setItem(key, text);
    localStorage.setItem(pendingKey, String(diskRev));
  }
  return {
    versions: state.versions,
    savedAt: state.savedAt,
    changed: migrated || recover,
    recover: migrated || recover,
    publication: state.publication,
  };
}
// Browser recovery is best-effort. A full browser must not prevent a disk save.
export function stage() {
  try {
    localStorage.setItem(key, cached);
    localStorage.setItem(pendingKey, String(diskRev));
    return true;
  } catch {
    return false;
  }
}
export async function push(doc, checkpoint) {
  const record = snapshot ?? current(),
    before = cached ?? JSON.stringify(record);
  const r = await fetch('./draft' + suffix, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      publication: doc,
      record,
      revision: diskRev,
      checkpoint,
    }),
  });
  if (r.status === 409)
    throw Object.assign(
      new Error(
        'A newer copy is on disk. Save this tab as a separate project.',
      ),
      { conflict: true },
    );
  const result = await r.json();
  if (!r.ok) throw Error(result.error || 'Save failed');
  diskRev = result.revision;
  try {
    if (before === cached) {
      if (localStorage.getItem(key) === before) {
        localStorage.removeItem(pendingKey);
        localStorage.removeItem(key);
      }
    } else if (localStorage.getItem(key) === cached) {
      localStorage.setItem(pendingKey, String(diskRev));
    }
    localStorage.setItem(key + ':revision', String(diskRev));
  } catch {
    // The server already confirmed this revision.
  }
  return result;
}
export async function recoverCopy(publication, base) {
  const record = current();
  const r = await fetch('./recover' + suffix, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ publication, record, base }),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error || 'Could not save a recovery copy.');
  if (localStorage.getItem(key) === JSON.stringify(record)) {
    localStorage.removeItem(key);
    localStorage.removeItem(pendingKey);
  }
  return result.id;
}
const open = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(seed.mediaStore || 'social-media', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
export async function storeFiles(entries) {
  if (!entries.length) return;
  if (online) {
    for (const { asset, blob } of entries) await upload(asset, blob);
    return;
  }
  const db = await open();
  try {
    await new Promise((resolve, reject) => {
      const t = db.transaction('files', 'readwrite'),
        store = t.objectStore('files');
      t.oncomplete = resolve;
      t.onabort = () => reject(t.error);
      for (const { asset, blob } of entries) store.put(blob, asset.id);
    });
  } finally {
    db.close();
  }
}
async function readFiles(assets, urls) {
  const extra = assets.filter((a) => !urls.has(a.id));
  if (!extra.length) return;
  const db = await open();
  try {
    const store = db.transaction('files').objectStore('files');
    await Promise.all(
      extra.map(
        (a) =>
          new Promise((resolve, reject) => {
            const r = store.get(a.id);
            r.onerror = () => reject(r.error);
            r.onsuccess = () => {
              if (!r.result)
                return reject(
                  new Error(
                    'A saved upload is missing. Reopen your project ZIP.',
                  ),
                );
              urls.set(a.id, URL.createObjectURL(r.result));
              resolve();
            };
          }),
      ),
    );
  } finally {
    db.close();
  }
}
function current() {
  const record = JSON.parse(
    cached || localStorage.getItem(key) || '{"slides":{},"assets":[]}',
  );
  record.history ??= [];
  record.cursor ??= record.history.length;
  return record;
}
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function label(a, b) {
  if (a.layout !== b.layout) return 'Layout';
  if (
    a.motionText !== b.motionText ||
    !equal(a.textLayers, b.textLayers) ||
    !equal(a.textCards, b.textCards) ||
    a.typeface !== b.typeface ||
    !equal(a.lettering, b.lettering) ||
    a.ink !== b.ink
  )
    return 'Typography';
  if (!equal(a.layoutOptions, b.layoutOptions)) {
    const key = b.layout;
    const prev = a.layoutOptions?.[key] || {},
      next = b.layoutOptions?.[key] || {};
    if (
      [...Object.keys(next), ...Object.keys(prev)].some(
        (k) => /^(title|caption|showTitle)/.test(k) && prev[k] !== next[k],
      )
    )
      return 'Typography';
  }
  if (a.motion !== b.motion) return 'Animation';
  if (a.speed !== b.speed) return 'Speed';
  if (a.transition !== b.transition) return 'Transition';
  if (!equal(a.settings, b.settings) || !equal(a.backdrop, b.backdrop))
    return 'Background';
  if (a.duration !== b.duration) return 'Duration';
  if (a.passes !== b.passes) return 'Repeats';
  if (a.output !== b.output) return 'Output';
  if (!equal(a.materials, b.materials)) {
    if (
      !equal(
        a.materials.map((x) => x?.assetId),
        b.materials.map((x) => x?.assetId),
      )
    )
      return 'Materials';
    const i = b.materials.findIndex((m, j) => !equal(m, a.materials[j]));
    const from = a.materials[i],
      to = b.materials[i];
    if (to?.label !== from?.label) return 'Image caption';
    if (['border', 'radius', 'stroke'].some((k) => to?.[k] !== from?.[k]))
      return 'Edges ' + (i + 1);
    if (
      ['layerSize', 'layerX', 'layerY', 'rotation'].some(
        (k) => to?.[k] !== from?.[k],
      )
    )
      return 'Layer ' + (i + 1);
    if (to?.filter !== from?.filter) return 'Photo filter';
    if (to?.hero !== from?.hero) return 'Hero shot';
    if (to?.browserFrame !== from?.browserFrame) return 'Browser frame';
    if (to?.hold !== from?.hold) return 'Hold time';
    return 'Crop ' + (i + 1);
  }
  return 'Layout options';
}
export function historyList() {
  const { history, cursor } = snapshot ?? current();
  return {
    cursor,
    items: history.map(({ at, title, index }) => ({ at, title, index })),
  };
}
function apply(state, delta) {
  for (const [i, value] of Object.entries(delta)) {
    if (i === '$canvas') {
      state.canvas = value;
      continue;
    }
    if (i === '$count') {
      state.count = value;
      continue;
    }
    if (value === null) delete state.slides[i];
    else state.slides[i] = value;
  }
}
export function rewind(to) {
  const e = workingCopy();
  if (!Number.isInteger(to) || to < 0 || to > e.history.length) return;
  const entry = e.history[Math.max(0, to - 1)];
  while (e.cursor > to) apply(e, e.history[--e.cursor].before);
  while (e.cursor < to) apply(e, e.history[e.cursor++].after);
  remember(e);
  return entry?.index;
}
export function persist(doc, base, index, description) {
  const edits = workingCopy(),
    before = {},
    after = {};
  const previous =
    edits.canvas === undefined ? (base.canvas ?? null) : edits.canvas;
  if (!equal(previous, doc.canvas ?? null)) {
    before.$canvas = previous;
    after.$canvas = doc.canvas ? structuredClone(doc.canvas) : null;
  }
  const prevCount = edits.count ?? base.slides.length;
  if (prevCount !== doc.slides.length) {
    before.$count = prevCount;
    after.$count = doc.slides.length;
    for (let i = doc.slides.length; i < prevCount; i++) {
      if (edits.slides[i]) {
        before[i] = edits.slides[i];
        after[i] = null;
      }
    }
  }
  edits.title = doc.title;
  for (const [i, s] of doc.slides.entries())
    if (index === null || i === index) {
      const old = edits.slides[i] || base.slides[i];
      if (equal(s, old)) continue;
      before[i] = edits.slides[i] || null;
      after[i] = equal(s, base.slides[i]) ? null : structuredClone(s);
    }
  const known = new Set(base.assets.map((a) => a.id));
  for (const a of edits.assets) known.add(a.id);
  for (const a of doc.assets) {
    if (known.has(a.id)) continue;
    edits.assets.push(structuredClone(a));
    known.add(a.id);
  }
  if (Object.keys(after).length) {
    const title =
      description ||
      (index === null
        ? 'Restore version'
        : label(before[index] || base.slides[index], doc.slides[index]));
    const at = Date.now(),
      list = edits.history;
    const last = list.at(-1);
    const combine =
      edits.cursor === list.length &&
      last &&
      last.index === index &&
      last.title === title &&
      at - last.at < 850 &&
      /^(Crop|Background|Layout options|Typography|Image caption)/.test(title);
    list.length = edits.cursor;
    if (combine) {
      list[list.length - 1] = { ...last, after, at };
    } else list.push({ index, title, at, before, after });
    if (list.length > 24) list.shift();
    edits.cursor = list.length;
    apply(edits, after);
  }
  remember(edits);
}
export async function restore(base, urls, validate) {
  // The editor mutates this copy, so never hand it the stored undo objects.
  const edits = current();
  if (
    edits.canvas === undefined &&
    !Object.keys(edits.slides).length &&
    !edits.assets.length &&
    !edits.count &&
    !edits.title
  )
    return null;
  const doc = structuredClone(base);
  if (edits.canvas === null) delete doc.canvas;
  else if (edits.canvas) doc.canvas = edits.canvas;
  if (edits.title) doc.title = edits.title;
  if (edits.count) doc.slides.length = edits.count;
  for (const [i, s] of Object.entries(edits.slides)) doc.slides[i] = s;
  for (const a of edits.assets)
    if (!doc.assets.some((b) => b.id === a.id)) doc.assets.push(a);
  validate(doc);
  if (!online) await readFiles(doc.assets, urls);
  return doc;
}
export function isDraft(e) {
  return e.key === key + ':revision' && Number(e.newValue) > diskRev;
}
