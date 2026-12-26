import { Ctx, json } from '../../../server/env';
import { clientTag, newSession, passwordMatches, sessionCookie } from '../../../server/session';

/** Wrong passwords allowed from one place before a pause. */
const TRIES = 5;
const WINDOW_MS = 15 * 60_000;

/** POST /api/admin/login {password}: signs the team in with the admin password. */
export async function onRequestPost({ request, env }: Ctx): Promise<Response> {
  if (!env.ADMIN_PASSWORD) return json({ error: 'not-configured' }, { status: 503 });
  const tag = await clientTag(request);
  const since = Date.now() - WINDOW_MS;
  const row = await env.DB.prepare('SELECT count(*) AS n FROM login_failures WHERE tag = ? AND at > ?').bind(tag, since).first<{ n: number }>();
  if ((row?.n ?? 0) >= TRIES) {
    return json({ error: 'too-many' }, { status: 429 });
  }

  const body = (await request.json().catch(() => ({}))) as { password?: unknown };
  const password = typeof body.password === 'string' ? body.password : '';
  if (!(await passwordMatches(env, password))) {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO login_failures (tag, at) VALUES (?, ?)').bind(tag, Date.now()),
      env.DB.prepare('DELETE FROM login_failures WHERE at <= ?').bind(since),
    ]);
    return json({ error: 'wrong' }, { status: 401 });
  }
  await env.DB.prepare('DELETE FROM login_failures WHERE tag = ?').bind(tag).run();
  return json({ ok: true }, { headers: { 'set-cookie': sessionCookie(await newSession(env)) } });
}
