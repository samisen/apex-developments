import {
  ChangeDetectionStrategy, Component, DOCUMENT, ElementRef, afterRenderEffect, computed, inject, input, signal, viewChild,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { DomSanitizer } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzSegmentedModule } from 'ng-zorro-antd/segmented';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { Report } from '../../core/analytics/analytics-report';
import { AnalyticsEvent } from '../../core/analytics/analytics.types';
import { AdminI18n, AdminTranslatePipe } from '../admin-i18n';
import { BarListComponent } from './charts';
import { pageName } from './format';

type Device = 'desktop' | 'mobile';

/**
 * Where clicks land, drawn over the live page.
 *
 * The page loads in a scrollable frame at the width the clicks were made at
 * (marked so the tracker ignores it), scaled to fit the panel, and the marks
 * are drawn on a canvas inside it. Each click was stored as a fraction of the
 * page width and pixels from the top, so it lands back on the element it hit.
 * Layouts differ a little between screen widths inside one device class, so
 * this is a map of attention, not of exact pixels.
 *
 * Down the right edge, a strip shows what share of visits scrolled that far.
 */
@Component({
  selector: 'adm-heatmap',
  imports: [DecimalPipe, FormsModule, NzSelectModule, NzSegmentedModule, NzSpinModule, AdminTranslatePipe, BarListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="adm-muted lead">{{ 'an.heatmapLead' | at }}</p>
    <div class="controls">
      <nz-select class="pick" nzShowSearch [ngModel]="path()" (ngModelChange)="path.set($event); loaded.set(false)">
        @for (p of pages(); track p.path) {
          <nz-option [nzValue]="p.path" [nzLabel]="name(p.path) + '  (' + p.clicks + ')'" />
        }
      </nz-select>
      <nz-segmented [nzOptions]="devices()" [ngModel]="device()" (ngModelChange)="device.set($any($event)); loaded.set(false)" />
      <span class="adm-muted">{{ clicks().length | number }} {{ 'an.clicks' | at }}</span>
    </div>

    <div class="layout">
      <div class="stage" #stage>
        @if (path()) {
          <nz-spin [nzSpinning]="!loaded()">
            <div class="frame" [style.height.px]="VIEW_H">
              <iframe
                #frame
                [src]="src()"
                [style.width.px]="vw()"
                [style.height.px]="VIEW_H / scale()"
                [style.transform]="'scale(' + scale() + ')'"
                (load)="onLoad()"
                title="heatmap"
              ></iframe>
            </div>
          </nz-spin>
        }
        @if (path() && !clicks().length) {
          <p class="adm-muted none">{{ 'an.noClicks' | at }}</p>
        }
      </div>
      <aside class="adm-card side">
        <h2>{{ 'an.topClicked' | at }}</h2>
        <adm-bar-list [rows]="top()" [limit]="12" />
      </aside>
    </div>
  `,
  styles: [
    `
      .lead { margin: 0 0 12px; }
      .controls { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-bottom: 14px; }
      .pick { width: min(380px, 100%); }
      .layout { display: grid; gap: 16px; align-items: start; }
      @media (min-width: 1100px) { .layout { grid-template-columns: minmax(0, 1fr) 300px; } }
      .stage { min-width: 0; }
      .frame {
        position: relative; overflow: hidden; border: 1px solid var(--line); border-radius: 10px;
        background: var(--surface); margin: 0 auto; width: 100%;
      }
      iframe { border: 0; transform-origin: 0 0; position: absolute; left: 0; top: 0; }
      .none { margin-top: 10px; }
      .side { position: sticky; top: 72px; }
    `,
  ],
})
export class HeatmapComponent {
  private readonly doc = inject(DOCUMENT);
  private readonly i18n = inject(AdminI18n);
  private readonly sanitizer = inject(DomSanitizer);
  readonly report = input.required<Report>();

  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');
  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');

  protected readonly path = signal<string | null>(null);
  protected readonly device = signal<Device>('desktop');
  protected readonly loaded = signal(false);
  private readonly width = signal(800);
  /** Height of the visible window onto the page, in panel pixels. */
  protected readonly VIEW_H = 760;
  protected readonly name = pageName;

  protected readonly devices = computed(() => [
    { label: this.i18n.t('an.desktop'), value: 'desktop' },
    { label: this.i18n.t('an.mobile'), value: 'mobile' },
  ]);

  private readonly allClicks = computed(() =>
    this.report().sessions.flatMap((s) => s.events.filter((e) => e.type === 'click')),
  );

  protected readonly pages = computed(() => {
    const counts = new Map<string, number>();
    for (const e of this.allClicks()) counts.set(e.path, (counts.get(e.path) ?? 0) + 1);
    for (const p of this.report().pages) if (!counts.has(p.path)) counts.set(p.path, 0);
    return [...counts.entries()].map(([path, clicks]) => ({ path, clicks })).sort((a, b) => b.clicks - a.clicks);
  });

  protected readonly clicks = computed<AnalyticsEvent[]>(() => {
    const path = this.path();
    const mobile = this.device() === 'mobile';
    return this.allClicks().filter((e) => e.path === path && ((e.data?.vw ?? 1280) < 768) === mobile);
  });

  /** The width the page is shown at: the commonest one the clicks were made at. */
  protected readonly vw = computed(() => {
    const widths = this.clicks().map((e) => e.data?.vw ?? 0).filter(Boolean).sort((a, b) => a - b);
    return widths.length ? widths[Math.floor(widths.length / 2)] : this.device() === 'mobile' ? 390 : 1440;
  });

  protected readonly scale = computed(() => Math.min(1, this.width() / this.vw()));

  protected readonly src = computed(() => {
    const path = this.path() ?? '/';
    // the site's own origin, so trusting it as a frame source is safe
    return this.sanitizer.bypassSecurityTrustResourceUrl(new URL(`${path.slice(1)}?hm=1`, this.doc.baseURI).toString());
  });

  protected readonly top = computed(() => {
    const counts = new Map<string, number>();
    for (const e of this.clicks()) {
      const label = e.data?.label || '—';
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return [...counts.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  });

  /** Share of visits to this page that scrolled at least to each tenth of it. */
  private readonly depths = computed(() => {
    const path = this.path();
    const mobile = this.device() === 'mobile';
    const leaves = this.report().sessions.flatMap((s) =>
      s.device === (mobile ? 'mobile' : 'desktop') || (!mobile && s.device === 'tablet')
        ? s.events.filter((e) => e.type === 'page_leave' && e.path === path)
        : [],
    );
    const all = leaves.length ? leaves : this.report().sessions.flatMap((s) => s.events.filter((e) => e.type === 'page_leave' && e.path === path));
    return Array.from({ length: 10 }, (_, i) => {
      const at = (i + 1) * 10;
      return all.length ? all.filter((e) => (e.data?.scrollPct ?? 0) >= at - 2).length / all.length : 0;
    });
  });

  constructor() {
    afterRenderEffect(() => {
      if (!this.path() && this.pages().length) this.path.set(this.pages()[0].path);
      const el = this.stage()?.nativeElement;
      if (el && el.clientWidth && Math.abs(el.clientWidth - this.width()) > 2) this.width.set(el.clientWidth);
    });
    // redraw when the clicks change but the page does not (another device class
    // reloads the frame anyway, through its width)
    afterRenderEffect(() => {
      this.clicks();
      this.depths();
      if (this.loaded()) this.draw();
    });
  }

  onLoad(): void {
    // give the page a moment to lay itself out (lazy route, fonts, images)
    setTimeout(() => {
      const doc = this.frame()?.nativeElement.contentDocument;
      if (doc) {
        // the preview is for looking, not for navigating away from
        doc.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
        }, true);
      }
      this.loaded.set(true);
      this.draw();
    }, 1200);
  }

  /**
   * Draws inside the framed page, on a canvas laid over its whole height, so
   * the marks scroll with the content they belong to and the page keeps its
   * real viewport (sections sized in vh stay the size visitors saw).
   */
  private draw(): void {
    const doc = this.frame()?.nativeElement.contentDocument;
    if (!doc?.body) return;
    const root = doc.documentElement;
    const width = root.scrollWidth;
    const height = root.scrollHeight;

    let canvas = doc.getElementById('apex-heatmap') as HTMLCanvasElement | null;
    if (!canvas) {
      canvas = doc.createElement('canvas');
      canvas.id = 'apex-heatmap';
      canvas.style.cssText =
        'position:absolute;left:0;top:0;pointer-events:none;z-index:2147483647;';
      doc.body.appendChild(canvas);
    }
    const ratio = Math.min(2, this.doc.defaultView?.devicePixelRatio ?? 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(Math.min(height, 16000) * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${Math.min(height, 16000)}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(ratio, ratio);

    // dim the page a little so the marks read on light and dark sections alike
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(0, 0, width, height);

    // one warm hue; overlapping clicks build up opacity, which is the scale
    const heat = getComputedStyle(this.doc.documentElement).getPropertyValue('--heat').trim() || '214, 96, 40';
    const r = 30;
    for (const e of this.clicks()) {
      const x = (e.data?.x ?? 0) * width;
      const y = e.data?.y ?? 0;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${heat}, 0.5)`);
      g.addColorStop(1, `rgba(${heat}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(${heat}, 1)`;
    for (const e of this.clicks()) {
      ctx.beginPath();
      ctx.arc((e.data?.x ?? 0) * width, e.data?.y ?? 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // scroll reach: a strip on the right edge, and the share at each quarter
    const depths = this.depths();
    const band = 10;
    depths.forEach((share, i) => {
      ctx.fillStyle = `rgba(14, 115, 100, ${0.15 + share * 0.75})`;
      ctx.fillRect(width - band, (i / 10) * height, band, height / 10);
    });
    ctx.font = '600 13px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const q of [25, 50, 75]) {
      const y = (q / 100) * height;
      const label = `${Math.round((depths[q / 10 - 1] ?? depths[Math.floor(q / 10)] ?? 0) * 100)}% ↓`;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width - band, y);
      ctx.stroke();
      ctx.setLineDash([]);
      const w = ctx.measureText(label).width + 12;
      ctx.fillStyle = 'rgba(26,26,26,0.85)';
      ctx.fillRect(width - band - 8 - w, y - 12, w, 24);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, width - band - 14, y);
    }
  }
}
