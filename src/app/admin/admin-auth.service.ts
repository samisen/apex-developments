import { DOCUMENT, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ApiError, api, backendEnabled } from '../core/backend/api';
import { ADMIN_KEY, ADMIN_SALT, GATE_ITERATIONS } from '../core/gate-key';
import { isAdminPath, isVisitorHost } from '../core/site/hosts';

const STORAGE_KEY = 'apex-admin';
const SESSION_HOURS = 12;

export type SignInResult = 'ok' | 'wrong' | 'too-many' | 'not-configured' | 'offline';

/**
 * Sign-in for the admin panel.
 *
 * On the live site the server checks the team's password (the Pages secret
 * ADMIN_PASSWORD) and keeps the session in a cookie scripts cannot read; this
 * browser only remembers that it may be worth asking. On localhost there is no
 * server, so the build derives a key from ADMIN_PASSWORD in .env and the
 * browser compares; what it protects there is only in this browser anyway.
 */
@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly backend = backendEnabled();

  readonly signedIn = signal(false);
  readonly checking = signal(false);

  /** Settles once it is known whether this browser is signed in. */
  readonly ready: Promise<void> = this.restore();

  private async restore(): Promise<void> {
    const win = this.doc.defaultView;
    if (!this.browser || !win) return;
    const stored = this.read();
    if (!this.backend) {
      if (stored?.key === ADMIN_KEY && stored.exp > Date.now()) this.signedIn.set(true);
      return;
    }
    // visitors never cost the server a check, and nobody is signed in on their address
    if (isVisitorHost(win.location.hostname) || (!stored && !isAdminPath(win.location.pathname))) return;
    try {
      await api('admin/me');
      this.remember('server');
      this.signedIn.set(true);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) this.forget();
    }
  }

  async signIn(password: string): Promise<SignInResult> {
    this.checking.set(true);
    try {
      if (this.backend) {
        await api('admin/login', { method: 'POST', body: JSON.stringify({ password }) });
        this.remember('server');
      } else {
        const key = await this.derive(password);
        if (key !== ADMIN_KEY) return 'wrong';
        this.remember(key);
      }
      this.signedIn.set(true);
      return 'ok';
    } catch (e) {
      const reason = e instanceof ApiError ? e.message : '';
      return reason === 'wrong' || reason === 'too-many' || reason === 'not-configured' ? reason : 'offline';
    } finally {
      this.checking.set(false);
    }
  }

  async signOut(): Promise<void> {
    if (this.backend) await api('admin/logout', { method: 'POST' }).catch(() => undefined);
    this.expired();
  }

  /** The server no longer knows this session. */
  expired(): void {
    this.signedIn.set(false);
    this.forget();
  }

  private async derive(password: string): Promise<string> {
    const { subtle } = this.doc.defaultView!.crypto;
    const enc = new TextEncoder();
    const material = await subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await subtle.deriveBits(
      { name: 'PBKDF2', salt: enc.encode(ADMIN_SALT), iterations: GATE_ITERATIONS, hash: 'SHA-256' },
      material,
      256,
    );
    return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  private read(): { key: string; exp: number } | null {
    try {
      const raw = this.doc.defaultView?.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private remember(key: string): void {
    try {
      this.doc.defaultView?.localStorage.setItem(STORAGE_KEY, JSON.stringify({ key, exp: Date.now() + SESSION_HOURS * 3_600_000 }));
    } catch {
      /* signed in for this tab only */
    }
  }

  private forget(): void {
    try {
      this.doc.defaultView?.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* nothing to remove */
    }
  }
}
