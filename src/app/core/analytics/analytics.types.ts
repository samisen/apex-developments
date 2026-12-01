/**
 * The site's own analytics, as events.
 *
 * Everything the dashboard shows is computed from this one stream, so the
 * same rows can sit in IndexedDB today and in a Supabase table tomorrow
 * (`analytics_events` in supabase/schema.sql) without the reports changing.
 *
 * Nothing here identifies a person: the visitor id is a random string kept in
 * the visitor's own browser, and no IP address, name or e-mail is recorded.
 */
export type EventType =
  | 'session_start' // first event of a visit: where it came from, on what
  | 'page_view'
  | 'page_leave' // how long the page was actually looked at, and how far down
  | 'section_view' // time a named section of a page spent on screen
  | 'click' // every click, with its position, for the heatmap
  | 'cta' // an action that matters: WhatsApp, e-mail, phone, form sent…
  | 'project_view'
  | 'configurator'; // the villa editor: opened, changed, sent

export interface AnalyticsEvent {
  id: string;
  /** Epoch milliseconds. */
  t: number;
  type: EventType;
  /** Anonymous visitor id, kept in this browser. */
  vid: string;
  /** Session id: a visit, ending after 30 minutes without activity. */
  sid: string;
  path: string;
  data?: EventData;
  /** True for generated sample rows, so they can be told apart and removed. */
  demo?: boolean;
}

export interface EventData {
  // session_start
  referrer?: string;
  source?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  device?: 'mobile' | 'tablet' | 'desktop';
  browser?: string;
  os?: string;
  lang?: string;
  tz?: string;
  country?: string;
  screen?: string;
  // page_view
  title?: string;
  // page_leave
  activeMs?: number;
  scrollPct?: number;
  // section_view
  section?: string;
  ms?: number;
  // click — x as a fraction of the page width, y in CSS pixels from the top
  x?: number;
  y?: number;
  vw?: number;
  docH?: number;
  label?: string;
  href?: string;
  // cta / configurator
  name?: string;
  value?: string;
}

export interface DateRange {
  from: number;
  to: number;
}
