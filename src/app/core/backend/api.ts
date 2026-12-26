/**
 * The site's own API on Cloudflare Pages Functions (see functions/): content,
 * enquiries, statistics and photos, stored in D1 and R2. Admin calls need the
 * team signed in with the admin password (or Cloudflare Access, if that is
 * set up).
 *
 * `ng serve` has no API, so on localhost everything stays in this browser
 * instead (see the local stores). An address under .localhost counts as the
 * real thing, so the server code can be tried on this computer.
 *
 * The demo on GitHub Pages (scripts/github-demo.mjs) has no API either.
 */
export const backendEnabled = (): boolean =>
  typeof location !== 'undefined' && !/^(localhost|127\.0\.0\.1|\[::1\]|[\w-]+\.github\.io)$/.test(location.hostname);

/** `message` is the server's short reason ("wrong", "too-many", "conflict"), which the caller puts into words. */
export class ApiError extends Error {
  constructor(readonly status: number, reason: string) {
    super(reason);
  }
}

/** Calls the site's API. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api/${path}`, {
    cache: 'no-store',
    ...init,
    // X-Apex marks the site's own requests; the admin API refuses changes without it
    headers: { 'content-type': 'application/json', 'x-apex': '1', ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, body.error ?? `HTTP ${res.status}`);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
