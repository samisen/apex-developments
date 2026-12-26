/**
 * The site and the team's side of it have an address each, and both serve the
 * same files. The team signs in, edits pages and reads statistics on the admin
 * address only, so the public address never holds a sign-in.
 *
 * The domain comes from the company's email address (core/brand.ts). If the
 * site goes live on another one, change it here, in src/index.html, in
 * public/_headers and in scripts/finish-build.mjs; the build stops when those
 * do not agree.
 *
 * The server reads this file too, so it must not need Angular.
 */
export const SITE_HOST = 'apexdevelopments.id';
export const ADMIN_HOST = `admin.${SITE_HOST}`;
export const SITE_URL = `https://${SITE_HOST}`;

/** Where visitors come: nobody signs in or edits here. */
export const isVisitorHost = (hostname: string): boolean => hostname === SITE_HOST || hostname === `www.${SITE_HOST}`;

/** Every page of the panel is under /admin; src/index.html and public/_redirects rely on that. */
export const isAdminPath = (path: string): boolean => /^\/admin(\/|$|[?#])/.test(path);

/** The site as visitors see it, from a page of the panel. */
export const visitorUrl = (hostname: string): string => (hostname === ADMIN_HOST ? `${SITE_URL}/` : './');
