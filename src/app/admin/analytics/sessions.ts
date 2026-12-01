import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzSwitchModule } from 'ng-zorro-antd/switch';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzDrawerModule } from 'ng-zorro-antd/drawer';
import { NzTimelineModule } from 'ng-zorro-antd/timeline';
import { NzInputModule } from 'ng-zorro-antd/input';
import { Report, SessionSummary } from '../../core/analytics/analytics-report';
import { AnalyticsEvent } from '../../core/analytics/analytics.types';
import { AdminI18n, AdminTranslatePipe } from '../admin-i18n';
import { dateTime, duration, pageName } from './format';

/**
 * Every visit, newest first, and what happened in it step by step: which
 * pages, how long on each and how far down, which sections held them, what
 * they clicked, and whether they got in touch.
 */
@Component({
  selector: 'adm-sessions',
  imports: [LowerCasePipe, FormsModule, NzTableModule, NzSwitchModule, NzTagModule, NzDrawerModule, NzTimelineModule, NzInputModule, AdminTranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="filters">
      <input nz-input class="q" [placeholder]="'common.search' | at" [ngModel]="q()" (ngModelChange)="q.set($event)" />
      <label><nz-switch nzSize="small" [ngModel]="onlyConverted()" (ngModelChange)="onlyConverted.set($event)" /> {{ 'an.onlyConverted' | at }}</label>
      <span class="adm-muted">{{ rows().length }} {{ 'an.sessions' | at | lowercase }}</span>
    </div>
    <div class="adm-card flush">
      <nz-table [nzData]="rows()" nzSize="middle" [nzPageSize]="25" [nzScroll]="{ x: '900px' }" #t>
        <thead>
          <tr>
            <th>{{ 'an.sessionStart' | at }}</th>
            <th>{{ 'an.entry' | at }}</th>
            <th nzAlign="right">{{ 'an.pages' | at }}</th>
            <th nzAlign="right">{{ 'an.duration' | at }}</th>
            <th>{{ 'an.source' | at }}</th>
            <th>{{ 'an.device' | at }}</th>
            <th>{{ 'an.country' | at }}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (s of t.data; track s.sid) {
            <tr class="adm-clickable" (click)="open.set(s)">
              <td>{{ when(s.start) }}</td>
              <td>{{ s.entry }}</td>
              <td nzAlign="right">{{ s.pages }}</td>
              <td nzAlign="right">{{ dur(s.engagedMs) }}</td>
              <td>{{ s.source }}@if (s.referrer) {<span class="adm-muted"> · {{ s.referrer }}</span>}</td>
              <td>{{ s.device }} <span class="adm-muted">· {{ s.browser }}</span></td>
              <td>{{ s.country }}</td>
              <td>
                @if (s.converted) {
                  <nz-tag nzColor="green">{{ 'an.converted' | at }}</nz-tag>
                }
              </td>
            </tr>
          }
        </tbody>
      </nz-table>
    </div>

    <nz-drawer [nzVisible]="!!open()" [nzWidth]="drawerWidth" [nzTitle]="'an.journey' | at" (nzOnClose)="open.set(null)">
      <ng-container *nzDrawerContent>
        @if (open(); as s) {
          <div class="meta">
            <div><span class="k">{{ 'an.sessionStart' | at }}</span> {{ when(s.start) }}</div>
            <div><span class="k">{{ 'an.duration' | at }}</span> {{ dur(s.engagedMs) }} · {{ s.pages }} {{ 'an.pages' | at | lowercase }}</div>
            <div><span class="k">{{ 'an.source' | at }}</span> {{ s.source }} {{ s.referrer }}</div>
            <div><span class="k">{{ 'an.device' | at }}</span> {{ s.device }} · {{ s.browser }} · {{ s.country }}</div>
          </div>
          <nz-timeline>
            @for (e of steps(s); track e.id) {
              <nz-timeline-item [nzColor]="color(e)">
                <div class="step">
                  <span class="time">{{ clock(e.t) }}</span>
                  <b>{{ 'an.ev.' + e.type | at }}</b>
                  <span>{{ describe(e) }}</span>
                </div>
              </nz-timeline-item>
            }
          </nz-timeline>
        }
      </ng-container>
    </nz-drawer>
  `,
  styles: [
    `
      .filters { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; margin-bottom: 14px; }
      .filters label { display: inline-flex; gap: 8px; align-items: center; font-size: 13px; }
      .q { width: min(280px, 100%); }
      .adm-card.flush { padding: 0; overflow: hidden; }
      .meta { display: grid; gap: 4px; font-size: 13px; margin-bottom: 20px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
      .k { color: var(--ink-3); display: inline-block; min-width: 110px; }
      .step { display: flex; flex-wrap: wrap; gap: 4px 8px; font-size: 13px; }
      .time { color: var(--ink-3); font-variant-numeric: tabular-nums; }
    `,
  ],
})
export class SessionsComponent {
  private readonly i18n = inject(AdminI18n);
  readonly report = input.required<Report>();

  protected readonly q = signal('');
  protected readonly onlyConverted = signal(false);
  protected readonly open = signal<SessionSummary | null>(null);
  protected readonly drawerWidth = Math.min(560, typeof window !== 'undefined' ? window.innerWidth : 560);

  protected readonly rows = computed(() => {
    const q = this.q().trim().toLowerCase();
    return this.report().sessions.filter(
      (s) =>
        (!this.onlyConverted() || s.converted) &&
        (!q || `${s.entry} ${s.source} ${s.referrer} ${s.country} ${s.device} ${s.browser}`.toLowerCase().includes(q)),
    );
  });

  protected when(t: number): string {
    return dateTime(t, this.i18n.lang());
  }

  protected clock(t: number): string {
    return new Date(t).toLocaleTimeString(this.i18n.lang() === 'tr' ? 'tr-TR' : 'en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  protected dur(ms: number): string {
    return duration(ms, this.i18n.lang());
  }

  /** Clicks without anything to say are noise in a journey; keep the rest. */
  protected steps(s: SessionSummary): AnalyticsEvent[] {
    return s.events.filter((e) => e.type !== 'click' || e.data?.href || (e.data?.label && e.data.label.length > 1));
  }

  protected color(e: AnalyticsEvent): string {
    if (e.type === 'cta') return 'green';
    if (e.type === 'page_view' || e.type === 'session_start') return 'blue';
    return 'gray';
  }

  protected describe(e: AnalyticsEvent): string {
    const d = e.data ?? {};
    switch (e.type) {
      case 'session_start':
        return [d.source, d.referrer, d.utmCampaign && `utm: ${d.utmCampaign}`, d.lang].filter(Boolean).join(' · ');
      case 'page_view':
        return pageName(e.path);
      case 'page_leave':
        return `${this.dur(d.activeMs ?? 0)} · ${this.i18n.t('an.scrolled')} ${d.scrollPct ?? 0}%`;
      case 'section_view':
        return `${d.label || d.section} — ${this.dur(d.ms ?? 0)}`;
      case 'click':
        return `“${d.label}”${d.href ? ` → ${d.href}` : ''}`;
      case 'cta': {
        const key = `cta.${d.name}`;
        const t = this.i18n.t(key);
        return t === key ? (d.name ?? '') : t;
      }
      case 'project_view':
        return d.value ?? '';
      case 'configurator':
        return d.name ?? '';
      default:
        return '';
    }
  }
}
