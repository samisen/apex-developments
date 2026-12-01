import { ChangeDetectionStrategy, Component, computed, inject, input, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzTabsModule } from 'ng-zorro-antd/tabs';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzMessageService } from 'ng-zorro-antd/message';
import { CmsService, isVideo } from '../core/cms/cms.service';
import { UPLOAD_PREFIX } from '../core/cms/cms.types';
import { AdminI18n, AdminTranslatePipe } from './admin-i18n';

const MAX_BYTES = 15 * 1024 * 1024;

/**
 * Choose an image: one the site already has, one uploaded earlier, a new
 * upload, or any URL. Emits the ref to store (a path, `upload:<id>` or a URL).
 */
@Component({
  selector: 'app-media-picker',
  imports: [FormsModule, NzModalModule, NzTabsModule, NzButtonModule, NzInputModule, NzIconModule, NzSpinModule, AdminTranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nz-modal
      [nzVisible]="open()"
      [nzTitle]="title() || ('media.pick' | at)"
      [nzFooter]="null"
      [nzWidth]="880"
      (nzOnCancel)="open.set(false)"
    >
      <ng-container *nzModalContent>
        <div class="upload-row">
          <label class="drop" [class.busy]="busy()">
            <input type="file" accept="image/*" (change)="upload($event)" hidden />
            @if (busy()) {
              <nz-spin nzSimple />
            } @else {
              <nz-icon nzType="upload" /> {{ 'media.uploadNew' | at }}
            }
          </label>
          <nz-input-group nzSearch [nzAddOnAfter]="useBtn" class="url">
            <input nz-input [(ngModel)]="url" [placeholder]="'media.url' | at" />
          </nz-input-group>
          <ng-template #useBtn>
            <button nz-button nzType="primary" [disabled]="!url.trim()" (click)="choose(url.trim())">{{ 'media.useUrl' | at }}</button>
          </ng-template>
        </div>

        @if (uploads().length) {
          <h4>{{ 'media.uploads' | at }}</h4>
          <div class="grid">
            @for (u of uploads(); track u.ref) {
              <button type="button" class="tile" [class.on]="u.ref === current()" (click)="choose(u.ref)">
                <img [src]="u.src" [alt]="u.name" loading="lazy" />
                <span>{{ u.name }}</span>
              </button>
            }
          </div>
        }

        <h4>{{ 'media.siteImages' | at }}</h4>
        <div class="grid">
          @for (p of library(); track p.path) {
            <button type="button" class="tile" [class.on]="p.path === current()" (click)="choose(p.path)">
              <img [src]="p.src" [alt]="p.path" loading="lazy" />
              <span>{{ p.path }}</span>
            </button>
          }
        </div>
      </ng-container>
    </nz-modal>
  `,
  styles: [
    `
      .upload-row { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 8px; }
      .drop {
        display: inline-flex; align-items: center; gap: 8px; cursor: pointer;
        border: 1px dashed var(--line-strong); border-radius: 8px; padding: 6px 14px; min-height: 32px;
      }
      .drop:hover { border-color: var(--brand); color: var(--brand); }
      .url { flex: 1 1 280px; }
      h4 { margin: 18px 0 8px; font-size: 13px; color: var(--ink-3); font-weight: 600; }
      .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
      .tile {
        all: unset; cursor: pointer; display: grid; gap: 4px;
        border: 2px solid transparent; border-radius: 8px; padding: 3px;
      }
      .tile:hover { border-color: var(--line-strong); }
      .tile.on { border-color: var(--brand); }
      .tile img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 6px; background: var(--surface-3); }
      .tile span { font-size: 11px; color: var(--ink-3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    `,
  ],
})
export class MediaPickerComponent {
  private readonly cms = inject(CmsService);
  private readonly message = inject(NzMessageService);
  private readonly i18n = inject(AdminI18n);

  readonly open = model(false);
  readonly current = input<string | null>(null);
  readonly title = input<string>('');
  readonly picked = output<string>();

  protected url = '';
  protected readonly busy = signal(false);

  protected readonly library = computed(() => {
    this.cms.revision();
    return [...this.cms.usage().keys()]
      .filter((p) => !isVideo(p))
      .sort()
      .map((path) => ({ path, src: this.cms.resolve(path) }));
  });

  protected readonly uploads = computed(() => {
    this.cms.revision();
    return this.cms
      .uploads()
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => ({ ref: UPLOAD_PREFIX + u.id, name: u.name, src: this.cms.resolve(UPLOAD_PREFIX + u.id) }));
  });

  choose(ref: string): void {
    this.picked.emit(ref);
    this.url = '';
    this.open.set(false);
  }

  async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return void this.message.error(this.i18n.t('media.notImage'));
    if (file.size > MAX_BYTES) return void this.message.error(this.i18n.t('media.tooBig'));
    this.busy.set(true);
    try {
      this.choose(await this.cms.addUpload(file));
    } finally {
      this.busy.set(false);
    }
  }
}
