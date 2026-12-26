import { verifyAccess } from '../../../server/access';
import { Ctx, json } from '../../../server/env';
import { isVisitorHost } from '../../../src/app/core/site/hosts';
import { validSession } from '../../../server/session';

const OPEN = new Set(['/api/admin/login', '/api/admin/logout']);

/**
 * Everything under /api/admin needs a signed-in team member: the admin
 * password's session cookie, or Cloudflare Access if that is set up.
 * Requests that change something must also carry the X-Apex header, which
 * another site cannot add to a cross-site request.
 *
 * The public addresses are refused: the team signs in on the admin address.
 */
export async function onRequest(ctx: Ctx<{ email: string }>): Promise<Response> {
  const { request, env } = ctx;
  if (isVisitorHost(new URL(request.url).hostname)) return json({ error: 'wrong-address' }, { status: 403 });
  if (request.method !== 'GET' && request.method !== 'HEAD' && request.headers.get('x-apex') !== '1') {
    return json({ error: 'forbidden' }, { status: 403 });
  }
  if (OPEN.has(new URL(request.url).pathname)) return ctx.next();

  if (await validSession(env, request)) {
    ctx.data.email = 'team';
    return ctx.next();
  }
  const access = await verifyAccess(request, env);
  if (access.ok) {
    ctx.data.email = access.email;
    return ctx.next();
  }
  const configured = !!env.ADMIN_PASSWORD || access.reason !== 'not-configured';
  return json({ error: configured ? 'signed-out' : 'not-configured' }, { status: 401 });
}
