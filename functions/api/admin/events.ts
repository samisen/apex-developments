import { Ctx, json } from '../../../server/env';

type Row = { id: string; t: number; type: string; vid: string; sid: string; path: string; data: string | null };

/** GET /api/admin/events?from=ms&to=ms: statistics events for the dashboard. With ?count: only how many are stored. */
export async function onRequestGet({ request, env }: Ctx): Promise<Response> {
  const q = new URL(request.url).searchParams;
  if (q.has('count')) return json(await env.DB.prepare('SELECT COUNT(*) AS count FROM events').first<{ count: number }>());
  const from = Number(q.get('from')) || 0;
  const to = Number(q.get('to')) || Date.now();
  // the newest are kept if a busy period has more than fit
  const { results } = await env.DB.prepare(
    'SELECT id, t, type, vid, sid, path, data FROM events WHERE t BETWEEN ? AND ? ORDER BY t DESC LIMIT 100000',
  )
    .bind(from, to)
    .all<Row>();
  return json(results.reverse().map(({ data, ...e }) => (data ? { ...e, data: JSON.parse(data) } : e)));
}

/** DELETE /api/admin/events: clears the statistics. */
export async function onRequestDelete({ env }: Ctx): Promise<Response> {
  await env.DB.prepare('DELETE FROM events').run();
  return new Response(null, { status: 204 });
}
