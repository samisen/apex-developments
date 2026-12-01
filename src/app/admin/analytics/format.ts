import { AdminLang } from '../admin-i18n';

/** "2m 14s" / "2 dk 14 sn" — times on the dashboard are short, so seconds matter. */
export function duration(ms: number, lang: AdminLang): string {
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const [hu, mu, su] = lang === 'tr' ? ['sa', 'dk', 'sn'] : ['h', 'm', 's'];
  if (h) return `${h}${hu} ${m % 60}${mu}`;
  if (m) return `${m}${mu} ${s % 60}${su}`;
  return `${s}${su}`;
}

export function pct(v: number, digits = 0): string {
  return `${(v * 100).toFixed(digits)}%`;
}

/** Change against the previous period, as a signed percentage, or null when there was nothing to compare. */
export function delta(now: number, before: number): number | null {
  if (!before) return null;
  return (now - before) / before;
}

export function dayLabel(t: number, lang: AdminLang): string {
  return new Date(t).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short' });
}

export function dateTime(t: number, lang: AdminLang): string {
  return new Date(t).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

const PAGE_NAMES: Record<string, string> = {
  '/': 'Home',
  '/why-bali': 'Why Bali',
  '/opportunity': 'The Opportunity',
  '/locations': 'Locations',
  '/projects': 'Projects',
  '/design-your-villa': 'Design Your Villa',
  '/how-we-build': 'How We Build',
  '/insights': 'Insights',
  '/contact': 'Contact',
};

/** The path, with the page's name beside it where there is one. */
export function pageName(path: string): string {
  const name = PAGE_NAMES[path];
  return name ? `${name}  ·  ${path}` : path;
}
