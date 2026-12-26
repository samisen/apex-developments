import { Env } from './env';

/** Edits made within this time of a rebuild wait and go out together (Cloudflare's free plan has 500 builds a month). */
const GAP_MS = 30 * 60_000;

/**
 * Visitors see an edit at once, because the site reads the saved content when
 * it starts. The finished HTML that search engines and link previews read is
 * written by a build, so a save also asks Cloudflare for a new one, through
 * the project's deploy hook (DEPLOY_HOOK, a Pages secret).
 *
 * Called after a save and whenever a visitor loads the content, which is what
 * sends out edits that were waiting for the gap to pass. The time of the last
 * request is the 'build' row of the content table.
 */
export async function rebuildIfDue(env: Env, savedAt: string | undefined, builtAt: string | undefined, now = Date.now()): Promise<boolean> {
  if (!env.DEPLOY_HOOK || !savedAt) return false;
  if (builtAt && (builtAt >= savedAt || now - Date.parse(builtAt) < GAP_MS)) return false;

  // of several visitors arriving together only one changes the row, and only that one asks
  const claimed = await env.DB.prepare(
    "INSERT INTO content (id, data, updated_at) VALUES ('build', '', ?) ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at WHERE content.updated_at = ? RETURNING id",
  )
    .bind(new Date(now).toISOString(), builtAt ?? '')
    .first();
  if (!claimed) return false;

  const ok = await fetch(env.DEPLOY_HOOK, { method: 'POST' }).then((r) => r.ok, () => false);
  if (!ok) {
    console.error('The deploy hook did not answer; the next save tries again.');
    // one more try once the gap has passed
    if (now - Date.parse(savedAt) < GAP_MS) {
      await env.DB.prepare("UPDATE content SET updated_at = ? WHERE id = 'build'").bind(new Date(Date.parse(savedAt) - 1).toISOString()).run();
    }
  }
  return ok;
}
