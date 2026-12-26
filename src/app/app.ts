import { ChangeDetectionStrategy, Component, DOCUMENT, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs/operators';
import { HeaderComponent } from './layout/header';
import { FooterComponent } from './layout/footer';
import { WhatsappFabComponent } from './shared/whatsapp-fab';
import { GateComponent } from './shared/gate';
import { GateService } from './core/gate.service';
import { TranslatePipe } from './core/i18n';
import { TrackerService } from './core/analytics/tracker.service';
import { AdminAuthService } from './admin/admin-auth.service';
import { CmsEditBarComponent } from './shared/cms-edit-bar';
import { isAdminPath } from './core/site/hosts';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet, HeaderComponent, FooterComponent, WhatsappFabComponent, GateComponent,
    TranslatePipe, CmsEditBarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);

  /** The site stays behind its door until the visitor has the code. */
  protected readonly gate = inject(GateService);
  protected readonly adminAuth = inject(AdminAuthService);

  /** The admin panel brings its own chrome and its own sign-in. */
  protected readonly inAdmin = signal(isAdminPath(this.doc.location?.pathname ?? ''));

  /** Someone signed in to the panel is past the site's door as well. */
  protected readonly open = computed(() => this.gate.unlocked() || this.adminAuth.signedIn());

  /** The panel's heatmap shows the site in a frame; no edit button there. */
  protected readonly framed: boolean;

  constructor() {
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    const win = this.doc.defaultView;
    this.framed = browser && win !== win?.top;
    if (!browser) return;
    // the page is drawn in the visitor's own language and theme from here on
    this.doc.documentElement.classList.remove('wait');
    inject(TrackerService).start();

    /**
     * The router's own restoration runs on NavigationEnd, which is before a
     * lazy route's chunk has rendered. Until it does, the document is still
     * the height of the page you left, so a short new page could open part
     * way down it. Scrolling again once the new page has laid itself out is
     * what actually sticks.
     *
     * Only for navigations the visitor started, though. Back and forward are
     * the router's to restore, and forcing them to the top was dropping
     * people at the start of a page they had already read.
     */
    let trigger: 'imperative' | 'popstate' | 'hashchange' = 'imperative';

    this.router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationStart) {
        trigger = e.navigationTrigger ?? 'imperative';
        return;
      }
      if (!(e instanceof NavigationEnd)) return;
      this.inAdmin.set(isAdminPath(e.urlAfterRedirects));

      if (trigger === 'popstate') return;
      // the first page was on screen before this ran, and may have been scrolled already
      if (e.id === 1) return;
      // a fragment link is asking for a specific place on the page
      if (this.router.parseUrl(this.router.url).fragment) return;

      const win = this.doc.defaultView;
      if (!win) return;
      const top = () => win.scrollTo(0, 0);
      top();
      win.requestAnimationFrame(top);
      win.setTimeout(top, 80);
    });
  }
}
