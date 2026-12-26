import { Ctx, json } from '../../../server/env';

type Row = Record<string, unknown> & { details: string; mailed: number; read_at: number | null };

/** GET /api/admin/enquiries: the latest messages from the site's forms. With ?count: only how many are unread. */
export async function onRequestGet({ request, env }: Ctx): Promise<Response> {
  if (new URL(request.url).searchParams.has('count')) {
    const row = await env.DB.prepare('SELECT COUNT(*) AS unread FROM enquiries WHERE read_at IS NULL').first<{ unread: number }>();
    return json({ unread: row?.unread ?? 0 });
  }
  const { results } = await env.DB.prepare(
    'SELECT id, at, kind, name, email, phone, message, details, plan, locale, mailed, read_at FROM enquiries ORDER BY at DESC LIMIT 500',
  ).all<Row>();
  return json(results.map(({ read_at, details, mailed, ...r }) => ({ ...r, details: JSON.parse(details), mailed: !!mailed, readAt: read_at })));
}

const validId = (id: unknown): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0;

/** PATCH /api/admin/enquiries with { id, read }: marks one message as read or unread, for the whole team. */
export async function onRequestPatch({ request, env }: Ctx): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { id?: unknown; read?: unknown } | null;
  if (!validId(body?.id) || typeof body?.read !== 'boolean') return json({ error: 'invalid' }, { status: 400 });
  // the first opening counts
  await env.DB.prepare(body.read ? 'UPDATE enquiries SET read_at = COALESCE(read_at, ?) WHERE id = ?' : 'UPDATE enquiries SET read_at = ? WHERE id = ?')
    .bind(body.read ? Date.now() : null, body.id)
    .run();
  return json({ id: body.id, read: body.read });
}

/** DELETE /api/admin/enquiries with { id }: deletes one message for good. The email already sent is not affected. */
export async function onRequestDelete({ request, env }: Ctx): Promise<Response> {
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const id = body?.id;
  if (!validId(id)) return json({ error: 'invalid' }, { status: 400 });
  await env.DB.prepare('DELETE FROM enquiries WHERE id = ?').bind(id).run();
  return json({ deleted: id });
}
