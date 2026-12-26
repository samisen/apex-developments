import { Injectable } from '@angular/core';
import { SITE_URL } from '../site/hosts';
import { CmsDocument, MediaUpload, emptyDocument } from './cms.types';
import { ContentStore } from './content-store';

let content: Promise<CmsDocument> | undefined;

/**
 * The team's saved changes, read once per build, so the finished HTML that
 * search engines read carries them. APEX_CONTENT says where from:
 *
 *   APEX_CONTENT=live   the live site; set this in Cloudflare once the site
 *                       is connected. If it cannot be read the build stops,
 *                       and the site keeps its last good version.
 *   APEX_CONTENT=https://…/api/content   another address
 *   (not set)           the content in the code
 */
export function loadBuildContent(): Promise<CmsDocument> {
  return (content ??= load());
}

async function load(): Promise<CmsDocument> {
  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
  const from = env['APEX_CONTENT'] === 'live' ? `${SITE_URL}/api/content` : env['APEX_CONTENT'];
  if (!from) return emptyDocument();
  let problem: unknown;
  for (const wait of [0, 1000, 4000]) {
    await new Promise((r) => setTimeout(r, wait));
    try {
      const res = await fetch(from, { signal: AbortSignal.timeout(8000) });
      const data = (await res.json()) as CmsDocument;
      if (res.ok && data.schema === 1) return { ...emptyDocument(), ...data };
      problem = `it answered ${res.status}`;
    } catch (e) {
      problem = e;
    }
  }
  throw new Error(`Could not read the site's saved content from ${from}: ${problem}`);
}

@Injectable()
export class BuildContentStore extends ContentStore {
  readonly mode = 'build' as const;
  readonly load = loadBuildContent;

  async save(): Promise<string> {
    throw new Error('Nothing is saved during a build.');
  }
  async listUploads(): Promise<MediaUpload[]> {
    return [];
  }
  async putUpload(): Promise<MediaUpload> {
    throw new Error('Nothing is saved during a build.');
  }
  async deleteUpload(): Promise<void> {
    throw new Error('Nothing is saved during a build.');
  }
  override uploadUrl(id: string): string {
    return `/photos/${id}`;
  }
}
