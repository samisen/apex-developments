import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzMessageService } from 'ng-zorro-antd/message';
import { CmsService } from '../core/cms/cms.service';
import { BrandOverrides } from '../core/cms/cms.types';
import { AdminI18n, AdminTranslatePipe } from './admin-i18n';

type Field = { key: keyof BrandOverrides; label: string; help?: string; type?: string };

/** Company name and contact details: the header, footer, contact page and WhatsApp button read these. */
@Component({
  selector: 'app-admin-brand',
  imports: [FormsModule, NzInputModule, NzButtonModule, NzIconModule, AdminTranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="adm-page narrow">
      <header class="adm-head">
        <div class="grow">
          <h1>{{ 'brand.title' | at }}</h1>
          <p class="lead">{{ 'brand.lead' | at }}</p>
        </div>
      </header>

      <div class="adm-card">
        @for (f of fields; track f.key) {
          <div class="field">
            <label [for]="f.key">{{ f.label | at }}</label>
            <input nz-input [id]="f.key" [type]="f.type ?? 'text'" [(ngModel)]="draft[f.key]" />
            @if (f.help) {
              <p class="help">{{ f.help | at }}</p>
            }
            @if (draft[f.key] !== original[f.key]) {
              <p class="help">
                {{ 'texts.original' | at }}: {{ original[f.key] }}
                <a (click)="draft[f.key] = $any(original[f.key])">{{ 'common.revert' | at }}</a>
              </p>
            }
          </div>
        }
        <div class="field">
          <label for="address">{{ 'brand.address' | at }}</label>
          <textarea nz-input id="address" [nzAutosize]="{ minRows: 3 }" [(ngModel)]="address"></textarea>
        </div>
      </div>

      <div class="adm-sticky-actions">
        <button nz-button (click)="reset()">{{ 'common.cancel' | at }}</button>
        <button nz-button nzType="primary" nzSize="large" [nzLoading]="saving()" (click)="save()">
          <nz-icon nzType="save" />{{ 'common.save' | at }}
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      .narrow { max-width: 720px; }
      .field { margin-bottom: 16px; }
      .field label { display: block; font-weight: 600; font-size: 13px; margin-bottom: 6px; }
      .help { font-size: 12px; color: var(--ink-3); margin: 6px 0 0; }
      .help a { margin-left: 6px; }
    `,
  ],
})
export class BrandSettingsPage {
  private readonly cms = inject(CmsService);
  private readonly message = inject(NzMessageService);
  private readonly i18n = inject(AdminI18n);

  protected readonly fields: Field[] = [
    { key: 'name', label: 'brand.name' },
    { key: 'wordmarkLead', label: 'brand.wordmarkLead' },
    { key: 'wordmarkTail', label: 'brand.wordmarkTail' },
    { key: 'email', label: 'brand.email', type: 'email' },
    { key: 'phone', label: 'brand.phone', type: 'tel' },
    { key: 'whatsapp', label: 'brand.whatsapp', type: 'tel', help: 'brand.whatsappHelp' },
  ];

  protected readonly original = this.cms.defaultBrand() as unknown as Record<string, string>;
  protected draft: Record<string, string> = {};
  protected address = '';
  protected readonly saving = signal(false);

  constructor() {
    this.reset();
  }

  reset(): void {
    const b = this.cms.brand();
    this.draft = { ...(b as unknown as Record<string, string>) };
    this.address = b.address.join('\n');
  }

  async save(): Promise<void> {
    this.saving.set(true);
    try {
      await this.cms.setBrand({
        ...(this.draft as BrandOverrides),
        address: this.address.split('\n').map((l) => l.trim()).filter(Boolean),
      });
      this.message.success(this.i18n.t('common.saved'));
    } finally {
      this.saving.set(false);
    }
  }
}
