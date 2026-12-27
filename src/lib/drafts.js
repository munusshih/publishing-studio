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

export async function memberDrafts(id) {
  const db = await database();
  const prefix = id + ':publication:';
  return new Promise((resolve, reject) => {
    const request = db
      .transaction('drafts')
      .objectStore('drafts')
      .getAll(IDBKeyRange.bound(prefix, prefix + '\uffff'));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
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
  const clean = { publication, revision, at: Date.now(), dirty: false };
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', 'readwrite'),
      store = tx.objectStore('drafts');
    const cached = store.get(project),
      active = store.get(workspace);
    let kept = false;
    active.onsuccess = () => {
      const current =
        active.result?.publication.id === original.id ? active.result : null;
      const matches = (d) =>
        d?.dirty && d.at === old.at && d.revision === old.revision;
      if (
        (cached.result && !matches(cached.result)) ||
        (current && !matches(current)) ||
        (!cached.result && !current)
      )
        return;
      store.add(
        { ...old, publication: copy, revision: null },
        prefix + copy.id,
      );
      store.put(clean, project);
      if (current) store.put(clean, workspace);
      kept = true;
    };
    tx.oncomplete = () => resolve(kept);
    tx.onabort = () => reject(tx.error);
  });
}
