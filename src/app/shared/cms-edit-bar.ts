import { ChangeDetectionStrategy, Component, DOCUMENT, ElementRef, computed, effect, inject, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { filter, map, startWith } from 'rxjs/operators';
import { AdminI18n, AdminTranslatePipe } from '../admin/admin-i18n';
import { CmsPanelComponent } from '../admin/cms-panel';
import { CatalogService } from '../core/catalog.service';
import { CmsService } from '../core/cms/cms.service';
import { EditModeService } from '../core/cms/edit-mode.service';
import { INSIGHTS } from '../core/content';
import { I18nService } from '../core/i18n';
import { SEO_PAGES } from '../core/site/pages';

const BAR = 56;

/**
 * The on-page editor's controls, shown only to the signed-in team: a small
 * "Edit this page" button, and while editing a toolbar along the top (page
 * chooser, unsaved count, Save) with a frame around the element under the
 * pointer and the one being edited.
 */
@Component({
  selector: 'app-cms-edit-bar',
  imports: [NzIconModule, RouterLink, CmsPanelComponent, AdminTranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'warn($event)', '(window:keydown)': 'key($event)' },
  template: `
    @if (edit.active()) {
      <div class="cms-frame" #hover aria-hidden="true"></div>
      <div class="cms-frame" #chosen aria-hidden="true"></div>
      @if (edit.panelOpen()) { <app-cms-panel [path]="path()" /> }

      <div class="cms-ui bar" role="toolbar" [attr.aria-label]="'edit.toolbar' | at">
        <button class="b b-quiet" type="button" (click)="exit()"><nz-icon nzType="close" /> {{ 'edit.exit' | at }}</button>
        <label class="page">
          <span>{{ 'edit.page' | at }}</span>
          <select (change)="go($any($event.target).value)">
            @if (!onList()) { <option selected disabled value="">…</option> }
            @for (g of pages(); track g.label) {
              <optgroup [label]="g.label">
                @for (p of g.pages; track p.path) { <option [value]="p.path" [selected]="p.path === path()">{{ p.name }}</option> }
              </optgroup>
            }
          </select>
        </label>
        <span class="state" aria-live="polite">
          @switch (edit.status()) {
            @case ('saving') { {{ 'edit.saving' | at }} }
            @case ('error') { <span class="error">{{ (edit.error() === 'conflict' ? 'edit.conflict' : 'edit.failed') | at }}</span> }
            @default {
              @if (edit.changes(); as n) {
                <i></i> {{ n }} {{ 'edit.unsaved' | at }}
              } @else if (edit.status() === 'saved') {
                <nz-icon nzType="check" /> {{ (shared ? 'edit.savedLive' : 'edit.savedHere') | at }}
              }
            }
          }
        </span>
        <button class="b b-quiet" type="button" [attr.aria-pressed]="edit.panelOpen()" (click)="edit.panelOpen() ? edit.closePanel() : edit.panelOpen.set(true)">
          <nz-icon nzType="unordered-list" /> <span class="wide">{{ 'edit.fields' | at }}</span>
        </button>
        <button class="b" type="button" (click)="edit.discard()" [disabled]="!edit.changes()">{{ 'edit.discard' | at }}</button>
        <button class="b b-primary" type="button" (click)="edit.save()" [disabled]="!edit.changes() || edit.status() === 'saving'">{{ 'common.save' | at }}</button>
      </div>

      <dialog #leave class="cms-ui leave" aria-labelledby="cms-leave-title">
        <h2 id="cms-leave-title">{{ 'edit.leaveTitle' | at }}</h2>
        <p>{{ edit.changes() }} {{ 'edit.leaveBody' | at }}</p>
        <div>
          <button class="b b-text" type="button" (click)="leave.close(); edit.stop()">{{ 'edit.leaveDiscard' | at }}</button>
          <button class="b" type="button" (click)="leave.close()">{{ 'edit.leaveStay' | at }}</button>
          <button class="b b-primary" type="button" (click)="leave.close(); saveAndExit()">{{ 'edit.leaveSave' | at }}</button>
        </div>
      </dialog>
    } @else {
      <div class="cms-ui start">
        <button type="button" (click)="edit.start()"><nz-icon nzType="edit" /> {{ 'edit.start' | at }}</button>
        <a routerLink="/admin">{{ 'edit.panel' | at }}</a>
      </div>
    }
  `,
  styles: [
    `
      :host { display: contents; }
      .bar, .start, .leave { font-family: var(--font-sans); font-size: 14px; line-height: 1.5; letter-spacing: 0; }
      .start {
        position: fixed; left: 16px; bottom: 16px; z-index: 120;
        display: flex; padding: 4px; border-radius: 12px; background: #16211f; box-shadow: 0 10px 34px rgba(10, 20, 18, .32);
      }
      .start button, .start a {
        display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 14px; border: 0; border-radius: 9px;
        background: none; color: #fff; font: inherit; font-size: 13.5px; font-weight: 500; text-decoration: none; cursor: pointer;
      }
      .start a { color: rgba(255, 255, 255, .75); }
      .start button:hover, .start a:hover { background: rgba(255, 255, 255, .12); color: #fff; }

      .bar {
        position: fixed; inset: 0 0 auto; z-index: 1040; display: flex; align-items: center; gap: 8px; height: 56px; padding: 0 12px;
        background: #16211f; color: #fff;
      }
      .page { display: flex; align-items: center; gap: 8px; min-width: 0; padding-left: 12px; border-left: 1px solid rgba(255, 255, 255, .16); }
      .page span { font-size: 13px; color: rgba(255, 255, 255, .65); }
      .page select {
        width: 220px; min-width: 0; max-width: 100%; height: 36px; padding: 0 8px; border: 1px solid rgba(255, 255, 255, .2); border-radius: 8px;
        background: #24312e; color: #fff; font: inherit; font-size: 13.5px; font-weight: 500; cursor: pointer;
      }
      .state { display: inline-flex; align-items: center; gap: 8px; min-width: 0; margin-left: auto; padding-right: 6px; font-size: 13px; color: rgba(255, 255, 255, .8); white-space: nowrap; }
      .state i { width: 8px; height: 8px; border-radius: 50%; background: #e3ad45; }
      .error { color: #ffb4a6; overflow: hidden; text-overflow: ellipsis; }
      .b {
        display: inline-flex; align-items: center; justify-content: center; gap: 7px; flex: none; height: 36px; padding: 0 13px;
        border: 1px solid rgba(255, 255, 255, .24); border-radius: 8px; background: transparent; color: inherit;
        font: inherit; font-size: 13.5px; font-weight: 500; cursor: pointer;
      }
      .b:hover:not(:disabled) { background: rgba(255, 255, 255, .1); }
      .b:disabled { opacity: .4; cursor: default; }
      .b-quiet { border-color: transparent; padding: 0 10px; }
      .b-quiet[aria-pressed='true'] { background: rgba(255, 255, 255, .14); }
      .b-primary, .b-primary:hover:not(:disabled) { background: #fff; border-color: #fff; color: #16211f; }
      .b-primary:hover:not(:disabled) { background: #e3ebe8; }
      :is(.b, .start button, .start a, select):focus-visible { outline: 2px solid #7fd3c4; outline-offset: 2px; }
      @media (max-width: 760px) {
        .bar { gap: 6px; padding: 0 8px; }
        .page { flex: 1; padding-left: 6px; }
        .page span, .wide { display: none; }
        .page select { width: 100%; }
        .b { padding: 0 10px; }
        .state { display: none; }
        .state:has(.error) { display: block; position: fixed; inset: 56px 0 auto; padding: 8px 14px; background: #7c2d22; white-space: normal; }
      }

      .cms-frame { position: fixed; left: 0; top: 0; z-index: 98; display: none; border: 2px solid #2563eb; border-radius: 3px; pointer-events: none; }

      .leave { width: min(440px, calc(100vw - 32px)); margin: auto; padding: 24px; border: 0; border-radius: 16px; color: var(--ink); background: var(--surface); box-shadow: var(--shadow-lg); }
      .leave::backdrop { background: rgba(10, 20, 18, .5); }
      .leave h2 { margin: 0; font-family: inherit; font-size: 17px; font-weight: 600; line-height: 1.35; letter-spacing: -.01em; }
      .leave p { margin: 6px 0 20px; color: var(--ink-2); }
      .leave div { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
      .leave .b { border-color: var(--line-strong); }
      .leave .b:hover { background: var(--surface-2); }
      .leave .b-text { margin-right: auto; padding: 0; border: 0; color: var(--danger); }
      .leave .b-text:hover { background: none; text-decoration: underline; }
      .leave .b-primary, .leave .b-primary:hover { background: var(--brand); border-color: var(--brand); color: var(--on-brand); }
    `,
  ],
})
export class CmsEditBarComponent {
  readonly edit = inject(EditModeService);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly words = inject(AdminI18n);
  private readonly i18n = inject(I18nService);
  private readonly catalog = inject(CatalogService);
  /** False on localhost, where saved changes stay in this browser. */
  readonly shared = inject(CmsService).mode === 'cloud';

  readonly pages = computed(() => {
    this.i18n.version();
    const name = (key: string) => this.i18n.english(key).replace(/<[^>]+>/g, ' ');
    return [
      { label: this.words.t('edit.pages'), pages: SEO_PAGES.map((p) => ({ path: p.path, name: this.words.t(p.label) })) },
      { label: this.words.t('edit.projects'), pages: this.catalog.projects().map((p) => ({ path: `/projects/${p.slug}`, name: name(p.name) })) },
      { label: this.words.t('edit.insights'), pages: INSIGHTS.map((a) => ({ path: `/insights/${a.slug}`, name: name(a.title) })) },
    ];
  });
  readonly path = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(() => this.current()),
      startWith(this.current()),
    ),
    { requireSync: true },
  );
  readonly onList = computed(() => this.pages().some((g) => g.pages.some((p) => p.path === this.path())));

  private readonly hover = viewChild<ElementRef<HTMLElement>>('hover');
  private readonly chosen = viewChild<ElementRef<HTMLElement>>('chosen');
  private readonly leave = viewChild<ElementRef<HTMLDialogElement>>('leave');

  constructor() {
    if (new URLSearchParams(this.doc.defaultView?.location.search).has('edit')) void this.edit.start();
    effect((onCleanup) => {
      const hover = this.hover()?.nativeElement;
      const chosen = this.chosen()?.nativeElement;
      const win = this.doc.defaultView;
      if (!hover || !chosen || !win) return;
      // followed every frame: the page scrolls, reveals and resizes underneath
      let id = 0;
      const draw = (): void => {
        const over = this.edit.hovered;
        place(chosen, this.doc.querySelector('[data-cms].cms-selected'));
        place(hover, over?.isConnected && !over.classList.contains('cms-selected') ? over : null);
        id = win.requestAnimationFrame(draw);
      };
      draw();
      onCleanup(() => win.cancelAnimationFrame(id));
    });
  }

  go(path: string): void {
    this.edit.select(null);
    void this.router.navigateByUrl(path);
  }

  exit(): void {
    if (this.edit.changes()) this.leave()?.nativeElement.showModal();
    else void this.edit.stop();
  }

  async saveAndExit(): Promise<void> {
    await this.edit.save();
    // a failed save keeps the editor open, with the reason in the bar
    if (this.edit.status() !== 'error') await this.edit.stop();
  }

  key(e: KeyboardEvent): void {
    if (!this.edit.active()) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (this.edit.changes()) void this.edit.save();
    } else if (e.key === 'Escape' && !this.doc.querySelector('dialog[open], .ant-modal-wrap')) {
      this.edit.select(null);
    }
  }

  warn(e: BeforeUnloadEvent): void {
    if (this.edit.active() && this.edit.changes()) e.preventDefault();
  }

  private current(): string {
    return this.router.url.split(/[?#]/)[0] || '/';
  }
}

/** Puts a frame around an element. */
function place(frame: HTMLElement, el: Element | null): void {
  const r = el?.getBoundingClientRect();
  if (!r || r.bottom < BAR) {
    frame.style.display = 'none';
    return;
  }
  // a photo is framed inside its edges, or a full-width one would lose its frame
  const out = el!.matches('img, video') ? 0 : 6;
  frame.style.display = 'block';
  frame.style.transform = `translate(${r.left - out}px, ${r.top - out}px)`;
  frame.style.width = `${r.width + out * 2}px`;
  frame.style.height = `${r.height + out * 2}px`;
}
