import { BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { config } from './app/app.config.server';

/** Runs the site without a browser, during the build, to write every page as finished HTML. */
export default (context: BootstrapContext) => bootstrapApplication(App, config, context);
