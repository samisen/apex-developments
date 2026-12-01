import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzSegmentedModule } from 'ng-zorro-antd/segmented';
import { ApexLogoComponent } from '../shared/apex-logo';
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
        <nz-input-group [nzPrefix]="lock">
          <input
            nz-input
            type="password"
            name="password"
            autocomplete="current-password"
            [placeholder]="'login.password' | at"
            [(ngModel)]="password"
            [nzStatus]="wrong() ? 'error' : ''"
            autofocus
          />
        </nz-input-group>
        <ng-template #lock><nz-icon nzType="lock" /></ng-template>
        @if (wrong()) {
          <p class="error">{{ 'login.wrong' | at }}</p>
        }
        <button nz-button nzType="primary" nzBlock [nzLoading]="auth.checking()" type="submit">
          {{ 'login.submit' | at }}
        </button>
        <p class="note">{{ 'login.note' | at }}</p>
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
        min-height: 100vh;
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
  protected readonly wrong = signal(false);
  protected readonly langs: { label: string; value: AdminLang }[] = [
    { label: 'Türkçe', value: 'tr' },
    { label: 'English', value: 'en' },
  ];

  constructor() {
    if (this.auth.signedIn()) void this.router.navigateByUrl('/admin');
  }

  async submit(): Promise<void> {
    this.wrong.set(false);
    const ok = await this.auth.signIn(this.password);
    if (ok) void this.router.navigateByUrl('/admin');
    else this.wrong.set(true);
  }
}
