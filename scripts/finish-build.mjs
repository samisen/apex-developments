/**
 * Runs after `ng build` (npm run build) and turns Angular's output into what
 * Cloudflare Pages should serve:
 *
 *  - /projects/x/index.html becomes /projects/x.html, so the page's address
 *    has no trailing slash and matches its canonical link
 *  - 404.html, which Cloudflare sends (with a real 404) for unknown addresses
 *  - admin-app.html, the empty page the admin panel starts from (see _redirects)
 *  - robots.txt and sitemap.xml
 *  - the Content-Security-Policy header, which lists our inline scripts
 *
 * Then it checks every page and stops the build if one is missing its title,
 * description, address or heading, so a broken page is never published.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const OUT = 'dist/apex-developments/browser';
const SITE = `https://${/SITE_HOST = '([^']+)'/.exec(readFileSync('src/app/core/site/hosts.ts', 'utf8'))[1]}`;
const at = (...p) => join(OUT, ...p);
const read = (f) => readFileSync(f, 'utf8');

// the site's address is also written in these; a forgotten one would send people to the wrong place
const host = new URL(SITE).host;
for (const [f, text] of [['src/index.html', `admin.${host}`], ['src/index.html', host.replaceAll('.', '\\.')], ['public/_headers', `https://admin.${host}/`]]) {
  if (!readFileSync(f, 'utf8').includes(text)) throw new Error(`${f} does not mention ${text}: the site's address is ${host} in core/site/hosts.ts`);
}

// ---- file names ----
const redirects = read(at('_redirects')).split('\n').filter((l) => /^\/\S+ \S+ 301/.test(l)).map((l) => l.split(' ')[0]);
// Angular writes a small page for each old address; _redirects answers those with a real 301
for (const r of redirects) if (!r.includes('*')) rmSync(at(r, 'index.html'), { force: true });
for (const f of readdirSync(OUT, { recursive: true }).map(String)) {
  if (!f.endsWith('/index.html')) continue;
  renameSync(at(f), at(`${dirname(f)}.html`));
  if (!readdirSync(at(dirname(f))).length) rmSync(at(dirname(f)), { recursive: true });
}
if (existsSync(at('index.csr.html'))) renameSync(at('index.csr.html'), at('admin-app.html'));

// ---- pages ----
const files = readdirSync(OUT, { recursive: true }).map(String).filter((f) => f.endsWith('.html'));
const problems = [];
const listed = [];
const hashes = new Set();
let open = 0;
for (const f of files) {
  let html = read(at(f));
  // Cloudflare would otherwise rewrite email addresses, and Angular could not take the page over
  html = html.replace(/<body([^>]*)>/, '<body$1><!--email_off-->').replace('</body>', '<!--/email_off--></body>');
  writeFileSync(at(f), html);
  for (const [, attrs, code] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (code && !/type="application\/(ld\+)?json"/.test(attrs)) hashes.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  }
  if (f === 'admin-app.html' || f === '404.html') continue;

  const path = f === 'index.html' ? '/' : `/${relative('.', f).slice(0, -5)}`;
  const get = (re) => re.exec(html)?.[1] ?? '';
  const canonical = get(/<link rel="canonical" href="([^"]+)"/);
  const need = {
    title: get(/<title>([^<]+)/),
    description: get(/<meta name="description" content="([^"]+)/),
    'share photo': get(/<meta property="og:image" content="([^"]+)/),
    'structured data': get(/(application\/ld\+json)/),
    'one h1': (html.match(/<h1[\s>]/g) ?? []).length === 1,
    [`address ${SITE}${path}`]: canonical === SITE + path,
  };
  for (const [what, ok] of Object.entries(need)) if (!ok) problems.push(`${path}: no ${what}`);
  if (/<meta name="robots" content="index/.test(html)) {
    open++;
    listed.push({ loc: canonical });
  }
}
const written = Object.keys(JSON.parse(read(join(OUT, '../prerendered-routes.json'))).routes);
for (const r of written) {
  if (!redirects.includes(r) && !existsSync(at(r === '/' ? 'index.html' : `${r}.html`))) problems.push(`${r} was not written`);
}
for (const f of ['404.html', 'admin-app.html']) if (!existsSync(at(f))) problems.push(`${f} was not written`);
if (problems.length) {
  console.error(`\nThe pages are not ready to publish:\n  ${problems.join('\n  ')}\n`);
  process.exit(1);
}

// ---- search engines ----
if (open) {
  writeFileSync(
    at('sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed
      .sort((a, b) => a.loc.localeCompare(b.loc))
      .map((u) => `  <url><loc>${u.loc}</loc></url>`)
      .join('\n')}\n</urlset>\n`,
  );
  writeFileSync(at('robots.txt'), `User-agent: *\nDisallow: /api/\nDisallow: /admin\n\nSitemap: ${SITE}/sitemap.xml\n`);
} else {
  // not launched: crawlers may look, and every page tells them not to list it (blocking them would hide that)
  writeFileSync(at('robots.txt'), 'User-agent: *\nAllow: /\n');
}

// ---- headers ----
const headers = read(at('_headers'));
if (!headers.includes('INLINE_SCRIPTS')) throw new Error('_headers has no INLINE_SCRIPTS');
const finished = headers.replaceAll('INLINE_SCRIPTS', [...hashes].join(' '));
// Cloudflare ignores longer lines, which would silently drop the policy
if (finished.split('\n').some((l) => l.length > 2000)) throw new Error('A line in _headers is over 2,000 characters');
writeFileSync(at('_headers'), finished);

console.log(`\n${files.length} pages checked. ${open ? `${open} listed in sitemap.xml.` : 'Not launched: no page is open to search engines.'}`);
