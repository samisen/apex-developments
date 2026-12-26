import { Ctx, Env, fromAnotherSite, json, readJson } from '../../server/env';
import { EnquiryMail, enquiryHtml, enquiryText } from '../../server/enquiry-mail';
import { clientTag } from '../../server/session';
import { DETAIL_LABELS, EnquiryDetail, EnquiryKind, KIND_LABELS, LANGUAGE_LABELS, PLAN } from '../../src/app/core/enquiries/enquiry';

/** Enquiries one visitor may send per hour. */
const PER_HOUR = 5;
const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const line = (v: unknown, max: number): string => text(v, max).replace(/\s+/g, ' ');

/**
 * POST /api/enquiries: the contact form or a design from the villa editor. It
 * is saved first, so nothing is lost if email fails, and then emailed to the
 * team through the apex-mailer Worker, with the visitor as Reply-To.
 */
export async function onRequestPost({ request, env, waitUntil }: Ctx): Promise<Response> {
  if (fromAnotherSite(request)) return json({ error: 'forbidden' }, { status: 403 });
  const body = (await readJson(request, 50_000)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') return json({ error: 'bad json' }, { status: 400 });
  // a field people never see: bots fill it in
  if (text(body['website'], 200)) return json({ ok: true }, { status: 201 });

  const kind = text(body['kind'], 20) as EnquiryKind;
  // one line: it goes into the subject of the email
  const name = line(body['name'], 120);
  const email = text(body['email'], 200);
  if (!Object.hasOwn(KIND_LABELS, kind) || name.length < 2 || !EMAIL.test(email)) return json({ error: 'invalid' }, { status: 400 });

  const details = (Array.isArray(body['details']) ? body['details'] : [])
    .slice(0, 30)
    .map((d: Record<string, unknown> | null): EnquiryDetail => ({ id: text(d?.['id'], 20), value: line(d?.['value'], 400) }))
    .filter((d) => Object.hasOwn(DETAIL_LABELS, d.id) && d.value);
  const plan = text(body['plan'], 400);
  const e: EnquiryMail = {
    kind, name, email, details,
    phone: line(body['phone'], 60),
    message: text(body['message'], 8000),
    plan: PLAN.test(plan) ? plan : '',
    locale: Object.hasOwn(LANGUAGE_LABELS, String(body['locale'])) ? String(body['locale']) : 'en',
  };

  const tag = await clientTag(request);
  const now = Date.now();
  const recent = await env.DB.prepare('SELECT count(*) AS n FROM enquiries WHERE tag = ? AND at > ?').bind(tag, now - 3_600_000).first<{ n: number }>();
  if ((recent?.n ?? 0) >= PER_HOUR) return json({ error: 'too-many' }, { status: 429 });

  const row = (await env.DB.prepare(
    'INSERT INTO enquiries (at, kind, name, email, phone, message, details, plan, locale, tag) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id',
  )
    .bind(now, kind, name, email, e.phone, e.message, JSON.stringify(details), e.plan, e.locale, tag)
    .first<{ id: number }>())!;

  waitUntil(mail(env, row.id, e));
  return json({ ok: true }, { status: 201 });
}

async function mail(env: Env, id: number, e: EnquiryMail): Promise<void> {
  if (!env.MAILER) return;
  try {
    const res = await env.MAILER.fetch('https://mailer/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        subject: `${KIND_LABELS[e.kind].en}: ${e.name}`,
        text: enquiryText(e),
        html: enquiryHtml(e),
        replyTo: { email: e.email, name: e.name },
      }),
    });
    if (res.ok) await env.DB.prepare('UPDATE enquiries SET mailed = 1 WHERE id = ?').bind(id).run();
    else console.error('mailer', res.status, await res.text());
  } catch (err) {
    console.error('mailer', err);
  }
}
