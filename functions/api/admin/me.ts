import { Ctx, json } from '../../../server/env';

/** GET /api/admin/me: who is signed in. */
export async function onRequestGet({ data }: Ctx<{ email: string }>): Promise<Response> {
  return json({ email: data.email });
}
