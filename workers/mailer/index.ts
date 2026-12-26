/**
 * apex-mailer: emails the team when someone sends an enquiry form.
 *
 * Pages Functions cannot send email themselves, so the site calls this Worker
 * through a service binding (MAILER). It has no public address: workers.dev
 * and routes are off, so only the site can reach it. It sends with
 * Cloudflare Email Sending from the site's own domain, to fixed addresses:
 * CONTACT_TO, separated by commas. Each must be a verified destination address
 * on the free plan. Personal addresses are kept in the dashboard, not here.
 *
 * Deploy: npx wrangler deploy --config workers/mailer/wrangler.jsonc, or paste
 * the built JavaScript into the Worker's editor in the dashboard.
 */

interface Env {
  EMAIL: { send(message: Record<string, unknown>): Promise<{ messageId: string }> };
  CONTACT_TO?: string;
  CONTACT_FROM?: string;
}

// used when the Worker has no CONTACT_TO / CONTACT_FROM variables (as when made in the dashboard)
const TO = 'hello@apexdevelopments.id';
const FROM = 'website@apexdevelopments.id';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== 'POST') return new Response('Not found', { status: 404 });
    const body = (await request.json().catch(() => null)) as {
      subject?: string;
      text?: string;
      /** The same message with a layout; programs that cannot show it use the text. */
      html?: string;
      replyTo?: { email: string; name: string };
    } | null;
    if (!body?.subject || !body.text) return new Response('bad request', { status: 400 });
    const message = {
      from: { email: env.CONTACT_FROM || FROM, name: 'Apex Developments website' },
      subject: body.subject.slice(0, 200),
      text: body.text,
      ...(body.html ? { html: body.html } : {}),
      ...(body.replyTo?.email ? { replyTo: { email: body.replyTo.email, name: body.replyTo.name || body.replyTo.email } } : {}),
    };
    // one email each: an address with a problem does not hold up the others,
    // and nobody sees who else gets it
    const to = [...new Set((env.CONTACT_TO || TO).split(',').map((a) => a.trim()).filter(Boolean))];
    const results = await Promise.allSettled(to.map(async (address) => env.EMAIL.send({ to: address, ...message })));
    const failed = results.flatMap((r, i) => (r.status === 'rejected' ? [{ at: i + 1, error: r.reason?.code ?? 'error', message: r.reason?.message }] : []));
    if (failed.length) console.error('not sent to every address', JSON.stringify(failed));
    const sent = to.length - failed.length;
    return Response.json({ sent, failed }, { status: sent ? 200 : 502 });
  },
};
