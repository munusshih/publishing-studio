import { partBytes, maxFileBytes } from './upload-limits.js';
export async function api(action, body, signal) {
  const response = await fetch(
    `/api/studio?action=${action}`,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : { signal },
  );
  if (response.status === 413)
    throw new Error(
      'The file is too large to share. Your draft is still here.',
    );
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || 'Request failed.');
    error.status = response.status;
    throw error;
  }
  return data;
}
export function fileUrl(id, path) {
  return `/api/studio?action=file&id=${encodeURIComponent(id)}&path=${encodeURIComponent(path)}`;
}
export async function base64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
// Only a finished file receipt can go into a revision-checked save.
export async function uploadBatch(
  id,
  files,
  { source, onProgress, receipts } = {},
) {
  if (files.some((f) => f.blob.size > maxFileBytes))
    throw new Error(
      'Shared files can be up to 9 MB each. Use a smaller file or lower the video quality.',
    );
  // Large studies can have more than 200 KB of source data. Account for
  // its UTF-8 size as well as the base64 payload in the final save request.
  const sourceBytes = source ? new Blob([JSON.stringify(source)]).size : 0;
  const bytes = files.reduce((sum, file) => sum + file.blob.size, 0);
  const staged =
    bytes > partBytes ||
    sourceBytes + (bytes * 4) / 3 > 3_900_000 ||
    files.length > 8;
  // Bound memory (each worker encodes at most one part at a time).
  // Keep output in original order even if uploads finish out of order.
  const result = new Array(files.length);
  let next = 0,
    stopped = false;
  async function worker() {
    while (!stopped && next < files.length) {
      const index = next++;
      const { blob, ...file } = files[index];

      onProgress?.(index + 1, files.length);
      if (!staged) {
        result[index] = { ...file, base64: await base64(blob) };
        continue;
      }
      // Keep verified uploads across a failed save in the active editor only.
      // Export files have no content path and are never reused.
      const key = file.path && id + '/' + file.path;
      const cached = key && receipts?.get(key);
      if (cached && cached.until > Date.now()) {
        result[index] = { ...file, receipt: cached.receipt };
        continue;
      }
      let previous;
      for (let offset = 0; offset < blob.size; offset += partBytes) {
        const end = offset + partBytes;
        const response = await api('stage', {
          ...file,
          id,
          previous,
          more: end < blob.size,
          base64: await base64(blob.slice(offset, end)),
        });
        if (end < blob.size) {
          if (!response.partial)
            throw new Error('Incomplete upload. Reload Social and retry.');
          previous = response.partial;
        } else {
          if (!response.receipt)
            throw new Error('Upload failed. Try saving again.');
          result[index] = { ...file, receipt: response.receipt };
          if (key)
            receipts?.set(key, {
              receipt: response.receipt,
              until: Date.now() + 50 * 60 * 1000,
            });
        }
      }
    }
  }
  const workers = Array.from({ length: Math.min(3, files.length) }, worker);
  try {
    await Promise.all(workers);
  } catch (e) {
    stopped = true;
    await Promise.allSettled(workers);
    throw e;
  }
  return result;
}
export async function login(config) {
  const [
    { initializeApp, getApps },
    { getAuth, signInWithPopup, GoogleAuthProvider, inMemoryPersistence },
  ] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
  if (!config.apiKey)
    throw new Error('Google authentication is not configured.');
  const app = getApps()[0] || initializeApp(config);
  const auth = getAuth(app);
  // The signed Studio cookie owns the session once the login exchange ends.
  await auth.setPersistence(inMemoryPersistence);
  const result = await signInWithPopup(auth, new GoogleAuthProvider());
  try {
    return await api('login', { token: await result.user.getIdToken() });
  } finally {
    await auth.signOut();
  }
}
