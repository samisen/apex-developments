import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { AdminI18n } from '../admin-i18n';

export interface Series {
  label: string;
  color: string;
  values: number[];
}

/**
 * A small time-series chart: one y-axis, 2px lines, a soft area under the
 * first series, and a crosshair tooltip that reads every series at the day
 * under the pointer. Legend above the plot; no number on every point.
 */
@Component({
  selector: 'adm-line-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe],
  template: `
    <div class="legend">
      @for (s of series(); track s.label) {
        <span><i class="adm-swatch" [style.background]="s.color"></i>{{ s.label }}</span>
      }
    </div>
    <div class="plot" (pointermove)="hover($event)" (pointerleave)="active.set(-1)">
      <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" preserveAspectRatio="none" role="img" [attr.aria-label]="aria()">
        @for (g of grid(); track g.y) {
          <line [attr.x1]="0" [attr.x2]="W" [attr.y1]="g.y" [attr.y2]="g.y" class="grid" />
        }
        @if (paths()[0]; as p) {
          <path [attr.d]="p.area" class="area" [style.fill]="series()[0].color" />
        }
        @for (p of paths(); track $index) {
          <path [attr.d]="p.line" class="line" [style.stroke]="series()[$index].color" />
        }
        @if (active() >= 0) {
          <line [attr.x1]="x(active())" [attr.x2]="x(active())" y1="0" [attr.y2]="H" class="cross" />
          @for (s of series(); track s.label) {
            <circle [attr.cx]="x(active())" [attr.cy]="y(s.values[active()])" r="4.5" [style.fill]="s.color" class="dot" />
          }
        }
      </svg>
      <div class="yaxis">
        @for (g of grid(); track g.y) {
          <span [style.top.%]="(g.y / H) * 100">{{ g.v | number: '1.0-0' }}</span>
        }
      </div>
      @if (active() >= 0) {
        <div class="adm-tip" [style.left.%]="tipLeft()" style="top: 6px">
          <div class="k">{{ labels()[active()] }}</div>
          @for (s of series(); track s.label) {
            <div><i class="adm-swatch" [style.background]="s.color"></i>{{ s.label }}: <b>{{ s.values[active()] | number }}</b></div>
          }
        </div>
      }
    </div>
    <div class="xaxis">
      @for (t of ticks(); track t.i) {
        <span [style.left.%]="(x(t.i) / W) * 100">{{ t.label }}</span>
      }
    </div>
  `,
  styles: [
    `
      :host { display: block; }
      .legend { display: flex; gap: 16px; font-size: 12px; color: var(--ink-2); margin-bottom: 8px; }
      .plot { position: relative; height: 220px; padding-left: 36px; }
      svg { width: 100%; height: 100%; display: block; overflow: visible; }
      .grid { stroke: var(--line); stroke-width: 1; vector-effect: non-scaling-stroke; }
      .line { fill: none; stroke-width: 2; vector-effect: non-scaling-stroke; stroke-linejoin: round; }
      .area { opacity: .1; }
      .cross { stroke: var(--ink-3); stroke-width: 1; stroke-dasharray: 3 3; vector-effect: non-scaling-stroke; }
      .dot { stroke: var(--surface); stroke-width: 2; vector-effect: non-scaling-stroke; }
      .yaxis { position: absolute; left: 0; top: 0; bottom: 0; width: 32px; }
      .yaxis span { position: absolute; right: 0; transform: translateY(-50%); font-size: 11px; color: var(--ink-3); font-variant-numeric: tabular-nums; }
      .xaxis { position: relative; height: 18px; margin-left: 36px; margin-top: 6px; }
      .xaxis span { position: absolute; transform: translateX(-50%); font-size: 11px; color: var(--ink-3); white-space: nowrap; }
      .adm-tip { transform: translateX(8px); }
    `,
  ],
})
export class LineChartComponent {
  private readonly el = inject(ElementRef<HTMLElement>);
  readonly series = input.required<Series[]>();
  readonly labels = input.required<string[]>();

  protected readonly W = 600;
  protected readonly H = 220;
  protected readonly active = signal(-1);

  private readonly max = computed(() => niceMax(Math.max(1, ...this.series().flatMap((s) => s.values))));
  private readonly n = computed(() => this.labels().length);

  protected readonly grid = computed(() => [0, 0.25, 0.5, 0.75, 1].map((f) => ({ y: this.H - f * this.H, v: f * this.max() })));

  protected readonly paths = computed(() =>
    this.series().map((s) => {
      const pts = s.values.map((v, i) => `${this.x(i)},${this.y(v)}`);
      return {
        line: pts.length ? `M${pts.join('L')}` : '',
        area: pts.length ? `M${this.x(0)},${this.H}L${pts.join('L')}L${this.x(s.values.length - 1)},${this.H}Z` : '',
      };
    }),
  );

  protected readonly ticks = computed(() => {
    const n = this.n();
    const step = Math.max(1, Math.ceil(n / 7));
    const out: { i: number; label: string }[] = [];
    for (let i = 0; i < n; i += step) out.push({ i, label: this.labels()[i] });
    return out;
  });

  protected readonly tipLeft = computed(() => {
    const pct = (this.x(this.active()) / this.W) * 100;
    return pct > 70 ? pct - 34 : pct;
  });

  protected readonly aria = computed(() => this.series().map((s) => `${s.label}: ${s.values.reduce((a, b) => a + b, 0)}`).join(', '));

  x(i: number): number {
    const n = this.n();
    return n <= 1 ? this.W / 2 : (i / (n - 1)) * this.W;
  }

  y(v: number): number {
    return this.H - (v / this.max()) * this.H;
  }

  hover(e: PointerEvent): void {
    const svg = (this.el.nativeElement as HTMLElement).querySelector('svg')!;
    const rect = svg.getBoundingClientRect();
    const f = (e.clientX - rect.left) / rect.width;
    const n = this.n();
    this.active.set(n ? Math.max(0, Math.min(n - 1, Math.round(f * (n - 1)))) : -1);
  }
}

/**
 * Ranked horizontal bars — the compact way to read "which sources, which
 * pages". One hue (magnitude, not identity), value in text ink to the right.
 */
@Component({
  selector: 'adm-bar-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, PercentPipe],
  template: `
    @if (!rows().length) {
      <p class="empty">—</p>
    }
    @for (r of shown(); track r.label) {
      <div class="row" [attr.title]="r.label + ': ' + r.value">
        <span class="bar" [style.width.%]="(r.value / max()) * 100"></span>
        <span class="label">{{ format()(r.label) }}</span>
        <span class="value">
          {{ r.value | number }}
          @if (showShare()) {
            <span class="share">{{ r.value / total() | percent }}</span>
          }
        </span>
      </div>
    }
    @if (rows().length > limit() && !all()) {
      <button class="more" (click)="all.set(true)">+{{ rows().length - limit() }}</button>
    }
  `,
  styles: [
    `
      :host { display: grid; gap: 4px; }
      .row { position: relative; display: flex; align-items: center; gap: 10px; height: 28px; padding: 0 8px; font-size: 13px; }
      .bar { position: absolute; left: 0; top: 2px; bottom: 2px; border-radius: 4px; background: var(--seq); opacity: .16; }
      .row:hover .bar { opacity: .28; }
      .label { position: relative; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink); }
      .value { position: relative; font-variant-numeric: tabular-nums; color: var(--ink-2); }
      .share { color: var(--ink-3); margin-left: 6px; font-size: 12px; display: inline-block; min-width: 34px; text-align: right; }
      .empty { color: var(--ink-3); margin: 0; }
      .more { all: unset; cursor: pointer; font-size: 12px; color: var(--brand); padding: 4px 8px; }
    `,
  ],
})
export class BarListComponent {
  readonly rows = input.required<{ label: string; value: number }[]>();
  readonly limit = input(8);
  readonly showShare = input(true);
  readonly format = input<(s: string) => string>((s) => s);

  protected readonly all = signal(false);
  protected readonly shown = computed(() => (this.all() ? this.rows() : this.rows().slice(0, this.limit())));
  protected readonly max = computed(() => Math.max(1, ...this.rows().map((r) => r.value)));
  protected readonly total = computed(() => Math.max(1, this.rows().reduce((n, r) => n + r.value, 0)));
}

/** Weekday × hour grid, one hue from light to dark. */
@Component({
  selector: 'adm-hour-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid">
      <span></span>
      @for (h of hours; track h) {
        <span class="h">{{ h % 3 === 0 ? h : '' }}</span>
      }
      @for (row of data(); track $index; let d = $index) {
        <span class="d">{{ days()[d] }}</span>
        @for (v of row; track $index; let h = $index) {
          <span
            class="cell"
            [style.opacity]="v ? 0.12 + 0.88 * (v / max()) : 1"
            [class.zero]="!v"
            [attr.title]="days()[d] + ' ' + h + ':00 — ' + v"
          ></span>
        }
      }
    </div>
  `,
  styles: [
    `
      .grid { display: grid; grid-template-columns: 32px repeat(24, minmax(0, 1fr)); gap: 2px; }
      .h, .d { font-size: 10px; color: var(--ink-3); }
      .d { line-height: 16px; }
      .cell { height: 16px; border-radius: 3px; background: var(--seq); }
      .cell.zero { background: var(--surface-3); }
    `,
  ],
})
export class HourGridComponent {
  private readonly i18n = inject(AdminI18n);
  readonly data = input.required<number[][]>();
  protected readonly hours = Array.from({ length: 24 }, (_, i) => i);
  protected readonly max = computed(() => Math.max(1, ...this.data().flat()));
  protected readonly days = computed(() => this.i18n.t('an.weekdays').split(','));
}

function niceMax(v: number): number {
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return nice * pow;
}
