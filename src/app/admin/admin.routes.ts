import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { provideNzIconsPatch } from 'ng-zorro-antd/icon';
import {
  BarChartOutline, BgColorsOutline, CloudDownloadOutline, CloudUploadOutline, CopyOutline,
  DashboardOutline, DatabaseOutline, DeleteOutline, EditOutline, ExportOutline, EyeOutline,
  FileTextOutline, FireOutline, FontSizeOutline, FunnelPlotOutline, HistoryOutline, IdcardOutline,
  LinkOutline, LogoutOutline, OrderedListOutline, PictureOutline, ReloadOutline, RollbackOutline,
  SaveOutline, SettingOutline, UndoOutline, UnorderedListOutline, UploadOutline, UserOutline,
  VideoCameraOutline, LockOutline, ArrowUpOutline, ArrowDownOutline, ExperimentOutline,
} from '@ant-design/icons-angular/icons';
import { AdminAuthService } from './admin-auth.service';

const signedIn = () => {
  const auth = inject(AdminAuthService);
  return auth.signedIn() || inject(Router).createUrlTree(['/admin/login']);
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
        VideoCameraOutline, LockOutline, ArrowUpOutline, ArrowDownOutline, ExperimentOutline,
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
          { path: '', loadComponent: () => import('./overview').then((m) => m.OverviewPage), title: 'Admin' },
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
            path: 'analytics',
            loadComponent: () => import('./analytics/analytics-page').then((m) => m.AnalyticsPage),
            title: 'Admin · Analytics',
          },
        ],
      },
    ],
  },
];
