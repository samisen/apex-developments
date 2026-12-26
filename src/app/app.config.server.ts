import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import en from '../../public/i18n/en.json';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { BuildContentStore } from './core/cms/build-content-store';
import { ContentStore } from './core/cms/content-store';
import { DICTIONARY_LOADER } from './core/i18n';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: ContentStore, useClass: BuildContentStore },
    // the finished pages are in English; a visitor's own language is put in by the browser
    { provide: DICTIONARY_LOADER, useValue: async () => en },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
