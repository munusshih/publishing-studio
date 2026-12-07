import { SignJWT, jwtVerify } from 'jose';
import { verifyFirebaseMemberToken } from './membership.js';
export function firebaseConfig() {
  return {
    apiKey: import.meta.env.FIREBASE_API_KEY,
    authDomain: import.meta.env.FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.FIREBASE_PROJECT_ID,
    appId: import.meta.env.FIREBASE_APP_ID,
  };
}
const secret = () =>
  new TextEncoder().encode(import.meta.env.SESSION_SECRET || '');
export async function member(request) {
  if (!import.meta.env.SESSION_SECRET) return null;
  const cookie = request.headers
    .get('cookie')
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith('studio_session='))
    ?.slice(15);
  if (!cookie) return null;
  try {
    const { payload } = await jwtVerify(cookie, secret(), {
      issuer: 'studio',
      audience: import.meta.env.APP_ORIGIN,
      algorithms: ['HS256'],
    });
    return { id: payload.sub, email: payload.email, name: payload.name };
  } catch {
    return null;
  }
}
export async function signIn(token) {
  if (!import.meta.env.SESSION_SECRET || secret().length < 32)
    throw new Error('Configure SESSION_SECRET.');
  const config = firebaseConfig();
  const user = await verifyFirebaseMemberToken(token, {
    apiKey: config.apiKey,
    projectId: config.projectId,
  });
  if (!user) return null;
  const signed = await new SignJWT({ email: user.email, name: user.name })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuer('studio')
    .setAudience(import.meta.env.APP_ORIGIN)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(secret());
  return { user, cookie: cookie(signed, 3600) };
}
export function cookie(value = '', age = 0) {
  return `studio_session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${import.meta.env.APP_ORIGIN?.startsWith('https:') ? '; Secure' : ''}`;
}
