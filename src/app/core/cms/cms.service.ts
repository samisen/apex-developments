import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { AREA_MAP } from '../data';
import { CatalogService } from '../catalog.service';
import { BRAND } from '../brand';
import { grossYieldPct, netYieldPct } from '../yield-model';
import { Locale } from '../i18n/locale';
import { COLLECTIONS, COLLECTION_MAP } from './collections';
import { ContentStore } from './content-store';
import {
  BrandOverrides,
  CMS_SCHEMA,
  CmsDocument,
  CmsExport,
  MediaUpload,
  SeoOverrides,
  UPLOAD_PREFIX,
  emptyDocument,
} from './cms.types';

type Row = Record<string, unknown>;

const clone = <T>(v: T): T => structuredClone(v);

/**
 * The lists and contact details exactly as the code ships them, captured
 * before anything applies. Kept for the whole program, not per app: the build
 * starts the site once for every page it writes, on the same arrays.
 */
const originals = new Map<string, Row[]>();
let originalBrand: BrandOverrides | null = null;

/**
 * Lays the admin panel's changes over the site.
 *
 * At start-up it reads the change document from the store and applies it:
 * edited lists replace the shipped ones in place (so every page that imported
 * them sees the edit without knowing the panel exists), replaced images are
 * swapped wherever they appear, and edited phrases are merged into the
 * dictionaries by the I18nService.
 *
 * The panel edits the *authored* values — paths, `upload:` ids, keys — and
 * this service resolves them into what the browser can show when it applies.
 */
@Injectable({ providedIn: 'root' })
export class CmsService {
  private readonly store = inject(ContentStore);
  private readonly injector = inject(Injector);

  private readonly docState = signal<CmsDocument>(emptyDocument());
  private readonly uploadState = signal<MediaUpload[]>([]);
  private readonly objectUrls = new Map<string, string>();

  readonly doc = this.docState.asReadonly();
  readonly uploads = this.uploadState.asReadonly();
  readonly mode = this.store.mode;

  /** Bumped whenever applied content changes, for anything that caches it. */
  readonly revision = signal(0);

  readonly changeCount = computed(() => {
    const d = this.docState();
    const phrases = Object.values(d.translations).reduce((n, m) => n + Object.keys(m ?? {}).length, 0);
    return {
      phrases,
      collections: Object.keys(d.collections).length,
      media: Object.keys(d.media).length,
      brand: Object.keys(d.brand).length,
      total: phrases + Object.keys(d.collections).length + Object.keys(d.media).length + Object.keys(d.brand).length + Object.keys(d.seo).length,
    };
  });

  async init(): Promise<void> {
    if (!originals.size) for (const c of COLLECTIONS) originals.set(c.id, clone(c.target));
    originalBrand ??= {
      name: BRAND.name,
      wordmarkLead: BRAND.wordmarkLead,
      wordmarkTail: BRAND.wordmarkTail,
      email: BRAND.email,
      phone: BRAND.phone,
      whatsapp: BRAND.whatsapp,
      address: [...BRAND.address],
    };

    // visitors never need the list of uploads where they have an address of their own
    const [doc, uploads] = await Promise.all([this.store.load(), this.mode === 'local' ? this.store.listUploads() : []]);
    this.setUploads(uploads);
    this.docState.set(doc);
    this.apply();
  }

  /** For the panel: what is stored now. */
  async refreshUploads(): Promise<void> {
    this.setUploads(await this.store.listUploads());
  }

  /* ------------------------------------------------------------ reading -- */

  /** Phrases the panel changed in one language. */
  translations(locale: Locale): Record<string, string> {
    return this.docState().translations[locale] ?? {};
  }

  /** The authored list: the edit if there is one, otherwise what the code ships. */
  collection(id: string): Row[] {
    return clone((this.docState().collections[id] as Row[] | undefined) ?? originals.get(id) ?? []);
  }

  original(id: string): Row[] {
    return clone(originals.get(id) ?? []);
  }

  isCollectionEdited(id: string): boolean {
    return id in this.docState().collections;
  }

  brand(): Required<BrandOverrides> {
    return { ...(originalBrand as Required<BrandOverrides>), ...this.docState().brand };
  }

  defaultBrand(): Required<BrandOverrides> {
    return clone(originalBrand) as Required<BrandOverrides>;
  }

  /**
   * What the browser should load for an authored path or ref: a replaced
   * asset's replacement, an upload's object URL, or the path itself.
   */
  resolve(ref: string | null | undefined): string {
    if (!ref) return '';
    const swapped = this.docState().media[ref] ?? ref;
    if (swapped.startsWith(UPLOAD_PREFIX)) {
      const id = swapped.slice(UPLOAD_PREFIX.length);
      return this.objectUrls.get(id) ?? this.store.uploadUrl(id) ?? '';
    }
    return swapped;
  }

  /** Every asset path the site uses, with where it is used — for the media library. */
  usage(): Map<string, string[]> {
    const map = new Map<string, string[]>();
    const add = (path: string, where: string) => {
      if (!isAsset(path)) return;
      const list = map.get(path) ?? [];
      if (!list.includes(where)) list.push(where);
      map.set(path, list);
    };
    for (const c of COLLECTIONS) {
      for (const row of this.collection(c.id)) {
        walkStrings(row, (s) => add(s, c.id));
      }
    }
    for (const slot of TEMPLATE_MEDIA) add(slot.path, slot.where);
    return map;
  }

  /* ------------------------------------------------------------ writing -- */

  async setTranslations(locale: Locale, entries: Record<string, string | null>): Promise<void> {
    await this.mutate((d) => {
      const map = { ...(d.translations[locale] ?? {}) };
      for (const [key, value] of Object.entries(entries)) {
        if (value === null) delete map[key];
        else map[key] = value;
      }
      d.translations[locale] = map;
    });
    await this.reloadPhrases();
  }

  /**
   * Saves an edited list together with the phrases edited alongside it, in
   * one write. A phrase set to `null` goes back to following the JSON file.
   */
  async saveCollection(
    id: string,
    rows: Row[],
    phrases: Partial<Record<Locale, Record<string, string | null>>> = {},
  ): Promise<void> {
    await this.mutate((d) => {
      d.collections[id] = clone(rows);
      for (const [locale, entries] of Object.entries(phrases) as [Locale, Record<string, string | null>][]) {
        const map = { ...(d.translations[locale] ?? {}) };
        for (const [key, value] of Object.entries(entries)) {
          if (value === null) delete map[key];
          else map[key] = value;
        }
        d.translations[locale] = map;
      }
    });
    if (Object.keys(phrases).length) await this.reloadPhrases();
  }

  async resetCollection(id: string): Promise<void> {
    await this.mutate((d) => {
      delete d.collections[id];
    });
  }

  async setMedia(path: string, ref: string | null): Promise<void> {
    await this.mutate((d) => {
      if (ref === null || ref === path) delete d.media[path];
      else d.media[path] = ref;
    });
  }

  async setBrand(brand: BrandOverrides): Promise<void> {
    await this.mutate((d) => {
      const out: BrandOverrides = {};
      const base = originalBrand as Record<string, unknown>;
      for (const [k, v] of Object.entries(brand)) {
        if (JSON.stringify(v) !== JSON.stringify(base[k])) (out as Record<string, unknown>)[k] = v;
      }
      d.brand = out;
    });
  }

  async setSeo(seo: SeoOverrides): Promise<void> {
    await this.mutate((d) => {
      d.seo = clone(seo);
    });
  }

  /* ------------------------------------------------- editing on the page -- */

  /** Shows a document on the site without saving it. */
  async preview(doc: CmsDocument): Promise<void> {
    this.docState.set(clone(doc));
    this.apply();
    await this.reloadPhrases();
  }

  /** The same for a change of words only: the lists stay as they are, so nothing on the page starts over. */
  async previewPhrases(doc: CmsDocument): Promise<void> {
    this.docState.set(clone(doc));
    await this.reloadPhrases();
  }

  /** Saves a whole document, as the on-page editor leaves it, and returns it as stored. */
  async saveDocument(doc: CmsDocument): Promise<CmsDocument> {
    const next = clone(doc);
    next.updatedAt = await this.store.save(next);
    this.docState.set(next);
    this.apply();
    return clone(next);
  }

  /** Shrinks a photo to a web size, keeps it, and returns the ref to use. */
  async addUpload(file: File): Promise<string> {
    const prepared = await prepareImage(file);
    const upload: MediaUpload = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      name: file.name,
      createdAt: new Date().toISOString(),
      ...prepared,
    };
    const stored = await this.store.putUpload(upload);
    this.setUploads([...this.uploadState(), stored]);
    return UPLOAD_PREFIX + stored.id;
  }

  async deleteUpload(id: string): Promise<void> {
    await this.store.deleteUpload(id);
    const url = this.objectUrls.get(id);
    if (url) URL.revokeObjectURL(url);
    this.objectUrls.delete(id);
    this.uploadState.update((list) => list.filter((u) => u.id !== id));
    this.revision.update((v) => v + 1);
  }

  /** Throws every change away and returns the site to what the code ships. */
  async resetAll(): Promise<void> {
    await this.mutate((d) => Object.assign(d, emptyDocument(), { updatedAt: d.updatedAt }));
    await this.reloadPhrases();
  }

  /* ------------------------------------------------------ export/import -- */

  async exportFile(): Promise<Blob> {
    const uploads = await Promise.all(
      this.uploadState().map(async ({ blob, ...meta }) => ({
        ...meta,
        dataUrl: await toDataUrl(blob ?? (await (await fetch(this.resolve(UPLOAD_PREFIX + meta.id))).blob())),
      })),
    );
    const payload: CmsExport = {
      kind: 'apex-cms-export',
      schema: CMS_SCHEMA,
      exportedAt: new Date().toISOString(),
      document: this.docState(),
      uploads,
    };
    return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  }

  /** Replaces the local changes with the ones in an export file. */
  async importFile(file: File): Promise<void> {
    const data = JSON.parse(await file.text()) as Partial<CmsExport>;
    if (data.kind !== 'apex-cms-export' || !data.document) throw new Error('not-an-export');

    // a photo can get a new name when it is stored again; the document follows
    let document = JSON.stringify(data.document);
    const known = new Map(this.uploadState().map((u) => [u.id, u]));
    for (const { dataUrl, ...meta } of data.uploads ?? []) {
      if (known.has(meta.id)) continue;
      const stored = await this.store.putUpload({ ...meta, blob: fromDataUrl(dataUrl) });
      document = document.replaceAll(`"${UPLOAD_PREFIX}${meta.id}"`, `"${UPLOAD_PREFIX}${stored.id}"`);
      known.set(stored.id, stored);
    }
    this.setUploads([...known.values()]);

    const saved = this.docState().updatedAt;
    await this.mutate((d) => Object.assign(d, emptyDocument(), JSON.parse(document), { updatedAt: saved }));
    await this.reloadPhrases();
  }

  /* ----------------------------------------------------------- applying -- */

  private async mutate(fn: (d: CmsDocument) => void): Promise<void> {
    const next = clone(this.docState());
    fn(next);
    next.updatedAt = await this.store.save(next);
    this.docState.set(next);
    this.apply();
  }

  /** Writes the authored state, resolved, into the arrays the site renders. */
  private apply(): void {
    for (const c of COLLECTIONS) {
      const rows = this.collection(c.id).map((row) => this.resolveDeep(row));
      c.target.splice(0, c.target.length, ...rows);
    }

    // derived values the shipped data computes once at load
    for (const p of COLLECTION_MAP.get('projects')!.target) {
      const nightly = Number(p['nightlyRateUsd']);
      if (nightly > 0) {
        p['projectedGrossYield'] = grossYieldPct(nightly, Number(p['targetOccupancy']), Number(p['priceFromUsd']));
        p['projectedNetYield'] = netYieldPct(nightly, Number(p['targetOccupancy']), Number(p['priceFromUsd']));
      }
    }
    AREA_MAP.clear();
    for (const a of COLLECTION_MAP.get('areas')!.target) AREA_MAP.set(a['id'] as never, a as never);

    // a slide's responsive set only describes the photo it shipped with
    const shippedSlides = originals.get('heroSlides') ?? [];
    const authoredSlides = this.collection('heroSlides');
    COLLECTION_MAP.get('heroSlides')!.target.forEach((slide, i) => {
      const authored = authoredSlides[i]?.['image'] as string | undefined;
      const shipped = shippedSlides.find((s) => s['image'] === authored);
      const replaced = authored ? authored in this.docState().media : false;
      slide['srcset'] = shipped && !replaced ? shipped['srcset'] : '';
    });

    const brand = this.brand();
    Object.assign(BRAND as unknown as Record<string, unknown>, brand, {
      // the link forms of the two numbers follow the numbers themselves
      phoneHref: `tel:${brand.phone.replace(/[^\d+]/g, '')}`,
      whatsappDigits: brand.whatsapp.replace(/\D/g, '').replace(/^0+/, ''),
    });

    // the catalog keeps its own signal over the same arrays; hand it fresh ones
    const catalog = this.injector.get(CatalogService);
    catalog.projects.set([...(COLLECTION_MAP.get('projects')!.target as never[])]);
    catalog.areas.set([...(COLLECTION_MAP.get('areas')!.target as never[])]);

    this.revision.update((v) => v + 1);
  }

  private resolveDeep<T>(value: T): T {
    if (typeof value === 'string') {
      return (isAsset(value) || value.startsWith(UPLOAD_PREFIX) ? this.resolve(value) : value) as T;
    }
    if (Array.isArray(value)) return value.map((v) => this.resolveDeep(v)) as T;
    if (value && typeof value === 'object') {
      const out: Row = {};
      for (const [k, v] of Object.entries(value)) out[k] = this.resolveDeep(v);
      return out as T;
    }
    return value;
  }

  private setUploads(uploads: MediaUpload[]): void {
    for (const u of uploads) {
      if (u.blob && !this.objectUrls.has(u.id)) this.objectUrls.set(u.id, URL.createObjectURL(u.blob));
    }
    this.uploadState.set(uploads);
  }

  /** Set by the I18nService, which owns the dictionaries the phrases merge into. */
  private phraseListener: (() => Promise<void>) | null = null;

  onPhrasesChanged(fn: () => Promise<void>): void {
    this.phraseListener = fn;
  }

  private async reloadPhrases(): Promise<void> {
    await this.phraseListener?.();
  }
}

/* ---------------------------------------------------------------- helpers -- */

/** Images and videos written straight into a template, outside any list. */
export const TEMPLATE_MEDIA: { path: string; where: string }[] = [
  { path: 'media/villa-facade.jpg', where: 'page:opportunity' },
  { path: 'media/villa-facade.jpg', where: 'page:how-we-build' },
  { path: 'media/villa-pool-aerial.jpg', where: 'page:why-bali' },
  { path: 'media/villa-pool-clip.mp4', where: 'page:why-bali' },
  { path: 'media/villa-pool-clip-poster.jpg', where: 'page:why-bali' },
  { path: 'img/rice-ubud.jpg', where: 'page:locations' },
];

export function isAsset(s: string): boolean {
  return /^(img|media)\/[^\s]+\.(jpe?g|png|webp|gif|svg|avif|mp4|webm)$/i.test(s);
}

export function isVideo(s: string): boolean {
  return /\.(mp4|webm)$/i.test(s);
}

function walkStrings(value: unknown, fn: (s: string) => void): void {
  if (typeof value === 'string') fn(value);
  else if (Array.isArray(value)) value.forEach((v) => walkStrings(v, fn));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => walkStrings(v, fn));
}

/** Read here rather than with fetch(), which the site's security policy does not allow for data addresses. */
function fromDataUrl(url: string): Blob {
  const [head, body] = url.split(',');
  return new Blob([Uint8Array.from(atob(body), (c) => c.charCodeAt(0))], { type: /^data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg' });
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

const MAX_EDGE = 2000;

/** Photos are resized to at most 2000px on the long edge and re-encoded. */
async function prepareImage(file: File): Promise<Required<Pick<MediaUpload, 'blob' | 'type' | 'size' | 'width' | 'height'>>> {
  if (!file.type.startsWith('image/')) throw new Error('not-an-image');
  // vector and animated images would lose what they are by going through a canvas
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return { blob: file, type: file.type, size: file.size, width: 0, height: 0 };
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const type = file.type === 'image/png' && file.size < 600_000 ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode-failed'))), type, 0.86),
  );
  return { blob, type, size: blob.size, width, height };
}
