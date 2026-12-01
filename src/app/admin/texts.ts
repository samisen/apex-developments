import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzSwitchModule } from 'ng-zorro-antd/switch';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzDrawerModule } from 'ng-zorro-antd/drawer';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzMessageService } from 'ng-zorro-antd/message';
import { CmsService } from '../core/cms/cms.service';
import { I18nService } from '../core/i18n';
import { Dictionary, LOCALES, Locale } from '../core/i18n/locale';
import { AdminI18n, AdminTranslatePipe } from './admin-i18n';

interface TextRow {
  key: string;
  section: string;
  values: Record<Locale, string>;
  shipped: Record<Locale, string>;
  edited: boolean;
  haystack: string;
}

@Component({
  selector: 'app-admin-texts',
  imports: [
    FormsModule, NzTableModule, NzInputModule, NzSelectModule, NzSwitchModule, NzTagModule, NzDrawerModule,
    NzButtonModule, NzIconModule, NzAlertModule, AdminTranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div class="grow">
          <h1>{{ 'texts.title' | at }}</h1>
          <p class="lead">{{ 'texts.lead' | at }}</p>
        </div>
      </header>

      <div class="filters">
        <nz-input-group [nzPrefix]="searchIcon" class="search">
          <input nz-input [placeholder]="'common.search' | at" [ngModel]="query()" (ngModelChange)="query.set($event); page.set(1)" />
        </nz-input-group>
        <ng-template #searchIcon><nz-icon nzType="search" /></ng-template>
        <nz-select
          class="section"
          nzShowSearch
          nzAllowClear
          [nzPlaceHolder]="'texts.section' | at"
          [ngModel]="section()"
          (ngModelChange)="section.set($event); page.set(1)"
        >
          @for (s of sections(); track s.value) {
            <nz-option [nzValue]="s.value" [nzLabel]="s.value + ' (' + s.count + ')'" />
          }
        </nz-select>
        <label class="only">
          <nz-switch nzSize="small" [ngModel]="onlyEdited()" (ngModelChange)="onlyEdited.set($event); page.set(1)" />
          {{ 'texts.onlyEdited' | at }}
        </label>
        <span class="adm-muted">{{ filtered().length }} {{ 'texts.count' | at }}</span>
      </div>

      <nz-table
        #table
        class="adm-table"
        [nzData]="filtered()"
        [nzPageSize]="40"
        [nzPageIndex]="page()"
        (nzPageIndexChange)="page.set($event)"
        nzSize="small"
        [nzLoading]="loading()"
        [nzScroll]="{ x: '900px' }"
      >
        <thead>
          <tr>
            <th nzWidth="200px">{{ 'texts.key' | at }}</th>
            @for (l of locales; track l.id) {
              <th>{{ l.name }}</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of table.data; track row.key) {
            <tr class="adm-clickable" (click)="open(row)">
              <td>
                <div class="adm-key">{{ row.key }}</div>
                @if (row.edited) {
                  <nz-tag nzColor="green" class="tag">{{ 'common.edited' | at }}</nz-tag>
                }
              </td>
              @for (l of locales; track l.id) {
                <td class="cell" [class.missing]="!row.values[l.id]">{{ clip(row.values[l.id]) }}</td>
              }
            </tr>
          }
        </tbody>
      </nz-table>
    </div>

    <nz-drawer
      [nzVisible]="!!current()"
      [nzWidth]="drawerWidth"
      [nzTitle]="current()?.key"
      (nzOnClose)="close()"
      [nzFooter]="footer"
    >
      <ng-container *nzDrawerContent>
        @if (current(); as row) {
          @if (hasHtml(row)) {
            <nz-alert nzType="info" nzShowIcon [nzMessage]="'texts.html' | at" class="adm-alert" />
          }
          @for (l of locales; track l.id) {
            <div class="field">
              <label>{{ l.name }}</label>
              <textarea
                nz-input
                [nzAutosize]="{ minRows: 2, maxRows: 14 }"
                [(ngModel)]="draft[l.id]"
              ></textarea>
              @if (row.shipped[l.id] && draft[l.id] !== row.shipped[l.id]) {
                <div class="orig">
                  <span>{{ 'texts.original' | at }}:</span> {{ row.shipped[l.id] }}
                  <a (click)="draft[l.id] = row.shipped[l.id]">{{ 'common.revert' | at }}</a>
                </div>
              }
            </div>
          }
        }
      </ng-container>
    </nz-drawer>
    <ng-template #footer>
      <div class="foot">
        <button nz-button (click)="close()">{{ 'common.cancel' | at }}</button>
        <button nz-button nzType="primary" [nzLoading]="saving()" (click)="save()">
          <nz-icon nzType="save" />{{ 'common.save' | at }}
        </button>
      </div>
    </ng-template>
  `,
  styles: [
    `
      .filters { display: flex; flex-wrap: wrap; gap: 10px 14px; align-items: center; margin-bottom: 14px; }
      .search { width: min(320px, 100%); }
      .section { width: 220px; }
      .only { display: inline-flex; gap: 8px; align-items: center; font-size: 13px; }
      .cell { font-size: 13px; line-height: 1.45; color: var(--ink-2); }
      .cell.missing { background: color-mix(in srgb, var(--warning) 8%, transparent); }
      .tag { margin-top: 6px; }
      .field { margin-bottom: 18px; }
      .field label { display: block; font-weight: 600; font-size: 13px; margin-bottom: 6px; }
      .orig { font-size: 12px; color: var(--ink-3); margin-top: 6px; line-height: 1.5; }
      .orig span { font-weight: 600; }
      .orig a { margin-left: 6px; }
      .foot { display: flex; justify-content: flex-end; gap: 8px; }
    `,
  ],
})
export class TextsPage {
  private readonly cms = inject(CmsService);
  private readonly i18n = inject(I18nService);
  private readonly admin = inject(AdminI18n);
  private readonly message = inject(NzMessageService);

  protected readonly locales = LOCALES;
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly query = signal('');
  protected readonly section = signal<string | null>(null);
  protected readonly onlyEdited = signal(false);
  protected readonly page = signal(1);
  protected readonly current = signal<TextRow | null>(null);
  protected draft: Record<Locale, string> = { en: '', fr: '', tr: '' };
  protected readonly drawerWidth = Math.min(640, typeof window !== 'undefined' ? window.innerWidth : 640);

  private readonly shipped = signal<Record<Locale, Dictionary> | null>(null);

  protected readonly rows = computed<TextRow[]>(() => {
    const shipped = this.shipped();
    if (!shipped) return [];
    const doc = this.cms.doc();
    const keys = new Set<string>();
    for (const l of LOCALES) {
      Object.keys(shipped[l.id]).forEach((k) => keys.add(k));
      Object.keys(doc.translations[l.id] ?? {}).forEach((k) => keys.add(k));
    }
    return [...keys].sort().map((key) => {
      const values = {} as Record<Locale, string>;
      const orig = {} as Record<Locale, string>;
      let edited = false;
      for (const l of LOCALES) {
        orig[l.id] = shipped[l.id][key] ?? '';
        const e = doc.translations[l.id]?.[key];
        if (e !== undefined) edited = true;
        values[l.id] = e ?? orig[l.id];
      }
      return {
        key,
        section: key.split('.')[0],
        values,
        shipped: orig,
        edited,
        haystack: `${key} ${values.en} ${values.fr} ${values.tr}`.toLowerCase(),
      };
    });
  });

  protected readonly sections = computed(() => {
    const counts = new Map<string, number>();
    for (const r of this.rows()) counts.set(r.section, (counts.get(r.section) ?? 0) + 1);
    return [...counts.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => a.value.localeCompare(b.value));
  });

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const section = this.section();
    const onlyEdited = this.onlyEdited();
    return this.rows().filter(
      (r) => (!section || r.section === section) && (!onlyEdited || r.edited) && (!q || r.haystack.includes(q)),
    );
  });

  constructor() {
    void Promise.all(LOCALES.map((l) => this.i18n.shipped(l.id))).then((dicts) => {
      const out = {} as Record<Locale, Dictionary>;
      LOCALES.forEach((l, i) => (out[l.id] = dicts[i]));
      this.shipped.set(out);
      this.loading.set(false);
    });
  }

  open(row: TextRow): void {
    this.draft = { ...row.values };
    this.current.set(row);
  }

  close(): void {
    this.current.set(null);
  }

  async save(): Promise<void> {
    const row = this.current();
    if (!row) return;
    this.saving.set(true);
    try {
      for (const l of LOCALES) {
        const value = this.draft[l.id];
        // the same as shipped means "not edited", which keeps following the code
        const entry = value === row.shipped[l.id] ? null : value;
        await this.cms.setTranslations(l.id, { [row.key]: entry });
      }
      this.message.success(this.admin.t('common.saved'));
      this.close();
    } finally {
      this.saving.set(false);
    }
  }

  hasHtml(row: TextRow): boolean {
    return /<[a-z][^>]*>/i.test(row.values.en);
  }

  clip(s: string): string {
    return s.length > 160 ? s.slice(0, 157) + '…' : s;
  }
}
