import { Env } from './env';

/**
 * Checks the token Cloudflare Access adds to every request it lets through.
 *
 * Access sits in front of /api/admin and only admits the team's emails. This
 * check is the second lock: if Access were ever misconfigured or bypassed,
 * the admin API still refuses requests without a valid, signed token for
 * this application. Without ACCESS_TEAM_DOMAIN and ACCESS_AUD it refuses
 * everything.
 */

interface Jwk extends JsonWebKey {
  kid: string;
}

let certs: { at: number; keys: Jwk[] } | null = null;

async function keys(team: string, fresh = false): Promise<Jwk[]> {
  if (!fresh && certs && Date.now() - certs.at < 3_600_000) return certs.keys;
  const res = await fetch(`https://${team}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error('certs');
  const body = (await res.json()) as { keys: Jwk[] };
  certs = { at: Date.now(), keys: body.keys };
  return body.keys;
}

const b64url = (s: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));

function token(request: Request): string | null {
  const header = request.headers.get('cf-access-jwt-assertion');
  if (header) return header;
  const cookie = request.headers.get('cookie') ?? '';
  return /(?:^|;\s*)CF_Authorization=([^;]+)/.exec(cookie)?.[1] ?? null;
}

export type AccessResult = { ok: true; email: string } | { ok: false; reason: 'not-configured' | 'signed-out' };

export async function verifyAccess(request: Request, env: Env): Promise<AccessResult> {
  const team = env.ACCESS_TEAM_DOMAIN?.replace(/^https?:\/\//, '').replace(/\/$/, '');
  const aud = env.ACCESS_AUD;
  if (!team || !aud) return { ok: false, reason: 'not-configured' };

  const jwt = token(request);
  const parts = jwt?.split('.');
  if (!parts || parts.length !== 3) return { ok: false, reason: 'signed-out' };

  try {
    const header = JSON.parse(new TextDecoder().decode(b64url(parts[0]))) as { kid: string; alg: string };
    const payload = JSON.parse(new TextDecoder().decode(b64url(parts[1]))) as {
      aud: string | string[];
      exp: number;
      iss: string;
      email?: string;
    };
    if (header.alg !== 'RS256') return { ok: false, reason: 'signed-out' };

    let jwk = (await keys(team)).find((k) => k.kid === header.kid);
    // keys rotate: look again once before giving up
    if (!jwk) jwk = (await keys(team, true)).find((k) => k.kid === header.kid);
    if (!jwk) return { ok: false, reason: 'signed-out' };

    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      b64url(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    );
    const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!valid || !auds.includes(aud) || payload.iss !== `https://${team}` || payload.exp * 1000 < Date.now() || !payload.email) {
      return { ok: false, reason: 'signed-out' };
    }
    return { ok: true, email: payload.email };
  } catch {
    return { ok: false, reason: 'signed-out' };
  }
}
