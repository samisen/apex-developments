import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { ADMIN_KEY, ADMIN_SALT, GATE_ITERATIONS } from '../core/gate-key';

const STORAGE_KEY = 'apex-admin';
const SESSION_HOURS = 12;

/**
 * Sign-in for the admin panel.
 *
 * Today it works like the site's own door: the build derives a key from
 * ADMIN_PASSWORD, and the browser derives one from what is typed and compares.
 * That keeps casual visitors out of /admin, but it is a check in the browser,
 * and the content it protects is only in this browser anyway.
 *
 * When the panel moves to Supabase this becomes Supabase Auth (e-mail and
 * password or a magic link), and the database's row-level security — not this
 * class — decides who may write. `signIn`, `signOut` and `signedIn` keep their
 * shape so the panel does not notice the change.
 */
@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private readonly doc = inject(DOCUMENT);

  readonly signedIn = signal(false);
  readonly checking = signal(false);

  constructor() {
    try {
      const raw = this.doc.defaultView?.localStorage.getItem(STORAGE_KEY);
      const stored = raw ? (JSON.parse(raw) as { key: string; exp: number }) : null;
      if (stored?.key === ADMIN_KEY && stored.exp > Date.now()) this.signedIn.set(true);
    } catch {
      /* nothing stored, or storage unavailable */
    }
  }

  async signIn(password: string): Promise<boolean> {
    const subtle = this.doc.defaultView?.crypto?.subtle;
    if (!subtle) return false;
    this.checking.set(true);
    try {
      const enc = new TextEncoder();
      const material = await subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
      const bits = await subtle.deriveBits(
        { name: 'PBKDF2', salt: enc.encode(ADMIN_SALT), iterations: GATE_ITERATIONS, hash: 'SHA-256' },
        material,
        256,
      );
      const key = Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
      const ok = key === ADMIN_KEY;
      if (ok) {
        this.signedIn.set(true);
        try {
          this.doc.defaultView?.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ key, exp: Date.now() + SESSION_HOURS * 3_600_000 }),
          );
        } catch {
          /* signed in for this tab only */
        }
      }
      return ok;
    } finally {
      this.checking.set(false);
    }
  }

  signOut(): void {
    this.signedIn.set(false);
    try {
      this.doc.defaultView?.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* nothing to remove */
    }
  }
}
