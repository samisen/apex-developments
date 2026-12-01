import { Injectable } from '@angular/core';
import { Idb } from '../cms/idb';
import { AnalyticsEvent, DateRange } from './analytics.types';

/**
 * Where events go.
 *
 * `LocalAnalyticsStore` keeps them in this browser, which means the dashboard
 * only ever sees the visits made from this browser. A `SupabaseAnalyticsStore`
 * will insert into `analytics_events` (insert-only for the public, readable by
 * admins) and query it back; the tracker and the dashboard stay as they are.
 */
export abstract class AnalyticsStore {
  abstract readonly mode: 'local' | 'supabase';
  abstract add(events: AnalyticsEvent[]): Promise<void>;
  abstract query(range: DateRange): Promise<AnalyticsEvent[]>;
  abstract count(): Promise<number>;
  /** `demoOnly` removes the generated sample rows and keeps real ones. */
  abstract clear(demoOnly?: boolean): Promise<void>;
}

@Injectable()
export class LocalAnalyticsStore extends AnalyticsStore {
  readonly mode = 'local' as const;

  private readonly idb = new Idb('apex-analytics', 1, [
    { name: 'events', keyPath: 'id', indexes: [{ name: 't', keyPath: 't' }] },
  ]);

  async add(events: AnalyticsEvent[]): Promise<void> {
    if (!Idb.available || !events.length) return;
    try {
      await this.idb.putMany('events', events);
    } catch {
      /* analytics must never break the page */
    }
  }

  async query(range: DateRange): Promise<AnalyticsEvent[]> {
    if (!Idb.available) return [];
    return this.idb.range<AnalyticsEvent>('events', 't', IDBKeyRange.bound(range.from, range.to));
  }

  count(): Promise<number> {
    return Idb.available ? this.idb.count('events') : Promise.resolve(0);
  }

  async clear(demoOnly = false): Promise<void> {
    if (!demoOnly) return this.idb.clear('events');
    const all = await this.idb.getAll<AnalyticsEvent>('events');
    const keep = all.filter((e) => !e.demo);
    await this.idb.clear('events');
    await this.idb.putMany('events', keep);
  }
}
