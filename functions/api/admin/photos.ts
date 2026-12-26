import { Ctx, Env, R2Bucket, R2Listed, json } from '../../../server/env';

const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };
const MAX = 10 * 1024 * 1024;
/** R2 deletes at most this many files in one call. */
const MAX_DELETE = 1000;

/** The saved content as text: a photo is in use when its reference appears in it. */
async function siteContent(env: Env): Promise<string> {
  const row = await env.DB.prepare("SELECT data FROM content WHERE id = 'live'").first<{ data: string }>();
  return row?.data ?? '';
}

const isUsed = (content: string, key: string): boolean => content.includes(`"upload:${key}"`);

async function listAll(bucket: R2Bucket): Promise<R2Listed[]> {
  const all: R2Listed[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ cursor });
    all.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return all;
}

/** "mabc12-pool-at-dusk.webp" is listed as "pool at dusk". */
const nameOf = (key: string): string => key.replace(/^[^-]+-/, '').replace(/\.[a-z0-9]+$/, '').replace(/-/g, ' ');

/** GET /api/admin/photos: every uploaded photo, newest first, and whether the saved content uses it. */
export async function onRequestGet({ env }: Ctx): Promise<Response> {
  if (!env.PHOTOS) return json({ connected: false, items: [] });
  const [content, files] = await Promise.all([siteContent(env), listAll(env.PHOTOS)]);
  const items = files
    .map((f) => ({ id: f.key, name: nameOf(f.key), size: f.size, at: f.uploaded.getTime(), used: isUsed(content, f.key) }))
    .sort((a, b) => b.at - a.at);
  return json({ connected: true, items });
}

/** POST /api/admin/photos?name=…: stores an uploaded photo; the body is the image itself. */
export async function onRequestPost({ request, env }: Ctx): Promise<Response> {
  if (!env.PHOTOS) return json({ error: 'no-storage' }, { status: 503 });
  const type = (request.headers.get('content-type') ?? '').split(';')[0];
  const ext = Object.hasOwn(TYPES, type) ? TYPES[type] : null;
  if (!ext) return json({ error: 'not-image' }, { status: 415 });
  const body = await request.arrayBuffer();
  if (!body.byteLength) return json({ error: 'not-image' }, { status: 400 });
  if (body.byteLength > MAX) return json({ error: 'too-big' }, { status: 413 });

  const name =
    (new URL(request.url).searchParams.get('name') ?? 'photo')
      .toLowerCase()
      .replace(/\.[a-z0-9]+$/, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'photo';
  const at = Date.now();
  // two files with one name, uploaded together, must not overwrite each other
  const key = `${at.toString(36)}${Math.random().toString(36).slice(2, 6)}-${name}.${ext}`;
  await env.PHOTOS.put(key, body, { httpMetadata: { contentType: type } });
  return json({ id: key, name: nameOf(key), size: body.byteLength, at, used: false });
}

/** DELETE /api/admin/photos with { ids }: deletes photos for good. Photos the saved content uses are kept and reported back. */
export async function onRequestDelete({ request, env }: Ctx): Promise<Response> {
  if (!env.PHOTOS) return json({ error: 'no-storage' }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = body?.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > MAX_DELETE || !ids.every((k) => typeof k === 'string' && k)) {
    return json({ error: 'invalid' }, { status: 400 });
  }
  const content = await siteContent(env);
  const kept = ids.filter((k) => isUsed(content, k));
  const deleted = ids.filter((k) => !isUsed(content, k));
  if (deleted.length) await env.PHOTOS.delete(deleted);
  return json({ deleted, kept });
}
