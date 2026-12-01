import { DOCUMENT, Injectable, inject } from '@angular/core';
import { NzMessageService } from 'ng-zorro-antd/message';
import { CmsService } from '../core/cms/cms.service';
import { AdminI18n } from './admin-i18n';

/** Export and Import, shared by the header buttons and the settings page. */
@Injectable({ providedIn: 'root' })
export class AdminActions {
  private readonly cms = inject(CmsService);
  private readonly doc = inject(DOCUMENT);
  private readonly message = inject(NzMessageService);
  private readonly i18n = inject(AdminI18n);

  async exportChanges(): Promise<void> {
    const blob = await this.cms.exportFile();
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    downloadBlob(this.doc, blob, `apex-content-${stamp}.json`);
    this.message.success(this.i18n.t('shell.exported'));
  }

  /** Opens a file picker and loads the chosen export. */
  importChanges(): void {
    const input = this.doc.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        await this.cms.importFile(file);
        this.message.success(this.i18n.t('shell.imported'));
      } catch {
        this.message.error(this.i18n.t('shell.importFailed'));
      }
    };
    input.click();
  }
}

export function downloadBlob(doc: Document, blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url;
  a.download = name;
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
