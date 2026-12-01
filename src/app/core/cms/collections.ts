/**
 * The lists the admin panel can edit, described once.
 *
 * Each entry names the live array the site renders from and the fields an
 * editor may touch. The panel builds its forms from these descriptions, so a
 * new field on a project is one line here rather than a new screen.
 *
 * Text fields hold translation keys, as everywhere else on the site; the
 * panel edits the phrases behind them in every language. A new item gets keys
 * of its own under `cms.<collection>.<id>.…`.
 */
import { AREA_IDS } from '../models';
import { AREAS, FAQS, PROCESS, PROJECTS, TESTIMONIALS } from '../data';
import { HERO_SLIDES, INSIGHTS, MARKET_YIELDS, OWNER_PROFILES } from '../content';

export interface Label {
  tr: string;
  en: string;
}

export type FieldType =
  | 'i18n' // one line of copy, in every language
  | 'i18nLong' // a paragraph of copy
  | 'i18nList' // a list of copy (paragraphs, bullets, features)
  | 'text' // a value that does not change with the language
  | 'slug'
  | 'number'
  | 'ratio' // stored 0–1, edited as a percentage
  | 'select'
  | 'multiselect'
  | 'image'
  | 'imageList'
  | 'video'
  | 'rows'; // a list of small records, each with its own fields

export interface FieldDef {
  key: string;
  label: Label;
  type: FieldType;
  help?: Label;
  options?: { value: string; label: Label }[];
  fields?: FieldDef[];
  min?: number;
  max?: number;
  step?: number;
  /** Shown but not editable: derived by the site, not authored. */
  readonly?: boolean;
  /** Optional fields may be left empty. */
  optional?: boolean;
}

export interface CollectionDef {
  id: string;
  label: Label;
  /** Singular, for "New project". */
  itemLabel: Label;
  /** The array the site renders from. Mutated in place when changes apply. */
  target: Record<string, unknown>[];
  idField: string;
  titleField: string;
  imageField?: string;
  fields: FieldDef[];
  /** Can editors add and remove items, or only change the ones there are? */
  growable: boolean;
  /** A blank item with fresh keys under `prefix`. */
  blank?: (id: string, prefix: string) => Record<string, unknown>;
}

const L = (tr: string, en: string): Label => ({ tr, en });

const areaOptions = AREA_IDS.map((id) => ({ value: id, label: L(id, id) }));

const STATUS = [
  { value: 'available', label: L('Satışta', 'Available') },
  { value: 'construction', label: L('İnşaatta', 'Under construction') },
  { value: 'reserved', label: L('Rezerve', 'Reserved') },
  { value: 'delivered', label: L('Teslim edildi', 'Delivered') },
  { value: 'coming-soon', label: L('Yakında', 'Coming soon') },
];

const TYPES = [
  { value: 'villa', label: L('Villa', 'Villa') },
  { value: 'townhouse', label: L('Townhouse', 'Townhouse') },
  { value: 'apartment', label: L('Daire', 'Apartment') },
  { value: 'commercial', label: L('Ticari', 'Commercial') },
  { value: 'land', label: L('Arsa', 'Land') },
];

const CATEGORIES = [
  { value: 'bali-lifestyle', label: L('Bali yaşamı', 'Bali lifestyle') },
  { value: 'investment', label: L('Yatırım', 'Investment') },
  { value: 'development', label: L('Geliştirme', 'Development') },
  { value: 'design', label: L('Tasarım', 'Design') },
  { value: 'operations', label: L('Operasyon', 'Operations') },
];

export const COLLECTIONS: CollectionDef[] = [
  {
    id: 'projects',
    label: L('Projeler', 'Projects'),
    itemLabel: L('Proje', 'Project'),
    target: PROJECTS as unknown as Record<string, unknown>[],
    idField: 'id',
    titleField: 'name',
    imageField: 'hero',
    growable: true,
    fields: [
      { key: 'name', label: L('Proje adı', 'Name'), type: 'i18n' },
      { key: 'slug', label: L('URL (slug)', 'URL slug'), type: 'slug', help: L('/projects/<slug> adresinde görünür', 'Shown at /projects/<slug>') },
      { key: 'area', label: L('Bölge', 'Area'), type: 'select', options: areaOptions },
      { key: 'type', label: L('Tür', 'Type'), type: 'select', options: TYPES },
      { key: 'status', label: L('Durum', 'Status'), type: 'select', options: STATUS },
      { key: 'headline', label: L('Başlık', 'Headline'), type: 'i18n' },
      { key: 'summary', label: L('Özet', 'Summary'), type: 'i18nLong' },
      { key: 'body', label: L('Gövde paragrafları', 'Body paragraphs'), type: 'i18nList' },
      { key: 'pool', label: L('Havuz açıklaması', 'Pool line'), type: 'i18n' },
      { key: 'hero', label: L('Kapak görseli', 'Cover image'), type: 'image' },
      { key: 'gallery', label: L('Galeri', 'Gallery'), type: 'imageList' },
      { key: 'video', label: L('Tanıtım videosu', 'Walkthrough video'), type: 'video', optional: true },
      { key: 'videoPoster', label: L('Video kapak görseli', 'Video poster'), type: 'image', optional: true },
      { key: 'priceFromUsd', label: L('Başlangıç fiyatı (USD)', 'Price from (USD)'), type: 'number', min: 0, step: 1000 },
      { key: 'bandLowUsd', label: L('Fiyat bandı alt (USD)', 'Price band low (USD)'), type: 'number', min: 0, step: 1000 },
      { key: 'bandHighUsd', label: L('Fiyat bandı üst (USD)', 'Price band high (USD)'), type: 'number', min: 0, step: 1000 },
      { key: 'landSqm', label: L('Arsa (m²)', 'Land (m²)'), type: 'number', min: 0 },
      { key: 'builtSqm', label: L('İnşaat alanı (m²)', 'Built (m²)'), type: 'number', min: 0 },
      { key: 'bedrooms', label: L('Yatak odası', 'Bedrooms'), type: 'number', min: 0 },
      { key: 'bathrooms', label: L('Banyo', 'Bathrooms'), type: 'number', min: 0 },
      { key: 'leaseYears', label: L('Kira süresi (yıl)', 'Lease (years)'), type: 'number', min: 0 },
      { key: 'leaseExtensionYears', label: L('Uzatma (yıl)', 'Extension (years)'), type: 'number', min: 0 },
      { key: 'leaseStartYear', label: L('Kira başlangıç yılı', 'Lease start year'), type: 'number', min: 2000, max: 2100 },
      { key: 'nightlyRateUsd', label: L('Gecelik fiyat (USD)', 'Nightly rate (USD)'), type: 'number', min: 0 },
      { key: 'targetOccupancy', label: L('Hedef doluluk', 'Target occupancy'), type: 'ratio' },
      { key: 'projectedGrossYield', label: L('Brüt getiri % (hesaplanır)', 'Gross yield % (derived)'), type: 'number', readonly: true, help: L('Fiyat, gecelik ücret ve dolulukdan otomatik hesaplanır', 'Derived from price, nightly rate and occupancy') },
      { key: 'projectedNetYield', label: L('Net getiri % (hesaplanır)', 'Net yield % (derived)'), type: 'number', readonly: true },
      { key: 'handover', label: L('Teslim (metin)', 'Handover (label)'), type: 'i18n' },
      { key: 'handoverOrder', label: L('Teslim sıralama değeri', 'Handover sort value'), type: 'number', help: L('yıl×10+çeyrek, ör. 20271. Teslim edildiyse 0.', 'year×10+quarter, e.g. 20271. 0 if delivered.') },
      { key: 'progress', label: L('İlerleme %', 'Progress %'), type: 'number', min: 0, max: 100 },
      { key: 'unitsTotal', label: L('Toplam ünite', 'Units total'), type: 'number', min: 0 },
      { key: 'unitsAvailable', label: L('Satıştaki ünite', 'Units available'), type: 'number', min: 0 },
      { key: 'features', label: L('Özellikler', 'Features'), type: 'i18nList' },
      {
        key: 'timeline',
        label: L('İnşaat zaman çizelgesi', 'Construction timeline'),
        type: 'rows',
        fields: [
          { key: 'date', label: L('Tarih', 'Date'), type: 'i18n' },
          { key: 'title', label: L('Başlık', 'Title'), type: 'i18n' },
          { key: 'note', label: L('Not', 'Note'), type: 'i18nLong' },
          { key: 'progress', label: L('İlerleme %', 'Progress %'), type: 'number', min: 0, max: 100 },
        ],
      },
    ],
    blank: (id, k) => ({
      id,
      slug: id,
      name: `${k}.name`,
      area: 'canggu',
      type: 'villa',
      status: 'coming-soon',
      headline: `${k}.headline`,
      summary: `${k}.summary`,
      body: [`${k}.body1`],
      pool: `${k}.pool`,
      hero: 'img/villa-pool-deck.jpg',
      gallery: [],
      priceFromUsd: 300000,
      bandLowUsd: 280000,
      bandHighUsd: 330000,
      landSqm: 300,
      builtSqm: 200,
      bedrooms: 3,
      bathrooms: 3,
      leaseYears: 25,
      leaseExtensionYears: 25,
      leaseStartYear: new Date().getFullYear(),
      projectedGrossYield: 0,
      projectedNetYield: 0,
      targetOccupancy: 0.7,
      nightlyRateUsd: 250,
      handover: `${k}.handover`,
      handoverOrder: 99999,
      progress: 0,
      unitsTotal: 1,
      unitsAvailable: 1,
      features: [],
      timeline: [],
    }),
  },
  {
    id: 'areas',
    label: L('Bölgeler', 'Areas'),
    itemLabel: L('Bölge', 'Area'),
    target: AREAS as unknown as Record<string, unknown>[],
    idField: 'id',
    titleField: 'name',
    imageField: 'image',
    // An area is a place on the map with coordinates in code; adding one is a
    // code change, so the panel edits the ones that exist.
    growable: false,
    fields: [
      { key: 'name', label: L('Ad', 'Name'), type: 'i18n' },
      { key: 'subtitle', label: L('Alt başlık', 'Subtitle'), type: 'i18n' },
      { key: 'tagline', label: L('Slogan', 'Tagline'), type: 'i18n' },
      { key: 'description', label: L('Açıklama', 'Description'), type: 'i18nLong' },
      { key: 'image', label: L('Görsel', 'Image'), type: 'image' },
      { key: 'landPriceArePerYearUsd', label: L('Arsa kirası (USD / are / yıl)', 'Land lease (USD / are / year)'), type: 'number', min: 0 },
      { key: 'avgNightlyRateUsd', label: L('Ort. gecelik fiyat (USD)', 'Avg nightly rate (USD)'), type: 'number', min: 0 },
      { key: 'occupancy', label: L('Doluluk', 'Occupancy'), type: 'ratio' },
      { key: 'driveToAirportMin', label: L('Havalimanına (dk)', 'To the airport (min)'), type: 'number', min: 0 },
      { key: 'bestFor', label: L('Kimler için ideal', 'Best for'), type: 'i18nList' },
    ],
  },
  {
    id: 'insights',
    label: L('Makaleler', 'Insights'),
    itemLabel: L('Makale', 'Article'),
    target: INSIGHTS as unknown as Record<string, unknown>[],
    idField: 'slug',
    titleField: 'title',
    imageField: 'image',
    growable: true,
    fields: [
      { key: 'title', label: L('Başlık', 'Title'), type: 'i18n' },
      { key: 'slug', label: L('URL (slug)', 'URL slug'), type: 'slug', help: L('/insights/<slug> adresinde görünür', 'Shown at /insights/<slug>') },
      { key: 'category', label: L('Kategori', 'Category'), type: 'select', options: CATEGORIES },
      { key: 'areas', label: L('İlgili bölgeler', 'Areas it covers'), type: 'multiselect', options: areaOptions },
      { key: 'excerpt', label: L('Özet', 'Excerpt'), type: 'i18nLong' },
      { key: 'date', label: L('Tarih (metin)', 'Date (label)'), type: 'i18n' },
      { key: 'author', label: L('Yazar', 'Author'), type: 'i18n' },
      { key: 'readMinutes', label: L('Okuma süresi (dk)', 'Read time (min)'), type: 'number', min: 1 },
      { key: 'image', label: L('Görsel', 'Image'), type: 'image' },
      { key: 'body', label: L('Paragraflar', 'Paragraphs'), type: 'i18nList' },
    ],
    blank: (id, k) => ({
      slug: id,
      title: `${k}.title`,
      category: 'investment',
      areas: [],
      excerpt: `${k}.excerpt`,
      readMinutes: 5,
      date: `${k}.date`,
      author: 'insight.author.editorial',
      image: 'media/villa-facade.jpg',
      body: [`${k}.body1`],
    }),
  },
  {
    id: 'heroSlides',
    label: L('Ana sayfa slaytları', 'Homepage slides'),
    itemLabel: L('Slayt', 'Slide'),
    target: HERO_SLIDES as unknown as Record<string, unknown>[],
    idField: 'image',
    titleField: 'place',
    imageField: 'image',
    growable: true,
    fields: [
      { key: 'image', label: L('Görsel', 'Image'), type: 'image' },
      { key: 'place', label: L('Yer adı', 'Place name'), type: 'i18n' },
    ],
    blank: (id, k) => ({ image: 'img/canggu.jpg', srcset: '', place: `${k}.place`, _id: id }),
  },
  {
    id: 'ownerProfiles',
    label: L('Sahip profilleri', 'Owner profiles'),
    itemLabel: L('Profil', 'Profile'),
    target: OWNER_PROFILES as unknown as Record<string, unknown>[],
    idField: 'id',
    titleField: 'name',
    imageField: 'image',
    growable: false,
    fields: [
      { key: 'name', label: L('Ad', 'Name'), type: 'i18n' },
      { key: 'subtitle', label: L('Alt başlık', 'Subtitle'), type: 'i18n' },
      { key: 'description', label: L('Açıklama', 'Description'), type: 'i18nLong' },
      { key: 'priorities', label: L('Öncelikler', 'Priorities'), type: 'i18nList' },
      { key: 'image', label: L('Görsel', 'Image'), type: 'image' },
    ],
  },
  {
    id: 'process',
    label: L('Süreç adımları', 'Process steps'),
    itemLabel: L('Adım', 'Step'),
    target: PROCESS as unknown as Record<string, unknown>[],
    idField: 'index',
    titleField: 'title',
    growable: false,
    fields: [
      { key: 'title', label: L('Başlık', 'Title'), type: 'i18n' },
      { key: 'duration', label: L('Süre', 'Duration'), type: 'i18n' },
      { key: 'description', label: L('Açıklama', 'Description'), type: 'i18nLong' },
      { key: 'bullets', label: L('Maddeler', 'Bullets'), type: 'i18nList' },
    ],
  },
  {
    id: 'testimonials',
    label: L('Referanslar', 'Testimonials'),
    itemLabel: L('Referans', 'Testimonial'),
    target: TESTIMONIALS as unknown as Record<string, unknown>[],
    idField: 'quote',
    titleField: 'author',
    growable: true,
    fields: [
      { key: 'quote', label: L('Alıntı', 'Quote'), type: 'i18nLong' },
      { key: 'author', label: L('Kişi', 'Author'), type: 'i18n' },
      { key: 'meta', label: L('Detay', 'Detail'), type: 'i18n' },
    ],
    blank: (_id, k) => ({ quote: `${k}.quote`, author: `${k}.author`, meta: `${k}.meta` }),
  },
  {
    id: 'faqs',
    label: L('SSS', 'FAQ'),
    itemLabel: L('Soru', 'Question'),
    target: FAQS as unknown as Record<string, unknown>[],
    idField: 'question',
    titleField: 'question',
    growable: true,
    fields: [
      { key: 'question', label: L('Soru', 'Question'), type: 'i18n' },
      { key: 'answer', label: L('Cevap', 'Answer'), type: 'i18nLong' },
    ],
    blank: (_id, k) => ({ question: `${k}.question`, answer: `${k}.answer` }),
  },
  {
    id: 'marketYields',
    label: L('Piyasa getirileri (grafik)', 'Market yields (chart)'),
    itemLabel: L('Piyasa', 'Market'),
    target: MARKET_YIELDS as unknown as Record<string, unknown>[],
    idField: 'id',
    titleField: 'market',
    growable: true,
    fields: [
      { key: 'market', label: L('Piyasa adı', 'Market'), type: 'i18n' },
      { key: 'yieldPct', label: L('Getiri %', 'Yield %'), type: 'number', min: 0, max: 100, step: 0.01 },
    ],
    blank: (id, k) => ({ id, market: `${k}.market`, yieldPct: 5 }),
  },
];

export const COLLECTION_MAP = new Map(COLLECTIONS.map((c) => [c.id, c]));

