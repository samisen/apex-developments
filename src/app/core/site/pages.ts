import { BRAND } from '../brand';
import { SeoOverrides } from '../cms/cms.types';
import { INSIGHTS } from '../content';
import { PROJECTS } from '../data';
import { SITE_URL } from './hosts';

/** What a page tells search engines and shared links. Photos are site paths, uploads or web addresses. */
export interface PageInfo {
  path: string;
  /** The page's name in breadcrumbs. */
  name: string;
  title: string;
  description: string;
  photo: string;
  /** schema.org data beyond the breadcrumbs. */
  schema?: object[];
  article?: boolean;
}

/** A page the team can write its own search text for. */
export interface SeoPage {
  id: string;
  path: string;
  /** In English, for breadcrumbs. */
  name: string;
  /** What the panel calls it. */
  label: { en: string; tr: string };
  /** The English phrase behind a key. */
  auto: (say: (key: string) => string) => { title: string; description: string; photo?: string };
}

/** Shown for pages without a photo of their own. */
export const SHARE_PHOTO = 'media/villa-facade.jpg';

const branded = (name: string) => `${name} — ${BRAND.name}`;

const page = (id: string, path: string, name: string, tr: string, description: string, photo?: string, title = name): SeoPage => ({
  id, path, name, label: { en: name, tr },
  auto: () => ({ title: branded(title), description, photo }),
});

export const SEO_PAGES: SeoPage[] = [
  {
    id: 'home', path: '/', name: 'Home', label: { en: 'Home', tr: 'Ana sayfa' },
    auto: (say) => ({ title: say('title.home'), description: say('meta.description') }),
  },
  page('why-bali', '/why-bali', 'Why Bali', 'Neden Bali', 'Why people choose Bali for a villa of their own: the way of life, steady tourism demand and what the island offers owners who also want rental income.', 'media/villa-pool-aerial.jpg'),
  page('opportunity', '/opportunity', 'The Opportunity', 'Fırsat', 'How a villa in Bali can earn while you are away: nightly rates, occupancy, running costs and modelled net yields, with the assumptions behind every figure.', undefined, 'The investment opportunity in Bali'),
  page('locations', '/locations', 'Locations', 'Lokasyonlar', 'Compare the areas of Bali where we build, from Canggu and Seminyak to Uluwatu, Ubud and Sanur: character, guests, land and what each suits best.', 'img/rice-ubud.jpg', 'Where to build in Bali'),
  page('projects', '/projects', 'Portfolio', 'Projeler', 'Villas and developments by Apex in Bali: size, location, build cost and modelled yield for each project, with photos and construction progress.', undefined, 'Villa projects in Bali'),
  page('design-your-villa', '/design-your-villa', 'Design Your Villa', 'Villanı tasarla', 'Draw your own Bali villa: choose the area, bedrooms, pool, style and finish, and see the floor plan, an estimated cost and a rental yield straight away.'),
  page('how-we-build', '/how-we-build', 'How We Build', 'Nasıl inşa ediyoruz', 'From the first conversation to handover and rental management: how Apex designs, builds and looks after villas in Bali, step by step.'),
  page('insights', '/insights', 'Insights', 'Yazılar', 'Clear reading on owning, building and renting out a villa in Bali: yields, ownership structures, locations, design and running costs.', undefined, 'Insights on Bali property'),
  page('contact', '/contact', 'Contact', 'İletişim', 'Talk to Apex Developments about a villa in Bali. Tell us how you want to use it and a project lead replies within one working day.'),
];

const cut = (text: string, max = 155): string =>
  text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '').replace(/[,;:.–—-]+$/, '')}…` : text;

const plain = (text: string): string => text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const ORG = { '@id': `${SITE_URL}/#organisation` };

const organisation = () => ({
  '@type': 'RealEstateAgent',
  ...ORG,
  name: BRAND.name,
  url: `${SITE_URL}/`,
  email: BRAND.email,
  telephone: BRAND.whatsapp,
  areaServed: { '@type': 'Place', name: 'Bali, Indonesia' },
  address: { '@type': 'PostalAddress', streetAddress: BRAND.address[0], addressLocality: BRAND.address[1], addressCountry: 'ID' },
});

/** The page at a path, with the team's own words where they wrote some. Undefined for the panel and unknown addresses. */
export function pageAt(path: string, seo: SeoOverrides, say: (key: string) => string): PageInfo | undefined {
  const share = seo.photo || SHARE_PHOTO;
  const fixed = SEO_PAGES.find((p) => p.path === path);
  if (fixed) {
    const auto = fixed.auto(say);
    const own = seo.pages?.[fixed.id] ?? {};
    return {
      path, name: fixed.name,
      title: own.title || auto.title,
      description: own.description || auto.description,
      photo: own.photo || auto.photo || share,
      schema: path === '/' ? [organisation(), { '@type': 'WebSite', name: BRAND.name, url: `${SITE_URL}/`, publisher: ORG }] : undefined,
    };
  }
  const project = PROJECTS.find((p) => path === `/projects/${p.slug}`);
  if (project) {
    const name = plain(say(project.name));
    return { path, name, title: branded(name), description: cut(plain(say(project.summary))), photo: project.hero || share };
  }
  const article = INSIGHTS.find((a) => path === `/insights/${a.slug}`);
  if (article) {
    const name = plain(say(article.title));
    const description = cut(plain(say(article.excerpt)));
    return {
      path, name, description, title: branded(name), photo: article.image || share, article: true,
      schema: [{ '@type': 'Article', headline: name, description, mainEntityOfPage: SITE_URL + path, author: ORG, publisher: ORG }, organisation()],
    };
  }
  return undefined;
}
