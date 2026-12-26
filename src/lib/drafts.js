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
