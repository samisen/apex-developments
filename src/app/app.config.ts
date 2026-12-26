import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  NavigationError,
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withEnabledBlockingInitialNavigation,
  withInMemoryScrolling,
  withNavigationErrorHandler,
} from '@angular/router';
import { provideNzI18n, en_US } from 'ng-zorro-antd/i18n';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { I18nService, LocalisedTitleStrategy } from './core/i18n';
import { CmsService } from './core/cms/cms.service';
import { backendEnabled } from './core/backend/api';
import { CloudContentStore, ContentStore, LocalContentStore } from './core/cms/content-store';
import { AnalyticsStore, CloudAnalyticsStore, LocalAnalyticsStore } from './core/analytics/analytics-store';
import { CloudEnquiryStore, EnquiryStore, LocalEnquiryStore } from './core/enquiries/enquiry-store';

import {
  ApartmentOutline, ArrowLeftOutline, ArrowRightOutline, AuditOutline, BankOutline,
  BulbOutline, CalendarOutline, CameraOutline, CheckCircleFill, CheckOutline,
  CheckCircleOutline, ClockCircleOutline, CloseOutline, EditOutline, UnorderedListOutline, UndoOutline, ColumnHeightOutline, CompassOutline, CompressOutline, CrownOutline,
  DeploymentUnitOutline, DollarOutline, DownOutline, EnvironmentOutline, ExpandOutline,
  ExperimentOutline, FileProtectOutline, FilterOutline, FundOutline, GlobalOutline,
  GoldOutline, HomeOutline, InstagramOutline, KeyOutline, LeftOutline, LineChartOutline,
  LinkedinOutline, MailOutline, MenuOutline, MessageOutline, PercentageOutline,
  MinusOutline, PhoneOutline, PictureOutline, PlayCircleOutline, PlusOutline, SendOutline, WarningOutline, RightOutline, RiseOutline, SafetyCertificateOutline,
  ScheduleOutline, SearchOutline, ShopOutline, SolutionOutline, StarFill, StarOutline, SwapOutline,
  TeamOutline, ThunderboltOutline, ToolOutline, UpOutline, WhatsAppOutline,
} from '@ant-design/icons-angular/icons';

import { routes } from './app.routes';

/**
 * A page of this site is a lazily loaded chunk, and a chunk that will not
 * load is almost always a stale bundle rather than a broken one: the deploy
 * replaced the files this copy of the app is asking for, and the browser is
 * still holding the old index. The router's answer to a failed import is to
 * abandon the navigation silently — which, from the other side of the
 * screen, is a link that does nothing and a page that never arrives.
 *
 * apexRepair (index.html) fetches the current files and lands where the
 * visitor was going, once per five minutes at most.
 */
function recoverFromStaleBundle(e: NavigationError): void {
  const text = String((e.error as Error | undefined)?.message ?? e.error ?? '');
  // Chrome, Firefox and Safari each word this differently
  const isImportFailure =
    /dynamically imported module|Loading chunk|ChunkLoadError|Importing a module script failed|error loading dynamically imported/i.test(
      text,
    );
  if (!isImportFailure || typeof window === 'undefined') return;
  (window as { apexRepair?: (url: string) => void }).apexRepair?.(new URL(e.url, document.baseURI).href);
}

const icons = [
  ApartmentOutline, ArrowLeftOutline, ArrowRightOutline, AuditOutline, BankOutline,
  BulbOutline, CalendarOutline, CameraOutline, CheckCircleFill, CheckOutline,
  CheckCircleOutline, ClockCircleOutline, CloseOutline, EditOutline, UnorderedListOutline, UndoOutline, ColumnHeightOutline, CompassOutline, CompressOutline, CrownOutline,
  DeploymentUnitOutline, DollarOutline, DownOutline, EnvironmentOutline, ExpandOutline,
  ExperimentOutline, FileProtectOutline, FilterOutline, FundOutline, GlobalOutline,
  GoldOutline, HomeOutline, InstagramOutline, KeyOutline, LeftOutline, LineChartOutline,
  LinkedinOutline, MailOutline, MenuOutline, MessageOutline, PercentageOutline,
  MinusOutline, PhoneOutline, PictureOutline, PlayCircleOutline, PlusOutline, SendOutline, WarningOutline, RightOutline, RiseOutline, SafetyCertificateOutline,
  ScheduleOutline, SearchOutline, ShopOutline, SolutionOutline, StarFill, StarOutline, SwapOutline,
  TeamOutline, ThunderboltOutline, ToolOutline, UpOutline, WhatsAppOutline,
];

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      // 'enabled' rather than 'top': going back should put you where you
      // were, not at the top of a page you have already read.
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      withComponentInputBinding(),
      // the finished HTML stays on screen until the first page is ready to replace it
      withEnabledBlockingInitialNavigation(),
      withNavigationErrorHandler(recoverFromStaleBundle),
    ),
    provideNzI18n(en_US),
    provideNzIcons(icons),
    { provide: TitleStrategy, useClass: LocalisedTitleStrategy },
    // Where the panel's changes, the forms' messages and the statistics are
    // kept: on Cloudflare, or in this browser when running on localhost.
    { provide: ContentStore, useFactory: () => (backendEnabled() ? new CloudContentStore() : new LocalContentStore()) },
    { provide: AnalyticsStore, useFactory: () => (backendEnabled() ? new CloudAnalyticsStore() : new LocalAnalyticsStore()) },
    { provide: EnquiryStore, useFactory: () => (backendEnabled() ? new CloudEnquiryStore() : new LocalEnquiryStore()) },
    // The panel's changes are laid over the shipped content first, then the
    // copy is loaded with its edits merged in — both before the first view
    // renders, otherwise the visitor sees a frame of the old text or of keys.
    provideAppInitializer(async () => {
      const cms = inject(CmsService);
      const i18n = inject(I18nService);
      await cms.init();
      await i18n.init();
    }),
  ],
};
