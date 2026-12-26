import { Injectable, inject, signal } from '@angular/core';
import { EnquiryStore } from './enquiry-store';

/** How often the count is read again while the admin panel is open. */
const CHECK_MS = 5 * 60_000;

/** How many of the forms' messages nobody has opened yet, for the admin menu. */
@Injectable({ providedIn: 'root' })
export class InboxService {
  private readonly store = inject(EnquiryStore);
  readonly unread = signal(0);
  private checked = 0;

  async refresh(): Promise<void> {
    this.checked = Date.now();
    try {
      this.unread.set(await this.store.unread());
    } catch {
      /* the menu keeps the last count; the Enquiries page says what is wrong */
    }
  }

  /** Reads the count again if it is due. A tab nobody is looking at waits until they are back. */
  refreshIfDue(): void {
    if (!document.hidden && Date.now() - this.checked >= CHECK_MS) void this.refresh();
  }
}
