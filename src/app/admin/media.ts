import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzTabsModule } from 'ng-zorro-antd/tabs';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { NzMessageService } from 'ng-zorro-antd/message';
import { CmsService, isVideo } from '../core/cms/cms.service';
import { UPLOAD_PREFIX } from '../core/cms/cms.types';
import { COLLECTION_MAP } from '../core/cms/collections';
import { AdminI18n, AdminTranslatePipe } from './admin-i18n';
import { MediaPickerComponent } from './media-picker';

/**
 * Every image and video the site shows, and what replaced it.
 *
 * Replacing here is global: the new file appears everywhere the old path was
 * used. To change one place only, edit that item (a project's cover, say).
 */
@Component({
  selector: 'app-admin-media',
  imports: [
    FormsModule, NzButtonModule, NzIconModule, NzTagModule, NzInputModule, NzPopconfirmModule, NzTabsModule,
    NzTooltipModule, AdminTranslatePipe, MediaPickerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div class="grow">
          <h1>{{ 'media.title' | at }}</h1>
          <p class="lead">{{ 'media.lead' | at }}</p>
        </div>
        <div class="tools">
          <input nz-input class="q" [placeholder]="'common.search' | at" [ngModel]="q()" (ngModelChange)="q.set($event)" />
          <label nz-button nzType="primary" class="upload">
            <input type="file" accept="image/*" hidden (change)="upload($event)" />
            <nz-icon nzType="upload" />{{ 'media.upload' | at }}
          </label>
        </div>
      </header>

      <nz-tabs>
        <nz-tab [nzTitle]="('media.siteImages' | at) + ' (' + items().length + ')'">
          <div class="grid">
            @for (m of shown(); track m.path) {
              <figure class="tile" [class.replaced]="m.replaced">
                <div class="thumb">
                  @if (m.video) {
                    <video [src]="m.src" muted preload="metadata"></video>
                    <span class="badge"><nz-icon nzType="video-camera" /></span>
                  } @else {
                    <img [src]="m.src" [alt]="m.path" loading="lazy" />
                  }
                  @if (m.replaced) {
                    <nz-tag nzColor="green" class="state">{{ 'media.replaced' | at }}</nz-tag>
                  }
                </div>
                <figcaption>
                  <div class="adm-key" [title]="m.path">{{ m.path }}</div>
                  <div class="used">
                    @for (u of m.usedIn; track u) {
                      <span class="chip">{{ u }}</span>
                    }
                  </div>
                  <div class="actions">
                    @if (m.video) {
                      <input nz-input nzSize="small" [placeholder]="'https://…/video.mp4'" #vurl />
                      <button nz-button nzSize="small" (click)="replace(m.path, vurl.value.trim())" [disabled]="!vurl.value.trim()">
                        {{ 'media.replace' | at }}
                      </button>
                    } @else {
                      <button nz-button nzSize="small" nzType="primary" (click)="openPicker(m.path)">
                        <nz-icon nzType="swap" />{{ 'media.replace' | at }}
                      </button>
                    }
                    @if (m.replaced) {
                      <button nz-button nzSize="small" (click)="replace(m.path, null)" nz-tooltip [nzTooltipTitle]="'common.revert' | at">
                        <nz-icon nzType="rollback" />
                      </button>
                    }
                  </div>
                </figcaption>
              </figure>
            }
          </div>
        </nz-tab>
        <nz-tab [nzTitle]="('media.uploads' | at) + ' (' + uploads().length + ')'">
          @if (!uploads().length) {
            <p class="adm-muted">{{ 'common.empty' | at }}</p>
          }
          <div class="grid">
            @for (u of uploads(); track u.id) {
              <figure class="tile">
                <div class="thumb"><img [src]="u.src" [alt]="u.name" loading="lazy" /></div>
                <figcaption>
                  <div class="name" [title]="u.name">{{ u.name }}</div>
                  <div class="adm-muted small">{{ u.width }}×{{ u.height }} · {{ (u.size / 1024).toFixed(0) }} KB</div>
                  <div class="actions">
                    @if (!u.used) {
                      <span class="adm-muted small">{{ 'media.unused' | at }}</span>
                    }
                    <button
                      nz-button
                      nzSize="small"
                      nzDanger
                      nz-popconfirm
                      [nzPopconfirmTitle]="'common.sure' | at" [nzOkText]="'common.yes' | at" [nzCancelText]="'common.no' | at"
                      (nzOnConfirm)="deleteUpload(u.id)"
                    >
                      <nz-icon nzType="delete" />
                    </button>
                  </div>
                </figcaption>
              </figure>
            }
          </div>
        </nz-tab>
      </nz-tabs>
    </div>

    <app-media-picker [(open)]="pickerOpen" [current]="target()" (picked)="picked($event)" [title]="target() ?? ''" />
  `,
  styles: [
    `
      .q { width: 220px; }
      .upload { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
      .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
      .tile { margin: 0; background: var(--surface); border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
      .tile.replaced { border-color: var(--brand); }
      .thumb { position: relative; aspect-ratio: 4 / 3; background: var(--surface-3); }
      .thumb img, .thumb video { width: 100%; height: 100%; object-fit: cover; display: block; }
      .badge { position: absolute; left: 8px; bottom: 8px; background: rgba(0,0,0,.6); color: #fff; border-radius: 6px; padding: 2px 6px; }
      .state { position: absolute; top: 8px; left: 8px; }
      figcaption { padding: 10px 12px 12px; display: grid; gap: 8px; }
      .used { display: flex; flex-wrap: wrap; gap: 4px; }
      .chip { font-size: 11px; background: var(--surface-3); color: var(--ink-2); border-radius: 4px; padding: 1px 6px; }
      .actions { display: flex; gap: 6px; align-items: center; }
      .name { font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .small { font-size: 12px; }
    `,
  ],
})
export class MediaPage {
  private readonly cms = inject(CmsService);
  private readonly message = inject(NzMessageService);
  private readonly i18n = inject(AdminI18n);

  protected readonly q = signal('');
  protected readonly pickerOpen = signal(false);
  protected readonly target = signal<string | null>(null);

  protected readonly items = computed(() => {
    this.cms.revision();
    const media = this.cms.doc().media;
    return [...this.cms.usage().entries()]
      .map(([path, used]) => ({
        path,
        src: this.cms.resolve(path),
        video: isVideo(path),
        replaced: path in media,
        usedIn: used.map((u) => this.whereLabel(u)),
      }))
      .sort((a, b) => a.path.localeCompare(b.path));
  });

  protected readonly shown = computed(() => {
    const q = this.q().trim().toLowerCase();
    return q ? this.items().filter((m) => `${m.path} ${m.usedIn.join(' ')}`.toLowerCase().includes(q)) : this.items();
  });

  protected readonly uploads = computed(() => {
    this.cms.revision();
    const doc = JSON.stringify(this.cms.doc());
    return this.cms
      .uploads()
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((u) => ({ ...u, src: this.cms.resolve(UPLOAD_PREFIX + u.id), used: doc.includes(UPLOAD_PREFIX + u.id) }));
  });

  openPicker(path: string): void {
    this.target.set(path);
    this.pickerOpen.set(true);
  }

  async picked(ref: string): Promise<void> {
    const path = this.target();
    if (path) await this.replace(path, ref);
  }

  async replace(path: string, ref: string | null): Promise<void> {
    await this.cms.setMedia(path, ref || null);
    this.message.success(this.i18n.t(ref ? 'common.saved' : 'common.reverted'));
  }

  async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return void this.message.error(this.i18n.t('media.notImage'));
    await this.cms.addUpload(file);
    this.message.success(this.i18n.t('common.saved'));
  }

  async deleteUpload(id: string): Promise<void> {
    await this.cms.deleteUpload(id);
  }

  private whereLabel(where: string): string {
    if (where.startsWith('page:')) return where.slice(5);
    const def = COLLECTION_MAP.get(where);
    return def ? this.i18n.t(def.label) : where;
  }
}
