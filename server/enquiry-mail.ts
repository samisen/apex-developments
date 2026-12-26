import { DETAIL_LABELS, Enquiry, KIND_LABELS, LANGUAGE_LABELS, planPath, replyTo, whatsappTo } from '../src/app/core/enquiries/enquiry';
import { ADMIN_HOST, SITE_URL } from '../src/app/core/site/hosts';

/**
 * The email the team gets for an enquiry. Email programs know little CSS, so
 * it is laid out with tables and inline styles, without pictures or web fonts.
 * Everything a visitor typed is escaped.
 */
export type EnquiryMail = Omit<Enquiry, 'id' | 'at' | 'mailed' | 'readAt'>;

const INBOX = `https://${ADMIN_HOST}/admin/enquiries`;

const esc = (v: string): string =>
  v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const lines = (v: string): string => esc(v).replace(/\r?\n/g, '<br>');

const SANS = "font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
const SERIF = "font-family:'Playfair Display',Georgia,'Times New Roman',serif;";
const INK = '#1f2624';
const BRAND = '#0e7364';
const GREY = '#5f6966';
const SAND = '#f7f4ec';
const LINE = '#e8e2d4';

const button = (href: string, label: string, solid: boolean): string =>
  `<td style="padding:0 10px 10px 0;"><a href="${esc(href)}" style="display:inline-block;padding:11px 20px;border:1px solid ${BRAND};border-radius:10px;${
    solid ? `background:${BRAND};color:#ffffff;` : `background:#ffffff;color:${BRAND};`
  }${SANS}font-size:15px;line-height:20px;font-weight:600;text-decoration:none;">${label}</a></td>`;

const block = (inner: string, top = 26): string => `<tr><td class="pad" style="padding:${top}px 32px 0;">${inner}</td></tr>`;

const heading = (text: string): string =>
  `<h2 style="margin:0 0 6px;${SANS}font-size:14px;line-height:20px;font-weight:700;color:${BRAND};">${esc(text)}</h2>`;

export function enquiryHtml(e: EnquiryMail): string {
  const chat = whatsappTo(e.phone);
  const contact = [
    `<a href="mailto:${esc(e.email)}" style="color:${BRAND};">${esc(e.email)}</a>`,
    e.phone && esc(e.phone),
    `Reads the site in ${esc(LANGUAGE_LABELS[e.locale]?.en ?? 'English')}`,
  ].filter(Boolean).join('<br>');
  const rows = e.details
    .map(
      (d) =>
        `<tr><td valign="top" width="150" style="width:150px;padding:9px 12px 9px 0;border-top:1px solid ${LINE};${SANS}font-size:14px;line-height:21px;color:${GREY};">${esc(DETAIL_LABELS[d.id]?.en ?? d.id)}</td>` +
        `<td valign="top" style="padding:9px 0;border-top:1px solid ${LINE};${SANS}font-size:15px;line-height:21px;color:${INK};">${esc(d.value)}</td></tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>${esc(KIND_LABELS[e.kind].en)}</title>
<style>@media (max-width:480px){.pad{padding-left:20px!important;padding-right:20px!important}.outer{padding:0!important}.card{border-radius:0!important}}</style></head>
<body style="margin:0;padding:0;background:${SAND};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${SAND};"><tr><td class="outer" align="center" style="padding:28px 12px;">
<table role="presentation" class="card" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:620px;background:#ffffff;border-radius:16px;overflow:hidden;">
<tr><td class="pad" style="padding:20px 32px;background:${BRAND};${SERIF}font-size:20px;line-height:26px;color:#ffffff;">Apex <span style="opacity:.8;">Developments</span></td></tr>
${block(
  `<p style="margin:0 0 4px;${SANS}font-size:15px;line-height:22px;color:${GREY};">${esc(KIND_LABELS[e.kind].en)}</p>` +
    `<h1 style="margin:0 0 10px;${SERIF}font-size:32px;line-height:38px;font-weight:400;color:${INK};">${esc(e.name)}</h1>` +
    `<p style="margin:0 0 18px;${SANS}font-size:15px;line-height:24px;color:${INK};">${contact}</p>` +
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${button(replyTo(e), 'Reply by email', true)}${chat ? button(chat, 'WhatsApp', false) : ''}${
      e.plan ? button(SITE_URL + planPath(e.plan), 'Open the design', false) : ''
    }</tr></table>`,
  28,
)}
${e.message ? block(`<div style="padding:16px 18px;background:${SAND};border-radius:12px;">${heading('Message')}<p style="margin:0;${SANS}font-size:15px;line-height:23px;color:${INK};">${lines(e.message)}</p></div>`, 16) : ''}
${rows ? block(`${heading(e.kind === 'villa' ? 'The design' : 'Details')}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>`) : ''}
<tr><td class="pad" style="padding:28px 32px 28px;${SANS}font-size:13px;line-height:20px;color:${GREY};">Replying to this email also goes straight to ${esc(e.name)}.<br><a href="${INBOX}" style="color:${BRAND};">See all enquiries in the admin panel</a></td></tr>
</table></td></tr></table></body></html>`;
}

/** The same message for programs that do not show HTML. */
export function enquiryText(e: EnquiryMail): string {
  return [
    `${KIND_LABELS[e.kind].en} from ${e.name}`,
    [e.email, e.phone].filter(Boolean).join('\n'),
    e.message,
    e.details.map((d) => `${DETAIL_LABELS[d.id]?.en ?? d.id}: ${d.value}`).join('\n'),
    e.plan && `The design: ${SITE_URL}${planPath(e.plan)}`,
    `—\nReply to this email to answer ${e.name} directly.\nAll enquiries: ${INBOX}`,
  ].filter(Boolean).join('\n\n');
}
