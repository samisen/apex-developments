import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { CmsService } from '../core/cms/cms.service';
import { SeoOverrides } from '../core/cms/cms.types';
import { I18nService } from '../core/i18n';
import { SITE_HOST } from '../core/site/hosts';
import { LAUNCHED } from '../core/site/launch';
import { SEO_PAGES, SHARE_PHOTO } from '../core/site/pages';
import { AdminI18n, AdminTranslatePipe } from './admin-i18n';
import { MediaPickerComponent } from './media-picker';

/** Google cuts titles and descriptions at about these lengths. */
const TITLE_MAX = 65;
const DESCRIPTION_MAX = 155;

type Field = 'title' | 'description' | 'photo';

/**
 * What search engines and shared links show for each page. An empty field uses
 * the automatic text, so the team only writes where it wants something else.
 * Search engines read the English site, so this text is in English.
 */
@Component({
  selector: 'app-admin-seo',
  imports: [NzButtonModule, NzIconModule, NzInputModule, AdminTranslatePipe, MediaPickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'warn($event)' },
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div class="grow">
          <h1>{{ 'nav.seo' | at }}</h1>
          <p class="lead">{{ 'seo.lead' | at }}</p>
        </div>
      </header>

      @if (!launched) { <p class="adm-notice"><nz-icon nzType="eye" /> <span>{{ 'seo.private' | at }}</span></p> }

      <ul class="adm-list seo">
        @for (r of rows(); track r.page.id) {
          <li>
            <button class="seo-row" type="button" [attr.aria-expanded]="open() === r.page.id" (click)="open.set(open() === r.page.id ? '' : r.page.id)">
              <span class="what"><strong>{{ r.page.label | at }}</strong><small>{{ r.page.path }}</small></span>
              <span class="adm-tag" [class.on]="r.own">{{ (r.own ? 'seo.own' : 'seo.auto') | at }}</span>
              <nz-icon [nzType]="open() === r.page.id ? 'up' : 'down'" />
            </button>
            @if (open() === r.page.id) {
              <div class="seo-edit">
                <div class="seo-fields">
                  <label>{{ 'seo.title' | at }}
                    <input nz-input lang="en" [value]="value(r.page.id, 'title')" [placeholder]="r.auto.title" (input)="set(r.page.id, 'title', $any($event.target).value)" />
                    <small [class.long]="r.title.length > titleMax">{{ r.title.length }} / {{ titleMax }}</small>
                  </label>
                  <label>{{ 'seo.description' | at }}
                    <textarea nz-input lang="en" rows="4" [value]="value(r.page.id, 'description')" [placeholder]="r.auto.description" (input)="set(r.page.id, 'description', $any($event.target).value)"></textarea>
                    <small [class.long]="r.description.length > descriptionMax">{{ r.description.length }} / {{ descriptionMax }}</small>
                  </label>
                  <div class="seo-photo">
                    <button nz-button (click)="pick(r.page.id)"><nz-icon nzType="picture" />{{ 'seo.photo' | at }}</button>
                    @if (value(r.page.id, 'photo')) { <button nz-button nzType="text" (click)="set(r.page.id, 'photo', '')">{{ 'seo.autoPhoto' | at }}</button> }
                  </div>
                </div>
                <div class="seo-previews">
                  <h3>{{ 'seo.inGoogle' | at }}</h3>
                  <div class="g-card">
                    <span class="g-url">{{ host }}{{ r.page.path === '/' ? '' : ' › ' + r.page.path.slice(1) }}</span>
                    <span class="g-title">{{ cut(r.title, titleMax) }}</span>
                    <span class="g-text">{{ cut(r.description, descriptionMax) }}</span>
                  </div>
                  <h3>{{ 'seo.shared' | at }}</h3>
                  <div class="s-card">
                    <img [src]="r.photo" alt="" loading="lazy" />
                    <span class="s-title">{{ r.title }}</span>
                    <span class="g-text">{{ cut(r.description, 90) }}</span>
                    <span class="g-url">{{ host }}</span>
                  </div>
                </div>
              </div>
            }
          </li>
        }
      </ul>
      <p class="adm-muted seo-note">{{ 'seo.others' | at }}</p>

      <section class="adm-card">
        <h2>{{ 'seo.site' | at }}</h2>
        <div class="seo-site">
          <div>
            <strong>{{ 'seo.sitePhoto' | at }}</strong>
            <p class="adm-muted">{{ 'seo.sitePhotoHelp' | at }}</p>
            <img [src]="sitePhoto()" alt="" />
            <div class="seo-photo">
              <button nz-button (click)="pick('')"><nz-icon nzType="picture" />{{ 'edit.choose' | at }}</button>
              @if (draft().photo) { <button nz-button nzType="text" (click)="put({ photo: '' })">{{ 'edit.default' | at }}</button> }
            </div>
          </div>
          <label><strong>Google Search Console</strong>
            <p class="adm-muted">{{ 'seo.codeHelp' | at }}</p>
            <input nz-input spellcheck="false" [value]="draft().googleCode ?? ''" (change)="setCode($any($event.target))" />
          </label>
        </div>
      </section>

      <div class="adm-savebar" [class.is-dirty]="dirty()">
        <span aria-live="polite">{{ (dirty() ? 'common.unsaved' : saved() ? 'seo.savedNote' : 'edit.none') | at }}</span>
        <button nz-button [disabled]="!dirty()" (click)="discard()">{{ 'edit.discard' | at }}</button>
        <button nz-button nzType="primary" [disabled]="!dirty()" [nzLoading]="saving()" (click)="save()">{{ 'common.save' | at }}</button>
      </div>
    </div>
    <app-media-picker [(open)]="picking" [current]="null" (picked)="picked($event)" />
  `,
})
export class SeoPage {
  private readonly cms = inject(CmsService);
  private readonly site = inject(I18nService);
  private readonly admin = inject(AdminI18n);
  protected readonly launched = LAUNCHED;
  protected readonly titleMax = TITLE_MAX;
  protected readonly descriptionMax = DESCRIPTION_MAX;
  protected readonly host = SITE_HOST;

  protected readonly open = signal('home');
  protected readonly draft = signal<SeoOverrides>(structuredClone(this.cms.doc().seo));
  protected readonly dirty = computed(() => JSON.stringify(tidy(this.draft())) !== JSON.stringify(tidy(this.cms.doc().seo)));
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly picking = signal(false);
  private target = '';

  protected readonly sitePhoto = computed(() => this.cms.resolve(this.draft().photo || SHARE_PHOTO));

  /** Each page with the text it ends up with. */
  protected readonly rows = computed(() => {
    this.site.version();
    const seo = this.draft();
    return SEO_PAGES.map((page) => {
      const auto = page.auto((key) => this.site.english(key));
      const own = seo.pages?.[page.id] ?? {};
      return {
        page, auto,
        own: !!(own.title || own.description || own.photo),
        title: own.title || auto.title,
        description: own.description || auto.description,
        photo: this.cms.resolve(own.photo || auto.photo || seo.photo || SHARE_PHOTO),
      };
    });
  });

  value(id: string, field: Field): string {
    return this.draft().pages?.[id]?.[field] ?? '';
  }

  set(id: string, field: Field, value: string): void {
    const pages = this.draft().pages ?? {};
    this.put({ pages: { ...pages, [id]: { ...pages[id], [field]: value } } });
  }

  put(part: SeoOverrides): void {
    this.draft.update((d) => ({ ...d, ...part }));
    this.saved.set(false);
  }

  pick(id: string): void {
    this.target = id;
    this.picking.set(true);
  }

  picked(ref: string): void {
    if (this.target) this.set(this.target, 'photo', ref);
    else this.put({ photo: ref });
  }

  /** Google shows a whole tag to copy; only the code in it is needed. */
  setCode(box: HTMLInputElement): void {
    const code = (/content=["']([^"']+)/.exec(box.value)?.[1] ?? box.value).replace(/[^\w-]/g, '');
    box.value = code;
    this.put({ googleCode: code });
  }

  cut(text: string, max: number): string {
    return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '')} …` : text;
  }

  async save(): Promise<void> {
    this.saving.set(true);
    try {
      await this.cms.setSeo(tidy(this.draft()));
      this.saved.set(true);
    } finally {
      this.saving.set(false);
    }
  }

  discard(): void {
    this.draft.set(structuredClone(this.cms.doc().seo));
  }

  warn(e: BeforeUnloadEvent): void {
    if (this.dirty()) e.preventDefault();
  }

  /** Asked by the router before leaving the page. */
  canLeave(): boolean {
    return !this.dirty() || confirm(this.admin.t('seo.leave'));
  }
}

/** Without the fields left empty, so "nothing written" is always the same thing. */
function tidy(seo: SeoOverrides): SeoOverrides {
  const full = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => (typeof v === 'string' ? v.trim() : v))) as T;
  const pages = Object.fromEntries(
    SEO_PAGES.map((p) => [p.id, full(seo.pages?.[p.id] ?? {})] as const).filter(([, v]) => Object.keys(v).length),
  );
  return full({ pages: Object.keys(pages).length ? pages : undefined, photo: seo.photo, googleCode: seo.googleCode }) as SeoOverrides;
}
