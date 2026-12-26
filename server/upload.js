import { createHash } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { partBytes, maxFileBytes } from '../src/lib/upload-limits.js';

function invalid() {
  throw Object.assign(
    new Error('Invalid media or expired upload. Try saving again.'),
    { status: 400 },
  );
}
export function checkFile(file) {
  const { base64 } = file;
  if (typeof base64 !== 'string') invalid();
  return checkData(file, Buffer.from(base64, 'base64'));
}
function checkData({ path, format }, data) {
  if (!data.length || data.length > maxFileBytes) invalid();
  if (path !== undefined) {
    if (
      typeof path !== 'string' ||
      !/^assets\/[a-f0-9]{64}\.(jpg|png|svg|mp4)$/.test(path) ||
      createHash('sha256').update(data).digest('hex') !== path.slice(7, -4)
    )
      invalid();
    format = path.slice(-3);
  } else if (!['jpg', 'png', 'mp4'].includes(format)) invalid();
  if (format === 'jpg' && !(data[0] === 255 && data[1] === 216)) invalid();
  if (format === 'png' && data.toString('hex', 0, 8) !== '89504e470d0a1a0a')
    invalid();
  if (format === 'mp4' && data.toString('ascii', 4, 8) !== 'ftyp') invalid();
  return data;
}
// Parts are uncommitted Git blobs. Only the server can issue a continuation,
// scoped to one member and file. Recheck the complete file before issuing a
// save receipt, so a partial upload can never become a publication asset.
export function createUploads(git, key) {
  function sign(file, user, id, claims, audience) {
    return new SignJWT({ ...claims, id, path: file.path, format: file.format })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setAudience(audience)
      .setExpirationTime('1h')
      .sign(key);
  }
  async function verify(token, file, user, id, audience) {
    try {
      const { payload } = await jwtVerify(token, key, {
        audience,
        subject: user.id,
        algorithms: ['HS256'],
      });
      if (
        payload.id === id &&
        payload.path === file.path &&
        payload.format === file.format
      )
        return payload;
    } catch {
      /* Expired or invalid receipt. */
    }
    invalid();
  }
  async function stage(file, id, user) {
    if (typeof file.base64 !== 'string') invalid();
    const data = Buffer.from(file.base64, 'base64');
    const parts = file.previous
      ? (await verify(file.previous, file, user, id, 'studio-part')).parts
      : [];
    const length = parts.length * partBytes + data.length;
    if (!data.length || length > maxFileBytes) invalid();
    if (file.more) {
      if (data.length !== partBytes || length >= maxFileBytes) invalid();
      parts.push(await git.blob(data));
      return { partial: await sign(file, user, id, { parts }, 'studio-part') };
    }
    const bytes = parts.length
      ? Buffer.concat([
          ...(await Promise.all(parts.map((sha) => git.bytes(sha)))),
          data,
        ])
      : data;
    if (bytes.length !== length) invalid();
    const sha = await git.blob(checkData(file, bytes));
    return { receipt: await sign(file, user, id, { sha }, 'studio-upload') };
  }
  async function upload(file, id, user) {
    if (!file.receipt) return git.blob(checkFile(file));
    return (await verify(file.receipt, file, user, id, 'studio-upload')).sha;
  }
  return { stage, upload };
}
