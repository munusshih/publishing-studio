import { summary } from './catalog.js';
let connection;
function database() {
  return (connection ||= new Promise((resolve, reject) => {
    const request = indexedDB.open('publishing-studio', 1);
    request.onupgradeneeded = () => {
      for (const name of ['drafts', 'files'])
        request.result.createObjectStore(name);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
}
export async function read(store, key) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
// A large project can have hundreds of remote files. Query local copies
// together instead of opening one IndexedDB transaction per missing image.
export async function localFiles(ids) {
  if (!ids.length) return [];
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files');
    const store = tx.objectStore('files');
    const found = [];
    for (const id of ids) {
      const request = store.get(id);
      request.onsuccess = () => {
        if (request.result) found.push([id, request.result]);
      };
    }
    tx.oncomplete = () => resolve(found);
    tx.onabort = () => reject(tx.error);
  });
}
export async function write(store, key, value) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, 'readwrite');
    transaction.objectStore(store).put(value, key);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export const projectDraft = (member, id) =>
  read('drafts', member + ':publication:' + id);

export function activateDraft(member, id) {
  return write('drafts', member + ':workspace', { id });
}

export async function workspaceDraft(member) {
  const saved = await read('drafts', member + ':workspace');
  return saved?.id ? projectDraft(member, saved.id) : saved;
}

function draftRow(value) {
  const { publication, dirty, at, revision, mediaProject } = value;
  return { ...summary(publication, revision), dirty, at, mediaProject };
}

function storeDraft(store, member, value, active = true) {
  const id = value.publication.id;
  store.put(value, member + ':publication:' + id);
  store.put(draftRow(value), member + ':row:' + id);
  if (active) store.put({ id }, member + ':workspace');
}

// The baseline is written once per shared revision, atomically with its
// first edit. Reading a draft or listing projects never reads the baseline.
const baseKey = (member, id) => member + ':base:' + id;
export async function draftBase(member, id, revision) {
  const saved = await read('drafts', baseKey(member, id));
  return saved?.revision === revision ? JSON.parse(saved.json) : null;
}

export class DraftConflict extends Error {}
export async function writeDraft(member, value, base, expectedAt) {
  const db = await database();
  const id = value.publication.id;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', 'readwrite');
    const store = tx.objectStore('drafts');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    // Check only the tiny row. A stale tab must not replace another tab's
    // unsent edits, including when updating its own clean cache after a save.
    const row = store.get(member + ':row:' + id);
    row.onsuccess = () => {
      const current = row.result;
      if (current?.dirty && current.at !== expectedAt) {
        reject(new DraftConflict('Another tab changed this draft.'));
        return;
      }
      try {
        storeDraft(store, member, value);
        if (!value.dirty) store.delete(baseKey(member, id));
        else if (base && base.revision === value.revision)
          store.put(base, baseKey(member, id));
      } catch (error) {
        tx.abort();
        reject(error);
      }
    };
  });
}

export async function memberDrafts(member) {
  const db = await database();
  const prefix = member + ':publication:';
  const range = (key) => IDBKeyRange.bound(key, key + '\uffff');
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', 'readonly');
    const store = tx.objectStore('drafts');
    const rows = store.getAll(range(member + ':row:'));
    const keys = store.getAllKeys(range(prefix));
    const found = [];
    keys.onsuccess = () => {
      const byId = new Map(rows.result.map((r) => [r.id, r]));
      for (const key of keys.result) {
        const row = byId.get(key.slice(prefix.length));
        if (row) found.push(row);
        else {
          const old = store.get(key);
          old.onsuccess = () => found.push(draftRow(old.result));
        }
      }
    };
    tx.oncomplete = () => resolve(found);
    tx.onabort = () => reject(tx.error);
  });
}

// A rebuilt Shared project must not hide edits from the previous editor.
// Keep an independent, browser-only copy before replacing either pointer.
// Bail out if a second tab has edited this draft or any media isn't local.
export async function recoverLegacyDraft(member, old, latest) {
  const original = old.publication;
  if (
    !old.dirty ||
    original.templateId !== 'together' ||
    !latest ||
    latest.id !== original.id ||
    latest.templateId !== 'media' ||
    !latest.slides.every((s) => s.layout && s.layout !== 'project') ||
    old.revision === latest.revision
  )
    return false;
  for (const a of original.assets)
    if (a.source !== 'library' && !(await read('files', a.id))) return false;

  return forkDraft(member, old, latest);
}

// Switch to Shared or rebase a reviewed draft. The backup, replacement and
// new baseline either all commit or all remain unchanged.
export async function forkDraft(member, old, latest, merge) {
  const original = old.publication;
  if (
    !old.dirty ||
    original.id !== latest.id ||
    (merge && merge.publication.id !== original.id)
  )
    return false;
  const db = await database();
  const prefix = member + ':publication:',
    project = prefix + original.id,
    workspace = member + ':workspace';
  const copy = {
    ...original,
    id: crypto.randomUUID(),
    title: original.title.slice(0, 65) + ' (recovered)',
  };
  const { revision, ...publication } = latest;
  const replacement = {
    publication: merge?.publication ?? publication,
    revision,
    at: Math.max(Date.now(), (old.at || 0) + 1),
    dirty: merge?.dirty ?? false,
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', 'readwrite'),
      store = tx.objectStore('drafts');
    const cached = store.get(project),
      active = store.get(workspace);
    let kept = false;
    active.onsuccess = () => {
      const current =
        active.result?.publication?.id === original.id ? active.result : null;
      const matches = (d) =>
        d?.dirty && d.at === old.at && d.revision === old.revision;
      if (
        (cached.result && !matches(cached.result)) ||
        (current && !matches(current)) ||
        (!cached.result && !current)
      )
        return;
      try {
        if (!merge || merge.backup)
          storeDraft(
            store,
            member,
            {
              ...old,
              publication: copy,
              revision: null,
              mediaProject: old.mediaProject || original.id,
            },
            false,
          );
        storeDraft(
          store,
          member,
          replacement,
          !!current || active.result?.id === original.id,
        );
        const key = baseKey(member, original.id);
        if (replacement.dirty)
          store.put({ revision, json: JSON.stringify(publication) }, key);
        else store.delete(key);
      } catch (error) {
        reject(error);
        tx.abort();
        return;
      }
      kept = true;
    };
    tx.oncomplete = () => resolve(kept && replacement.at);
    tx.onabort = () =>
      reject(
        tx.error ||
          Error(
            'The browser could not save the draft. Your previous edits are still here.',
          ),
      );
  });
}
