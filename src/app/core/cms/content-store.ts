import { Injectable } from '@angular/core';
import { CmsDocument, MediaUpload, emptyDocument } from './cms.types';
import { Idb } from './idb';

/**
 * Where the panel's changes are kept.
 *
 * This is the seam Supabase plugs into. Today `LocalContentStore` keeps
 * everything in this browser's IndexedDB; a `SupabaseContentStore` will read
 * and write the `cms_document` row and the `cms-media` storage bucket
 * described in `supabase/schema.sql`, and nothing above this class changes.
 * Swap the provider in `app.config.ts` when that day comes.
 */
export abstract class ContentStore {
  /** Human-readable, for the panel's "where is this saved" line. */
  abstract readonly mode: 'local' | 'supabase';

  abstract load(): Promise<CmsDocument>;
  abstract save(doc: CmsDocument): Promise<void>;

  abstract listUploads(): Promise<MediaUpload[]>;
  abstract putUpload(upload: MediaUpload): Promise<void>;
  abstract deleteUpload(id: string): Promise<void>;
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

  async save(doc: CmsDocument): Promise<void> {
    await this.idb.put('kv', { id: DOC_KEY, value: doc });
  }

  async listUploads(): Promise<MediaUpload[]> {
    if (!Idb.available) return [];
    try {
      return await this.idb.getAll<MediaUpload>('uploads');
    } catch {
      return [];
    }
  }

  putUpload(upload: MediaUpload): Promise<void> {
    return this.idb.put('uploads', upload);
  }

  deleteUpload(id: string): Promise<void> {
    return this.idb.delete('uploads', id);
  }
}
