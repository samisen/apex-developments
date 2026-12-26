/**
 * What the Pages Functions get from Cloudflare. Set in the Pages project:
 * Settings → Bindings (DB, PHOTOS, MAILER) and Settings → Variables and
 * secrets (ADMIN_PASSWORD, DEPLOY_HOOK).
 *
 * Only the few Workers types used here are declared, so the API needs no
 * extra packages and Angular's build never sees it.
 */
export interface Env {
  /** D1 database, schema in migrations/ */
  DB: D1Database;
  /** R2 bucket for uploaded photos */
  PHOTOS?: R2Bucket;
  /** The team's admin password (a Pages secret). Without it, and without Access, admin sign-in is off. */
  ADMIN_PASSWORD?: string;
  /** Service binding to the apex-mailer Worker (workers/mailer), which emails the team. */
  MAILER?: { fetch(input: string | Request, init?: RequestInit): Promise<Response> };
  /** The Pages project's deploy hook address: a save rebuilds the pages search engines read (see rebuild.ts). */
  DEPLOY_HOOK?: string;
  /** Optional, instead of the password: the Zero Trust team domain, e.g. "apex.cloudflareaccess.com" */
  ACCESS_TEAM_DOMAIN?: string;
  /** The Access application's audience (AUD) tag */
  ACCESS_AUD?: string;
}

export interface Ctx<Data = Record<string, unknown>> {
  request: Request;
  env: Env;
  params: Record<string, string | string[]>;
  data: Data;
  next(): Promise<Response>;
  /** Keeps work going after the response is sent. */
  waitUntil(promise: Promise<unknown>): void;
}

export interface D1Result<T> {
  results: T[];
}
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<D1Result<T>>;
  run(): Promise<unknown>;
}
export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<unknown[]>;
}

export interface R2Object {
  body: ReadableStream;
  httpEtag: string;
  httpMetadata?: { contentType?: string };
}
/** What a listing says about each stored file. */
export interface R2Listed {
  key: string;
  size: number;
  uploaded: Date;
}
export interface R2Bucket {
  list(options?: { cursor?: string; limit?: number }): Promise<{ objects: R2Listed[]; truncated: boolean; cursor?: string }>;
  delete(keys: string | string[]): Promise<void>;
  get(key: string): Promise<R2Object | null>;
  put(key: string, value: ArrayBuffer | ReadableStream, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
}

export function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(init.headers ?? {}) },
  });
}

/** Reads a JSON body up to `max` characters; null if it is longer or not JSON. */
export async function readJson(request: Request, max: number): Promise<unknown> {
  if (Number(request.headers.get('content-length')) > max) return null;
  const text = await request.text();
  if (text.length > max) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Browsers say which site a request comes from; other sites may not post to our forms or statistics. */
export function fromAnotherSite(request: Request): boolean {
  const origin = request.headers.get('origin');
  return !!origin && origin !== new URL(request.url).origin;
}
