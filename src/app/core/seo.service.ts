import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { BRAND } from './brand';
import { CmsService } from './cms/cms.service';
import { unmark } from './cms/marks';
import { I18nService } from './i18n/i18n.service';
import { SITE_URL } from './site/hosts';
import { LAUNCHED } from './site/launch';
import { PageInfo, pageAt } from './site/pages';

/**
 * The parts of a page people do not see on it: the title and description in
 * search results, the card a shared link shows, the page's one true address,
 * and structured data (schema.org) that tells search engines what it is about.
 *
 * Every address is one page in three languages, and search engines get the
 * English one. A visitor reading in French or Turkish sees the title in theirs.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly doc = inject(DOCUMENT);
  private readonly meta = inject(Meta);
  private readonly titles = inject(Title);
  private readonly cms = inject(CmsService);
  private readonly i18n = inject(I18nService);

  /** `titleKey` is the route's title: a translation key, or the panel's own words. */
  apply(path: string, titleKey: string | undefined): void {
    const seo = this.cms.doc().seo;
    const p = pageAt(path, seo, (key) => this.i18n.english(key));
    this.titles.setTitle(this.title(p, titleKey));
    this.tag('name', 'robots', p && LAUNCHED ? 'index, follow, max-image-preview:large' : 'noindex, nofollow');
    this.tag('name', 'description', p && (this.i18n.locale() === 'en' ? p.description : unmark(this.i18n.t('meta.description'))));
    this.tag('property', 'og:title', p?.title);
    this.tag('property', 'og:description', p?.description);
    this.tag('property', 'og:type', p && (p.article ? 'article' : 'website'));
    this.tag('property', 'og:url', p && SITE_URL + p.path);
    this.tag('property', 'og:image', p && this.absolute(p.photo));
    this.tag('name', 'twitter:card', p && 'summary_large_image');
    this.tag('name', 'google-site-verification', seo.googleCode);
    this.canonical(p && SITE_URL + p.path);
    this.jsonLd(p ? this.schema(p) : null);
  }

  /** A photo reference as an address other sites can load. */
  absolute(photo: string): string {
    return new URL(this.cms.resolve(photo) || photo, `${SITE_URL}/`).toString();
  }

  private title(p: PageInfo | undefined, key: string | undefined): string {
    if (p && this.i18n.locale() === 'en') return p.title;
    if (key === 'title.home') return unmark(this.i18n.t(key));
    // projects and articles have no route title; their own name is one
    const name = key ? this.i18n.t(key) : p?.name;
    return name ? `${unmark(name)} — ${BRAND.name}` : BRAND.name;
  }

  private tag(kind: 'name' | 'property', key: string, content: string | undefined): void {
    if (content) this.meta.updateTag({ [kind]: key, content });
    else this.meta.removeTag(`${kind}='${key}'`);
  }

  private canonical(href: string | undefined): void {
    let link = this.doc.head.querySelector<HTMLLinkElement>('link[rel=canonical]');
    if (!href) return link?.remove();
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', href);
  }

  private schema(p: PageInfo): object {
    const trail = [{ name: 'Home', path: '/' }];
    if (p.path.startsWith('/projects/')) trail.push({ name: 'Portfolio', path: '/projects' });
    if (p.path.startsWith('/insights/')) trail.push({ name: 'Insights', path: '/insights' });
    if (p.path !== '/') trail.push({ name: p.name, path: p.path });
    const breadcrumbs = {
      '@type': 'BreadcrumbList',
      itemListElement: trail.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, item: SITE_URL + t.path })),
    };
    return { '@context': 'https://schema.org', '@graph': [...(p.schema ?? []), ...(trail.length > 1 ? [breadcrumbs] : [])] };
  }

  private jsonLd(data: object | null): void {
    this.doc.getElementById('page-jsonld')?.remove();
    if (!data) return;
    const script = this.doc.createElement('script');
    script.id = 'page-jsonld';
    script.setAttribute('type', 'application/ld+json');
    // "<" escaped, so no edited text can close the script tag in the prerendered page
    script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
    this.doc.head.appendChild(script);
  }
}
