import { Injectable, inject } from '@angular/core';
import { ApiError } from '../backend/api';
import { I18nService } from '../i18n/i18n.service';
import { EnquiryMessage } from './enquiry';
import { EnquiryStore } from './enquiry-store';

/** Sends the site's forms to the team. */
@Injectable({ providedIn: 'root' })
export class EnquiryService {
  private readonly store = inject(EnquiryStore);
  private readonly i18n = inject(I18nService);

  /** Null when the message was delivered, otherwise what to tell the visitor. */
  async send(message: Omit<EnquiryMessage, 'locale'>): Promise<string | null> {
    try {
      await this.store.send({ ...message, details: message.details.filter((d) => d.value), locale: this.i18n.locale() });
      return null;
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      return this.i18n.t(status === 429 ? 'form.tooMany' : status === 400 ? 'form.invalid' : 'form.failed');
    }
  }
}
