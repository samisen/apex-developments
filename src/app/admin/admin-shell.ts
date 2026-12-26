import { ChangeDetectionStrategy, Component, DOCUMENT, DestroyRef, ViewEncapsulation, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzSegmentedModule } from 'ng-zorro-antd/segmented';
import { ApiError } from '../core/backend/api';
import { CmsService } from '../core/cms/cms.service';
import { InboxService } from '../core/enquiries/inbox.service';
import { visitorUrl } from '../core/site/hosts';
import { ApexLogoComponent } from '../shared/apex-logo';
import { AdminAuthService } from './admin-auth.service';
import { AdminI18n, AdminLang, AdminTranslatePipe } from './admin-i18n';

/** The admin panel's frame: the menu beside every page of it. */
@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, NzIconModule, NzSegmentedModule, ApexLogoComponent, AdminTranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-shell.html',
  styleUrl: './admin-shell.css',
  // the panel's page classes (.adm-*) are shared by every admin screen
  encapsulation: ViewEncapsulation.None,
})
export class AdminShell {
  protected readonly cms = inject(CmsService);
  protected readonly i18n = inject(AdminI18n);
  protected readonly inbox = inject(InboxService);
  private readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);
  private readonly message = inject(NzMessageService);

  protected readonly menu = [
    { path: '/admin/statistics', icon: 'bar-chart', label: 'nav.analytics' },
    { path: '/admin/content', icon: 'file-text', label: 'nav.content' },
    { path: '/admin/media', icon: 'picture', label: 'nav.media' },
    { path: '/admin/seo', icon: 'global', label: 'nav.seo' },
    { path: '/admin/enquiries', icon: 'inbox', label: 'nav.enquiries', count: true },
    { path: '/admin/settings', icon: 'setting', label: 'nav.settings' },
  ];
  protected readonly langs: { label: string; value: AdminLang }[] = [
    { label: 'TR', value: 'tr' },
    { label: 'EN', value: 'en' },
  ];
  protected readonly siteUrl: string;
  protected readonly editUrl = './?edit';

  constructor() {
    const doc = inject(DOCUMENT);
    const win = doc.defaultView!;
    this.siteUrl = visitorUrl(win.location.hostname);
    doc.documentElement.classList.add('in-admin');
    // a save that fails anywhere in the panel is always said out loud
    const failed = (e: PromiseRejectionEvent): void => this.failed(e.reason);
    win.addEventListener('unhandledrejection', failed);
    void this.inbox.refresh();
    if (this.cms.mode === 'cloud') void this.cms.refreshUploads();
    const timer = win.setInterval(() => this.inbox.refreshIfDue(), 5000);
    inject(DestroyRef).onDestroy(() => {
      doc.documentElement.classList.remove('in-admin');
      win.removeEventListener('unhandledrejection', failed);
      win.clearInterval(timer);
    });
  }

  private failed(reason: unknown): void {
    if (reason instanceof ApiError && reason.status === 401) {
      this.auth.expired();
      void this.router.navigateByUrl('/admin/login');
    }
    this.message.error(this.i18n.problem(reason), { nzDuration: 8000 });
  }

  async signOut(): Promise<void> {
    await this.auth.signOut();
    void this.router.navigateByUrl('/admin/login');
  }
}
