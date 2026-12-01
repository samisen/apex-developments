import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzMessageService } from 'ng-zorro-antd/message';
import { CmsService } from '../core/cms/cms.service';
import { COLLECTION_MAP } from '../core/cms/collections';
import { I18nService } from '../core/i18n';
import { AdminI18n, AdminTranslatePipe } from './admin-i18n';
import { sitePathFor } from './site-paths';

@Component({
  selector: 'app-admin-collection-list',
  imports: [
    RouterLink, NzTableModule, NzButtonModule, NzIconModule, NzTagModule, NzPopconfirmModule, NzAlertModule,
    AdminTranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (def(); as d) {
      <div class="adm-page">
        <header class="adm-head">
          <div class="grow">
            <h1>
              {{ d.label | at }}
              @if (edited()) {
                <nz-tag nzColor="green">{{ 'common.edited' | at }}</nz-tag>
              }
            </h1>
            <p class="lead">{{ rows().length }} {{ 'col.items' | at }}</p>
          </div>
          <div class="tools">
            @if (edited()) {
              <button
                nz-button
                nz-popconfirm
                [nzPopconfirmTitle]="'common.sure' | at" [nzOkText]="'common.yes' | at" [nzCancelText]="'common.no' | at"
                (nzOnConfirm)="resetAll()"
              >
                <nz-icon nzType="rollback" />{{ 'col.resetAll' | at }}
              </button>
            }
            @if (d.growable) {
              <a nz-button nzType="primary" [routerLink]="['/admin/content', d.id, 'new']">
                <nz-icon nzType="plus" />{{ 'col.new' | at }} {{ d.itemLabel | at }}
              </a>
            }
          </div>
        </header>

        @if (!d.growable) {
          <nz-alert nzType="info" nzShowIcon [nzMessage]="'col.fixedList' | at" class="adm-alert" />
        }

        <nz-table [nzData]="rows()" [nzShowPagination]="false" nzSize="middle" class="adm-table" [nzScroll]="{ x: '640px' }">
          <thead>
            <tr>
              <th nzWidth="56px">#</th>
              @if (d.imageField) {
                <th nzWidth="80px"></th>
              }
              <th>{{ d.itemLabel | at }}</th>
              <th nzWidth="260px"></th>
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track $index; let i = $index; let last = $last) {
              <tr>
                <td class="adm-muted">{{ i + 1 }}</td>
                @if (d.imageField) {
                  <td><img class="adm-thumb" [src]="r.image" alt="" loading="lazy" /></td>
                }
                <td>
                  <a [routerLink]="['/admin/content', d.id, i]" class="title">{{ r.title }}</a>
                  <div class="adm-key">{{ r.sub }}</div>
                </td>
                <td class="actions">
                  <button nz-button nzSize="small" nzType="text" [disabled]="i === 0" (click)="move(i, -1)" [attr.aria-label]="'common.moveUp' | at">
                    <nz-icon nzType="arrow-up" />
                  </button>
                  <button nz-button nzSize="small" nzType="text" [disabled]="last" (click)="move(i, 1)" [attr.aria-label]="'common.moveDown' | at">
                    <nz-icon nzType="arrow-down" />
                  </button>
                  <a nz-button nzSize="small" [routerLink]="['/admin/content', d.id, i]"><nz-icon nzType="edit" /></a>
                  @if (d.growable) {
                    <button nz-button nzSize="small" (click)="duplicate(i)" [attr.aria-label]="'col.duplicate' | at">
                      <nz-icon nzType="copy" />
                    </button>
                    <button
                      nz-button
                      nzSize="small"
                      nzDanger
                      nz-popconfirm
                      [nzPopconfirmTitle]="'common.sure' | at" [nzOkText]="'common.yes' | at" [nzCancelText]="'common.no' | at"
                      (nzOnConfirm)="remove(i)"
                      [attr.aria-label]="'common.delete' | at"
                    >
                      <nz-icon nzType="delete" />
                    </button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </nz-table>
      </div>
    }
  `,
  styles: [
    `
      h1 { display: flex; align-items: center; gap: 10px; }
      .title { font-weight: 600; }
      .actions { white-space: nowrap; text-align: right; }
      .actions > * { margin-left: 4px; }
    `,
  ],
})
export class CollectionListPage {
  private readonly cms = inject(CmsService);
  private readonly i18n = inject(I18nService);
  private readonly admin = inject(AdminI18n);
  private readonly message = inject(NzMessageService);
  private readonly router = inject(Router);

  readonly collection = input.required<string>();

  protected readonly def = computed(() => COLLECTION_MAP.get(this.collection()));
  protected readonly edited = computed(() => (this.cms.doc(), this.cms.isCollectionEdited(this.collection())));

  protected readonly rows = computed(() => {
    const d = this.def();
    if (!d) return [];
    this.cms.doc();
    this.i18n.version();
    return this.cms.collection(d.id).map((row) => ({
      title: this.i18n.t(String(row[d.titleField] ?? '')),
      sub: sitePathFor(d.id, row) ?? String(row[d.idField] ?? ''),
      image: d.imageField ? this.cms.resolve(String(row[d.imageField] ?? '')) : '',
    }));
  });

  async move(i: number, delta: number): Promise<void> {
    const list = this.cms.collection(this.collection());
    const [item] = list.splice(i, 1);
    list.splice(i + delta, 0, item);
    await this.cms.saveCollection(this.collection(), list);
  }

  async duplicate(i: number): Promise<void> {
    const d = this.def()!;
    const list = this.cms.collection(d.id);
    const copy = structuredClone(list[i]);
    const suffix = Math.random().toString(36).slice(2, 6);
    if (typeof copy[d.idField] === 'string') copy[d.idField] = `${copy[d.idField]}-${suffix}`;
    if ('slug' in copy) copy['slug'] = `${copy['slug']}-${suffix}`;
    list.splice(i + 1, 0, copy);
    await this.cms.saveCollection(d.id, list);
    void this.router.navigate(['/admin/content', d.id, i + 1]);
  }

  async remove(i: number): Promise<void> {
    const list = this.cms.collection(this.collection());
    list.splice(i, 1);
    await this.cms.saveCollection(this.collection(), list);
    this.message.success(this.admin.t('common.saved'));
  }

  async resetAll(): Promise<void> {
    await this.cms.resetCollection(this.collection());
    this.message.success(this.admin.t('common.reverted'));
  }
}
