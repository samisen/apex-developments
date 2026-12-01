import { DOCUMENT, Injectable, Pipe, PipeTransform, inject, signal } from '@angular/core';
import { Label } from '../core/cms/collections';

export type AdminLang = 'tr' | 'en';
const STORAGE_KEY = 'apex-admin-lang';

/**
 * The panel's own words, in Turkish and English.
 *
 * Kept apart from the site's dictionaries on purpose: those are the content
 * the panel edits, and the panel's buttons have no business showing up in the
 * list of site texts.
 */
const DICT: Record<string, Label> = {
  // shell
  'app.title': { tr: 'Yönetim Paneli', en: 'Admin' },
  'nav.overview': { tr: 'Genel bakış', en: 'Overview' },
  'nav.content': { tr: 'İçerik', en: 'Content' },
  'nav.texts': { tr: 'Sitedeki metinler', en: 'Site texts' },
  'nav.media': { tr: 'Görseller', en: 'Media' },
  'nav.brand': { tr: 'Marka ve iletişim', en: 'Brand & contact' },
  'nav.analytics': { tr: 'İstatistikler', en: 'Analytics' },
  'nav.settings': { tr: 'Veri ve ayarlar', en: 'Data & settings' },
  'shell.viewSite': { tr: 'Siteyi aç', en: 'Open site' },
  'shell.signOut': { tr: 'Çıkış', en: 'Sign out' },
  'shell.export': { tr: 'Export', en: 'Export' },
  'shell.import': { tr: 'Import', en: 'Import' },
  'shell.exported': { tr: 'Değişiklikler dosyaya indirildi', en: 'Changes downloaded' },
  'shell.imported': { tr: 'Dosyadaki değişiklikler yüklendi', en: 'Changes imported' },
  'shell.importFailed': { tr: 'Bu dosya bir panel dışa aktarımı değil', en: 'That file is not a panel export' },
  'shell.localMode': {
    tr: 'Yerel mod: değişiklikler yalnızca bu tarayıcıda saklanıyor. Başka cihazlara taşımak için Export / Import kullanın.',
    en: 'Local mode: changes are saved in this browser only. Use Export / Import to move them.',
  },
  'shell.changes': { tr: 'değişiklik', en: 'changes' },

  // login
  'login.title': { tr: 'Yönetim paneline giriş', en: 'Sign in to the admin panel' },
  'login.password': { tr: 'Şifre', en: 'Password' },
  'login.submit': { tr: 'Giriş yap', en: 'Sign in' },
  'login.wrong': { tr: 'Şifre yanlış', en: 'Wrong password' },
  'login.note': {
    tr: 'Şifre .env içindeki ADMIN_PASSWORD değeridir. Supabase bağlandığında e-posta ile giriş gelecek.',
    en: 'The password is ADMIN_PASSWORD in .env. E-mail sign-in arrives with Supabase.',
  },

  // common
  'common.save': { tr: 'Kaydet', en: 'Save' },
  'common.saved': { tr: 'Kaydedildi', en: 'Saved' },
  'common.cancel': { tr: 'Vazgeç', en: 'Cancel' },
  'common.revert': { tr: 'Orijinale dön', en: 'Revert to original' },
  'common.reverted': { tr: 'Orijinal haline döndü', en: 'Reverted' },
  'common.edit': { tr: 'Düzenle', en: 'Edit' },
  'common.delete': { tr: 'Sil', en: 'Delete' },
  'common.add': { tr: 'Ekle', en: 'Add' },
  'common.search': { tr: 'Ara…', en: 'Search…' },
  'common.edited': { tr: 'Düzenlendi', en: 'Edited' },
  'common.all': { tr: 'Tümü', en: 'All' },
  'common.back': { tr: 'Geri', en: 'Back' },
  'common.sure': { tr: 'Emin misiniz?', en: 'Are you sure?' },
  'common.yes': { tr: 'Evet', en: 'Yes' },
  'common.no': { tr: 'Hayır', en: 'No' },
  'common.view': { tr: 'Sitede gör', en: 'View on site' },
  'common.unsaved': { tr: 'Kaydedilmemiş değişiklikler var', en: 'Unsaved changes' },
  'common.moveUp': { tr: 'Yukarı', en: 'Up' },
  'common.moveDown': { tr: 'Aşağı', en: 'Down' },
  'common.empty': { tr: 'Henüz bir şey yok', en: 'Nothing here yet' },
  'common.close': { tr: 'Kapat', en: 'Close' },

  // overview
  'overview.title': { tr: 'Genel bakış', en: 'Overview' },
  'overview.lead': {
    tr: 'Sitedeki tüm metinleri, projeleri ve görselleri buradan değiştirebilir, ziyaretçilerin sitede ne yaptığını görebilirsiniz.',
    en: 'Change every text, project and image on the site here, and see what visitors do on it.',
  },
  'overview.content': { tr: 'İçerik', en: 'Content' },
  'overview.last7': { tr: 'Son 7 gün', en: 'Last 7 days' },
  'overview.editedPhrases': { tr: 'Düzenlenen metin', en: 'Edited phrases' },
  'overview.editedLists': { tr: 'Düzenlenen liste', en: 'Edited lists' },
  'overview.replacedMedia': { tr: 'Değişen görsel', en: 'Replaced media' },
  'overview.lastSaved': { tr: 'Son kayıt', en: 'Last saved' },
  'overview.never': { tr: 'Henüz değişiklik yok', en: 'No changes yet' },
  'overview.goAnalytics': { tr: 'İstatistiklere git', en: 'Open analytics' },

  // texts
  'texts.title': { tr: 'Sitedeki metinler', en: 'Site texts' },
  'texts.lead': {
    tr: 'Sitedeki her cümle burada, üç dilde. Bir satıra tıklayıp düzenleyin; boş bırakılan dil İngilizceye düşer.',
    en: 'Every sentence on the site, in all three languages. Click a row to edit; an empty language falls back to English.',
  },
  'texts.section': { tr: 'Bölüm', en: 'Section' },
  'texts.onlyEdited': { tr: 'Sadece düzenlenenler', en: 'Edited only' },
  'texts.key': { tr: 'Anahtar', en: 'Key' },
  'texts.original': { tr: 'Orijinal', en: 'Original' },
  'texts.html': {
    tr: 'Bu metin HTML içeriyor (ör. <br>, <em>). Etiketleri koruyun.',
    en: 'This text contains HTML (e.g. <br>, <em>). Keep the tags.',
  },
  'texts.count': { tr: 'metin', en: 'texts' },

  // collections
  'col.items': { tr: 'öğe', en: 'items' },
  'col.new': { tr: 'Yeni', en: 'New' },
  'col.duplicate': { tr: 'Kopyala', en: 'Duplicate' },
  'col.resetAll': { tr: 'Tüm listeyi orijinale döndür', en: 'Revert the whole list' },
  'col.fixedList': {
    tr: 'Bu listenin öğeleri düzenlenebilir; yeni öğe eklemek kod değişikliği gerektirir.',
    en: 'Items in this list can be edited; adding one needs a code change.',
  },
  'col.notFound': { tr: 'Öğe bulunamadı', en: 'Item not found' },
  'col.rowAdd': { tr: 'Satır ekle', en: 'Add row' },
  'col.itemAdd': { tr: 'Madde ekle', en: 'Add item' },
  'col.imageAdd': { tr: 'Görsel ekle', en: 'Add image' },
  'col.slugTaken': { tr: 'Bu URL başka bir öğede kullanılıyor', en: 'Another item already uses this slug' },
  'col.text': { tr: 'Metinler', en: 'Text' },
  'col.media': { tr: 'Görseller', en: 'Media' },
  'col.numbers': { tr: 'Sayılar ve ayarlar', en: 'Figures & settings' },

  // media
  'media.title': { tr: 'Görseller', en: 'Media' },
  'media.lead': {
    tr: 'Sitedeki her görsel. "Değiştir" ile yüklediğiniz görsel, o görselin kullanıldığı her yerde görünür.',
    en: 'Every image on the site. "Replace" shows your upload everywhere that image is used.',
  },
  'media.replace': { tr: 'Değiştir', en: 'Replace' },
  'media.upload': { tr: 'Görsel yükle', en: 'Upload image' },
  'media.uploads': { tr: 'Yüklenenler', en: 'Uploads' },
  'media.siteImages': { tr: 'Sitedeki görseller', en: 'Site images' },
  'media.usedIn': { tr: 'Kullanıldığı yer', en: 'Used in' },
  'media.replaced': { tr: 'Değiştirildi', en: 'Replaced' },
  'media.url': { tr: 'veya bir URL yapıştırın', en: 'or paste a URL' },
  'media.pick': { tr: 'Görsel seç', en: 'Choose image' },
  'media.fromLibrary': { tr: 'Kütüphaneden', en: 'From library' },
  'media.uploadNew': { tr: 'Yeni yükle', en: 'Upload new' },
  'media.useUrl': { tr: 'URL kullan', en: 'Use URL' },
  'media.unused': { tr: 'Kullanılmıyor', en: 'Not used' },
  'media.tooBig': { tr: 'Dosya 15 MB’tan büyük', en: 'File is larger than 15 MB' },
  'media.notImage': { tr: 'Bu bir görsel dosyası değil', en: 'Not an image file' },
  'media.videoNote': {
    tr: 'Videolar için barındırılan bir .mp4 URL’i yapıştırın (tarayıcıya video yüklemek desteklenmiyor).',
    en: 'For videos, paste a hosted .mp4 URL (uploading video into the browser is not supported).',
  },

  // brand
  'brand.title': { tr: 'Marka ve iletişim', en: 'Brand & contact' },
  'brand.lead': {
    tr: 'Header, footer, iletişim sayfası ve WhatsApp butonu bu bilgileri kullanır.',
    en: 'The header, footer, contact page and WhatsApp button read these.',
  },
  'brand.name': { tr: 'Şirket adı', en: 'Company name' },
  'brand.wordmarkLead': { tr: 'Logo yazısı (ilk kelime)', en: 'Wordmark (first word)' },
  'brand.wordmarkTail': { tr: 'Logo yazısı (devamı)', en: 'Wordmark (rest)' },
  'brand.email': { tr: 'E-posta', en: 'E-mail' },
  'brand.phone': { tr: 'Telefon', en: 'Phone' },
  'brand.whatsapp': { tr: 'WhatsApp numarası', en: 'WhatsApp number' },
  'brand.address': { tr: 'Adres (her satır ayrı)', en: 'Address (one line each)' },
  'brand.whatsappHelp': {
    tr: 'Uluslararası biçimde, ör. +62 812 000 0000',
    en: 'International format, e.g. +62 812 000 0000',
  },

  // settings
  'settings.title': { tr: 'Veri ve ayarlar', en: 'Data & settings' },
  'settings.where': { tr: 'Veriler nerede?', en: 'Where is the data?' },
  'settings.localBody': {
    tr: 'Panelde yaptığınız değişiklikler ve istatistikler şu an yalnızca bu tarayıcıda (IndexedDB) saklanıyor. Başka biri ya da başka bir cihaz orijinal siteyi görür. Tarayıcı verileri temizlenirse değişiklikler kaybolur; düzenli olarak Export alın.',
    en: 'Your changes and the analytics are kept in this browser only (IndexedDB). Anyone else, or another device, sees the original site. Clearing browser data loses them; export regularly.',
  },
  'settings.supabase': { tr: 'Supabase bağlandığında', en: 'When Supabase is connected' },
  'settings.supabaseBody': {
    tr: 'Değişiklikler veritabanına yazılır ve tüm ziyaretçilere yansır; istatistikler gerçek ziyaretçi trafiğini gösterir. Şimdiye kadar aldığınız Export dosyası Import ile aktarılır, yapılan iş kaybolmaz.',
    en: 'Changes go to the database and reach every visitor; analytics show real traffic. The export you take now imports straight in, so nothing done so far is lost.',
  },
  'settings.exportBody': {
    tr: 'Tüm değişiklikleri (metinler, listeler, görseller dahil) tek bir JSON dosyasına indirir.',
    en: 'Downloads every change, uploads included, as one JSON file.',
  },
  'settings.importBody': {
    tr: 'Bir Export dosyasını bu tarayıcıya yükler. Buradaki mevcut değişikliklerin yerini alır.',
    en: 'Loads an export into this browser, replacing the changes here.',
  },
  'settings.resetContent': { tr: 'Tüm içerik değişikliklerini sil', en: 'Discard all content changes' },
  'settings.resetContentBody': {
    tr: 'Site, koddaki orijinal haline döner. Geri alınamaz; önce Export almanız önerilir.',
    en: 'Returns the site to what the code ships. Cannot be undone; export first.',
  },
  'settings.resetDone': { tr: 'Tüm değişiklikler silindi', en: 'All changes discarded' },
  'settings.analyticsData': { tr: 'İstatistik verisi', en: 'Analytics data' },
  'settings.eventCount': { tr: 'kayıtlı olay', en: 'events stored' },
  'settings.clearAnalytics': { tr: 'Tüm istatistikleri sil', en: 'Delete all analytics' },

  // analytics
  'an.title': { tr: 'İstatistikler', en: 'Analytics' },
  'an.localNote': {
    tr: 'Yerel mod: sayılar yalnızca bu tarayıcıdan yapılan ziyaretleri içerir. Gerçek ziyaretçi trafiği için Supabase gerekli.',
    en: 'Local mode: numbers include only visits made from this browser. Real traffic needs Supabase.',
  },
  'an.demoNote': {
    tr: 'Bu aralıkta örnek (demo) veri var. Gerçek veriyle karışmaması için işiniz bitince kaldırın.',
    en: 'Sample (demo) data is in range. Remove it when you are done so it does not mix with real data.',
  },
  'an.loadDemo': { tr: 'Örnek veri yükle', en: 'Load sample data' },
  'an.removeDemo': { tr: 'Örnek veriyi kaldır', en: 'Remove sample data' },
  'an.demoLoaded': { tr: 'Son 45 güne örnek veri eklendi', en: 'Sample data added for the last 45 days' },
  'an.empty': {
    tr: 'Bu aralıkta veri yok. Siteyi gezin ya da panelin nasıl görüneceğini görmek için örnek veri yükleyin.',
    en: 'No data in this range. Browse the site, or load sample data to preview the dashboard.',
  },
  'an.range.today': { tr: 'Bugün', en: 'Today' },
  'an.range.7': { tr: '7 gün', en: '7 days' },
  'an.range.30': { tr: '30 gün', en: '30 days' },
  'an.range.90': { tr: '90 gün', en: '90 days' },
  'an.refresh': { tr: 'Yenile', en: 'Refresh' },
  'an.tab.overview': { tr: 'Genel', en: 'Overview' },
  'an.tab.pages': { tr: 'Sayfalar', en: 'Pages' },
  'an.tab.behaviour': { tr: 'Sayfa içi davranış', en: 'On-page behaviour' },
  'an.tab.funnels': { tr: 'Aksiyonlar ve huniler', en: 'Actions & funnels' },
  'an.tab.heatmap': { tr: 'Isı haritası', en: 'Heatmap' },
  'an.tab.sessions': { tr: 'Oturumlar', en: 'Sessions' },
  'an.visitors': { tr: 'Tekil ziyaretçi', en: 'Visitors' },
  'an.sessions': { tr: 'Oturum', en: 'Sessions' },
  'an.pageviews': { tr: 'Sayfa görüntüleme', en: 'Page views' },
  'an.engaged': { tr: 'Ort. etkin süre', en: 'Avg. engaged time' },
  'an.bounce': { tr: 'Hemen çıkma', en: 'Bounce rate' },
  'an.pps': { tr: 'Sayfa / oturum', en: 'Pages / session' },
  'an.conversions': { tr: 'Dönüşüm', en: 'Conversions' },
  'an.convRate': { tr: 'Dönüşüm oranı', en: 'Conversion rate' },
  'an.vsPrev': { tr: 'önceki döneme göre', en: 'vs previous period' },
  'an.traffic': { tr: 'Trafik', en: 'Traffic' },
  'an.sources': { tr: 'Kaynaklar', en: 'Sources' },
  'an.referrers': { tr: 'Yönlendiren siteler', en: 'Referrers' },
  'an.campaigns': { tr: 'Kampanyalar (UTM)', en: 'Campaigns (UTM)' },
  'an.devices': { tr: 'Cihaz', en: 'Devices' },
  'an.browsers': { tr: 'Tarayıcı', en: 'Browsers' },
  'an.os': { tr: 'İşletim sistemi', en: 'OS' },
  'an.countries': { tr: 'Ülke (tahmini)', en: 'Country (estimated)' },
  'an.languages': { tr: 'Dil', en: 'Language' },
  'an.when': { tr: 'Ziyaret saatleri', en: 'When people visit' },
  'an.page': { tr: 'Sayfa', en: 'Page' },
  'an.views': { tr: 'Görüntüleme', en: 'Views' },
  'an.avgTime': { tr: 'Ort. süre', en: 'Avg. time' },
  'an.avgScroll': { tr: 'Ort. kaydırma', en: 'Avg. scroll' },
  'an.entries': { tr: 'Giriş', en: 'Entries' },
  'an.exitRate': { tr: 'Çıkış oranı', en: 'Exit rate' },
  'an.choosePage': { tr: 'Sayfa seçin', en: 'Choose a page' },
  'an.sectionsTitle': { tr: 'Bölümlerde geçen süre', en: 'Time spent per section' },
  'an.sectionsLead': {
    tr: 'Sayfanın her bölümü ekranda ne kadar kaldı ve ziyaretçilerin ne kadarı o bölüme ulaştı.',
    en: 'How long each section of the page was on screen, and what share of views reached it.',
  },
  'an.section': { tr: 'Bölüm', en: 'Section' },
  'an.reach': { tr: 'Ulaşan', en: 'Reached' },
  'an.scrollTitle': { tr: 'Kaydırma derinliği', en: 'Scroll depth' },
  'an.actions': { tr: 'Aksiyonlar', en: 'Actions' },
  'an.action': { tr: 'Aksiyon', en: 'Action' },
  'an.count': { tr: 'Adet', en: 'Count' },
  'an.inSessions': { tr: 'Oturumda', en: 'In sessions' },
  'an.funnel.investor': { tr: 'Yatırımcı hunisi', en: 'Investor funnel' },
  'an.funnel.designer': { tr: 'Villa editörü hunisi', en: 'Villa editor funnel' },
  'an.funnel.contact': { tr: 'İletişim formu hunisi', en: 'Contact form funnel' },
  'funnel.visit': { tr: 'Siteye geldi', en: 'Visited' },
  'funnel.projects': { tr: 'Projelere baktı', en: 'Viewed projects' },
  'funnel.projectDetail': { tr: 'Bir projeyi açtı', en: 'Opened a project' },
  'funnel.contactIntent': { tr: 'İletişim / editöre geçti', en: 'Went to contact / editor' },
  'funnel.converted': { tr: 'Ulaştı (form, WhatsApp, e-posta)', en: 'Got in touch' },
  'funnel.editorOpened': { tr: 'Editörü açtı', en: 'Opened the editor' },
  'funnel.editorUsed': { tr: 'Editörü kullandı', en: 'Used the editor' },
  'funnel.sendOpened': { tr: '"Ekibe gönder"i açtı', en: 'Opened "Send to the team"' },
  'funnel.sent': { tr: 'Gönderdi', en: 'Sent it' },
  'funnel.contactPage': { tr: 'İletişim sayfasına geldi', en: 'Reached contact page' },
  'funnel.formTouched': { tr: 'Forma dokundu', en: 'Engaged with the form' },
  'funnel.formSent': { tr: 'Formu gönderdi', en: 'Sent the form' },
  'an.dropoff': { tr: 'kayıp', en: 'drop-off' },
  'cta.whatsapp': { tr: 'WhatsApp tıklaması', en: 'WhatsApp click' },
  'cta.email': { tr: 'E-posta tıklaması', en: 'E-mail click' },
  'cta.phone': { tr: 'Telefon tıklaması', en: 'Phone click' },
  'cta.contact_submit': { tr: 'İletişim formu gönderildi', en: 'Contact form sent' },
  'cta.design_send': { tr: 'Villa tasarımı gönderildi', en: 'Villa design sent' },
  'cta.design_send_open': { tr: 'Villa "Gönder" paneli açıldı', en: 'Villa "Send" panel opened' },
  'an.heatmapLead': {
    tr: 'Tıklamaların sayfada nereye düştüğü. Sağdaki çubuk ziyaretçilerin ne kadarının o derinliğe indiğini gösterir.',
    en: 'Where clicks land on the page. The bar on the right shows what share of visitors scrolled that far.',
  },
  'an.desktop': { tr: 'Masaüstü', en: 'Desktop' },
  'an.mobile': { tr: 'Mobil', en: 'Mobile' },
  'an.clicks': { tr: 'tıklama', en: 'clicks' },
  'an.topClicked': { tr: 'En çok tıklananlar', en: 'Most clicked' },
  'an.noClicks': { tr: 'Bu sayfada bu cihaz için tıklama yok', en: 'No clicks on this page for this device' },
  'an.sessionStart': { tr: 'Başlangıç', en: 'Started' },
  'an.duration': { tr: 'Etkin süre', en: 'Engaged' },
  'an.pages': { tr: 'Sayfa', en: 'Pages' },
  'an.entry': { tr: 'Giriş sayfası', en: 'Entry page' },
  'an.source': { tr: 'Kaynak', en: 'Source' },
  'an.device': { tr: 'Cihaz', en: 'Device' },
  'an.country': { tr: 'Ülke', en: 'Country' },
  'an.converted': { tr: 'Dönüştü', en: 'Converted' },
  'an.journey': { tr: 'Ziyaretçi yolculuğu', en: 'Visitor journey' },
  'an.onlyConverted': { tr: 'Sadece dönüşenler', en: 'Converted only' },
  'an.ev.session_start': { tr: 'Oturum başladı', en: 'Session started' },
  'an.ev.page_view': { tr: 'Sayfa açıldı', en: 'Opened page' },
  'an.ev.page_leave': { tr: 'Sayfadan ayrıldı', en: 'Left page' },
  'an.ev.section_view': { tr: 'Bölümde kaldı', en: 'Stayed on section' },
  'an.ev.click': { tr: 'Tıkladı', en: 'Clicked' },
  'an.ev.cta': { tr: 'Aksiyon', en: 'Action' },
  'an.ev.project_view': { tr: 'Proje görüntüledi', en: 'Viewed project' },
  'an.ev.configurator': { tr: 'Villa editörü', en: 'Villa editor' },
  'an.scrolled': { tr: 'kaydırdı', en: 'scrolled' },
  'an.weekdays': { tr: 'Pzt,Sal,Çar,Per,Cum,Cmt,Paz', en: 'Mon,Tue,Wed,Thu,Fri,Sat,Sun' },
};

@Injectable({ providedIn: 'root' })
export class AdminI18n {
  private readonly doc = inject(DOCUMENT);
  readonly lang = signal<AdminLang>(this.initial());

  t(key: string | Label): string {
    const lang = this.lang();
    if (typeof key !== 'string') return key[lang];
    return DICT[key]?.[lang] ?? key;
  }

  set(lang: AdminLang): void {
    this.lang.set(lang);
    try {
      this.doc.defaultView?.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* not remembered */
    }
  }

  private initial(): AdminLang {
    try {
      const v = this.doc.defaultView?.localStorage.getItem(STORAGE_KEY);
      if (v === 'tr' || v === 'en') return v;
    } catch {
      /* fall through */
    }
    return (this.doc.defaultView?.navigator.language ?? '').startsWith('tr') ? 'tr' : 'en';
  }
}

/** `{{ 'nav.texts' | at }}`, or a `Label` object from a collection schema. */
@Pipe({ name: 'at', pure: false })
export class AdminTranslatePipe implements PipeTransform {
  private readonly i18n = inject(AdminI18n);
  transform(key: string | Label | undefined | null): string {
    return key ? this.i18n.t(key) : '';
  }
}
