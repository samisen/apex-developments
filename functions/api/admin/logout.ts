import { Ctx, json } from '../../../server/env';
import { sessionCookie } from '../../../server/session';

/** POST /api/admin/logout: ends the session. */
export async function onRequestPost(_: Ctx): Promise<Response> {
  return json({ ok: true }, { headers: { 'set-cookie': sessionCookie('', 0) } });
}
