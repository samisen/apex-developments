import { Injectable } from '@angular/core';
import { CmsDocument, MediaUpload, emptyDocument } from './cms.types';
import { api } from '../backend/api';
import { Idb } from './idb';

/**
 * Where the panel's changes are kept: this browser's IndexedDB on localhost,
 * Cloudflare (D1 and R2, through /api) everywhere else. app.config.ts picks
 * one; nothing above this class knows which.
 */
export abstract class ContentStore {
  abstract readonly mode: 'local' | 'cloud' | 'build';

  abstract load(): Promise<CmsDocument>;
  /**
   * Saves the document and returns the time it was saved. `doc.updatedAt` is
   * the version the change started from: a shared store refuses to overwrite a
   * newer one.
   */
  abstract save(doc: CmsDocument): Promise<string>;

  abstract listUploads(): Promise<MediaUpload[]>;
  /** Keeps a photo and returns it as stored, which may be under another id. */
  abstract putUpload(upload: MediaUpload): Promise<MediaUpload>;
  abstract deleteUpload(id: string): Promise<void>;
  /** The address of an upload, where uploads have one. */
  uploadUrl(_id: string): string | null {
    return null;
  }
}

const DOC_KEY = 'document';

@Injectable()
export class LocalContentStore extends ContentStore {
  readonly mode = 'local' as const;

  private readonly idb = new Idb('apex-cms', 1, [
    { name: 'kv', keyPath: 'id' },
    { name: 'uploads', keyPath: 'id' },
  ]);

  async load(): Promise<CmsDocument> {
    if (!Idb.available) return emptyDocument();
    try {
      const row = await this.idb.get<{ id: string; value: CmsDocument }>('kv', DOC_KEY);
      return { ...emptyDocument(), ...(row?.value ?? {}) };
    } catch (err) {
      console.error('[cms] could not read local changes', err);
      return emptyDocument();
    }
  }

  async save(doc: CmsDocument): Promise<string> {
    const updatedAt = new Date().toISOString();
    await this.idb.put('kv', { id: DOC_KEY, value: { ...doc, updatedAt } });
    return updatedAt;
  }

  async listUploads(): Promise<MediaUpload[]> {
    if (!Idb.available) return [];
    try {
      return await this.idb.getAll<MediaUpload>('uploads');
    } catch {
      return [];
    }
  }

  async putUpload(upload: MediaUpload): Promise<MediaUpload> {
    await this.idb.put('uploads', upload);
    return upload;
  }

  deleteUpload(id: string): Promise<void> {
    return this.idb.delete('uploads', id);
  }
}

/** One stored photo, as /api/admin/photos lists it. */
interface StoredPhoto {
  id: string;
  name: string;
  size: number;
  at: number;
}

const asUpload = (p: StoredPhoto): MediaUpload => ({ id: p.id, name: p.name, size: p.size, createdAt: new Date(p.at).toISOString() });

@Injectable()
export class CloudContentStore extends ContentStore {
  readonly mode = 'cloud' as const;

  async load(): Promise<CmsDocument> {
    try {
      // the page is on screen already; do not hold it up for a slow answer
      const doc = await api<Partial<CmsDocument>>('content', { cache: 'no-cache', signal: AbortSignal.timeout(6000) });
      return { ...emptyDocument(), ...doc };
    } catch (err) {
      console.error('[cms] could not read the saved changes', err);
      return emptyDocument();
    }
  }

  async save(doc: CmsDocument): Promise<string> {
    const { updatedAt } = await api<{ updatedAt: string }>('admin/content', {
      method: 'PUT',
      body: JSON.stringify({ base: doc.updatedAt, document: doc }),
    });
    return updatedAt;
  }

  async listUploads(): Promise<MediaUpload[]> {
    const { connected, items } = await api<{ connected: boolean; items: StoredPhoto[] }>('admin/photos');
    if (!connected) throw new Error('no-storage');
    return items.map(asUpload);
  }

  async putUpload(upload: MediaUpload): Promise<MediaUpload> {
    const stored = await api<StoredPhoto>(`admin/photos?name=${encodeURIComponent(upload.name)}`, {
      method: 'POST',
      headers: { 'content-type': upload.type ?? 'image/jpeg' },
      body: upload.blob,
    });
    return { ...asUpload(stored), width: upload.width, height: upload.height };
  }

  async deleteUpload(id: string): Promise<void> {
    const { kept } = await api<{ kept: string[] }>('admin/photos', { method: 'DELETE', body: JSON.stringify({ ids: [id] }) });
    if (kept.length) throw new Error('in-use');
  }

  override uploadUrl(id: string): string {
    return `/photos/${id}`;
  }
}
