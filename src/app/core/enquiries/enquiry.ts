/**
 * What the site's two forms send, and how the team reads it: in the panel and
 * in the email. The server imports this file, so it must not need Angular.
 */
export type EnquiryKind = 'contact' | 'villa';

export interface EnquiryDetail {
  /** One of DETAIL_LABELS. */
  id: string;
  /** In English, whatever language the visitor was reading. */
  value: string;
}

export interface EnquiryMessage {
  kind: EnquiryKind;
  name: string;
  email: string;
  phone: string;
  /** What the visitor wrote themselves. */
  message: string;
  details: EnquiryDetail[];
  /** The villa editor's plan code; it opens the drawing the visitor made. */
  plan: string;
  /** The language the visitor was reading, which is the one to answer in. */
  locale: string;
  /** The honeypot field: people leave it empty. */
  website: string;
}

export interface Enquiry extends Omit<EnquiryMessage, 'website'> {
  id: number;
  at: number;
  /** Whether the email to the team went out; null where there is no email (local preview). */
  mailed: boolean | null;
  /** When the team first opened it; null while unread. */
  readAt: number | null;
}

type Words = { en: string; tr: string };

export const KIND_LABELS: Record<EnquiryKind, Words> = {
  contact: { en: 'Contact form', tr: 'İletişim formu' },
  villa: { en: 'Villa design', tr: 'Villa tasarımı' },
};

export const LANGUAGE_LABELS: Record<string, Words> = {
  en: { en: 'English', tr: 'İngilizce' },
  fr: { en: 'French', tr: 'Fransızca' },
  tr: { en: 'Turkish', tr: 'Türkçe' },
};

export const DETAIL_LABELS: Record<string, Words> = {
  use: { en: 'Intended use', tr: 'Kullanım amacı' },
  country: { en: 'Country', tr: 'Ülke' },
  budget: { en: 'Budget', tr: 'Bütçe' },
  timeline: { en: 'Timeline', tr: 'Zamanlama' },
  area: { en: 'Area', tr: 'Bölge' },
  style: { en: 'Style', tr: 'Stil' },
  bedrooms: { en: 'Bedrooms', tr: 'Yatak odası' },
  storeys: { en: 'Storeys', tr: 'Kat' },
  built: { en: 'Built area', tr: 'Kapalı alan' },
  land: { en: 'Land', tr: 'Arsa' },
  pool: { en: 'Pool', tr: 'Havuz' },
  finish: { en: 'Finish', tr: 'Malzeme seviyesi' },
  options: { en: 'Options', tr: 'Ek seçenekler' },
  total: { en: 'Estimated total', tr: 'Tahmini toplam' },
  yield: { en: 'Net yield (model)', tr: 'Net getiri (model)' },
  nights: { en: 'Nights a year', tr: 'Yılda gece' },
  rate: { en: 'Nightly rate', tr: 'Gecelik fiyat' },
};

export const PLAN = /^[\w.~<>+-]{1,400}$/;

export const planPath = (plan: string): string => `/design-your-villa#plan=${encodeURIComponent(plan)}`;

export const replyTo = (e: Pick<Enquiry, 'email' | 'kind'>): string =>
  `mailto:${encodeURIComponent(e.email).replace('%40', '@')}?subject=${encodeURIComponent(
    e.kind === 'villa' ? 'Your villa design — Apex Developments' : 'Your enquiry — Apex Developments',
  )}`;

/** A WhatsApp chat, when the number is written with its country code. */
export function whatsappTo(phone: string): string | null {
  const digits = phone.replace(/^\s*00/, '+').replace(/[^\d+]/g, '');
  return /^\+\d{8,15}$/.test(digits) ? `https://wa.me/${digits.slice(1)}` : null;
}
