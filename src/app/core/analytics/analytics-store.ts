import { Injectable } from '@angular/core';
import { api } from '../backend/api';
import { Idb } from '../cms/idb';
import { AnalyticsEvent, DateRange } from './analytics.types';

/**
 * Where events go.
 *
 * `LocalAnalyticsStore` keeps them in this browser, so on localhost the
 * dashboard only sees the visits made from it. `CloudAnalyticsStore` sends
 * them to /api/events (anyone may add, only the team may read).
 */
export abstract class AnalyticsStore {
  abstract readonly mode: 'local' | 'cloud';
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

@Injectable()
export class CloudAnalyticsStore extends AnalyticsStore {
  readonly mode = 'cloud' as const;
  /** Sample rows are for looking at the dashboard; they never leave this tab. */
  private sample: AnalyticsEvent[] = [];

  async add(events: AnalyticsEvent[]): Promise<void> {
    if (events[0]?.demo) {
      this.sample = events;
      return;
    }
    for (let i = 0; i < events.length; i += 100) {
      // keepalive: the last batch is sent while the page closes
      await api('events', { method: 'POST', body: JSON.stringify(events.slice(i, i + 100)), keepalive: true }).catch(() => undefined);
    }
  }

  async query(range: DateRange): Promise<AnalyticsEvent[]> {
    const events = await api<AnalyticsEvent[]>(`admin/events?from=${range.from}&to=${range.to}`);
    const sample = this.sample.filter((e) => e.t >= range.from && e.t <= range.to);
    return sample.length ? [...events, ...sample].sort((a, b) => a.t - b.t) : events;
  }

  async count(): Promise<number> {
    return (await api<{ count: number }>('admin/events?count')).count;
  }

  async clear(demoOnly = false): Promise<void> {
    this.sample = [];
    if (!demoOnly) await api('admin/events', { method: 'DELETE' });
  }
}
