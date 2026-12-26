import { DOCUMENT, Injectable, NgZone, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { isAdminPath } from '../site/hosts';
import { AnalyticsStore } from './analytics-store';
import { AnalyticsEvent, EventData, EventType } from './analytics.types';

const VISITOR_KEY = 'apex-a-vid';
const SESSION_KEY = 'apex-a-sid';
const SESSION_IDLE_MS = 30 * 60 * 1000;
/** A visitor who has not moved, scrolled or typed for this long is not reading. */
const ATTENTION_MS = 30 * 1000;
/** A section has to be this much on screen to count as being looked at. */
const SECTION_VISIBLE = 0.35;

interface SectionTimer {
  name: string;
  label: string;
  since: number | null;
  ms: number;
}

/**
 * Records what visitors do on the public site.
 *
 * One page view per navigation; when the visitor leaves the page, how long it
 * was actually in front of them (visible, and with some sign of life in the
 * last 30 seconds) and how far down they got; how long each `<section>` of
 * the page was on screen; and every click, with where it landed, for the
 * heatmap. Clicks on WhatsApp, e-mail and phone links are also recorded as
 * actions, and pages can report their own with `track()`.
 *
 * It stays out of the admin panel and out of the panel's heatmap preview.
 * Everything runs outside Angular's change detection, and nothing it does is
 * allowed to throw into the page.
 */
@Injectable({ providedIn: 'root' })
export class TrackerService {
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private readonly store = inject(AnalyticsStore);

  private started = false;
  private disabled = false;
  private buffer: AnalyticsEvent[] = [];

  private vid = '';
  private sid = '';

  private path = '';
  private pageActive = false;
  private activeMs = 0;
  private maxScroll = 0;
  private lastActivity = 0;
  private sections = new Map<Element, SectionTimer>();
  private observer: IntersectionObserver | null = null;
  private sectionScans: number[] = [];

  start(): void {
    const win = this.doc.defaultView;
    if (this.started || !win) return;
    this.started = true;
    // the panel's heatmap preview loads the site in a frame; those are not visits
    this.disabled = new URLSearchParams(win.location.search).has('hm');
    if (this.disabled) return;

    this.vid = this.read(win.localStorage, VISITOR_KEY) ?? this.write(win.localStorage, VISITOR_KEY, uid());

    this.zone.runOutsideAngular(() => {
      const touch = () => (this.lastActivity = Date.now());
      for (const type of ['scroll', 'mousemove', 'keydown', 'touchstart', 'click']) {
        win.addEventListener(type, touch, { passive: true, capture: true });
      }
      win.addEventListener('click', (e) => this.onClick(e), { capture: true, passive: true });
      win.addEventListener('pagehide', () => this.leavePage(true));
      this.doc.addEventListener('visibilitychange', () => {
        if (this.doc.visibilityState === 'hidden') this.flush();
      });
      win.setInterval(() => this.tick(), 1000);
      win.setInterval(() => this.flush(), 4000);
    });

    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe((e) => {
      this.zone.runOutsideAngular(() => this.onNavigate(e.urlAfterRedirects));
    });
  }

  /** For pages to report an action: a form sent, the villa editor used. */
  track(type: EventType, data?: EventData): void {
    if (this.disabled || !this.started || !this.pageActive) return;
    this.push(type, data);
    this.flush();
  }

  /* ------------------------------------------------------------- pages --- */

  private onNavigate(url: string): void {
    const path = url.split(/[?#]/)[0] || '/';
    if (path === this.path && this.pageActive) return;
    this.leavePage(false);
    if (isAdminPath(path)) return;

    this.ensureSession(url);
    this.path = path;
    this.pageActive = true;
    this.activeMs = 0;
    this.maxScroll = 0;
    this.lastActivity = Date.now();

    this.push('page_view', { title: this.doc.title });
    const project = /^\/projects\/([^/]+)$/.exec(path);
    if (project) this.push('project_view', { value: project[1] });
    // a visit and its first page are the rows everything else hangs off, and
    // a visitor who leaves within the batching window would otherwise lose them
    this.flush();

    // lazy pages render after the navigation ends; look for sections twice
    const win = this.doc.defaultView!;
    this.sectionScans.forEach((h) => win.clearTimeout(h));
    this.sectionScans = [700, 2500].map((ms) => win.setTimeout(() => this.watchSections(), ms));
  }

  private leavePage(final: boolean): void {
    if (!this.pageActive) return;
    const now = Date.now();
    for (const timer of this.sections.values()) {
      if (timer.since !== null) timer.ms += now - timer.since;
      if (timer.ms >= 500) this.push('section_view', { section: timer.name, label: timer.label, ms: timer.ms });
    }
    this.observer?.disconnect();
    this.observer = null;
    this.sections.clear();
    this.push('page_leave', { activeMs: this.activeMs, scrollPct: Math.round(this.maxScroll) });
    this.pageActive = false;
    if (final) this.flush();
  }

  private tick(): void {
    if (!this.pageActive) return;
    const win = this.doc.defaultView!;
    const now = Date.now();
    if (this.doc.visibilityState === 'visible' && now - this.lastActivity < ATTENTION_MS) {
      this.activeMs += 1000;
      this.touchSession(now);
    }
    const docH = this.doc.documentElement.scrollHeight;
    if (docH > 0) {
      this.maxScroll = Math.max(this.maxScroll, Math.min(100, ((win.scrollY + win.innerHeight) / docH) * 100));
    }
    // a section's clock only runs while the visitor is actually there
    const paying = this.doc.visibilityState === 'visible' && now - this.lastActivity < ATTENTION_MS;
    for (const timer of this.sections.values()) {
      if (timer.since !== null && !paying) {
        timer.ms += now - timer.since;
        timer.since = null;
      }
    }
  }

  private watchSections(): void {
    if (!this.pageActive) return;
    const win = this.doc.defaultView!;
    if (!('IntersectionObserver' in win)) return;
    if (!this.observer) {
      this.observer = new IntersectionObserver(
        (entries) => {
          const now = Date.now();
          for (const entry of entries) {
            const timer = this.sections.get(entry.target);
            if (!timer) continue;
            const visible =
              entry.intersectionRatio >= SECTION_VISIBLE ||
              entry.intersectionRect.height >= win.innerHeight * 0.5;
            if (visible && timer.since === null) timer.since = now;
            if (!visible && timer.since !== null) {
              timer.ms += now - timer.since;
              timer.since = null;
            }
          }
        },
        { threshold: [0, 0.2, SECTION_VISIBLE, 0.5, 0.8, 1] },
      );
    }
    const all = Array.from(this.doc.querySelectorAll('main section'));
    // a section inside another is part of it, not a second place to be
    const top = all.filter((el) => !el.parentElement?.closest('main section'));
    top.forEach((el, i) => {
      if (this.sections.has(el)) return;
      this.sections.set(el, { name: sectionName(el, i), label: sectionLabel(el), since: null, ms: 0 });
      this.observer!.observe(el);
    });
  }

  /* ------------------------------------------------------------ clicks --- */

  private onClick(e: MouseEvent): void {
    if (!this.pageActive) return;
    const target = e.target as Element | null;
    if (!target) return;
    const el = target.closest('a, button, [role="button"], input, select, label, [data-track]') ?? target;
    const docEl = this.doc.documentElement;
    const link = el.closest('a');
    const href = link?.getAttribute('href') ?? undefined;
    const label = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);

    this.push('click', {
      x: round(e.pageX / Math.max(1, docEl.scrollWidth), 4),
      y: Math.round(e.pageY),
      vw: this.doc.defaultView!.innerWidth,
      docH: docEl.scrollHeight,
      label: label || el.tagName.toLowerCase(),
      href,
    });

    const named = el.closest('[data-track]')?.getAttribute('data-track');
    if (named) this.push('cta', { name: named, label });
    else if (href && /wa\.me|whatsapp/i.test(href)) this.push('cta', { name: 'whatsapp', label });
    else if (href?.startsWith('mailto:')) this.push('cta', { name: 'email', label });
    else if (href?.startsWith('tel:')) this.push('cta', { name: 'phone', label });
    // these clicks usually take the visitor off the site; write them now
    if (href && !href.startsWith('/') && !href.startsWith('#')) this.flush();
  }

  /* ---------------------------------------------------------- sessions --- */

  private ensureSession(url: string): void {
    const win = this.doc.defaultView!;
    const now = Date.now();
    let stored: { id: string; last: number } | null = null;
    try {
      stored = JSON.parse(win.sessionStorage.getItem(SESSION_KEY) ?? 'null');
    } catch {
      stored = null;
    }
    if (stored && now - stored.last < SESSION_IDLE_MS) {
      this.sid = stored.id;
      this.touchSession(now);
      return;
    }
    this.sid = uid();
    this.touchSession(now);
    this.push('session_start', describeVisit(win, url));
  }

  private touchSession(now: number): void {
    try {
      this.doc.defaultView!.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: this.sid, last: now }));
    } catch {
      /* private browsing */
    }
  }

  /* ------------------------------------------------------------ buffer --- */

  private push(type: EventType, data?: EventData): void {
    // someone editing the page is not a visitor
    if (this.doc.body.classList.contains('cms-on')) return;
    this.buffer.push({ id: uid(), t: Date.now(), type, vid: this.vid, sid: this.sid, path: this.path, data });
  }

  private flush(): void {
    if (!this.buffer.length) return;
    const batch = this.buffer;
    this.buffer = [];
    void this.store.add(batch);
  }

  private read(storage: Storage, key: string): string | null {
    try {
      return storage.getItem(key);
    } catch {
      return null;
    }
  }

  private write(storage: Storage, key: string, value: string): string {
    try {
      storage.setItem(key, value);
    } catch {
      /* private browsing: a new visitor every visit */
    }
    return value;
  }
}

/* ------------------------------------------------------------- helpers --- */

export function uid(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function round(n: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

/** Layout classes say how a section looks, not what it is. */
const GENERIC_CLASS = /^(section|section-lg|section-sm|section-sand|section-deep|container|reveal.*|ng-.*|is-.*)$/;

/**
 * A stable name for a section: its position on the page plus whatever
 * distinguishing class or id it has. Stable across languages, unlike its
 * heading, which travels alongside as the label the dashboard shows.
 */
function sectionName(el: Element, index: number): string {
  const n = String(index + 1).padStart(2, '0');
  const explicit = el.getAttribute('data-track-section') || el.id;
  const cls = Array.from(el.classList).find((c) => !GENERIC_CLASS.test(c));
  const tag = explicit || cls;
  return tag ? `${n}-${tag}` : n;
}

function sectionLabel(el: Element): string {
  const h = el.querySelector('h1, h2, h3, .eyebrow');
  return (h?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 70);
}

/** Where the visit came from and what it is on — nothing that names a person. */
function describeVisit(win: Window, url: string): EventData {
  const params = new URLSearchParams(url.split('?')[1]?.split('#')[0] ?? win.location.search);
  const referrer = win.document.referrer;
  let refHost = '';
  try {
    refHost = referrer ? new URL(referrer).hostname.replace(/^www\./, '') : '';
  } catch {
    refHost = '';
  }
  if (refHost === win.location.hostname.replace(/^www\./, '')) refHost = '';

  const utmSource = params.get('utm_source') ?? undefined;
  const ua = win.navigator.userAgent;
  const w = win.innerWidth;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const lang = win.navigator.language;

  return {
    referrer: refHost || undefined,
    source: classifySource(utmSource ?? refHost),
    utmSource,
    utmMedium: params.get('utm_medium') ?? undefined,
    utmCampaign: params.get('utm_campaign') ?? undefined,
    device: /iPad|Tablet/i.test(ua) || (w >= 600 && w < 1024 && /Mobi|Android/i.test(ua)) ? 'tablet' : /Mobi|Android|iPhone/i.test(ua) || w < 600 ? 'mobile' : 'desktop',
    browser: browserOf(ua),
    os: osOf(ua),
    lang,
    tz,
    country: countryOf(tz, lang),
    screen: `${win.screen.width}×${win.screen.height}`,
  };
}

export function classifySource(src: string | undefined): string {
  if (!src) return 'Direct';
  const s = src.toLowerCase();
  if (/google|bing|yandex|duckduckgo|yahoo|ecosia|baidu/.test(s)) return 'Search';
  if (/facebook|instagram|linkedin|t\.co|twitter|x\.com|tiktok|pinterest|youtube|reddit/.test(s)) return 'Social';
  if (/whatsapp|wa\.me|telegram/.test(s)) return 'Messaging';
  if (/mail|newsletter/.test(s)) return 'Email';
  return 'Referral';
}

function browserOf(ua: string): string {
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\/|Opera/.test(ua)) return 'Opera';
  if (/SamsungBrowser/.test(ua)) return 'Samsung';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'Other';
}

function osOf(ua: string): string {
  if (/iPhone|iPad|iPod/.test(ua)) return 'iOS';
  if (/Android/.test(ua)) return 'Android';
  if (/Mac OS X/.test(ua)) return 'macOS';
  if (/Windows/.test(ua)) return 'Windows';
  if (/Linux/.test(ua)) return 'Linux';
  return 'Other';
}

/**
 * A rough country from the time zone, falling back to the language's region.
 * Good enough to see which markets visit; on Cloudflare the server replaces
 * it with the country the request came from.
 */
const TZ_COUNTRY: Record<string, string> = {
  'Europe/Istanbul': 'TR', 'Asia/Makassar': 'ID', 'Asia/Jakarta': 'ID', 'Asia/Jayapura': 'ID',
  'Europe/London': 'GB', 'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Amsterdam': 'NL',
  'Europe/Zurich': 'CH', 'Europe/Madrid': 'ES', 'Europe/Rome': 'IT', 'Europe/Moscow': 'RU',
  'Europe/Brussels': 'BE', 'Europe/Stockholm': 'SE', 'Europe/Oslo': 'NO', 'Europe/Copenhagen': 'DK',
  'Europe/Vienna': 'AT', 'Europe/Warsaw': 'PL', 'Europe/Dublin': 'IE', 'Europe/Lisbon': 'PT',
  'Asia/Dubai': 'AE', 'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY', 'Asia/Shanghai': 'CN',
  'Asia/Hong_Kong': 'HK', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Kolkata': 'IN',
  'Asia/Bangkok': 'TH', 'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Sao_Paulo': 'BR', 'America/Mexico_City': 'MX',
  'Pacific/Auckland': 'NZ',
};

function countryOf(tz: string, lang: string): string {
  if (TZ_COUNTRY[tz]) return TZ_COUNTRY[tz];
  if (tz.startsWith('Australia/')) return 'AU';
  const region = /-([A-Z]{2})$/.exec(lang)?.[1];
  return region ?? '—';
}
