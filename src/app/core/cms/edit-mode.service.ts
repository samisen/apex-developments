import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { I18nService } from '../i18n/i18n.service';
import { Dictionary, LOCALES, Locale } from '../i18n/locale';
import { COLLECTIONS, Label } from './collections';
import { CmsService, isAsset, isVideo } from './cms.service';
import { CmsDocument, UPLOAD_PREFIX, emptyDocument } from './cms.types';
import { Marks, unmark } from './marks';

const clone = <T>(v: T): T => structuredClone(v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** What a click on the page picked: the phrases in that piece of text, or a photo. */
export interface Selection {
  phrases: string[];
  photo?: string;
}

/** An outlined element, in the order it appears on the page. */
export interface PageItem extends Selection {
  id: string;
  el: Element;
  text: string;
}

/** The full editor a phrase or photo belongs to: a project, an article, a question. */
export interface Owner {
  label: Label;
  name: string;
  link: string;
}

/**
 * Editing on the page itself. The team turns it on from the site (or with
 * "Edit on the site" in the panel), clicks any outlined text or photo and
 * changes it in the side panel, in all three languages. Changes show on the
 * page straight away, and reach visitors only when saved.
 *
 * Nothing in the templates knows about this. While it is on, the I18nService
 * marks every phrase invisibly (marks.ts) and this service reads the marks
 * back from the page; photos are recognised by their address.
 */
@Injectable({ providedIn: 'root' })
export class EditModeService {
  private readonly cms = inject(CmsService);
  private readonly i18n = inject(I18nService);
  private readonly doc = inject(DOCUMENT);
  private readonly marks = new Marks();

  readonly active = signal(false);
  readonly selected = signal<Selection | null>(null);
  /** Whether the side panel is showing. */
  readonly panelOpen = signal(true);
  readonly items = signal<PageItem[]>([]);
  readonly status = signal<'idle' | 'saving' | 'saved' | 'error'>('idle');
  readonly error = signal('');
  readonly shipped = signal<Record<Locale, Dictionary> | null>(null);
  /** The outlined element under the pointer; the bar draws its frame. */
  hovered: Element | null = null;

  /** What is saved, and what the page shows now. */
  private readonly base = signal<CmsDocument>(emptyDocument());
  private readonly draft = signal<CmsDocument>(emptyDocument());

  readonly changes = computed(() => {
    const a = this.base();
    const b = this.draft();
    const count = (x: Record<string, unknown> = {}, y: Record<string, unknown> = {}) =>
      [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => x[k] !== y[k]);
    const phrases = new Set(LOCALES.flatMap((l) => count(a.translations[l.id], b.translations[l.id])));
    return phrases.size + count(a.media, b.media).length;
  });

  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    // the page makes room for the panel only while it is showing (fonts.css)
    effect(() => this.doc.body.classList.toggle('cms-panel-on', this.active() && this.panelOpen()));
  }

  async start(): Promise<void> {
    if (this.active()) return;
    const saved = clone(this.cms.doc());
    this.base.set(saved);
    this.draft.set(clone(saved));
    this.status.set('idle');
    this.active.set(true);
    // on a small screen the panel covers the page, so it waits for a choice
    this.panelOpen.set((this.doc.defaultView?.innerWidth ?? 0) >= 1100);
    this.doc.body.classList.add('cms-on');
    this.i18n.setMark(this.marks.mark);
    // capture, so a click on outlined text selects it instead of following its link
    this.doc.addEventListener('click', this.pick, true);
    this.doc.addEventListener('mouseover', this.hover);
    // the page draws itself in its own time (tabs, lazy parts, a new page), so look again now and then
    this.timer = setInterval(() => this.scan(), 350);
    const [en, fr, tr] = await Promise.all((['en', 'fr', 'tr'] as const).map((l) => this.i18n.shipped(l)));
    this.shipped.set({ en, fr, tr });
    if (this.cms.mode === 'cloud') await this.cms.refreshUploads().catch(() => undefined);
  }

  /** Leaves edit mode; unsaved changes are thrown away. */
  async stop(): Promise<void> {
    if (this.changes()) await this.discard();
    clearInterval(this.timer);
    this.active.set(false);
    this.selected.set(null);
    this.hovered = null;
    this.i18n.setMark(null);
    this.doc.body.classList.remove('cms-on');
    this.doc.removeEventListener('click', this.pick, true);
    this.doc.removeEventListener('mouseover', this.hover);
    for (const el of this.doc.querySelectorAll('[data-cms]')) {
      el.removeAttribute('data-cms');
      el.classList.remove('cms-selected');
    }
    this.items.set([]);
  }

  select(s: Selection | null): void {
    this.selected.set(s);
    if (s) this.panelOpen.set(true);
    this.frame();
  }

  closePanel(): void {
    this.select(null);
    this.panelOpen.set(false);
  }

  /* --------------------------------------------------------------- phrases */

  phrase(key: string, locale: Locale): string {
    return this.draft().translations[locale]?.[key] ?? this.shipped()?.[locale]?.[key] ?? '';
  }

  original(key: string, locale: Locale): string {
    return this.shipped()?.[locale]?.[key] ?? '';
  }

  setPhrase(key: string, locale: Locale, text: string): void {
    this.update((d) => {
      const map = { ...(d.translations[locale] ?? {}) };
      // a phrase that belongs to an item added in the panel has no shipped text to follow
      if (text === this.shipped()?.[locale]?.[key]) delete map[key];
      else map[key] = text;
      d.translations[locale] = map;
    });
  }

  /** Whether the text differs from the one the site came with. */
  phraseEdited(key: string): boolean {
    const shipped = this.shipped();
    return !!shipped && LOCALES.some((l) => key in (shipped[l.id] ?? {}) && key in (this.draft().translations[l.id] ?? {}));
  }

  phraseChanged(key: string): boolean {
    return LOCALES.some((l) => this.base().translations[l.id]?.[key] !== this.draft().translations[l.id]?.[key]);
  }

  /** Back to how it was when last saved. */
  undoPhrase(key: string): void {
    this.update((d) => this.copyPhrase(key, this.base(), d));
  }

  /** Back to the text the site came with. */
  resetPhrase(key: string): void {
    this.update((d) => this.copyPhrase(key, emptyDocument(), d));
  }

  private copyPhrase(key: string, from: CmsDocument, to: CmsDocument): void {
    for (const { id } of LOCALES) {
      const map = { ...(to.translations[id] ?? {}) };
      const value = from.translations[id]?.[key];
      if (value === undefined) delete map[key];
      else map[key] = value;
      to.translations[id] = map;
    }
  }

  /* ---------------------------------------------------------------- photos */

  photo(path: string): string {
    this.draft();
    return this.cms.resolve(path);
  }

  setPhoto(path: string, ref: string | null): void {
    this.update((d) => {
      if (!ref || ref === path) delete d.media[path];
      else d.media[path] = ref;
    }, true);
  }

  photoEdited(path: string): boolean {
    return path in this.draft().media;
  }

  photoChanged(path: string): boolean {
    return this.base().media[path] !== this.draft().media[path];
  }

  undoPhoto(path: string): void {
    this.setPhoto(path, this.base().media[path] ?? null);
  }

  photoUses(path: string): number {
    return this.cms.usage().get(path)?.length ?? 1;
  }

  /* ---------------------------------------------------------------- saving */

  async save(): Promise<void> {
    if (this.status() === 'saving') return;
    this.status.set('saving');
    const sent = this.draft();
    try {
      const saved = await this.cms.saveDocument(sent);
      this.base.set(saved);
      // something may have been typed while the save was on its way
      const typed = !same(this.draft(), sent);
      this.draft.update((d) => ({ ...clone(d), updatedAt: saved.updatedAt }));
      if (typed) await this.cms.preview(this.draft());
      this.status.set('saved');
    } catch (e) {
      this.error.set((e as Error).message);
      this.status.set('error');
    }
  }

  async discard(): Promise<void> {
    this.draft.set(clone(this.base()));
    this.status.set('idle');
    await this.cms.preview(this.draft());
  }

  private update(fn: (d: CmsDocument) => void, lists = false): void {
    const next = clone(this.draft());
    fn(next);
    this.draft.set(next);
    this.status.set('idle');
    void (lists ? this.cms.preview(next) : this.cms.previewPhrases(next));
  }

  /* --------------------------------------------------- reading the page -- */

  /** Finds every phrase and photo on the page and outlines it. */
  private scan(): void {
    const body = this.doc.body;
    const found = new Map<Element, PageItem>();
    const inEditor = (el: Element | null): boolean => !el || !!el.closest('.cms-ui, .cdk-overlay-container, script, style');

    const texts = this.doc.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      const keys = this.marks.read(node.nodeValue);
      const el = node.parentElement;
      if (!keys.length || inEditor(el)) continue;
      this.add(found, el!, keys, unmark(el!.textContent ?? '').trim());
    }
    for (const el of body.querySelectorAll('[placeholder]')) {
      const text = el.getAttribute('placeholder');
      const keys = this.marks.read(text);
      if (keys.length && !inEditor(el)) this.add(found, el, keys, unmark(text!));
    }

    const paths = this.photoPaths();
    for (const el of body.querySelectorAll<HTMLImageElement | HTMLVideoElement>('img, video')) {
      if (inEditor(el)) continue;
      const src = el instanceof HTMLVideoElement ? el.poster : el.src;
      const path = paths.get(src);
      if (path) found.set(el, { id: `photo:${path}`, el, phrases: [], photo: path, text: path.split('/').pop()! });
    }

    // text that was there and is gone, such as a page that was left
    for (const el of body.querySelectorAll('[data-cms]')) if (!found.has(el)) el.removeAttribute('data-cms');
    // the page's own content first, the menu and footer after it
    const rank = (el: Element): number => (el.closest('main') ? 0 : 1);
    const list = [...found.values()].sort((a, b) => rank(a.el) - rank(b.el));
    const key = (i: PageItem): string => i.id + i.text;
    const before = this.items();
    if (list.length !== before.length || list.some((i, n) => key(i) !== key(before[n]) || i.el !== before[n].el)) this.items.set(list);
    for (const el of found.keys()) if (!el.hasAttribute('data-cms')) el.setAttribute('data-cms', '');
    this.frame();
  }

  private add(found: Map<Element, PageItem>, el: Element, keys: string[], text: string): void {
    const item = found.get(el);
    if (item) {
      item.phrases.push(...keys.filter((k) => !item.phrases.includes(k)));
      item.id = item.phrases.join(' ');
    } else {
      const phrases = [...new Set(keys)];
      found.set(el, { id: phrases.join(' '), el, phrases, text });
    }
  }

  /** Every photo the site can show, by the address the browser loads it from. */
  private photoPaths(): Map<string, string> {
    const map = new Map<string, string>();
    const add = (path: string): void => {
      const src = this.cms.resolve(path);
      if (src) map.set(new URL(src, this.doc.baseURI).href, path);
    };
    for (const path of this.cms.usage().keys()) if (!isVideo(path)) add(path);
    const walk = (v: unknown): void => {
      if (typeof v === 'string') {
        if (v.startsWith(UPLOAD_PREFIX) || (isAsset(v) && !isVideo(v))) add(v);
      } else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    for (const c of COLLECTIONS) walk(this.cms.collection(c.id));
    return map;
  }

  /** Marks the elements that show the selected phrase or photo. */
  private frame(): void {
    const s = this.selected();
    const id = s ? (s.photo ? `photo:${s.photo}` : s.phrases.join(' ')) : null;
    for (const i of this.items()) i.el.classList.toggle('cms-selected', i.id === id);
  }

  /** The item in the panel's lists that a phrase or photo comes from. */
  owner(s: Selection): Owner | null {
    const wanted = s.photo ?? s.phrases[0];
    for (const c of COLLECTIONS) {
      const rows = this.cms.collection(c.id);
      const i = rows.findIndex((row) => JSON.stringify(row).includes(JSON.stringify(wanted)));
      if (i >= 0) return { label: c.itemLabel, name: this.name(rows[i][c.titleField]), link: `/admin/content/${c.id}/${i}` };
    }
    return null;
  }

  /** The project or article a page is about, whose figures are edited in the panel. */
  pageOwner(path: string): Owner | null {
    const [, collection, slug] = /^\/(projects|insights)\/([^/]+)$/.exec(path) ?? [];
    const c = COLLECTIONS.find((x) => x.id === collection);
    if (!c) return null;
    const rows = this.cms.collection(c.id);
    const i = rows.findIndex((r) => r['slug'] === slug);
    return i < 0 ? null : { label: c.itemLabel, name: this.name(rows[i][c.titleField]), link: `/admin/content/${c.id}/${i}` };
  }

  private name(key: unknown): string {
    return unmark(this.i18n.t(String(key ?? '')));
  }

  /* --------------------------------------------------------------- pointer */

  private readonly hover = (e: MouseEvent): void => {
    this.hovered = this.under(e);
  };

  private readonly pick = (e: MouseEvent): void => {
    const el = this.under(e);
    const item = el && this.items().find((i) => i.el === el);
    if (!item) return;
    e.preventDefault();
    e.stopPropagation();
    this.select({ phrases: item.phrases, photo: item.photo });
  };

  /** The outlined element at the pointer; a photo also counts when a caption or shade lies over it. */
  private under(e: MouseEvent): Element | null {
    const target = e.target as Element | null;
    if (!target?.closest || target.closest('.cms-ui, .cdk-overlay-container')) return null;
    const own = target.closest('[data-cms]');
    if (own) return own;
    if (target.closest('button, input, textarea, select, label, a, [role=button], [role=tab], nz-slider, nz-segmented, svg, .leaflet-container')) return null;
    return this.doc.elementsFromPoint(e.clientX, e.clientY).find((x) => x.matches('img[data-cms], video[data-cms]')) ?? null;
  }
}
