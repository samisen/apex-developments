import { Ctx, json } from '../../../server/env';
import { rebuildIfDue } from '../../../server/rebuild';

const HISTORY = 100;
const PARTS = ['translations', 'collections', 'media', 'brand', 'seo'] as const;

/**
 * PUT /api/admin/content with { base, document }: saves the team's changes for
 * every visitor and keeps the old version. `base` is the version the editor
 * started from; if someone else has saved since, nothing is written.
 */
export async function onRequestPut({ request, env, data, waitUntil }: Ctx<{ email: string }>): Promise<Response> {
  const text = await request.text();
  if (text.length > 1_900_000) return json({ error: 'too large' }, { status: 413 });
  let body: { base?: string | null; document?: Record<string, unknown> };
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: 'bad json' }, { status: 400 });
  }
  const doc = body?.document;
  const isMap = (v: unknown): boolean => typeof v === 'object' && v !== null && !Array.isArray(v);
  if (!isMap(doc) || doc!['schema'] !== 1 || !PARTS.every((p) => isMap(doc![p]))) return json({ error: 'not a content file' }, { status: 400 });

  const at = new Date().toISOString();
  const value = JSON.stringify({ schema: 1, updatedAt: at, ...Object.fromEntries(PARTS.map((p) => [p, doc![p]])) });
  // the WHERE makes checking and writing one step, so two people cannot both pass
  const saved = await env.DB.prepare(
    "INSERT INTO content (id, data, updated_at, updated_by) VALUES ('live', ?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by WHERE content.updated_at = ?4 RETURNING id",
  )
    .bind(value, at, data.email, body.base ?? '')
    .first();
  if (!saved) return json({ error: 'conflict' }, { status: 409 });
  await env.DB.batch([
    env.DB.prepare('INSERT INTO content_history (data, saved_at, saved_by) VALUES (?, ?, ?)').bind(value, at, data.email),
    env.DB.prepare('DELETE FROM content_history WHERE id <= (SELECT MAX(id) FROM content_history) - ?').bind(HISTORY),
  ]);
  const built = await env.DB.prepare("SELECT updated_at FROM content WHERE id = 'build'").first<{ updated_at: string }>();
  waitUntil(rebuildIfDue(env, at, built?.updated_at));
  return json({ updatedAt: at });
}
