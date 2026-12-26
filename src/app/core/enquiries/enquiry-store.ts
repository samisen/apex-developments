import { Injectable } from '@angular/core';
import { api } from '../backend/api';
import { Idb } from '../cms/idb';
import { Enquiry, EnquiryMessage } from './enquiry';

/**
 * Where the forms send to and the panel reads from: /api on the live site,
 * which also emails the team, and this browser on localhost, so the forms and
 * the panel can be tried together without a server.
 */
export abstract class EnquiryStore {
  abstract readonly mode: 'local' | 'cloud';
  /** Throws when the message could not be delivered. */
  abstract send(message: EnquiryMessage): Promise<void>;
  /** Newest first. */
  abstract list(): Promise<Enquiry[]>;
  abstract unread(): Promise<number>;
  abstract mark(id: number, read: boolean): Promise<void>;
  abstract remove(id: number): Promise<void>;
}

@Injectable()
export class LocalEnquiryStore extends EnquiryStore {
  readonly mode = 'local' as const;
  private readonly idb = new Idb('apex-enquiries', 1, [{ name: 'enquiries', keyPath: 'id' }]);

  async send({ website, ...message }: EnquiryMessage): Promise<void> {
    if (website) return;
    const at = Date.now();
    await this.idb.put('enquiries', { ...message, id: at, at, mailed: null, readAt: null } satisfies Enquiry);
  }

  async list(): Promise<Enquiry[]> {
    return (await this.idb.getAll<Enquiry>('enquiries')).sort((a, b) => b.at - a.at);
  }

  async unread(): Promise<number> {
    return (await this.list()).filter((e) => !e.readAt).length;
  }

  async mark(id: number, read: boolean): Promise<void> {
    const e = await this.idb.get<Enquiry>('enquiries', id);
    if (e) await this.idb.put('enquiries', { ...e, readAt: read ? (e.readAt ?? Date.now()) : null });
  }

  remove(id: number): Promise<void> {
    return this.idb.delete('enquiries', id);
  }
}

@Injectable()
export class CloudEnquiryStore extends EnquiryStore {
  readonly mode = 'cloud' as const;

  async send(message: EnquiryMessage): Promise<void> {
    await api('enquiries', { method: 'POST', body: JSON.stringify(message) });
  }

  list(): Promise<Enquiry[]> {
    return api<Enquiry[]>('admin/enquiries');
  }

  async unread(): Promise<number> {
    return (await api<{ unread: number }>('admin/enquiries?count')).unread;
  }

  async mark(id: number, read: boolean): Promise<void> {
    await api('admin/enquiries', { method: 'PATCH', body: JSON.stringify({ id, read }) });
  }

  async remove(id: number): Promise<void> {
    await api('admin/enquiries', { method: 'DELETE', body: JSON.stringify({ id }) });
  }
}
