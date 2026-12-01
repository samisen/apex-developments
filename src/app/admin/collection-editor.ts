import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzInputNumberModule } from 'ng-zorro-antd/input-number';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzTabsModule } from 'ng-zorro-antd/tabs';
import { NzTooltipModule } from 'ng-zorro-antd/tooltip';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzMessageService } from 'ng-zorro-antd/message';
import { CmsService } from '../core/cms/cms.service';
import { COLLECTION_MAP, FieldDef } from '../core/cms/collections';
import { I18nService } from '../core/i18n';
import { Dictionary, LOCALES, Locale } from '../core/i18n/locale';
import { AdminI18n, AdminTranslatePipe } from './admin-i18n';
import { MediaPickerComponent } from './media-picker';
import { sitePathFor } from './site-paths';

type Row = Record<string, unknown>;
type Phrases = Record<Locale, string>;

const TEXT_TYPES = new Set(['i18n', 'i18nLong', 'i18nList', 'rows']);
const MEDIA_TYPES = new Set(['image', 'imageList', 'video']);

/**
 * Edits one item of a collection, with a form built from its schema.
 *
 * Copy fields show every language at once, because a phrase changed in one
 * language and forgotten in the others is the commonest way a multilingual
 * site goes wrong. Nothing is written until Save; then the item and its
 * phrases are stored in one go.
 */
@Component({
  selector: 'app-admin-collection-editor',
  imports: [
    NgTemplateOutlet, FormsModule, RouterLink, NzInputModule, NzInputNumberModule, NzSelectModule, NzButtonModule,
    NzIconModule, NzTabsModule, NzTooltipModule, NzAlertModule, AdminTranslatePipe, MediaPickerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './collection-editor.html',
  styleUrl: './collection-editor.css',
})
export class CollectionEditorPage {
  private readonly cms = inject(CmsService);
  private readonly i18n = inject(I18nService);
  protected readonly admin = inject(AdminI18n);
  private readonly message = inject(NzMessageService);
  private readonly router = inject(Router);

  readonly collection = input.required<string>();
  readonly id = input.required<string>();

  protected readonly locales = LOCALES;
  protected readonly def = computed(() => COLLECTION_MAP.get(this.collection()));
  protected readonly isNew = computed(() => this.id() === 'new');
  protected readonly index = computed(() => (this.isNew() ? -1 : Number(this.id())));

  protected readonly groups = computed(() => {
    const fields = this.def()?.fields ?? [];
    return [
      { label: 'col.text', fields: fields.filter((f) => TEXT_TYPES.has(f.type)) },
      { label: 'col.media', fields: fields.filter((f) => MEDIA_TYPES.has(f.type)) },
      { label: 'col.numbers', fields: fields.filter((f) => !TEXT_TYPES.has(f.type) && !MEDIA_TYPES.has(f.type)) },
    ].filter((g) => g.fields.length);
  });

  /** The item being edited. Plain objects, so ngModel can write straight in. */
  protected row: Row | null = null;
  protected phrases: Record<string, Phrases> = {};
  private originalPhrases: Record<string, Phrases> = {};
  private shipped: Record<Locale, Dictionary> | null = null;
  private prefix = '';

  protected readonly ready = signal(false);
  protected readonly missing = signal(false);
  protected readonly saving = signal(false);
  protected readonly pickerOpen = signal(false);
  protected readonly pickerRef = signal<string | null>(null);
  private pickerTarget: ((ref: string) => void) | null = null;

  protected readonly sitePath = computed(() => {
    this.ready();
    return this.row && this.def() && !this.isNew() ? sitePathFor(this.def()!.id, this.row) : null;
  });

  constructor() {
    effect(() => {
      const d = this.def();
      const index = this.index();
      this.isNew();
      untracked(() => void this.load(d?.id, index));
    });
  }

  private async load(collectionId: string | undefined, index: number): Promise<void> {
    this.ready.set(false);
    const d = collectionId ? COLLECTION_MAP.get(collectionId) : undefined;
    if (!d) return this.missing.set(true);

    if (!this.shipped) {
      const dicts = await Promise.all(LOCALES.map((l) => this.i18n.shipped(l.id)));
      this.shipped = {} as Record<Locale, Dictionary>;
      LOCALES.forEach((l, i) => (this.shipped![l.id] = dicts[i]));
    }

    const uid = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    if (index < 0) {
      if (!d.blank) return this.missing.set(true);
      this.prefix = `cms.${d.id}.${uid}`;
      this.row = d.blank(uid, this.prefix);
    } else {
      const list = this.cms.collection(d.id);
      if (!list[index]) return this.missing.set(true);
      this.row = list[index];
      this.prefix = `cms.${d.id}.${String(this.row[d.idField] ?? uid).replace(/[^a-z0-9-]/gi, '')}`;
    }

    this.phrases = {};
    this.collectKeys(d.fields, this.row);
    this.originalPhrases = structuredClone(this.phrases);
    this.missing.set(false);
    this.ready.set(true);
  }

  /** Loads the phrase behind every copy field of the item, in each language. */
  private collectKeys(fields: FieldDef[], row: Row): void {
    for (const f of fields) {
      const v = row[f.key];
      if (f.type === 'i18n' || f.type === 'i18nLong') this.loadPhrase(String(v ?? ''));
      if (f.type === 'i18nList') (v as string[] | undefined)?.forEach((k) => this.loadPhrase(k));
      if (f.type === 'rows') (v as Row[] | undefined)?.forEach((r) => this.collectKeys(f.fields ?? [], r));
    }
  }

  private loadPhrase(key: string): void {
    if (!key || this.phrases[key]) return;
    const p = {} as Phrases;
    for (const l of LOCALES) p[l.id] = this.cms.translations(l.id)[key] ?? this.shipped![l.id][key] ?? '';
    this.phrases[key] = p;
  }

  /* ------------------------------------------------------ template api --- */

  protected value(row: Row, key: string): unknown {
    return row[key];
  }

  protected list(row: Row, key: string): string[] {
    return (row[key] as string[] | undefined) ?? [];
  }

  protected rowsOf(row: Row, key: string): Row[] {
    return (row[key] as Row[] | undefined) ?? [];
  }

  protected set(row: Row, key: string, value: unknown): void {
    row[key] = value;
  }

  protected ratio(row: Row, key: string): number {
    return Math.round(Number(row[key] ?? 0) * 1000) / 10;
  }

  protected setRatio(row: Row, key: string, pct: number | null): void {
    row[key] = (pct ?? 0) / 100;
  }

  protected src(ref: unknown): string {
    return this.cms.resolve(String(ref ?? ''));
  }

  protected addPhrase(row: Row, f: FieldDef): void {
    const key = `${this.prefix}.${f.key}.${Math.random().toString(36).slice(2, 7)}`;
    this.phrases[key] = { en: '', fr: '', tr: '' };
    row[f.key] = [...this.list(row, f.key), key];
  }

  protected removeAt(row: Row, key: string, i: number): void {
    const list = [...((row[key] as unknown[]) ?? [])];
    list.splice(i, 1);
    row[key] = list;
  }

  protected moveAt(row: Row, key: string, i: number, delta: number): void {
    const list = [...((row[key] as unknown[]) ?? [])];
    const [item] = list.splice(i, 1);
    list.splice(i + delta, 0, item);
    row[key] = list;
  }

  protected addRow(row: Row, f: FieldDef): void {
    const n = Math.random().toString(36).slice(2, 7);
    const sub: Row = {};
    for (const s of f.fields ?? []) {
      if (s.type === 'i18n' || s.type === 'i18nLong') {
        const key = `${this.prefix}.${f.key}.${n}.${s.key}`;
        this.phrases[key] = { en: '', fr: '', tr: '' };
        sub[s.key] = key;
      } else if (s.type === 'number') sub[s.key] = 0;
      else sub[s.key] = '';
    }
    row[f.key] = [...this.rowsOf(row, f.key), sub];
  }

  protected pick(current: string | null, apply: (ref: string) => void): void {
    this.pickerRef.set(current);
    this.pickerTarget = apply;
    this.pickerOpen.set(true);
  }

  protected onPicked(ref: string): void {
    this.pickerTarget?.(ref);
    this.pickerTarget = null;
  }

  protected setImageAt(row: Row, key: string, i: number, ref: string): void {
    const list = [...this.list(row, key)];
    if (i < 0) list.push(ref);
    else list[i] = ref;
    row[key] = list;
  }

  protected optionLabel(f: FieldDef, value: string): string {
    const o = f.options?.find((x) => x.value === value);
    return o ? this.admin.t(o.label) : value;
  }

  protected phraseHtml(key: string): boolean {
    return /<[a-z][^>]*>/i.test(this.phrases[key]?.en ?? '');
  }

  /* -------------------------------------------------------------- save --- */

  async save(): Promise<void> {
    const d = this.def();
    if (!d || !this.row) return;

    const list = this.cms.collection(d.id);
    const slugField = d.fields.find((f) => f.type === 'slug');
    if (slugField) {
      const slug = String(this.row[slugField.key] ?? '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
      this.row[slugField.key] = slug;
      const clash = list.some((r, i) => i !== this.index() && r[slugField.key] === slug);
      if (!slug || clash) return void this.message.error(this.admin.t('col.slugTaken'));
    }

    // only phrases that changed are written; one equal to the file is "not edited"
    const out: Partial<Record<Locale, Record<string, string | null>>> = {};
    for (const [key, p] of Object.entries(this.phrases)) {
      for (const l of LOCALES) {
        if (p[l.id] === this.originalPhrases[key]?.[l.id]) continue;
        const shipped = this.shipped![l.id][key];
        (out[l.id] ??= {})[key] = p[l.id] === shipped ? null : p[l.id];
      }
    }

    this.saving.set(true);
    try {
      let index = this.index();
      if (index < 0) {
        list.push(this.row);
        index = list.length - 1;
      } else {
        list[index] = this.row;
      }
      await this.cms.saveCollection(d.id, list, out);
      this.originalPhrases = structuredClone(this.phrases);
      this.message.success(this.admin.t('common.saved'));
      if (this.isNew()) void this.router.navigate(['/admin/content', d.id, index], { replaceUrl: true });
    } finally {
      this.saving.set(false);
    }
  }

  async revert(): Promise<void> {
    const d = this.def();
    if (!d) return;
    await this.load(d.id, this.index());
  }

  /** The shipped version of this item, if there is one, for "revert to original". */
  async restoreOriginal(): Promise<void> {
    const d = this.def();
    const index = this.index();
    if (!d || index < 0) return;
    const original = this.cms.original(d.id);
    const row = this.row;
    const match = original.find((r) => r[d.idField] === row?.[d.idField]);
    if (!match) return;
    this.row = match;
    this.phrases = {};
    this.collectKeys(d.fields, match);
    // phrases go back to the files too
    for (const p of Object.keys(this.phrases)) {
      for (const l of LOCALES) this.phrases[p][l.id] = this.shipped![l.id][p] ?? '';
    }
    this.ready.set(false);
    queueMicrotask(() => this.ready.set(true));
  }
}
