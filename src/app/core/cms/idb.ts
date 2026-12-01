/**
 * The smallest useful wrapper over IndexedDB.
 *
 * IndexedDB rather than localStorage because both of the things kept locally
 * outgrow localStorage quickly: an uploaded photo is a few hundred kilobytes,
 * and a month of analytics events is thousands of rows. localStorage stops at
 * about five megabytes and blocks the page while it writes; IndexedDB has room
 * for both and works off the main thread.
 */
export interface StoreSpec {
  name: string;
  keyPath: string;
  indexes?: { name: string; keyPath: string }[];
}

export class Idb {
  private db: Promise<IDBDatabase> | null = null;

  constructor(
    private readonly name: string,
    private readonly version: number,
    private readonly stores: StoreSpec[],
  ) {}

  /** False in environments without IndexedDB (SSR, some locked-down browsers). */
  static get available(): boolean {
    return typeof indexedDB !== 'undefined';
  }

  private open(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    this.db = new Promise((resolve, reject) => {
      const req = indexedDB.open(this.name, this.version);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const spec of this.stores) {
          if (db.objectStoreNames.contains(spec.name)) continue;
          const store = db.createObjectStore(spec.name, { keyPath: spec.keyPath });
          for (const idx of spec.indexes ?? []) store.createIndex(idx.name, idx.keyPath);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.db;
  }

  private async run<T>(
    store: string,
    mode: IDBTransactionMode,
    fn: (s: IDBObjectStore) => IDBRequest<T> | void,
  ): Promise<T> {
    const db = await this.open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req ? req.result : (undefined as T));
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  get<T>(store: string, key: IDBValidKey): Promise<T | undefined> {
    return this.run<T | undefined>(store, 'readonly', (s) => s.get(key));
  }

  getAll<T>(store: string): Promise<T[]> {
    return this.run<T[]>(store, 'readonly', (s) => s.getAll());
  }

  /** Every row whose index value falls inside the range. */
  range<T>(store: string, index: string, range: IDBKeyRange): Promise<T[]> {
    return this.run<T[]>(store, 'readonly', (s) => s.index(index).getAll(range));
  }

  put<T>(store: string, value: T): Promise<void> {
    return this.run<void>(store, 'readwrite', (s) => {
      s.put(value);
    });
  }

  putMany<T>(store: string, values: T[]): Promise<void> {
    return this.run<void>(store, 'readwrite', (s) => {
      for (const v of values) s.put(v);
    });
  }

  delete(store: string, key: IDBValidKey): Promise<void> {
    return this.run<void>(store, 'readwrite', (s) => {
      s.delete(key);
    });
  }

  clear(store: string): Promise<void> {
    return this.run<void>(store, 'readwrite', (s) => {
      s.clear();
    });
  }

  count(store: string): Promise<number> {
    return this.run<number>(store, 'readonly', (s) => s.count());
  }
}
