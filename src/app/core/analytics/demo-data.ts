/**
 * Sample traffic, for seeing the dashboard before there is any.
 *
 * Every row it makes carries `demo: true`, the dashboard says so while any are
 * in range, and "Remove sample data" deletes exactly these rows. It is a
 * preview of the reports, not a forecast of the site's traffic.
 */
import { AnalyticsEvent, EventData } from './analytics.types';
import { classifySource, uid } from './tracker.service';

const DAY = 86_400_000;

interface PageSpec {
  path: string;
  sections: [string, string][];
  /** Click hot spots: x as a fraction of width, y in px, spread in px. */
  hot: [number, number, number, string][];
  height: number;
}

const PROJECT_SLUGS = ['ombak-residences', 'tebing-cliff-villas', 'sawah-ubud-retreat', 'sungai-house', 'karang-nusa-villas'];

const PAGES: PageSpec[] = [
  {
    path: '/',
    height: 4200,
    sections: [['01-hero', 'A Place to Live'], ['02-chapters', 'Discover · Create'], ['03-stages', 'Design. Build. Manage.'], ['04-values', 'Design-led'], ['05-final', 'Start a conversation']],
    hot: [[0.5, 690, 40, 'Explore'], [0.27, 1500, 60, 'Why Bali'], [0.72, 1500, 60, 'Projects'], [0.5, 3900, 40, 'Start a Conversation'], [0.62, 36, 14, 'Projects'], [0.9, 36, 14, 'Start a Conversation']],
  },
  {
    path: '/why-bali',
    height: 6400,
    sections: [['01-page-hero', 'Why Bali'], ['02-data-strip', '6.95M arrivals'], ['03', 'The island'], ['04', 'Six draws'], ['05', 'Area by area'], ['06-bridge', 'The opportunity'], ['07', 'Further reading'], ['08-cta', 'Start a conversation']],
    hot: [[0.5, 2100, 80, 'Play video'], [0.5, 4300, 120, 'Area'], [0.5, 5200, 50, 'The Opportunity']],
  },
  {
    path: '/opportunity',
    height: 5600,
    sections: [['01-page-hero', 'The Opportunity'], ['02-yield-section', '15–22% indicative gross'], ['03', 'Hospitality model'], ['04', 'Global comparison'], ['05', 'Methodology'], ['06-cta', 'Start a conversation']],
    hot: [[0.4, 1300, 80, 'Scenario'], [0.5, 3100, 120, 'Chart'], [0.5, 5300, 40, 'Start a Conversation']],
  },
  {
    path: '/projects',
    height: 3800,
    sections: [['01-page-hero', 'Projects'], ['02-filter-bar', 'Filters'], ['03-listing', 'Projects'], ['04-cta', 'Start a conversation']],
    hot: [[0.3, 620, 30, 'Area filter'], [0.2, 1200, 120, 'Project card'], [0.5, 1200, 120, 'Project card'], [0.8, 1200, 120, 'Project card'], [0.5, 1900, 120, 'Project card']],
  },
  {
    path: '/projects/:slug',
    height: 5200,
    sections: [['01', 'Gallery'], ['02', 'Fact bar'], ['03', 'Overview'], ['04', 'Yield model'], ['05', 'Timeline'], ['06', 'Related']],
    hot: [[0.35, 400, 120, 'Gallery'], [0.8, 900, 40, 'WhatsApp'], [0.5, 2600, 90, 'Nightly rate'], [0.5, 2900, 60, 'Occupancy']],
  },
  {
    path: '/locations',
    height: 4800,
    sections: [['01-page-hero', 'Locations'], ['02-places', 'Area by area'], ['03-cta', 'Start a conversation']],
    hot: [[0.3, 900, 200, 'Map'], [0.75, 900, 160, 'Area'], [0.5, 2200, 200, 'Area details']],
  },
  {
    path: '/design-your-villa',
    height: 1800,
    sections: [['01-editor-page', 'Design your villa']],
    hot: [[0.14, 400, 120, 'Bedrooms'], [0.14, 700, 140, 'Plot'], [0.62, 600, 220, 'Plan'], [0.9, 180, 20, 'Send to the team']],
  },
  {
    path: '/how-we-build',
    height: 7400,
    sections: [['01-page-hero', 'How we build'], ['02', 'Six steps'], ['03', 'Budget'], ['04', 'After handover'], ['05', 'Principles'], ['06', 'FAQ'], ['07-cta', 'Start a conversation']],
    hot: [[0.5, 1800, 200, 'Step'], [0.5, 6200, 160, 'FAQ']],
  },
  {
    path: '/insights',
    height: 3600,
    sections: [['01-page-hero', 'Insights'], ['02-listing', 'Articles'], ['03-cta', 'Start a conversation']],
    hot: [[0.3, 900, 120, 'Article'], [0.7, 1500, 200, 'Article']],
  },
  {
    path: '/contact',
    height: 2400,
    sections: [['01-page-hero', 'Start a conversation'], ['02-contact-section', 'Write to us']],
    hot: [[0.35, 900, 30, 'input'], [0.35, 1000, 30, 'input'], [0.35, 1100, 40, 'textarea'], [0.35, 1350, 20, 'Send'], [0.78, 900, 30, 'WhatsApp']],
  },
];

const PAGE = new Map(PAGES.map((p) => [p.path, p]));

/** Where each page tends to send people next. */
const NEXT: Record<string, [string, number][]> = {
  '/': [['/projects', 30], ['/why-bali', 22], ['/opportunity', 14], ['/design-your-villa', 10], ['/locations', 9], ['/contact', 6]],
  '/why-bali': [['/opportunity', 30], ['/locations', 22], ['/projects', 20], ['/insights', 10]],
  '/opportunity': [['/projects', 38], ['/how-we-build', 18], ['/contact', 12], ['/insights', 8]],
  '/projects': [['/projects/:slug', 62], ['/locations', 10], ['/contact', 8]],
  '/projects/:slug': [['/projects/:slug', 22], ['/contact', 18], ['/projects', 16], ['/design-your-villa', 8]],
  '/locations': [['/projects', 34], ['/why-bali', 10], ['/contact', 8]],
  '/design-your-villa': [['/contact', 20], ['/projects', 12], ['/how-we-build', 10]],
  '/how-we-build': [['/contact', 22], ['/projects', 16], ['/design-your-villa', 12]],
  '/insights': [['/insights', 20], ['/opportunity', 16], ['/projects', 14]],
  '/contact': [['/projects', 10]],
};

const SOURCES: [string | undefined, number, string?][] = [
  [undefined, 32],
  ['google.com', 30],
  ['instagram.com', 12, 'instagram'],
  ['facebook.com', 6],
  ['linkedin.com', 5],
  ['propertyguru.com', 4],
  ['wa.me', 5],
  ['newsletter', 3, 'newsletter'],
  ['bing.com', 3],
];

const MARKETS: [string, string, string, number][] = [
  ['AU', 'en-AU', 'Australia/Sydney', 22],
  ['TR', 'tr-TR', 'Europe/Istanbul', 16],
  ['GB', 'en-GB', 'Europe/London', 12],
  ['FR', 'fr-FR', 'Europe/Paris', 10],
  ['ID', 'id-ID', 'Asia/Makassar', 9],
  ['US', 'en-US', 'America/Los_Angeles', 8],
  ['DE', 'de-DE', 'Europe/Berlin', 7],
  ['SG', 'en-SG', 'Asia/Singapore', 6],
  ['AE', 'en-AE', 'Asia/Dubai', 5],
  ['NL', 'nl-NL', 'Europe/Amsterdam', 5],
];

const DEVICES: [EventData['device'], string, string, number][] = [
  ['mobile', 'Safari', 'iOS', 34],
  ['mobile', 'Chrome', 'Android', 24],
  ['desktop', 'Chrome', 'macOS', 16],
  ['desktop', 'Chrome', 'Windows', 12],
  ['desktop', 'Safari', 'macOS', 8],
  ['tablet', 'Safari', 'iOS', 4],
  ['desktop', 'Firefox', 'Windows', 2],
];

export function generateDemo(days = 45, sessionsPerDay = 38, now = Date.now()): AnalyticsEvent[] {
  const rnd = seeded(now);
  const out: AnalyticsEvent[] = [];
  const visitors: string[] = [];

  for (let d = days - 1; d >= 0; d--) {
    const dayStart = startOfDay(now - d * DAY);
    const weekend = [0, 6].includes(new Date(dayStart).getDay());
    // gentle growth over the period, a little noise, quieter weekends
    const count = Math.round(sessionsPerDay * (0.75 + 0.5 * ((days - d) / days)) * (weekend ? 0.8 : 1) * (0.8 + rnd() * 0.4));

    for (let i = 0; i < count; i++) {
      const returning = visitors.length > 20 && rnd() < 0.22;
      const vid = returning ? visitors[Math.floor(rnd() * visitors.length)] : uid();
      if (!returning) visitors.push(vid);
      const sid = uid();

      // traffic peaks in the European evening and the Australian morning
      const hour = pick(rnd, [[8, 4], [9, 6], [10, 7], [11, 7], [12, 6], [13, 6], [14, 6], [15, 6], [16, 7], [17, 7], [18, 8], [19, 9], [20, 10], [21, 10], [22, 7], [23, 4], [7, 3], [6, 2], [0, 2], [1, 1]] as [number, number][]);
      let t = dayStart + hour * 3_600_000 + Math.floor(rnd() * 3_600_000);
      if (t > now) continue;

      const [ref, , utm] = pick(rnd, SOURCES.map((s) => [s, s[1]] as [typeof s, number]));
      const [country, lang, tz] = pick(rnd, MARKETS.map((m) => [m, m[3]] as [typeof m, number]));
      const [device, browser, os] = pick(rnd, DEVICES.map((x) => [x, x[3]] as [typeof x, number]));
      const vw = device === 'mobile' ? 390 : device === 'tablet' ? 820 : 1440;

      const base = { vid, sid, demo: true as const };
      const entry = pick(rnd, [['/', 58], ['/projects', 10], ['/why-bali', 8], ['/opportunity', 7], ['/projects/:slug', 9], ['/insights', 5], ['/design-your-villa', 3]] as [string, number][]);
      out.push({
        ...base, id: uid(), t, type: 'session_start', path: concrete(entry, rnd),
        data: {
          referrer: ref && ref !== 'newsletter' ? ref : undefined,
          source: classifySource(utm ?? ref), utmSource: utm, utmMedium: utm ? (utm === 'newsletter' ? 'email' : 'social') : undefined,
          utmCampaign: utm ? (utm === 'newsletter' ? 'dec-launch' : 'reels-uluwatu') : undefined,
          device, browser, os, lang, tz, country, screen: vw === 390 ? '390×844' : vw === 820 ? '820×1180' : '1440×900',
        },
      });

      let page = entry;
      const pagesInSession = rnd() < 0.38 ? 1 : 1 + Math.floor(rnd() * rnd() * 7);
      for (let p = 0; p < pagesInSession; p++) {
        const spec = PAGE.get(page)!;
        const path = concrete(page, rnd);
        out.push({ ...base, id: uid(), t, type: 'page_view', path, data: { title: path } });
        if (page === '/projects/:slug') out.push({ ...base, id: uid(), t: t + 5, type: 'project_view', path, data: { value: path.split('/')[2] } });

        const engaged = pagesInSession === 1 && rnd() < 0.5 ? 2000 + rnd() * 8000 : 12_000 + rnd() * rnd() * 220_000;
        const depth = Math.min(100, 20 + rnd() * 100 * (engaged > 30_000 ? 1 : 0.6));
        const reached = Math.max(1, Math.round((spec.sections.length * depth) / 100));

        spec.sections.slice(0, reached).forEach(([section, label], si) => {
          const ms = Math.round((engaged / reached) * (0.4 + rnd() * 1.2) * (si === 0 ? 0.7 : 1));
          out.push({ ...base, id: uid(), t: t + 1000 + si * 900, type: 'section_view', path, data: { section, label, ms } });
        });

        const clicks = Math.floor(rnd() * (engaged > 30_000 ? 5 : 2));
        for (let c = 0; c < clicks; c++) {
          const [hx, hy, spread, label] = spec.hot[Math.floor(rnd() * spec.hot.length)];
          const mobileY = vw < 600 ? hy * 1.6 : hy;
          out.push({
            ...base, id: uid(), t: t + 2000 + c * 4000, type: 'click', path,
            data: { x: clamp(hx + gauss(rnd) * 0.04, 0.01, 0.99), y: Math.max(5, Math.round(mobileY + gauss(rnd) * spread)), vw, docH: vw < 600 ? spec.height * 1.6 : spec.height, label },
          });
        }

        // the actions that count
        if (page === '/projects/:slug' && rnd() < 0.07) out.push({ ...base, id: uid(), t: t + 9000, type: 'cta', path, data: { name: 'whatsapp', label: 'WhatsApp' } });
        if (page === '/contact' && rnd() < 0.32) out.push({ ...base, id: uid(), t: t + 60_000, type: 'cta', path, data: { name: 'contact_submit' } });
        if (page === '/contact' && rnd() < 0.12) out.push({ ...base, id: uid(), t: t + 20_000, type: 'cta', path, data: { name: 'whatsapp', label: 'WhatsApp' } });
        if (page === '/design-your-villa' && rnd() < 0.3) {
          out.push({ ...base, id: uid(), t: t + 90_000, type: 'configurator', path, data: { name: 'send_open' } });
          if (rnd() < 0.45) out.push({ ...base, id: uid(), t: t + 120_000, type: 'cta', path, data: { name: 'design_send' } });
        }

        t += Math.round(engaged * 1.25) + 1500;
        out.push({ ...base, id: uid(), t: t - 500, type: 'page_leave', path, data: { activeMs: Math.round(engaged), scrollPct: Math.round(depth) } });

        const options = NEXT[page] ?? [];
        if (!options.length) break;
        page = pick(rnd, options);
      }
    }
  }
  return out.filter((e) => e.t <= now);
}

/* --------------------------------------------------------------- helpers -- */

function concrete(path: string, rnd: () => number): string {
  return path === '/projects/:slug' ? `/projects/${PROJECT_SLUGS[Math.floor(rnd() * PROJECT_SLUGS.length)]}` : path;
}

function pick<T>(rnd: () => number, weighted: [T, number][]): T {
  const total = weighted.reduce((n, [, w]) => n + w, 0);
  let r = rnd() * total;
  for (const [v, w] of weighted) {
    if ((r -= w) <= 0) return v;
  }
  return weighted[weighted.length - 1][0];
}

function seeded(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function gauss(rnd: () => number): number {
  return (rnd() + rnd() + rnd() - 1.5) / 1.5;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
