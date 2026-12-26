import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzSegmentedModule } from 'ng-zorro-antd/segmented';
import { ApexLogoComponent } from '../shared/apex-logo';
import { backendEnabled } from '../core/backend/api';
import { isAdminPath } from '../core/site/hosts';
import { AdminAuthService } from './admin-auth.service';
import { AdminI18n, AdminLang, AdminTranslatePipe } from './admin-i18n';

@Component({
  selector: 'app-admin-login',
  imports: [FormsModule, NzButtonModule, NzInputModule, NzIconModule, NzSegmentedModule, ApexLogoComponent, AdminTranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <form class="card" (ngSubmit)="submit()">
        <app-apex-logo class="logo" mark="full" label="Apex Developments" />
        <h1>{{ 'login.title' | at }}</h1>
        <nz-input-wrapper>
          <nz-icon nzInputPrefix nzType="lock" />
          <input
            nz-input
            type="password"
            name="password"
            autocomplete="current-password"
            [placeholder]="'login.password' | at"
            [(ngModel)]="password"
            [nzStatus]="problem() ? 'error' : ''"
            [attr.aria-label]="'login.password' | at"
            autofocus
          />
        </nz-input-wrapper>
        @if (problem()) {
          <p class="error" role="alert">{{ problem() | at }}</p>
        }
        <button nz-button nzType="primary" nzBlock [nzLoading]="auth.checking()" type="submit">
          {{ 'login.submit' | at }}
        </button>
        @if (local) { <p class="note">{{ 'login.note' | at }}</p> }
        <nz-segmented
          class="lang"
          [nzOptions]="langs"
          [ngModel]="i18n.lang()"
          (ngModelChange)="i18n.set($any($event))"
          name="lang"
          nzSize="small"
        />
      </form>
    </div>
  `,
  styles: [
    `
      .wrap {
        min-height: 100svh;
        display: grid;
        place-items: center;
        padding: 16px;
        background: var(--bg-sand);
      }
      .card {
        width: min(380px, 100%);
        background: var(--surface);
        border: 1px solid var(--line);
        border-radius: 14px;
        padding: 32px 28px;
        display: grid;
        gap: 14px;
      }
      .logo { width: 150px; color: var(--ink); }
      h1 { font-size: 20px; margin: 8px 0 4px; }
      .error { color: var(--danger); margin: -6px 0 0; font-size: 13px; }
      .note { color: var(--ink-3); font-size: 12px; margin: 0; line-height: 1.5; }
      .lang { justify-self: start; }
    `,
  ],
})
export class AdminLoginPage {
  protected readonly auth = inject(AdminAuthService);
  protected readonly i18n = inject(AdminI18n);
  private readonly router = inject(Router);

  protected password = '';
  protected readonly problem = signal('');
  protected readonly local = !backendEnabled();
  protected readonly langs: { label: string; value: AdminLang }[] = [
    { label: 'Türkçe', value: 'tr' },
    { label: 'English', value: 'en' },
  ];

  constructor() {
    void this.auth.ready.then(() => {
      if (this.auth.signedIn()) this.enter();
    });
  }

  async submit(): Promise<void> {
    if (!this.password) return;
    this.problem.set('');
    const result = await this.auth.signIn(this.password);
    if (result === 'ok') this.enter();
    else this.problem.set(`login.${result}`);
  }

  /** To the page that was asked for before signing in. */
  private enter(): void {
    const to = new URLSearchParams(this.router.url.split('?')[1]).get('to');
    void this.router.navigateByUrl(to && isAdminPath(to) ? to : '/admin');
  }
}
