import { Env } from './env';

/**
 * Admin sign-in with one team password, kept as the Pages secret
 * ADMIN_PASSWORD (never in the code). A correct password gets a signed,
 * HttpOnly cookie valid for 12 hours. The signing key is derived from the
 * password, so changing the password signs everyone out.
 */

export const COOKIE = 'apex_admin';
const HOURS = 12;

const enc = new TextEncoder();
const b64url = (bytes: ArrayBuffer | Uint8Array): string =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));

export const sha256 = async (s: string): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));

/** Compares without leaking where the first difference is. */
function same(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function key(password: string): Promise<CryptoKey> {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode(`apex-session/v1:${password}`));
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function passwordMatches(env: Env, given: string): Promise<boolean> {
  if (!env.ADMIN_PASSWORD) return false;
  return same(await sha256(given), await sha256(env.ADMIN_PASSWORD));
}

export async function newSession(env: Env): Promise<string> {
  const payload = b64url(enc.encode(JSON.stringify({ exp: Date.now() + HOURS * 3_600_000 })));
  const sig = await crypto.subtle.sign('HMAC', await key(env.ADMIN_PASSWORD ?? ''), enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}

export async function validSession(env: Env, request: Request): Promise<boolean> {
  if (!env.ADMIN_PASSWORD) return false;
  const cookie = request.headers.get('cookie') ?? '';
  const token = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(cookie)?.[1];
  const [payload, sig] = token?.split('.') ?? [];
  if (!payload || !sig) return false;
  try {
    const ok = await crypto.subtle.verify('HMAC', await key(env.ADMIN_PASSWORD), fromB64url(sig), enc.encode(payload));
    const { exp } = JSON.parse(new TextDecoder().decode(fromB64url(payload))) as { exp: number };
    return ok && exp > Date.now();
  } catch {
    return false;
  }
}

export function sessionCookie(value: string, maxAge = HOURS * 3600): string {
  return `${COOKIE}=${value}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

/** A visitor's IP, hashed: enough to slow down guessing, without keeping the address. */
export async function clientTag(request: Request): Promise<string> {
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  return b64url(await sha256(`apex-ip/v1:${ip}`)).slice(0, 22);
}
