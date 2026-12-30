import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Errors, Problem } from '../../core/errors';
import { TPipe } from '../../core/i18n';
import { Icon } from '../../shared/icon';
import { Toasts } from '../../shared/ui';

@Component({
  selector: 'app-account',
  imports: [FormsModule, RouterLink, Icon, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="wrap page narrow stack">
    <h1>{{ 'Account settings' | t }}</h1>
    @if (auth.user(); as user) {
      <section class="card row">
        <div>
          <strong>{{ user.email }}</strong>
          <p class="muted">{{ (user.verified ? 'Verified member' : 'Not verified yet') | t }}</p>
        </div>
        @if (user.verified) {
          <span class="tag link push"><app-icon name="badge-check" />{{ 'Verified' | t }}</span>
        } @else {
          <a routerLink="/verify" [queryParams]="{ next: '/account' }" class="btn small push">{{ 'Verify your email' | t }}</a>
        }
      </section>

      <form class="card stack" (ngSubmit)="saveProfile()" novalidate>
        <div class="row">
          <h2>{{ 'Your profile' | t }}</h2>
          <a [routerLink]="['/u', user.id]" class="push">{{ 'See how others see you' | t }}</a>
        </div>
        <div class="form-grid">
          <label class="field">
            <span>{{ 'Name' | t }}</span>
            <input name="name" maxlength="60" autocomplete="name" [(ngModel)]="profile.name" />
          </label>
          <label class="field">
            <span>{{ 'Home city' | t }}</span>
            <input name="homeCity" maxlength="60" [(ngModel)]="profile.homeCity" />
          </label>
          <label class="field">
            <span>{{ 'Mobile number' | t }}</span>
            <input type="tel" name="phone" autocomplete="tel" [(ngModel)]="profile.phone" />
            <small>{{ 'Only used for tickets. Never shown to others.' | t }}</small>
          </label>
        </div>
        <label class="field">
          <span>{{ 'About you' | t }}</span>
          <textarea name="bio" rows="3" maxlength="240" [(ngModel)]="profile.bio"></textarea>
        </label>
        @if (profileProblem()) {
          <p class="problem" role="alert">{{ profileProblem()?.message }}</p>
        }
        <button class="btn">{{ 'Save profile' | t }}</button>
      </form>

      <section class="card row">
        <div>
          <h2>{{ 'Notifications' | t }}</h2>
          <p class="muted">{{ 'Email, push messages, reminders, offers and language' | t }}</p>
        </div>
        <a routerLink="/notifications/settings" class="btn quiet push">{{ 'Change' | t }}</a>
      </section>

      <form class="card stack" (ngSubmit)="savePassword()" novalidate>
        <h2>{{ 'Change password' | t }}</h2>
        <div class="form-grid">
          <label class="field">
            <span>{{ 'Current password' | t }}</span>
            <input type="password" name="current" autocomplete="current-password" [(ngModel)]="current" />
          </label>
          <label class="field">
            <span>{{ 'New password' | t }}</span>
            <input type="password" name="password" autocomplete="new-password" [(ngModel)]="password" />
          </label>
        </div>
        @if (passwordProblem()) {
          <p class="problem" role="alert">{{ passwordProblem()?.message }}</p>
        }
        <button class="btn quiet">{{ 'Change password' | t }}</button>
      </form>
    }
  </div>`,
})
export class AccountPage {
  protected readonly auth = inject(Auth);
  private readonly errors = inject(Errors);
  private readonly toasts = inject(Toasts);

  protected readonly profile = {
    name: this.auth.user()?.name ?? '',
    homeCity: this.auth.user()?.homeCity ?? '',
    phone: this.auth.user()?.phone ?? '',
    bio: this.auth.user()?.bio ?? '',
  };
  protected current = '';
  protected password = '';
  protected readonly profileProblem = signal<Problem | null>(null);
  protected readonly passwordProblem = signal<Problem | null>(null);

  protected async saveProfile(): Promise<void> {
    this.profileProblem.set(null);
    try {
      await this.auth.saveProfile(this.profile);
      this.toasts.show('Profile saved');
    } catch (error) {
      this.profileProblem.set(this.errors.read(error));
    }
  }

  protected async savePassword(): Promise<void> {
    this.passwordProblem.set(null);
    try {
      await this.auth.changePassword(this.current, this.password);
      this.current = this.password = '';
      this.toasts.show('Your password has been changed');
    } catch (error) {
      this.passwordProblem.set(this.errors.read(error));
    }
  }
}
