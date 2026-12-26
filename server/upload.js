import { createHash } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { blob } from './git.js';

function invalid() {
  throw Object.assign(
    new Error('Invalid media or expired upload. Try saving again.'),
    { status: 400 },
  );
}
const secret = () => new TextEncoder().encode(import.meta.env.SESSION_SECRET);
export function checkFile({ path, base64, format }) {
  if (typeof base64 !== 'string') invalid();
  const data = Buffer.from(base64, 'base64');
  if (!data.length || data.length > 9_000_000) invalid();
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
// Upload a batch one file at a time. The final, revision-checked commit
// accepts only receipts for this member, publication and file.
export async function stage(file, id, user) {
  const sha = await blob(checkFile(file));
  const receipt = await new SignJWT({
    sha,
    id,
    path: file.path,
    format: file.format,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setAudience('studio-upload')
    .setExpirationTime('1h')
    .sign(secret());
  return { receipt };
}
export async function upload(file, id, user) {
  if (!file.receipt) return blob(checkFile(file));
  try {
    const { payload } = await jwtVerify(file.receipt, secret(), {
      audience: 'studio-upload',
      subject: user.id,
      algorithms: ['HS256'],
    });
    if (
      payload.id !== id ||
      payload.path !== file.path ||
      payload.format !== file.format
    )
      invalid();
    return payload.sha;
  } catch {
    invalid();
  }
}
