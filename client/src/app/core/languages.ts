import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Auth } from './auth';
import { DEFAULT_LANGUAGE, I18n, isLanguage } from './i18n';
import { User } from './models';

const KEY = 'reddbus.language';

/**
 * Remembers the chosen language: in this browser for guests, and in the account
 * for members, so that it follows them to every device.
 */
@Injectable({ providedIn: 'root' })
export class Languages {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);
  private readonly i18n = inject(I18n);
  /** Goes up with every choice made here, so that late answers of the server are ignored. */
  private choices = 0;
  private saving: Promise<unknown> = Promise.resolve();

  constructor() {
    this.auth.beforeLogin = (user) => this.follow(user);
    // Another tab of this browser changed the language.
    addEventListener('storage', (event) => {
      if (event.key === KEY && isLanguage(event.newValue)) void this.show(event.newValue);
    });
  }

  /** Before the first page: account, then this browser, then the browser's own language, then English. */
  async start(): Promise<void> {
    const own = this.stored() ?? navigator.languages.map((l) => l.slice(0, 2)).find(isLanguage) ?? DEFAULT_LANGUAGE;
    await Promise.all([this.show(own), this.auth.restore()]);
    const user = this.auth.user();
    if (user) await this.follow(user);
  }

  /** The person picked a language. The page changes first, saving comes after it. */
  async choose(code: string): Promise<void> {
    this.choices += 1;
    if (!(await this.i18n.use(code))) return;
    this.store(code);
    if (this.auth.user()) await this.save(code);
  }

  version = (): number => this.choices;

  /** The account was changed on another device. */
  async changedElsewhere(code: string | null, version: number): Promise<void> {
    if (version !== this.choices || !isLanguage(code) || code === this.auth.user()?.language) return;
    this.auth.user.update((user) => user && { ...user, language: code });
    await this.show(code);
    this.store(code);
  }

  /** The language of the account wins. An account without one takes the choice of this browser. */
  private async follow(user: User): Promise<void> {
    if (isLanguage(user.language)) {
      this.store(user.language);
      await this.show(user.language);
    } else if (this.stored() || this.i18n.lang() !== DEFAULT_LANGUAGE) {
      // Not awaited: signing in must not wait for it.
      setTimeout(() => void this.save(this.i18n.lang()).catch(() => undefined));
    }
  }

  /** One after the other, so that the last choice is also the last one stored. */
  private save(language: string): Promise<void> {
    const work = this.saving
      .catch(() => undefined)
      .then(async () => {
        const { user } = await firstValueFrom(this.http.patch<{ user: User }>('/api/auth/me', { language }));
        // Also makes open pages fetch texts again that the server writes, such as the notifications.
        if (this.auth.user()?.id === user.id) this.auth.user.set(user);
      });
    this.saving = work;
    return work;
  }

  /** English still works when a dictionary cannot be downloaded. */
  private async show(code: string): Promise<void> {
    await this.i18n.use(code).catch(() => undefined);
  }

  private stored(): string | null {
    try {
      const code = localStorage.getItem(KEY);
      return isLanguage(code) ? code : null;
    } catch {
      return null; // the browser blocks storage
    }
  }

  private store(code: string): void {
    try {
      localStorage.setItem(KEY, code);
    } catch {
      // The choice then lasts until the tab is closed.
    }
  }
}
