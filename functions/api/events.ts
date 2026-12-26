import { Ctx, fromAnotherSite, json, readJson } from '../../server/env';

const TYPES = new Set(['session_start', 'page_view', 'page_leave', 'section_view', 'click', 'cta', 'project_view', 'configurator']);
const MAX_BATCH = 100;

const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.length && v.length <= max ? v : null);

/** POST /api/events: a batch of anonymous statistics events from the site. */
export async function onRequestPost({ request, env }: Ctx): Promise<Response> {
  if (fromAnotherSite(request)) return json({ error: 'forbidden' }, { status: 403 });
  const body = await readJson(request, 200_000);
  if (!Array.isArray(body)) return json({ error: 'expected a list' }, { status: 400 });

  const now = Date.now();
  // Cloudflare knows the country; the address itself is not kept
  const country = request.headers.get('cf-ipcountry');
  const rows = body.slice(0, MAX_BATCH).flatMap((e: Record<string, unknown> | null) => {
    const t = typeof e?.['t'] === 'number' ? e['t'] : NaN;
    const id = str(e?.['id'], 40);
    const type = str(e?.['type'], 32);
    const vid = str(e?.['vid'], 40);
    const sid = str(e?.['sid'], 40);
    const path = str(e?.['path'], 300);
    // ignore malformed events and clocks more than a day off
    if (!id || !type || !TYPES.has(type) || !vid || !sid || !path || !(Math.abs(now - t) < 86_400_000)) return [];
    const given = e!['data'];
    let data = given && typeof given === 'object' && !Array.isArray(given) ? given : null;
    if (type === 'session_start' && country && /^[A-Z]{2}$/.test(country) && country !== 'XX') data = { ...data, country };
    const text = data ? JSON.stringify(data) : null;
    return [[id, Math.round(t), type, vid, sid, path, text && text.length <= 2000 ? text : null]];
  });
  if (rows.length) {
    // a batch sent twice (a page closing while it retries) counts once
    const insert = env.DB.prepare('INSERT OR IGNORE INTO events (id, t, type, vid, sid, path, data) VALUES (?, ?, ?, ?, ?, ?, ?)');
    await env.DB.batch(rows.map((r) => insert.bind(...r)));
  }
  return new Response(null, { status: 204 });
}
