import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { provideNzIconsPatch } from 'ng-zorro-antd/icon';
import {
  BarChartOutline, BgColorsOutline, CloudDownloadOutline, CloudUploadOutline, CopyOutline,
  DashboardOutline, DatabaseOutline, DeleteOutline, EditOutline, ExportOutline, EyeOutline,
  FileTextOutline, FireOutline, FontSizeOutline, FunnelPlotOutline, HistoryOutline, IdcardOutline,
  LinkOutline, LogoutOutline, OrderedListOutline, PictureOutline, ReloadOutline, RollbackOutline,
  SaveOutline, SettingOutline, UndoOutline, UnorderedListOutline, UploadOutline, UserOutline,
  VideoCameraOutline, LockOutline, ArrowUpOutline, ArrowDownOutline, ExperimentOutline, InboxOutline, GlobalOutline,
} from '@ant-design/icons-angular/icons';
import { AdminAuthService } from './admin-auth.service';

const signedIn: CanActivateFn = async (_, state) => {
  const auth = inject(AdminAuthService);
  const router = inject(Router);
  await auth.ready;
  return auth.signedIn() || router.createUrlTree(['/admin/login'], { queryParams: state.url === '/admin' ? {} : { to: state.url } });
};

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    providers: [
      provideNzIconsPatch([
        BarChartOutline, BgColorsOutline, CloudDownloadOutline, CloudUploadOutline, CopyOutline,
        DashboardOutline, DatabaseOutline, DeleteOutline, EditOutline, ExportOutline, EyeOutline,
        FileTextOutline, FireOutline, FontSizeOutline, FunnelPlotOutline, HistoryOutline, IdcardOutline,
        LinkOutline, LogoutOutline, OrderedListOutline, PictureOutline, ReloadOutline, RollbackOutline,
        SaveOutline, SettingOutline, UndoOutline, UnorderedListOutline, UploadOutline, UserOutline,
        VideoCameraOutline, LockOutline, ArrowUpOutline, ArrowDownOutline, ExperimentOutline, InboxOutline, GlobalOutline,
      ]),
    ],
    children: [
      {
        path: 'login',
        loadComponent: () => import('./admin-login').then((m) => m.AdminLoginPage),
        title: 'Admin',
      },
      {
        path: '',
        canActivate: [signedIn],
        loadComponent: () => import('./admin-shell').then((m) => m.AdminShell),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'statistics' },
          { path: 'analytics', redirectTo: 'statistics' },
          { path: 'content', loadComponent: () => import('./content').then((m) => m.ContentPage), title: 'Admin · Content' },
          { path: 'enquiries', loadComponent: () => import('./enquiries').then((m) => m.EnquiriesPage), title: 'Admin · Enquiries' },
          {
            path: 'seo',
            loadComponent: () => import('./seo').then((m) => m.SeoPage),
            canDeactivate: [(page: { canLeave(): boolean }) => page.canLeave()],
            title: 'Admin · Google',
          },
          { path: 'texts', loadComponent: () => import('./texts').then((m) => m.TextsPage), title: 'Admin · Texts' },
          { path: 'media', loadComponent: () => import('./media').then((m) => m.MediaPage), title: 'Admin · Media' },
          { path: 'brand', loadComponent: () => import('./brand-settings').then((m) => m.BrandSettingsPage), title: 'Admin · Brand' },
          { path: 'settings', loadComponent: () => import('./settings').then((m) => m.SettingsPage), title: 'Admin · Settings' },
          {
            path: 'content/:collection',
            loadComponent: () => import('./collection-list').then((m) => m.CollectionListPage),
            title: 'Admin · Content',
          },
          {
            path: 'content/:collection/:id',
            loadComponent: () => import('./collection-editor').then((m) => m.CollectionEditorPage),
            title: 'Admin · Edit',
          },
          {
            path: 'statistics',
            loadComponent: () => import('./analytics/analytics-page').then((m) => m.AnalyticsPage),
            title: 'Admin · Statistics',
          },
        ],
      },
    ],
  },
];
