/**
 * Turns the event stream into the numbers on the dashboard.
 *
 * Plain functions over arrays, so the same code runs on IndexedDB rows today
 * and on rows fetched from Supabase later. (With real traffic the heavy
 * aggregation belongs in SQL views — supabase/schema.sql has them — and these
 * functions keep doing the per-session detail.)
 */
import { AnalyticsEvent, DateRange } from './analytics.types';

export interface Kpis {
  visitors: number;
  sessions: number;
  pageviews: number;
  /** Engaged (visible and active) time per session. */
  avgEngagedMs: number;
  /** Share of sessions with one page, under 10 seconds and no action. */
  bounceRate: number;
  pagesPerSession: number;
  conversions: number;
  conversionRate: number;
}

export interface Row {
  label: string;
  value: number;
  secondary?: number;
}

export interface PageStat {
  path: string;
  views: number;
  visitors: number;
  avgActiveMs: number;
  avgScroll: number;
  entries: number;
  exits: number;
  exitRate: number;
}

export interface SectionStat {
  section: string;
  label: string;
  /** Page views in which the section was looked at. */
  views: number;
  reach: number;
  avgMs: number;
}

export interface FunnelStep {
  label: string;
  sessions: number;
  rate: number;
  dropoff: number;
}

export interface SessionSummary {
  sid: string;
  vid: string;
  start: number;
  end: number;
  engagedMs: number;
  pages: number;
  entry: string;
  exit: string;
  source: string;
  referrer: string;
  device: string;
  country: string;
  browser: string;
  converted: boolean;
  demo: boolean;
  events: AnalyticsEvent[];
}

export interface Report {
  range: DateRange;
  kpis: Kpis;
  previous: Kpis;
  series: { day: number; visitors: number; pageviews: number; sessions: number }[];
  pages: PageStat[];
  sources: Row[];
  referrers: Row[];
  campaigns: Row[];
  devices: Row[];
  browsers: Row[];
  os: Row[];
  countries: Row[];
  languages: Row[];
  ctas: Row[];
  /** weekday (0 = Monday) × hour, sessions started. */
  hours: number[][];
  sessions: SessionSummary[];
  sectionsByPage: Map<string, SectionStat[]>;
  scrollByPage: Map<string, number[]>;
  funnels: { id: string; steps: FunnelStep[] }[];
  hasDemo: boolean;
}

const DAY = 86_400_000;
const CONVERSION_CTAS = new Set(['whatsapp', 'email', 'phone', 'contact_submit', 'design_send']);

export function buildReport(all: AnalyticsEvent[], range: DateRange): Report {
  const span = range.to - range.from;
  const current = all.filter((e) => e.t >= range.from && e.t <= range.to);
  const before = all.filter((e) => e.t >= range.from - span && e.t < range.from);

  const sessions = summariseSessions(current);
  const prevSessions = summariseSessions(before);

  return {
    range,
    kpis: kpis(current, sessions),
    previous: kpis(before, prevSessions),
    series: series(current, range),
    pages: pages(current, sessions),
    sources: countBy(sessions, (s) => s.source),
    referrers: countBy(sessions.filter((s) => s.referrer), (s) => s.referrer),
    campaigns: countBy(
      current.filter((e) => e.type === 'session_start' && e.data?.utmCampaign),
      (e) => `${e.data!.utmCampaign} · ${e.data!.utmSource ?? '—'}`,
    ),
    devices: countBy(sessions, (s) => s.device),
    browsers: countBy(sessions, (s) => s.browser),
    os: countBy(current.filter((e) => e.type === 'session_start'), (e) => e.data?.os ?? '—'),
    countries: countBy(sessions, (s) => s.country),
    languages: countBy(current.filter((e) => e.type === 'session_start'), (e) => (e.data?.lang ?? '—').split('-')[0]),
    ctas: ctas(current),
    hours: hours(sessions),
    sessions: sessions.sort((a, b) => b.start - a.start),
    sectionsByPage: sections(current),
    scrollByPage: scroll(current),
    funnels: funnels(sessions),
    hasDemo: current.some((e) => e.demo),
  };
}

/* --------------------------------------------------------------- sessions -- */

function summariseSessions(events: AnalyticsEvent[]): SessionSummary[] {
  const by = new Map<string, AnalyticsEvent[]>();
  for (const e of events) {
    const list = by.get(e.sid);
    if (list) list.push(e);
    else by.set(e.sid, [e]);
  }
  const out: SessionSummary[] = [];
  for (const [sid, list] of by) {
    list.sort((a, b) => a.t - b.t);
    const views = list.filter((e) => e.type === 'page_view');
    if (!views.length) continue;
    const start = list.find((e) => e.type === 'session_start');
    out.push({
      sid,
      vid: list[0].vid,
      start: list[0].t,
      end: list[list.length - 1].t,
      engagedMs: list.filter((e) => e.type === 'page_leave').reduce((n, e) => n + (e.data?.activeMs ?? 0), 0),
      pages: views.length,
      entry: views[0].path,
      exit: views[views.length - 1].path,
      source: start?.data?.source ?? 'Direct',
      referrer: start?.data?.referrer ?? '',
      device: start?.data?.device ?? '—',
      country: start?.data?.country ?? '—',
      browser: start?.data?.browser ?? '—',
      converted: list.some((e) => e.type === 'cta' && CONVERSION_CTAS.has(e.data?.name ?? '')),
      demo: list.some((e) => e.demo),
      events: list,
    });
  }
  return out;
}

function kpis(events: AnalyticsEvent[], sessions: SessionSummary[]): Kpis {
  const n = sessions.length;
  const pageviews = events.filter((e) => e.type === 'page_view').length;
  const bounced = sessions.filter((s) => s.pages === 1 && s.engagedMs < 10_000 && !s.converted).length;
  const conversions = sessions.filter((s) => s.converted).length;
  return {
    visitors: new Set(sessions.map((s) => s.vid)).size,
    sessions: n,
    pageviews,
    avgEngagedMs: n ? sessions.reduce((t, s) => t + s.engagedMs, 0) / n : 0,
    bounceRate: n ? bounced / n : 0,
    pagesPerSession: n ? pageviews / n : 0,
    conversions,
    conversionRate: n ? conversions / n : 0,
  };
}

function series(events: AnalyticsEvent[], range: DateRange): Report['series'] {
  const start = startOfDay(range.from);
  const days = Math.max(1, Math.ceil((range.to - start) / DAY));
  const rows = Array.from({ length: days }, (_, i) => ({
    day: start + i * DAY,
    visitors: new Set<string>(),
    sessions: new Set<string>(),
    pageviews: 0,
  }));
  for (const e of events) {
    if (e.type !== 'page_view') continue;
    const row = rows[Math.floor((startOfDay(e.t) - start) / DAY)];
    if (!row) continue;
    row.pageviews++;
    row.visitors.add(e.vid);
    row.sessions.add(e.sid);
  }
  return rows.map((r) => ({ day: r.day, visitors: r.visitors.size, sessions: r.sessions.size, pageviews: r.pageviews }));
}

function pages(events: AnalyticsEvent[], sessions: SessionSummary[]): PageStat[] {
  const map = new Map<string, { views: number; visitors: Set<string>; active: number[]; scroll: number[] }>();
  const get = (path: string) => {
    let p = map.get(path);
    if (!p) map.set(path, (p = { views: 0, visitors: new Set(), active: [], scroll: [] }));
    return p;
  };
  for (const e of events) {
    if (e.type === 'page_view') {
      const p = get(e.path);
      p.views++;
      p.visitors.add(e.vid);
    } else if (e.type === 'page_leave') {
      const p = get(e.path);
      p.active.push(e.data?.activeMs ?? 0);
      p.scroll.push(e.data?.scrollPct ?? 0);
    }
  }
  const entries = countMap(sessions.map((s) => s.entry));
  const exits = countMap(sessions.map((s) => s.exit));
  return [...map.entries()]
    .filter(([, p]) => p.views > 0)
    .map(([path, p]) => ({
      path,
      views: p.views,
      visitors: p.visitors.size,
      avgActiveMs: avg(p.active),
      avgScroll: avg(p.scroll),
      entries: entries.get(path) ?? 0,
      exits: exits.get(path) ?? 0,
      exitRate: (exits.get(path) ?? 0) / p.views,
    }))
    .sort((a, b) => b.views - a.views);
}

function sections(events: AnalyticsEvent[]): Map<string, SectionStat[]> {
  const views = countMap(events.filter((e) => e.type === 'page_view').map((e) => e.path));
  const by = new Map<string, Map<string, { label: string; ms: number[] }>>();
  for (const e of events) {
    if (e.type !== 'section_view' || !e.data?.section) continue;
    let page = by.get(e.path);
    if (!page) by.set(e.path, (page = new Map()));
    let s = page.get(e.data.section);
    if (!s) page.set(e.data.section, (s = { label: '', ms: [] }));
    s.ms.push(e.data.ms ?? 0);
    if (e.data.label) s.label = e.data.label;
  }
  const out = new Map<string, SectionStat[]>();
  for (const [path, page] of by) {
    const total = views.get(path) ?? 1;
    out.set(
      path,
      [...page.entries()]
        .map(([section, s]) => ({
          section,
          label: s.label,
          views: s.ms.length,
          reach: Math.min(1, s.ms.length / total),
          avgMs: avg(s.ms),
        }))
        .sort((a, b) => a.section.localeCompare(b.section)),
    );
  }
  return out;
}

/** Share of page views that got at least 25, 50, 75 and 100% of the way down. */
function scroll(events: AnalyticsEvent[]): Map<string, number[]> {
  const by = new Map<string, number[]>();
  for (const e of events) {
    if (e.type !== 'page_leave') continue;
    const list = by.get(e.path) ?? [];
    list.push(e.data?.scrollPct ?? 0);
    by.set(e.path, list);
  }
  const out = new Map<string, number[]>();
  for (const [path, list] of by) {
    out.set(path, [25, 50, 75, 98].map((mark) => list.filter((v) => v >= mark).length / list.length));
  }
  return out;
}

function ctas(events: AnalyticsEvent[]): Row[] {
  const rows = new Map<string, { count: number; sessions: Set<string> }>();
  for (const e of events) {
    if (e.type !== 'cta' && e.type !== 'configurator') continue;
    const name = e.type === 'configurator' ? `design_${e.data?.name}` : (e.data?.name ?? '—');
    const r = rows.get(name) ?? { count: 0, sessions: new Set<string>() };
    r.count++;
    r.sessions.add(e.sid);
    rows.set(name, r);
  }
  return [...rows.entries()]
    .map(([label, r]) => ({ label, value: r.count, secondary: r.sessions.size }))
    .sort((a, b) => b.value - a.value);
}

function hours(sessions: SessionSummary[]): number[][] {
  const grid = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
  for (const s of sessions) {
    const d = new Date(s.start);
    grid[(d.getDay() + 6) % 7][d.getHours()]++;
  }
  return grid;
}

/* ---------------------------------------------------------------- funnels -- */

type Step = { label: string; test: (e: AnalyticsEvent) => boolean };

const FUNNELS: { id: string; steps: Step[] }[] = [
  {
    id: 'investor',
    steps: [
      { label: 'funnel.visit', test: (e) => e.type === 'page_view' },
      { label: 'funnel.projects', test: (e) => e.type === 'page_view' && e.path.startsWith('/projects') },
      { label: 'funnel.projectDetail', test: (e) => e.type === 'project_view' },
      { label: 'funnel.contactIntent', test: (e) => e.type === 'page_view' && (e.path === '/contact' || e.path === '/design-your-villa') },
      { label: 'funnel.converted', test: (e) => e.type === 'cta' && CONVERSION_CTAS.has(e.data?.name ?? '') },
    ],
  },
  {
    id: 'designer',
    steps: [
      { label: 'funnel.editorOpened', test: (e) => e.type === 'page_view' && e.path === '/design-your-villa' },
      { label: 'funnel.editorUsed', test: (e) => e.type === 'click' && e.path === '/design-your-villa' },
      { label: 'funnel.sendOpened', test: (e) => e.type === 'configurator' && e.data?.name === 'send_open' },
      { label: 'funnel.sent', test: (e) => e.type === 'cta' && (e.data?.name === 'design_send' || e.data?.name === 'whatsapp') && e.path === '/design-your-villa' },
    ],
  },
  {
    id: 'contact',
    steps: [
      { label: 'funnel.contactPage', test: (e) => e.type === 'page_view' && e.path === '/contact' },
      { label: 'funnel.formTouched', test: (e) => e.type === 'click' && e.path === '/contact' && /input|textarea|select/i.test(e.data?.label ?? '') || (e.type === 'section_view' && e.path === '/contact' && (e.data?.ms ?? 0) > 15000) },
      { label: 'funnel.formSent', test: (e) => e.type === 'cta' && e.data?.name === 'contact_submit' },
    ],
  },
];

function funnels(sessions: SessionSummary[]): Report['funnels'] {
  return FUNNELS.map((f) => {
    const counts = f.steps.map(() => 0);
    for (const s of sessions) {
      let step = 0;
      for (const e of s.events) {
        if (step < f.steps.length && f.steps[step].test(e)) {
          counts[step]++;
          step++;
        }
      }
    }
    const first = counts[0] || 1;
    return {
      id: f.id,
      steps: f.steps.map((s, i) => ({
        label: s.label,
        sessions: counts[i],
        rate: counts[i] / first,
        dropoff: i === 0 ? 0 : 1 - counts[i] / (counts[i - 1] || 1),
      })),
    };
  });
}

/* ---------------------------------------------------------------- helpers -- */

export function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function avg(list: number[]): number {
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;
}

function countMap(list: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const v of list) m.set(v, (m.get(v) ?? 0) + 1);
  return m;
}

function countBy<T>(list: T[], key: (item: T) => string): Row[] {
  return [...countMap(list.map(key)).entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}
