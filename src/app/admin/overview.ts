import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { CmsService } from '../core/cms/cms.service';
import { COLLECTIONS } from '../core/cms/collections';
import { AnalyticsStore } from '../core/analytics/analytics-store';
import { Report, buildReport, startOfDay } from '../core/analytics/analytics-report';
import { AdminI18n, AdminTranslatePipe } from './admin-i18n';
import { dateTime, duration, pageName, pct } from './analytics/format';
import { BarListComponent } from './analytics/charts';

/** The panel's front page: what has been changed, and the last week at a glance. */
@Component({
  selector: 'app-admin-overview',
  imports: [RouterLink, NzButtonModule, NzIconModule, NzAlertModule, AdminTranslatePipe, BarListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div class="grow">
          <h1>{{ 'overview.title' | at }}</h1>
          <p class="lead">{{ 'overview.lead' | at }}</p>
        </div>
      </header>

      @if (cms.mode === 'local') {
        <nz-alert class="adm-alert" nzType="warning" nzShowIcon [nzMessage]="'shell.localMode' | at" />
      }

      <h2 class="section">{{ 'overview.last7' | at }}</h2>
      <div class="adm-grid kpis">
        @for (k of kpis(); track k.label) {
          <div class="adm-card adm-kpi">
            <div class="label">{{ k.label | at }}</div>
            <div class="value">{{ k.value }}</div>
          </div>
        }
      </div>
      <div class="adm-grid cols-2 gap">
        <div class="adm-card">
          <h3>{{ 'an.tab.pages' | at }}</h3>
          <adm-bar-list [rows]="topPages()" [limit]="6" [format]="pageName" />
        </div>
        <div class="adm-card">
          <h3>{{ 'an.sources' | at }}</h3>
          <adm-bar-list [rows]="report()?.sources ?? []" [limit]="6" />
        </div>
      </div>
      <a nz-button routerLink="/admin/analytics" class="gap-btn"><nz-icon nzType="bar-chart" />{{ 'overview.goAnalytics' | at }}</a>

      <h2 class="section">{{ 'overview.content' | at }}</h2>
      <div class="adm-grid kpis">
        <div class="adm-card adm-kpi">
          <div class="label">{{ 'overview.editedPhrases' | at }}</div>
          <div class="value">{{ cms.changeCount().phrases }}</div>
        </div>
        <div class="adm-card adm-kpi">
          <div class="label">{{ 'overview.editedLists' | at }}</div>
          <div class="value">{{ cms.changeCount().collections }}</div>
        </div>
        <div class="adm-card adm-kpi">
          <div class="label">{{ 'overview.replacedMedia' | at }}</div>
          <div class="value">{{ cms.changeCount().media }}</div>
        </div>
        <div class="adm-card adm-kpi">
          <div class="label">{{ 'overview.lastSaved' | at }}</div>
          <div class="value small">{{ lastSaved() }}</div>
        </div>
      </div>

      <div class="links">
        <a class="adm-card link" routerLink="/admin/texts"><nz-icon nzType="font-size" />{{ 'nav.texts' | at }}</a>
        @for (c of collections; track c.id) {
          <a class="adm-card link" [routerLink]="['/admin/content', c.id]">
            <nz-icon nzType="unordered-list" />{{ c.label | at }}
          </a>
        }
        <a class="adm-card link" routerLink="/admin/media"><nz-icon nzType="picture" />{{ 'nav.media' | at }}</a>
        <a class="adm-card link" routerLink="/admin/brand"><nz-icon nzType="idcard" />{{ 'nav.brand' | at }}</a>
      </div>
    </div>
  `,
  styles: [
    `
      .section { font-size: 13px; text-transform: uppercase; letter-spacing: .08em; color: var(--ink-3); margin: 28px 0 12px; font-family: inherit; }
      .gap { margin-top: 16px; }
      .gap-btn { margin-top: 16px; }
      .value.small { font-size: 16px; padding-top: 8px; }
      .links { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; margin-top: 16px; }
      .link { display: flex; gap: 10px; align-items: center; padding: 14px 16px; color: var(--ink); margin: 0 !important; }
      .link:hover { border-color: var(--brand); color: var(--brand); }
    `,
  ],
})
export class OverviewPage {
  protected readonly cms = inject(CmsService);
  private readonly store = inject(AnalyticsStore);
  private readonly i18n = inject(AdminI18n);

  protected readonly collections = COLLECTIONS;
  protected readonly pageName = pageName;
  protected readonly report = signal<Report | null>(null);

  protected readonly kpis = computed(() => {
    const k = this.report()?.kpis;
    const lang = this.i18n.lang();
    return [
      { label: 'an.visitors', value: (k?.visitors ?? 0).toLocaleString() },
      { label: 'an.pageviews', value: (k?.pageviews ?? 0).toLocaleString() },
      { label: 'an.engaged', value: duration(k?.avgEngagedMs ?? 0, lang) },
      { label: 'an.convRate', value: pct(k?.conversionRate ?? 0, 1) },
    ];
  });

  protected readonly topPages = computed(() =>
    (this.report()?.pages ?? []).map((p) => ({ label: p.path, value: p.views })),
  );

  protected readonly lastSaved = computed(() => {
    const at = this.cms.doc().updatedAt;
    return at ? dateTime(Date.parse(at), this.i18n.lang()) : this.i18n.t('overview.never');
  });

  constructor() {
    const to = Date.now();
    const from = startOfDay(to - 6 * 86_400_000);
    void this.store.query({ from: from - (to - from), to }).then((events) => this.report.set(buildReport(events, { from, to })));
  }
}
