import { ChangeDetectionStrategy, Component, DOCUMENT, ViewEncapsulation, DestroyRef, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { NzLayoutModule } from 'ng-zorro-antd/layout';
import { NzMenuModule } from 'ng-zorro-antd/menu';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzSegmentedModule } from 'ng-zorro-antd/segmented';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { NzBadgeModule } from 'ng-zorro-antd/badge';
import { NzDrawerModule } from 'ng-zorro-antd/drawer';
import { ApexLogoComponent } from '../shared/apex-logo';
import { CmsService } from '../core/cms/cms.service';
import { COLLECTIONS } from '../core/cms/collections';
import { AdminAuthService } from './admin-auth.service';
import { AdminI18n, AdminLang, AdminTranslatePipe } from './admin-i18n';
import { AdminActions } from './admin-actions';

@Component({
  selector: 'app-admin-shell',
  imports: [
    RouterOutlet, RouterLink, FormsModule, NgTemplateOutlet,
    NzLayoutModule, NzMenuModule, NzIconModule, NzButtonModule, NzSegmentedModule, NzTooltipModule,
    NzBadgeModule, NzDrawerModule, ApexLogoComponent, AdminTranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-shell.html',
  styleUrl: './admin-shell.css',
  // the panel's page classes (.adm-*) are shared by every admin screen
  encapsulation: ViewEncapsulation.None,
})
export class AdminShell {
  protected readonly cms = inject(CmsService);
  protected readonly i18n = inject(AdminI18n);
  protected readonly actions = inject(AdminActions);
  private readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);

  protected readonly collections = COLLECTIONS;
  protected readonly navOpen = signal(false);
  protected readonly langs: { label: string; value: AdminLang }[] = [
    { label: 'TR', value: 'tr' },
    { label: 'EN', value: 'en' },
  ];

  /** The public site, from wherever the app is served (GitHub Pages has a sub-path). */
  protected readonly siteHref = new URL('.', this.doc.baseURI).toString();

  constructor() {
    const root = this.doc.documentElement;
    root.classList.add('in-admin');
    inject(DestroyRef).onDestroy(() => root.classList.remove('in-admin'));
  }

  signOut(): void {
    this.auth.signOut();
    void this.router.navigateByUrl('/admin/login');
  }
}
