import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzMessageService } from 'ng-zorro-antd/message';
import { CmsService } from '../core/cms/cms.service';
import { AnalyticsStore } from '../core/analytics/analytics-store';
import { AdminI18n, AdminTranslatePipe } from './admin-i18n';
import { AdminActions } from './admin-actions';

/** Where the data lives today, how to move it, and how to start over. */
@Component({
  selector: 'app-admin-settings',
  imports: [DecimalPipe, NzButtonModule, NzIconModule, NzPopconfirmModule, AdminTranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="adm-page narrow">
      <header class="adm-head">
        <div class="grow"><h1>{{ 'settings.title' | at }}</h1></div>
      </header>

      <div class="adm-card">
        <h2>{{ 'settings.where' | at }}</h2>
        <p>{{ 'settings.localBody' | at }}</p>
        <h2 class="mt">{{ 'settings.supabase' | at }}</h2>
        <p>{{ 'settings.supabaseBody' | at }}</p>
      </div>

      <div class="adm-card row">
        <div>
          <h2>{{ 'shell.export' | at }}</h2>
          <p class="adm-muted">{{ 'settings.exportBody' | at }}</p>
        </div>
        <button nz-button nzType="primary" (click)="actions.exportChanges()"><nz-icon nzType="cloud-download" />{{ 'shell.export' | at }}</button>
      </div>

      <div class="adm-card row">
        <div>
          <h2>{{ 'shell.import' | at }}</h2>
          <p class="adm-muted">{{ 'settings.importBody' | at }}</p>
        </div>
        <button nz-button (click)="actions.importChanges()"><nz-icon nzType="cloud-upload" />{{ 'shell.import' | at }}</button>
      </div>

      <div class="adm-card row">
        <div>
          <h2>{{ 'settings.resetContent' | at }}</h2>
          <p class="adm-muted">{{ 'settings.resetContentBody' | at }}</p>
        </div>
        <button nz-button nzDanger nz-popconfirm [nzPopconfirmTitle]="'common.sure' | at" [nzOkText]="'common.yes' | at" [nzCancelText]="'common.no' | at" (nzOnConfirm)="resetContent()">
          <nz-icon nzType="delete" />{{ 'settings.resetContent' | at }}
        </button>
      </div>

      <div class="adm-card row">
        <div>
          <h2>{{ 'settings.analyticsData' | at }}</h2>
          <p class="adm-muted">{{ events() | number }} {{ 'settings.eventCount' | at }}</p>
        </div>
        <button nz-button nzDanger nz-popconfirm [nzPopconfirmTitle]="'common.sure' | at" [nzOkText]="'common.yes' | at" [nzCancelText]="'common.no' | at" (nzOnConfirm)="clearAnalytics()">
          <nz-icon nzType="delete" />{{ 'settings.clearAnalytics' | at }}
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      .narrow { max-width: 820px; }
      p { margin: 0; font-size: 14px; line-height: 1.6; }
      .mt { margin-top: 16px !important; }
      .row { display: flex; flex-wrap: wrap; gap: 12px 20px; align-items: center; justify-content: space-between; }
      .row > div { flex: 1 1 320px; }
      .row h2 { margin-bottom: 4px !important; }
    `,
  ],
})
export class SettingsPage {
  private readonly cms = inject(CmsService);
  private readonly analytics = inject(AnalyticsStore);
  private readonly message = inject(NzMessageService);
  private readonly i18n = inject(AdminI18n);
  protected readonly actions = inject(AdminActions);

  protected readonly events = signal(0);

  constructor() {
    void this.analytics.count().then((n) => this.events.set(n));
  }

  async resetContent(): Promise<void> {
    await this.cms.resetAll();
    this.message.success(this.i18n.t('settings.resetDone'));
  }

  async clearAnalytics(): Promise<void> {
    await this.analytics.clear();
    this.events.set(await this.analytics.count());
  }
}
