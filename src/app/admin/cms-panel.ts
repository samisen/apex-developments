import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { EditModeService, PageItem } from '../core/cms/edit-mode.service';
import { LOCALES } from '../core/i18n/locale';
import { AdminTranslatePipe } from './admin-i18n';
import { MediaPickerComponent } from './media-picker';

/**
 * The on-page editor's side panel. With something selected it shows its text
 * in the three languages, or its photo, and the page behind updates as you
 * type. With nothing selected it lists everything on the page.
 */
@Component({
  selector: 'app-cms-panel',
  imports: [NzIconModule, RouterLink, AdminTranslatePipe, MediaPickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="cms-ui panel" [attr.aria-label]="'edit.toolbar' | at">
      @if (edit.selected(); as s) {
        <header>
          <div class="top">
            <button class="back" type="button" (click)="edit.select(null)"><nz-icon nzType="arrow-left" /> {{ 'edit.all' | at }}</button>
            <button class="x" type="button" [attr.aria-label]="'common.close' | at" (click)="edit.closePanel()"><nz-icon nzType="close" /></button>
          </div>
          <h2>{{ (s.photo ? 'edit.photo' : 'edit.text') | at }}</h2>
          @if (owner(); as o) {
            <a class="owner" [routerLink]="o.link">{{ o.label | at }}: {{ o.name }} <nz-icon nzType="right" /></a>
          }
        </header>
        <div class="body" tabindex="-1">
          @if (s.photo; as path) {
            <img class="photo" [src]="edit.photo(path)" alt="" />
            @if (edit.photoUses(path) > 1) { <p class="help">{{ 'edit.photoShared' | at }}</p> }
            <div class="actions">
              <button class="btn main" type="button" (click)="picking.set(true)"><nz-icon nzType="picture" /> {{ 'edit.choose' | at }}</button>
              @if (edit.photoChanged(path)) { <button class="btn" type="button" (click)="edit.undoPhoto(path)">{{ 'edit.undo' | at }}</button> }
              @if (edit.photoEdited(path)) { <button class="btn" type="button" (click)="edit.setPhoto(path, null)">{{ 'edit.default' | at }}</button> }
            </div>
            <app-media-picker [(open)]="picking" [current]="path" (picked)="edit.setPhoto(path, $event)" />
          } @else {
            @for (key of s.phrases; track key) {
              <section>
                @for (l of locales; track l.id) {
                  <label>{{ l.name }}
                    <textarea [value]="edit.phrase(key, l.id)" [attr.lang]="l.id" (input)="edit.setPhrase(key, l.id, $any($event.target).value)"></textarea>
                  </label>
                }
                @if (hasTags(key)) { <p class="help">{{ 'texts.html' | at }}</p> }
                @if (hasValues(key)) { <p class="help">{{ 'edit.values' | at }}</p> }
                <div class="actions">
                  @if (edit.phraseChanged(key)) { <button class="btn" type="button" (click)="edit.undoPhrase(key)">{{ 'edit.undo' | at }}</button> }
                  @if (edit.phraseEdited(key)) { <button class="btn" type="button" (click)="edit.resetPhrase(key)">{{ 'edit.default' | at }}</button> }
                </div>
              </section>
            }
          }
        </div>
      } @else {
        <header>
          <div class="top">
            <h2>{{ 'edit.onPage' | at }}</h2>
            <button class="x" type="button" [attr.aria-label]="'common.close' | at" (click)="edit.closePanel()"><nz-icon nzType="close" /></button>
          </div>
          <p class="help">{{ 'edit.hint' | at }}</p>
          @if (pageOwner(); as o) {
            <a class="owner" [routerLink]="o.link">{{ 'edit.figures' | at }} <nz-icon nzType="right" /></a>
          }
        </header>
        <ul>
          @for (i of list(); track i.id) {
            <li>
              <button type="button" (click)="choose(i)">
                @if (i.photo) { <img [src]="edit.photo(i.photo)" alt="" loading="lazy" /> }
                <span>{{ i.photo ? ('edit.photo' | at) : i.text }}</span>
                @if (changed(i)) { <i [title]="'edit.notSaved' | at"></i> }
                <nz-icon nzType="right" />
              </button>
            </li>
          }
        </ul>
      }
    </aside>
  `,
  styles: [
    `
      .panel {
        position: fixed; top: 56px; right: 0; bottom: 0; z-index: 130; display: flex; flex-direction: column; width: 380px; min-height: 0;
        background: var(--surface); color: var(--ink); border-left: 1px solid var(--line);
        font-family: var(--font-sans); font-size: 14px; line-height: 1.5; letter-spacing: 0;
      }
      header { padding: 14px 18px; border-bottom: 1px solid var(--line); }
      .top { display: flex; align-items: center; justify-content: space-between; min-height: 32px; }
      h2 { margin: 0; font-family: inherit; font-size: 16px; font-weight: 600; line-height: 1.35; letter-spacing: -.01em; }
      .help { margin: 4px 0 0; font-size: 12.5px; color: var(--ink-3); }
      .owner { display: inline-flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 13px; font-weight: 500; color: var(--brand); }
      .owner nz-icon { font-size: 10px; }
      button { font: inherit; cursor: pointer; }
      .back { display: inline-flex; align-items: center; gap: 6px; padding: 4px 8px 4px 0; border: 0; background: none; font-size: 13px; font-weight: 500; color: var(--ink-2); }
      .x { display: grid; place-items: center; width: 32px; height: 32px; margin-right: -6px; border: 0; border-radius: 8px; background: none; color: var(--ink-3); }
      .x:hover { background: var(--surface-2); color: var(--ink); }
      .body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 18px; outline: none; }
      section + section { margin-top: 22px; padding-top: 22px; border-top: 1px solid var(--line); }
      label { display: block; margin-bottom: 14px; font-size: 13px; font-weight: 600; }
      textarea {
        display: block; width: 100%; min-height: 44px; max-height: 300px; margin-top: 6px; padding: 9px 11px; field-sizing: content; resize: vertical;
        border: 1px solid var(--line-strong); border-radius: 9px; background: var(--bg); color: var(--ink); font: inherit; font-weight: 400; font-size: 14px;
      }
      :is(textarea, button, a):focus-visible { outline: 2px solid var(--brand); outline-offset: 1px; }
      .photo { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 10px; background: var(--surface-3); }
      .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
      .actions:empty { display: none; }
      .btn { display: inline-flex; align-items: center; gap: 7px; min-height: 36px; padding: 0 13px; border: 1px solid var(--line-strong); border-radius: 9px; background: var(--surface); color: var(--ink); font-size: 13.5px; font-weight: 500; }
      .btn:hover { background: var(--surface-2); }
      .btn.main { border-color: var(--brand); background: var(--brand); color: var(--on-brand); }
      ul { flex: 1; min-height: 0; margin: 0; padding: 0 0 24px; overflow-y: auto; overscroll-behavior: contain; list-style: none; }
      li button {
        display: flex; align-items: center; gap: 10px; width: 100%; min-height: 46px; padding: 8px 18px; border: 0; border-bottom: 1px solid var(--line);
        background: none; color: var(--ink); text-align: left;
      }
      li button:hover { background: var(--surface-2); }
      li button:focus-visible { outline-offset: -2px; }
      li span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      li img { width: 48px; height: 36px; object-fit: cover; border-radius: 6px; }
      li i { flex: none; width: 8px; height: 8px; border-radius: 50%; background: #d49a2f; }
      li nz-icon { font-size: 11px; color: var(--ink-3); }
      @media (max-width: 1099px) {
        .panel { top: auto; width: 100%; height: 58vh; height: 58dvh; border-left: 0; border-radius: 18px 18px 0 0; box-shadow: 0 -10px 40px rgba(10, 20, 18, .24); }
        /* below 16px an iPhone zooms the page in when typing starts */
        textarea { font-size: 16px; }
      }
    `,
  ],
})
export class CmsPanelComponent {
  readonly edit = inject(EditModeService);
  readonly path = input('/');
  protected readonly locales = LOCALES;
  protected readonly picking = signal(false);

  /** One line per text, however often the page repeats it. */
  protected readonly list = computed(() => [...new Map(this.edit.items().map((i) => [i.id, i])).values()].filter((i) => i.text));
  protected readonly owner = computed(() => {
    const s = this.edit.selected();
    return s && this.edit.owner(s);
  });
  protected readonly pageOwner = computed(() => this.edit.pageOwner(this.path()));

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // put the cursor in the text just picked, so typing starts straight away
    afterRenderEffect(() => {
      if (this.edit.selected()) host.querySelector<HTMLElement>('.body textarea, .body')?.focus({ preventScroll: true });
    });
  }

  choose(i: PageItem): void {
    this.edit.select({ phrases: i.phrases, photo: i.photo });
    i.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  changed(i: PageItem): boolean {
    return i.photo ? this.edit.photoChanged(i.photo) : i.phrases.some((k) => this.edit.phraseChanged(k));
  }

  hasTags(key: string): boolean {
    return /<\w+/.test(this.edit.original(key, 'en') || this.edit.phrase(key, 'en'));
  }

  hasValues(key: string): boolean {
    return /\{\w+\}/.test(this.edit.phrase(key, 'en'));
  }
}
