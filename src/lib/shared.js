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
// Avoid a single oversized base64 request for a mixed carousel.
export async function uploadBatch(id, files) {
  const staged =
    files.reduce((sum, file) => sum + file.blob.size, 0) > 2_700_000;
  const result = [];
  for (const { blob, ...file } of files) {
    const body = { ...file, base64: await base64(blob) };
    result.push(
      staged ? { ...file, ...(await api('stage', { ...body, id })) } : body,
    );
  }
  return result;
}
export async function login(config) {
  const [
    { initializeApp, getApps },
    { getAuth, signInWithPopup, GoogleAuthProvider },
  ] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
  if (!config.apiKey)
    throw new Error('Google authentication is not configured.');
  const app = getApps()[0] || initializeApp(config);
  const auth = getAuth(app);
  const result = await signInWithPopup(auth, new GoogleAuthProvider());
  try {
    return await api('login', { token: await result.user.getIdToken() });
  } catch (e) {
    await auth.signOut();
    throw e;
  }
}
