import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { CmsService } from '../core/cms/cms.service';
import { COLLECTIONS, Label } from '../core/cms/collections';
import { AdminActions } from './admin-actions';
import { AdminI18n, AdminTranslatePipe } from './admin-i18n';
import { dateTime } from './analytics/format';

interface Row {
  path: string;
  title: string | Label;
  text: string;
  edited: boolean;
}

/** Everything the team can change, in one list, with what has been changed. */
@Component({
  selector: 'app-admin-content',
  imports: [RouterLink, NzButtonModule, NzIconModule, AdminTranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div class="grow">
          <h1>{{ 'nav.content' | at }}</h1>
          <p class="lead">{{ 'content.lead' | at }} {{ 'overview.lastSaved' | at }}: {{ lastSaved() }}.</p>
        </div>
        <div class="tools">
          <button nz-button (click)="actions.exportChanges()"><nz-icon nzType="cloud-download" />{{ 'shell.export' | at }}</button>
          <button nz-button (click)="actions.importChanges()"><nz-icon nzType="cloud-upload" />{{ 'shell.import' | at }}</button>
          <a nz-button nzType="primary" href="./?edit" target="_blank" rel="noopener"><nz-icon nzType="edit" />{{ 'content.editOnSite' | at }}</a>
        </div>
      </header>

      @for (g of groups(); track g.title) {
        <section class="adm-group">
          <h2>{{ g.title | at }}</h2>
          <ul class="adm-list">
            @for (r of g.rows; track r.path) {
              <li>
                <a [routerLink]="r.path">
                  <span class="what"><strong>{{ r.title | at }}</strong><small>{{ r.text }}</small></span>
                  @if (r.edited) { <span class="adm-tag on">{{ 'common.edited' | at }}</span> }
                  <nz-icon nzType="right" />
                </a>
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
})
export class ContentPage {
  private readonly cms = inject(CmsService);
  private readonly i18n = inject(AdminI18n);
  protected readonly actions = inject(AdminActions);

  protected readonly lastSaved = computed(() => {
    const at = this.cms.doc().updatedAt;
    return at ? dateTime(Date.parse(at), this.i18n.lang()) : this.i18n.t('overview.never');
  });

  protected readonly groups = computed(() => {
    const doc = this.cms.doc();
    const changed = this.cms.changeCount();
    const t = (k: string) => this.i18n.t(k);
    const list = (ids: string[]): Row[] =>
      COLLECTIONS.filter((c) => ids.includes(c.id)).map((c) => ({
        path: `/admin/content/${c.id}`,
        title: c.label,
        text: `${this.cms.collection(c.id).length} ${t('col.items')} · ${t(`content.${c.id}`)}`,
        edited: c.id in doc.collections,
      }));
    const main = ['projects', 'areas', 'insights'];
    return [
      { title: 'content.main', rows: list(main) },
      {
        title: 'content.site',
        rows: [
          { path: '/admin/texts', title: 'nav.texts', text: t('content.texts'), edited: changed.phrases > 0 },
          { path: '/admin/brand', title: 'nav.brand', text: t('content.brand'), edited: changed.brand > 0 },
        ] as Row[],
      },
      { title: 'content.parts', rows: list(COLLECTIONS.map((c) => c.id).filter((id) => !main.includes(id))) },
    ];
  });
}
