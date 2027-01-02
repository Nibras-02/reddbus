import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Delivery, User } from './models';

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly user = signal<User | null>(null);
  readonly isModerator = computed(() => ['moderator', 'admin'].includes(this.user()?.role ?? ''));
  readonly isAdmin = computed(() => this.user()?.role === 'admin');

  /** Set by the notifications, which must disconnect this browser while the session is still valid. */
  beforeLogout?: () => Promise<unknown>;

  /** Set by the languages, so that the next page already opens in the language of the account. */
  beforeLogin?: (user: User) => Promise<unknown>;

  /** Runs once before the first page opens. The site still works when it fails. */
  async restore(): Promise<void> {
    try {
      const { user } = await firstValueFrom(this.http.get<{ user: User | null }>('/api/auth/me'));
      this.user.set(user);
    } catch {
      this.user.set(null);
    }
  }

  async login(email: string, password: string): Promise<void> {
    await this.enter((await this.post<{ user: User }>('login', { email, password })).user);
  }

  async register(name: string, email: string, password: string, language: string): Promise<Delivery> {
    const { user, delivery } = await this.post<{ user: User; delivery: Delivery }>('register', {
      name,
      email,
      password,
      language,
    });
    await this.enter(user);
    return delivery;
  }

  async resendCode(): Promise<Delivery> {
    return (await this.post<{ delivery: Delivery }>('resend-code', {})).delivery;
  }

  async verifyEmail(code: string): Promise<void> {
    this.user.set((await this.post<{ user: User }>('verify-email', { code })).user);
  }

  forgotPassword(email: string): Promise<unknown> {
    return this.post('forgot-password', { email });
  }

  async resetPassword(email: string, code: string, password: string): Promise<void> {
    await this.enter((await this.post<{ user: User }>('reset-password', { email, code, password })).user);
  }

  changePassword(current: string, password: string): Promise<unknown> {
    return this.post('change-password', { current, password });
  }

  async saveProfile(values: Partial<User>): Promise<void> {
    const { user } = await firstValueFrom(this.http.patch<{ user: User }>('/api/auth/me', values));
    this.user.set(user);
  }

  async logout(): Promise<void> {
    // Logging out must work even when the push service of the browser does not answer.
    await Promise.race([this.beforeLogout?.().catch(() => undefined), new Promise((done) => setTimeout(done, 3000))]);
    await this.post('logout', {});
    this.user.set(null);
    await this.router.navigateByUrl('/');
  }

  /** True when signed in. Otherwise opens the login page and comes back later. */
  requireLogin(next = this.router.url): boolean {
    if (this.user()) return true;
    void this.router.navigate(['/login'], { queryParams: { next } });
    return false;
  }

  /** Community writing also needs a confirmed email. */
  requireVerified(next = this.router.url): boolean {
    if (!this.requireLogin(next)) return false;
    if (this.user()?.verified) return true;
    void this.router.navigate(['/verify'], { queryParams: { next } });
    return false;
  }

  private async enter(user: User): Promise<void> {
    await this.beforeLogin?.(user);
    this.user.set(user);
  }

  private post<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(`/api/auth/${path}`, body));
  }
}

/** Only addresses inside this website are followed after login. */
export const safeNext = (next: string | undefined): string =>
  next && /^\/(?![/\\])/.test(next) ? next : '/';

export const loginGuard: CanActivateFn = (_route, state) =>
  inject(Auth).user() ? true : inject(Router).createUrlTree(['/login'], { queryParams: { next: state.url } });

export const verifiedGuard: CanActivateFn = (_route, state) => {
  const user = inject(Auth).user();
  if (user?.verified) return true;
  return inject(Router).createUrlTree([user ? '/verify' : '/login'], { queryParams: { next: state.url } });
};

export const moderatorGuard: CanActivateFn = (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  if (!auth.user()) return router.createUrlTree(['/login'], { queryParams: { next: state.url } });
  return auth.isModerator() || router.createUrlTree(['/']);
};

export const adminGuard: CanActivateFn = (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  if (!auth.user()) return router.createUrlTree(['/login'], { queryParams: { next: state.url } });
  return auth.isAdmin() || router.createUrlTree(['/']);
};
