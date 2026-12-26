import { Ctx, json } from '../../server/env';
import { rebuildIfDue } from '../../server/rebuild';

/** GET /api/content: the team's saved changes, read by every visitor at start-up. */
export async function onRequestGet({ env, waitUntil }: Ctx): Promise<Response> {
  try {
    const { results } = await env.DB.prepare("SELECT id, data, updated_at FROM content WHERE id IN ('live', 'build')").all<{
      id: string;
      data: string;
      updated_at: string;
    }>();
    const live = results.find((r) => r.id === 'live');
    waitUntil(rebuildIfDue(env, live?.updated_at, results.find((r) => r.id === 'build')?.updated_at));
    return new Response(live?.data ?? '{"schema":1,"updatedAt":null}', {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache' },
    });
  } catch (e) {
    console.error('content', e);
    // the site shows its built-in content when the database is unavailable
    return json({ error: 'unavailable' }, { status: 503 });
  }
}
