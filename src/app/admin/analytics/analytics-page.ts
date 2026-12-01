import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe, LowerCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NzTabsModule } from 'ng-zorro-antd/tabs';
import { NzSegmentedModule } from 'ng-zorro-antd/segmented';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzEmptyModule } from 'ng-zorro-antd/empty';
import { NzMessageService } from 'ng-zorro-antd/message';
import { AnalyticsStore } from '../../core/analytics/analytics-store';
import { Kpis, Report, buildReport, startOfDay } from '../../core/analytics/analytics-report';
import { generateDemo } from '../../core/analytics/demo-data';
import { AdminI18n, AdminTranslatePipe } from '../admin-i18n';
import { BarListComponent, HourGridComponent, LineChartComponent } from './charts';
import { HeatmapComponent } from './heatmap';
import { SessionsComponent } from './sessions';
import { dayLabel, delta, duration, pageName, pct } from './format';

type RangeId = 'today' | '7' | '30' | '90';

interface KpiCard {
  label: string;
  value: string;
  change: number | null;
  /** For bounce rate a fall is the good direction. */
  invert?: boolean;
}

@Component({
  selector: 'app-admin-analytics',
  imports: [
    DecimalPipe, LowerCasePipe, FormsModule, NzTabsModule, NzSegmentedModule, NzButtonModule, NzIconModule, NzAlertModule,
    NzTableModule, NzSelectModule, NzSpinModule, NzEmptyModule, AdminTranslatePipe,
    LineChartComponent, BarListComponent, HourGridComponent, HeatmapComponent, SessionsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analytics-page.html',
  styleUrl: './analytics-page.css',
})
export class AnalyticsPage {
  private readonly store = inject(AnalyticsStore);
  private readonly message = inject(NzMessageService);
  protected readonly i18n = inject(AdminI18n);

  protected readonly range = signal<RangeId>('30');
  protected readonly loading = signal(true);
  protected readonly report = signal<Report | null>(null);
  protected readonly tab = signal(0);
  protected readonly behaviourPage = signal<string | null>(null);
  protected readonly localMode = this.store.mode === 'local';

  protected readonly ranges = computed(() =>
    (['today', '7', '30', '90'] as RangeId[]).map((value) => ({ value, label: this.i18n.t(`an.range.${value}`) })),
  );

  protected readonly pageName = pageName;
  protected readonly fmtCta = (name: string) => {
    const key = `cta.${name}`;
    const t = this.i18n.t(key);
    return t === key ? name : t;
  };

  protected readonly empty = computed(() => (this.report()?.kpis.sessions ?? 0) === 0);

  protected readonly kpiCards = computed<KpiCard[]>(() => {
    const r = this.report();
    if (!r) return [];
    const k = r.kpis;
    const p = r.previous;
    const lang = this.i18n.lang();
    const card = (label: string, value: string, key: keyof Kpis, invert = false): KpiCard => ({
      label, value, change: delta(k[key], p[key]), invert,
    });
    return [
      card('an.visitors', k.visitors.toLocaleString(), 'visitors'),
      card('an.sessions', k.sessions.toLocaleString(), 'sessions'),
      card('an.pageviews', k.pageviews.toLocaleString(), 'pageviews'),
      card('an.engaged', duration(k.avgEngagedMs, lang), 'avgEngagedMs'),
      card('an.pps', k.pagesPerSession.toFixed(1), 'pagesPerSession'),
      card('an.bounce', pct(k.bounceRate), 'bounceRate', true),
      card('an.conversions', k.conversions.toLocaleString(), 'conversions'),
      card('an.convRate', pct(k.conversionRate, 1), 'conversionRate'),
    ];
  });

  protected readonly chart = computed(() => {
    const r = this.report();
    if (!r) return null;
    const lang = this.i18n.lang();
    return {
      labels: r.series.map((d) => dayLabel(d.day, lang)),
      series: [
        { label: this.i18n.t('an.visitors'), color: 'var(--series-1)', values: r.series.map((d) => d.visitors) },
        { label: this.i18n.t('an.pageviews'), color: 'var(--series-2)', values: r.series.map((d) => d.pageviews) },
      ],
    };
  });

  protected readonly pagesWithSections = computed(() => {
    const r = this.report();
    return r ? r.pages.filter((p) => r.sectionsByPage.has(p.path) || r.scrollByPage.has(p.path)).map((p) => p.path) : [];
  });

  protected readonly behaviour = computed(() => {
    const r = this.report();
    const path = this.behaviourPage() ?? this.pagesWithSections()[0];
    if (!r || !path) return null;
    const sections = r.sectionsByPage.get(path) ?? [];
    return {
      path,
      sections,
      maxMs: Math.max(1, ...sections.map((s) => s.avgMs)),
      scroll: r.scrollByPage.get(path) ?? [],
      page: r.pages.find((p) => p.path === path),
    };
  });

  constructor() {
    void this.load();
  }

  setRange(id: RangeId): void {
    this.range.set(id);
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    const to = Date.now();
    const days = this.range() === 'today' ? 0 : Number(this.range()) - 1;
    const from = startOfDay(to - days * 86_400_000);
    const span = to - from;
    const events = await this.store.query({ from: from - span, to });
    this.report.set(buildReport(events, { from, to }));
    this.loading.set(false);
  }

  async loadDemo(): Promise<void> {
    this.loading.set(true);
    await this.store.add(generateDemo());
    this.message.success(this.i18n.t('an.demoLoaded'));
    await this.load();
  }

  async removeDemo(): Promise<void> {
    this.loading.set(true);
    await this.store.clear(true);
    await this.load();
  }

  protected dur(ms: number): string {
    return duration(ms, this.i18n.lang());
  }

  protected pct(v: number, d = 0): string {
    return pct(v, d);
  }

  protected deltaText(c: KpiCard): string {
    if (c.change === null) return '—';
    const sign = c.change > 0 ? '+' : '';
    return `${sign}${(c.change * 100).toFixed(0)}%`;
  }

  protected deltaClass(c: KpiCard): string {
    if (c.change === null || Math.abs(c.change) < 0.005) return '';
    const good = c.invert ? c.change < 0 : c.change > 0;
    return good ? 'up' : 'down';
  }
}
