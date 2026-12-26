import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { DETAIL_LABELS, Enquiry, KIND_LABELS, LANGUAGE_LABELS, planPath, replyTo, whatsappTo } from '../core/enquiries/enquiry';
import { EnquiryStore } from '../core/enquiries/enquiry-store';
import { InboxService } from '../core/enquiries/inbox.service';
import { AdminI18n, AdminTranslatePipe } from './admin-i18n';
import { dateTime } from './analytics/format';

/** How often the list is read again while the page is open. */
const REFRESH_MS = 5 * 60_000;

/** Every message sent with the site's forms, newest first. On the live site each is also emailed to the team. */
@Component({
  selector: 'app-admin-enquiries',
  imports: [NzButtonModule, NzIconModule, AdminTranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div class="grow">
          <h1>{{ 'nav.enquiries' | at }}</h1>
          <p class="lead">{{ (live ? 'enq.lead' : 'enq.leadLocal') | at }}</p>
        </div>
        <div class="tools">
          <span class="adm-muted next">{{ 'enq.next' | at }} {{ countdown() }}</span>
          <button nz-button [disabled]="loading()" (click)="load()"><nz-icon nzType="reload" />{{ 'an.refresh' | at }}</button>
        </div>
      </header>

      @if (error()) { <p class="adm-flag" role="alert">{{ error() }}</p> }
      @if (list(); as items) {
        @if (!items.length) {
          <p class="adm-empty">{{ 'enq.none' | at }}</p>
        } @else {
          <ul class="adm-list">
            @for (e of items; track e.id) {
              <li class="enq" [class.is-unread]="!e.readAt">
                <button class="enq-open" type="button" (click)="view(e)">
                  <span class="enq-dot">@if (!e.readAt) { <span class="sr-only">{{ 'enq.unread' | at }}: </span> }</span>
                  <span class="what"><strong>{{ e.name }}</strong><small>{{ about(e) }}</small></span>
                  <span class="adm-tag">{{ kinds[e.kind] | at }}</span>
                  <time>{{ when(e.at) }}</time>
                </button>
                <button class="adm-icon" type="button" [title]="'enq.view' | at" [attr.aria-label]="('enq.view' | at) + ': ' + e.name" (click)="view(e)"><nz-icon nzType="eye" /></button>
                <button class="adm-icon danger" type="button" [title]="'common.delete' | at" [attr.aria-label]="('common.delete' | at) + ': ' + e.name" (click)="ask(e)"><nz-icon nzType="delete" /></button>
              </li>
            }
          </ul>
        }
      } @else if (!error()) {
        <p class="adm-empty">{{ 'enq.loading' | at }}</p>
      }
    </div>

    <!-- the message, laid out like the email the team gets -->
    <dialog #viewer class="adm-dialog" aria-labelledby="enq-name" (click)="backdrop($event)" (close)="open.set(null)">
      @if (open(); as e) {
        <header class="enq-top">
          <span>{{ kinds[e.kind] | at }}</span>
          <button class="adm-icon" type="button" [attr.aria-label]="'common.close' | at" (click)="viewer.close()"><nz-icon nzType="close" /></button>
        </header>
        <div class="enq-body" tabindex="-1">
          <h2 id="enq-name">{{ e.name }}</h2>
          <p class="enq-contact">
            <a [href]="replyTo(e)">{{ e.email }}</a>
            @if (e.phone) { <span>{{ e.phone }}</span> }
            <span>{{ 'enq.reads' | at }}: {{ languages[e.locale] | at }}</span>
            <span>{{ when(e.at) }}</span>
          </p>
          <div class="enq-actions">
            <a nz-button nzType="primary" [href]="replyTo(e)"><nz-icon nzType="mail" />{{ 'enq.reply' | at }}</a>
            @if (whatsapp(e.phone); as chat) { <a nz-button [href]="chat" target="_blank" rel="noopener"><nz-icon nzType="whats-app" />WhatsApp</a> }
            @if (e.plan) { <a nz-button [href]="plan(e.plan)" target="_blank" rel="noopener"><nz-icon nzType="export" />{{ 'enq.openDesign' | at }}</a> }
            <button nz-button (click)="unread(e)">{{ 'enq.markUnread' | at }}</button>
          </div>
          @if (markError()) { <p class="adm-flag" role="alert">{{ markError() }}</p> }
          @if (e.mailed === false) { <p class="adm-flag">{{ 'enq.notMailed' | at }}</p> }
          @if (e.message) {
            <div class="enq-words"><h3>{{ 'enq.message' | at }}</h3><p>{{ e.message }}</p></div>
          }
          @if (e.details.length) {
            <h3>{{ (e.kind === 'villa' ? 'enq.design' : 'enq.details') | at }}</h3>
            <dl>
              @for (d of e.details; track d.id) { <div><dt>{{ details[d.id] | at }}</dt><dd>{{ d.value }}</dd></div> }
            </dl>
          }
        </div>
      }
    </dialog>

    <dialog #asker class="adm-dialog enq-ask" aria-labelledby="enq-ask-title" (close)="deleting.set(null)">
      @if (deleting(); as e) {
        <h2 id="enq-ask-title">{{ 'enq.askTitle' | at }}</h2>
        <p>{{ e.name }} · {{ when(e.at) }}<br />{{ (live ? 'enq.askBody' : 'enq.askBodyLocal') | at }}</p>
        @if (deleteError()) { <p class="adm-flag" role="alert">{{ deleteError() }}</p> }
        <div class="enq-actions end">
          <button nz-button [disabled]="busy()" (click)="asker.close()">{{ 'common.cancel' | at }}</button>
          <button nz-button nzType="primary" nzDanger [nzLoading]="busy()" (click)="remove(e)">{{ 'common.delete' | at }}</button>
        </div>
      }
    </dialog>
  `,
})
export class EnquiriesPage {
  private readonly injector = inject(Injector);
  private readonly inbox = inject(InboxService);
  private readonly store = inject(EnquiryStore);
  private readonly i18n = inject(AdminI18n);

  protected readonly kinds = KIND_LABELS;
  protected readonly languages = LANGUAGE_LABELS;
  protected readonly details = DETAIL_LABELS;
  protected readonly replyTo = replyTo;
  protected readonly whatsapp = whatsappTo;
  protected readonly plan = (plan: string): string => `.${planPath(plan)}`;
  protected readonly live = this.store.mode === 'cloud';

  protected readonly list = signal<Enquiry[] | null>(null);
  protected readonly error = signal('');
  /** The message in the window. */
  protected readonly open = signal<Enquiry | null>(null);
  /** The message whose deletion is waiting for a yes. */
  protected readonly deleting = signal<Enquiry | null>(null);
  protected readonly deleteError = signal('');
  protected readonly markError = signal('');
  protected readonly busy = signal(false);
  protected readonly loading = signal(false);
  private readonly viewer = viewChild.required<ElementRef<HTMLDialogElement>>('viewer');
  private readonly asker = viewChild.required<ElementRef<HTMLDialogElement>>('asker');

  private readonly due = signal(Date.now() + REFRESH_MS);
  private readonly now = signal(Date.now());
  protected readonly countdown = computed(() => {
    const s = Math.max(0, Math.ceil((this.due() - this.now()) / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });

  constructor() {
    void this.load();
    const timer = setInterval(() => this.tick(), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** Counts down to the next refresh. In a tab nobody is looking at, it waits until they are back. */
  private tick(): void {
    this.now.set(Date.now());
    if (this.now() >= this.due() && !this.loading() && !this.busy() && !document.hidden) void this.load();
  }

  async load(): Promise<void> {
    this.error.set('');
    this.loading.set(true);
    try {
      this.list.set(await this.store.list());
      void this.inbox.refresh();
    } catch (e) {
      this.error.set(this.i18n.problem(e));
    } finally {
      this.now.set(Date.now());
      this.due.set(this.now() + REFRESH_MS);
      this.loading.set(false);
    }
  }

  when(at: number): string {
    return dateTime(at, this.i18n.lang());
  }

  /** One line that says what it is about. */
  about(e: Enquiry): string {
    const value = (id: string) => e.details.find((d) => d.id === id)?.value;
    const bedrooms = value('bedrooms');
    return (
      e.message.replace(/\s+/g, ' ') ||
      [value('area'), bedrooms && `${bedrooms} ${this.i18n.t(DETAIL_LABELS['bedrooms']).toLowerCase()}`, value('total')].filter(Boolean).join(' · ') ||
      e.email
    );
  }

  view(e: Enquiry): void {
    this.markError.set('');
    // if this fails it stays unread, and opening it again tries again
    if (!e.readAt) void this.mark(e, true).catch(() => undefined);
    this.open.set(e);
    this.viewer().nativeElement.showModal();
    // a long message opens at its start, not at its first button
    afterNextRender(() => this.viewer().nativeElement.querySelector<HTMLElement>('.enq-body')?.focus(), { injector: this.injector });
  }

  private async mark(e: Enquiry, read: boolean): Promise<void> {
    await this.store.mark(e.id, read);
    this.list.update((l) => l?.map((x) => (x.id === e.id ? { ...x, readAt: read ? Date.now() : null } : x)) ?? null);
    await this.inbox.refresh();
  }

  /** Leaves it for later, or for someone else on the team. */
  async unread(e: Enquiry): Promise<void> {
    this.markError.set('');
    try {
      await this.mark(e, false);
      this.viewer().nativeElement.close();
    } catch (err) {
      this.markError.set(this.i18n.problem(err));
    }
  }

  ask(e: Enquiry): void {
    this.deleteError.set('');
    this.deleting.set(e);
    this.asker().nativeElement.showModal();
    afterNextRender(() => this.asker().nativeElement.querySelector('button')?.focus(), { injector: this.injector });
  }

  /** A click beside the window closes it. */
  backdrop(e: MouseEvent): void {
    if (e.target === this.viewer().nativeElement) this.viewer().nativeElement.close();
  }

  async remove(e: Enquiry): Promise<void> {
    this.busy.set(true);
    this.deleteError.set('');
    try {
      await this.store.remove(e.id);
      this.list.update((l) => l?.filter((x) => x.id !== e.id) ?? null);
      this.asker().nativeElement.close();
      void this.inbox.refresh();
    } catch (err) {
      this.deleteError.set(this.i18n.problem(err));
    } finally {
      this.busy.set(false);
    }
  }
}
