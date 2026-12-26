import { Locale } from '../i18n/locale';

/** Bumped when the shape below changes, so an old export can be recognised. */
export const CMS_SCHEMA = 1;

/** The editable parts of the brand: contact details, not the logo artwork. */
export interface BrandOverrides {
  name?: string;
  wordmarkLead?: string;
  wordmarkTail?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  address?: string[];
}

/**
 * Everything the admin panel has changed, and nothing it has not.
 *
 * The site's own files stay the defaults; this document is laid over them at
 * start-up. Keeping only the differences means an untouched key keeps
 * following the code (a fixed typo in en.json still arrives), and "revert" is
 * just deleting an entry.
 */
export interface CmsDocument {
  schema: number;
  updatedAt: string | null;
  /** locale → key → phrase. Only the phrases that differ from the JSON files. */
  translations: Partial<Record<Locale, Record<string, string>>>;
  /** collection id → the whole edited list. Absent means "as shipped". */
  collections: Record<string, unknown[]>;
  /**
   * Original asset path → what to show instead, everywhere it is used.
   * The value is a URL, a site path, or `upload:<id>` for a file added in the panel.
   */
  media: Record<string, string>;
  brand: BrandOverrides;
  seo: SeoOverrides;
}

/** The team's own words for search results and shared links; anything empty is written automatically. */
export interface SeoOverrides {
  /** page id (see core/site/pages.ts) → what differs */
  pages?: Record<string, { title?: string; description?: string; photo?: string }>;
  /** For pages without a photo of their own. */
  photo?: string;
  /** Google Search Console's verification code. */
  googleCode?: string;
}

export function emptyDocument(): CmsDocument {
  return { schema: CMS_SCHEMA, updatedAt: null, translations: {}, collections: {}, media: {}, brand: {}, seo: {} };
}

/** A file added through the panel. Locally the bytes live in IndexedDB; on Cloudflare in R2, without `blob` here. */
export interface MediaUpload {
  id: string;
  name: string;
  type?: string;
  size: number;
  width?: number;
  height?: number;
  createdAt: string;
  blob?: Blob;
}

/** What an export file holds: the document, plus every upload it refers to. */
export interface CmsExport {
  kind: 'apex-cms-export';
  schema: number;
  exportedAt: string;
  document: CmsDocument;
  uploads: (Omit<MediaUpload, 'blob'> & { dataUrl: string })[];
}

export const UPLOAD_PREFIX = 'upload:';
