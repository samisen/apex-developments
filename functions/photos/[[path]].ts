import { Ctx } from '../../server/env';

/** GET /photos/<key>: a photo the team uploaded. Keys never change, so it caches for a year. */
export async function onRequestGet({ env, params }: Ctx): Promise<Response> {
  const key = ([] as string[]).concat(params['path'] ?? []).join('/');
  if (!env.PHOTOS || !/^[a-z0-9][a-z0-9.\-]*$/.test(key)) return new Response('Not found', { status: 404 });
  const obj = await env.PHOTOS.get(key);
  if (!obj) return new Response('Not found', { status: 404 });
  return new Response(obj.body, {
    headers: {
      'content-type': obj.httpMetadata?.contentType ?? 'application/octet-stream',
      'cache-control': 'public, max-age=31536000, immutable',
      etag: obj.httpEtag,
      'x-content-type-options': 'nosniff',
    },
  });
}
