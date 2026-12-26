/**
 * Runs after `npm run build` and makes the finished site work as a demo on
 * GitHub Pages (npm run build:demo, .github/workflows/demo.yml).
 *
 * A project's demo lives in a folder, https://name.github.io/apex-developments/,
 * so every address that starts with / gets that folder in front, <base> included. There is no server behind it: like
 * on localhost, the panel, enquiries and statistics stay in each visitor's own
 * browser (backendEnabled in core/backend/api.ts), and no email is sent.
 */
import { copyFileSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'dist/apex-developments/browser';
const base = `/${(process.env.GITHUB_REPOSITORY ?? 'apex-developments').split('/').pop()}/`;

let pages = 0;
for (const f of readdirSync(OUT, { recursive: true }).map(String)) {
  const at = join(OUT, f);
  if (f.endsWith('.html')) {
    const html = readFileSync(at, 'utf8');
    if (!html.includes('<base href="/">')) throw new Error(`${f} has no <base href="/">`);
    if (/<meta name="robots" content="index/.test(html)) throw new Error('The demo is for a site that is not launched; search engines would list it twice.');
    writeFileSync(at, html.replace(/ (href|src)="\/(?!\/)/g, ` $1="${base}`).replaceAll('url(/', `url(${base}`));
    pages++;
  } else if (f.endsWith('.css')) {
    writeFileSync(at, readFileSync(at, 'utf8').replace(/url\((['"]?)\/(?!\/)/g, `url($1${base}`));
  }
}

// GitHub Pages sends 404.html for every address without a file, such as the panel's; the app then opens the right page
copyFileSync(join(OUT, 'admin-app.html'), join(OUT, '404.html'));
// only Cloudflare reads these
for (const f of ['_headers', '_redirects']) rmSync(join(OUT, f), { force: true });
writeFileSync(join(OUT, '.nojekyll'), '');

console.log(`${pages} pages ready for a demo at ${base}`);
