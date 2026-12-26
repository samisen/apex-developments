import { DOCUMENT, Injectable, Pipe, PipeTransform, inject, signal } from '@angular/core';
import { ApiError } from '../core/backend/api';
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
  'nav.content': { tr: 'İçerik', en: 'Content' },
  'nav.texts': { tr: 'Sitedeki metinler', en: 'Site texts' },
  'nav.media': { tr: 'Medya', en: 'Media' },
  'nav.brand': { tr: 'Marka ve iletişim', en: 'Brand & contact' },
  'nav.analytics': { tr: 'İstatistik', en: 'Statistics' },
  'nav.settings': { tr: 'Ayarlar', en: 'Settings' },
  'shell.viewSite': { tr: 'Siteyi aç', en: 'Open site' },
  'shell.signOut': { tr: 'Çıkış', en: 'Sign out' },
  'shell.export': { tr: 'Yedek indir', en: 'Export' },
  'shell.import': { tr: 'Yedek yükle', en: 'Import' },
  'shell.exported': { tr: 'Değişiklikler dosyaya indirildi', en: 'Changes downloaded' },
  'shell.imported': { tr: 'Yedekteki içerik yüklendi', en: 'Changes imported' },
  'shell.importFailed': { tr: 'Bu dosya bir panel yedeği değil', en: 'That file is not a panel export' },
  'shell.localMode': { tr: 'Yerel önizleme: değişiklikler, talepler ve istatistikler yalnızca bu tarayıcıda saklanır. Canlı sitede herkes için kaydedilir.', en: 'Local preview: changes, enquiries and statistics are kept in this browser only. On the live site they are saved for everyone.' },

  // login
  'login.title': { tr: 'Yönetim paneline giriş', en: 'Sign in to the admin panel' },
  'login.password': { tr: 'Şifre', en: 'Password' },
  'login.submit': { tr: 'Giriş yap', en: 'Sign in' },
  'login.wrong': { tr: 'Şifre yanlış', en: 'Wrong password' },
  'login.note': { tr: 'Yerel önizleme: şifre, bu bilgisayardaki .env dosyasında yazan ADMIN_PASSWORD değeridir.', en: 'Local preview: the password is ADMIN_PASSWORD in the .env file on this computer.' },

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

  // content
  'overview.lastSaved': { tr: 'Son kayıt', en: 'Last saved' },
  'overview.never': { tr: 'Henüz değişiklik yok', en: 'No changes yet' },

  // texts
  'texts.title': { tr: 'Sitedeki metinler', en: 'Site texts' },
  'texts.lead': { tr: 'Sitedeki her cümle burada, üç dilde. Bir satıra tıklayıp düzenleyin; boş bırakılan dilde İngilizcesi görünür.', en: 'Every sentence on the site, in all three languages. Click a row to edit; an empty language falls back to English.' },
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
  'media.videoNote': { tr: 'Videolar için bir .mp4 adresi yapıştırın; video dosyası yüklenemiyor.', en: 'For videos, paste the address of an .mp4 file; video files cannot be uploaded.' },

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
  'settings.title': { tr: 'Ayarlar', en: 'Settings' },
  'settings.where': { tr: 'Veriler nerede?', en: 'Where is the data?' },
  'settings.localBody': { tr: 'Yerel önizlemede değişiklikler, talepler ve istatistikler yalnızca bu tarayıcıda saklanır. Tarayıcı verileri silinirse kaybolur; önemli değişikliklerden sonra yedek indirin. İndirdiğiniz yedek canlı sitenin paneline yüklenebilir.', en: 'In this local preview, changes, enquiries and statistics are kept in this browser only. Clearing browser data loses them, so export after important changes. The export can be imported into the live site’s panel.' },
  'settings.exportBody': { tr: 'Bütün içerik değişikliklerini, yüklenen fotoğraflarla birlikte tek dosyaya indirir.', en: 'Downloads every content change, uploads included, as one file.' },
  'settings.importBody': { tr: 'İndirilmiş bir yedeği yükler. Şu anki değişikliklerin yerini alır.', en: 'Loads an export, replacing the changes here.' },
  'settings.resetContent': { tr: 'Tüm içerik değişikliklerini sil', en: 'Discard all content changes' },
  'settings.resetContentBody': { tr: 'Site ilk haline döner. Önce yedek indirmeniz önerilir.', en: 'Returns the site to how it first was. Export first.' },
  'settings.resetDone': { tr: 'Tüm değişiklikler silindi', en: 'All changes discarded' },
  'settings.analyticsData': { tr: 'İstatistik verisi', en: 'Analytics data' },
  'settings.eventCount': { tr: 'kayıtlı olay', en: 'events stored' },
  'settings.clearAnalytics': { tr: 'Tüm istatistikleri sil', en: 'Delete all analytics' },

  // analytics
  'an.title': { tr: 'İstatistik', en: 'Statistics' },
  'an.localNote': { tr: 'Yerel önizleme: sayılar yalnızca bu tarayıcıdan yapılan ziyaretleri içerir.', en: 'Local preview: the numbers include only visits made from this browser.' },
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
  'nav.seo': { tr: 'Google ve paylaşım', en: 'Google and sharing' },
  'nav.enquiries': { tr: 'Talepler', en: 'Enquiries' },
  'login.too-many': { tr: 'Çok fazla yanlış şifre girildi. 15 dakika sonra yeniden deneyin.', en: 'Too many wrong passwords. Try again in 15 minutes.' },
  'login.not-configured': { tr: 'Panel girişi henüz açılmadı: Cloudflare’de ADMIN_PASSWORD tanımlanmalı.', en: 'Admin sign-in is not switched on yet: set ADMIN_PASSWORD in Cloudflare.' },
  'login.offline': { tr: 'Sunucuya ulaşılamadı. Bağlantınızı kontrol edip yeniden deneyin.', en: 'The server did not answer. Check your connection and try again.' },
  'problem.conflict': { tr: 'Siz düzenlerken başka biri kaydetti. Sayfayı yenileyip değişikliğinizi yeniden yapın.', en: 'Someone else saved while you were editing. Reload the page and make your change again.' },
  'problem.401': { tr: 'Oturumunuz sona erdi. Yeniden giriş yapın.', en: 'Your session has ended. Please sign in again.' },
  'problem.no-storage': { tr: 'Fotoğraf deposu bağlı değil, bu yüzden yükleme yapılamıyor.', en: 'Photo storage is not connected, so uploads are not possible.' },
  'problem.in-use': { tr: 'Bu fotoğraf sitede kullanılıyor. Önce kullanıldığı yerden kaldırın.', en: 'This photo is used on the site. Take it off the page first.' },
  'problem.too-big': { tr: 'Dosya çok büyük.', en: 'The file is too large.' },
  'problem.not-image': { tr: 'Bu tür dosya yüklenemiyor. JPG, PNG veya WebP seçin.', en: 'This kind of file cannot be uploaded. Choose a JPG, PNG or WebP.' },
  'problem.other': { tr: 'İşlem tamamlanamadı. Bağlantınızı kontrol edip yeniden deneyin.', en: 'That did not work. Check your connection and try again.' },
  'content.lead': { tr: 'Sitedeki metinler, fiyatlar ve fotoğraflar.', en: 'Text, prices and photos across the site.' },
  'content.editOnSite': { tr: 'Sitede düzenle', en: 'Edit on the site' },
  'content.main': { tr: 'Projeler ve yazılar', en: 'Projects and articles' },
  'content.site': { tr: 'Bütün site', en: 'Whole site' },
  'content.parts': { tr: 'Sayfa bölümleri', en: 'Page sections' },
  'content.texts': { tr: 'Sitedeki her cümle, üç dilde', en: 'Every sentence on the site, in three languages' },
  'content.brand': { tr: 'Şirket adı, telefon, WhatsApp, e-posta, adres', en: 'Company name, phone, WhatsApp, email, address' },
  'content.projects': { tr: 'fiyatlar, fotoğraflar, getiri, ilerleme', en: 'prices, photos, yield, progress' },
  'content.areas': { tr: 'Bali haritası ve lokasyonlar', en: 'the Bali map and locations' },
  'content.insights': { tr: 'Insights sayfasındaki yazılar', en: 'articles on the Insights page' },
  'content.heroSlides': { tr: 'ana sayfanın büyük fotoğrafları', en: 'the large photos on the home page' },
  'content.ownerProfiles': { tr: 'kimler için inşa ediyoruz', en: 'who we build for' },
  'content.process': { tr: 'inşa sürecinin adımları', en: 'the steps of a build' },
  'content.testimonials': { tr: 'müşteri yorumları', en: 'what clients say' },
  'content.faqs': { tr: 'sık sorulan sorular', en: 'frequently asked questions' },
  'content.marketYields': { tr: 'karşılaştırma tablosu', en: 'the comparison table' },
  'enq.lead': { tr: 'İletişim formundan ve villa tasarımından gelen mesajlar. Her biri ekibe e-postayla da gider.', en: 'Messages from the contact form and the villa editor. Each one is also emailed to the team.' },
  'enq.leadLocal': { tr: 'İletişim formundan ve villa tasarımından gelen mesajlar. Yerel önizlemede yalnızca bu tarayıcıdan gönderilenler görünür, e-posta gitmez.', en: 'Messages from the contact form and the villa editor. This local preview shows only those sent from this browser, and no email goes out.' },
  'enq.next': { tr: 'Yenilenmesine', en: 'Refreshes in' },
  'enq.none': { tr: 'Henüz talep yok. Biri sitedeki formu gönderince burada görünür.', en: 'No enquiries yet. When someone sends a form on the site, it appears here.' },
  'enq.loading': { tr: 'Yükleniyor…', en: 'Loading…' },
  'enq.unread': { tr: 'okunmadı', en: 'unread' },
  'enq.view': { tr: 'Aç', en: 'View' },
  'enq.reads': { tr: 'Sitede kullandığı dil', en: 'Reads the site in' },
  'enq.reply': { tr: 'E-postayla yanıtla', en: 'Reply by email' },
  'enq.openDesign': { tr: 'Tasarımı aç', en: 'Open the design' },
  'enq.markUnread': { tr: 'Okunmadı yap', en: 'Mark as unread' },
  'enq.notMailed': { tr: 'Bu talebin e-posta bildirimi gitmedi.', en: 'The email notification for this one did not go out.' },
  'enq.message': { tr: 'Mesaj', en: 'Message' },
  'enq.design': { tr: 'Tasarım', en: 'The design' },
  'enq.details': { tr: 'Ayrıntılar', en: 'Details' },
  'enq.askTitle': { tr: 'Bu talep silinsin mi?', en: 'Delete this message?' },
  'enq.askBody': { tr: 'Listeden kalıcı olarak silinir. Ekibe giden e-posta posta kutusunda kalır.', en: 'It is removed from this list for good. The email the team received stays in the mailbox.' },
  'enq.askBodyLocal': { tr: 'Listeden kalıcı olarak silinir.', en: 'It is removed from this list for good.' },
  'seo.lead': { tr: 'Sayfaların Google’da ve bağlantısı paylaşıldığında nasıl göründüğü. Boş bıraktığınız alanda otomatik metin kullanılır. Google sitenin İngilizcesini okuduğu için metinler İngilizce yazılır.', en: 'How each page looks in Google and when its link is shared. Leave a field empty to use the automatic text. Search engines read the English site, so write in English.' },
  'seo.private': { tr: 'Site henüz herkese açık değil, bu yüzden Google’dan listelememesi isteniyor. Yazdıklarınız açılışta kullanılır.', en: 'The site is not public yet, so Google is asked not to list it. What you write here is ready for the launch.' },
  'seo.own': { tr: 'Sizin metniniz', en: 'Your text' },
  'seo.auto': { tr: 'Otomatik', en: 'Automatic' },
  'seo.title': { tr: 'Başlık', en: 'Title' },
  'seo.description': { tr: 'Açıklama', en: 'Description' },
  'seo.photo': { tr: 'Paylaşım fotoğrafı', en: 'Photo for shared links' },
  'seo.autoPhoto': { tr: 'Otomatik fotoğrafı kullan', en: 'Use the automatic photo' },
  'seo.inGoogle': { tr: 'Google’da', en: 'In Google' },
  'seo.shared': { tr: 'WhatsApp’ta veya sosyal medyada', en: 'On WhatsApp or social media' },
  'seo.others': { tr: 'Projeler ve yazılar kendi başlıklarını, özetlerini ve fotoğraflarını kullanır; onları İçerik bölümünden düzenleyin.', en: 'Projects and articles use their own title, summary and photo; edit those under Content.' },
  'seo.site': { tr: 'Bütün site', en: 'Whole site' },
  'seo.sitePhoto': { tr: 'Genel paylaşım fotoğrafı', en: 'General sharing photo' },
  'seo.sitePhotoHelp': { tr: 'Kendi fotoğrafı olmayan sayfalar için.', en: 'For pages without a photo of their own.' },
  'seo.codeHelp': { tr: 'İnsanların siteyi Google’da nasıl bulduğunu gösteren ücretsiz rapor. Orada “HTML etiketi”ni seçip etiketi buraya yapıştırın.', en: 'Google’s free report on how people find the site. Choose “HTML tag” there and paste the tag here.' },
  'seo.savedNote': { tr: 'Kaydedildi. Google yeni metni bir sonraki site güncellemesinde görür.', en: 'Saved. Search engines get the new text with the next site update.' },
  'seo.leave': { tr: 'Kaydedilmemiş değişiklikler silinsin mi?', en: 'Leave without saving your changes?' },
  'edit.toolbar': { tr: 'Site düzenleyici', en: 'Site editor' },
  'edit.start': { tr: 'Bu sayfayı düzenle', en: 'Edit this page' },
  'edit.panel': { tr: 'Panel', en: 'Admin' },
  'edit.exit': { tr: 'Çık', en: 'Exit' },
  'edit.page': { tr: 'Sayfa', en: 'Page' },
  'edit.pages': { tr: 'Sayfalar', en: 'Pages' },
  'edit.projects': { tr: 'Projeler', en: 'Projects' },
  'edit.insights': { tr: 'Yazılar', en: 'Articles' },
  'edit.saving': { tr: 'Kaydediliyor…', en: 'Saving…' },
  'edit.failed': { tr: 'Kaydedilemedi. Yeniden deneyin.', en: 'Could not save. Please try again.' },
  'edit.conflict': { tr: 'Siz düzenlerken başka biri kaydetti. Sayfayı yenileyip yeniden deneyin.', en: 'Someone else saved while you were editing. Reload the page and try again.' },
  'edit.unsaved': { tr: 'kaydedilmemiş değişiklik', en: 'unsaved changes' },
  'edit.savedLive': { tr: 'Kaydedildi, yayında', en: 'Saved and live' },
  'edit.savedHere': { tr: 'Bu tarayıcıya kaydedildi', en: 'Saved in this browser' },
  'edit.fields': { tr: 'Liste', en: 'Fields' },
  'edit.discard': { tr: 'Vazgeç', en: 'Discard' },
  'edit.none': { tr: 'Değişiklik yok', en: 'No changes' },
  'edit.leaveTitle': { tr: 'Değişiklikler kaydedilsin mi?', en: 'Save your changes?' },
  'edit.leaveBody': { tr: 'değişiklik henüz kaydedilmedi.', en: 'changes have not been saved.' },
  'edit.leaveDiscard': { tr: 'Kaydetmeden çık', en: 'Discard and exit' },
  'edit.leaveStay': { tr: 'Düzenlemeye devam et', en: 'Keep editing' },
  'edit.leaveSave': { tr: 'Kaydet ve çık', en: 'Save and exit' },
  'edit.all': { tr: 'Tüm liste', en: 'All fields' },
  'edit.photo': { tr: 'Fotoğraf', en: 'Photo' },
  'edit.text': { tr: 'Metin', en: 'Text' },
  'edit.photoShared': { tr: 'Bu fotoğraf sitede birden çok yerde kullanılıyor; hepsinde değişir.', en: 'This photo is used in more than one place; it changes in all of them.' },
  'edit.choose': { tr: 'Fotoğraf seç', en: 'Choose photo' },
  'edit.undo': { tr: 'Geri al', en: 'Undo' },
  'edit.default': { tr: 'Orijinale dön', en: 'Reset to default' },
  'edit.values': { tr: '{süslü parantez} içindeki sözcüklerin yerine sayı veya isim gelir; onları olduğu gibi bırakın.', en: 'Words in {curly brackets} are filled in with a number or name; leave them as they are.' },
  'edit.onPage': { tr: 'Bu sayfada', en: 'On this page' },
  'edit.hint': { tr: 'Sayfadaki bir metne veya fotoğrafa tıklayın ya da buradan seçin.', en: 'Click any text or photo on the page, or choose it here.' },
  'edit.figures': { tr: 'Fiyatları ve diğer bilgileri düzenle', en: 'Edit prices and other details' },
  'edit.notSaved': { tr: 'Değişti, kaydedilmedi', en: 'Changed, not saved' },
  'settings.cloudBody': { tr: 'Değişiklikler, talepler, istatistikler ve fotoğraflar sitenin Cloudflare hesabında saklanır ve bütün ziyaretçilere yansır. Son 100 kayıt veritabanında tutulur.', en: 'Changes, enquiries, statistics and photos are kept in the site’s Cloudflare account and reach every visitor. The last 100 saved versions are kept in the database.' },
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

  /** What to tell the team when something could not be done. */
  problem(e: unknown): string {
    const reason = e instanceof ApiError ? (e.status === 401 ? '401' : e.message) : e instanceof Error ? e.message : '';
    return this.t(`problem.${reason}` in DICT ? `problem.${reason}` : 'problem.other');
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
