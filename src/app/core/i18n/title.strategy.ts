import { Injectable, effect, inject } from '@angular/core';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { SeoService } from '../seo.service';
import { I18nService } from './i18n.service';

/**
 * A route's `title` is a translation key here, not a finished string, so the
 * document title follows the switcher like everything else. The last page is
 * kept so a language change can re-apply it without a navigation.
 */
@Injectable()
export class LocalisedTitleStrategy extends TitleStrategy {
  private readonly seo = inject(SeoService);
  private readonly i18n = inject(I18nService);
  private page: { path: string; key: string | undefined } | null = null;

  constructor() {
    super();
    effect(() => {
      this.i18n.version();
      this.apply();
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.page = { path: snapshot.url.split(/[?#]/)[0] || '/', key: this.buildTitle(snapshot) };
    this.apply();
  }

  private apply(): void {
    if (this.page) this.seo.apply(this.page.path, this.page.key);
  }
}
