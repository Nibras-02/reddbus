import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth, safeNext } from '../../core/auth';
import { Errors } from '../../core/errors';
import { messageSignal, TPipe } from '../../core/i18n';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="wrap page">
    <div class="card auth-card">
      <h1>{{ 'Log in' | t }}</h1>
      <form class="stack" (ngSubmit)="submit()" novalidate>
        <label class="field">
          <span>{{ 'Email' | t }}</span>
          <input type="email" name="email" autocomplete="email" [(ngModel)]="email" />
        </label>
        <label class="field">
          <span>{{ 'Password' | t }}</span>
          <input type="password" name="password" autocomplete="current-password" [(ngModel)]="password" />
        </label>
        @if (problem()) {
          <p class="problem" role="alert">{{ problem() }}</p>
        }
        <button class="btn wide" [disabled]="busy()">{{ 'Log in' | t }}</button>
      </form>
      <p class="row links">
        <a routerLink="/forgot-password">{{ 'Forgot your password?' | t }}</a>
        <a routerLink="/register" [queryParams]="{ next: next() }" class="push">{{ 'Create an account' | t }}</a>
      </p>
    </div>
  </div>`,
  styles: `
    .links {
      margin-top: 1.25rem;
    }
  `,
})
export class LoginPage {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly errors = inject(Errors);

  readonly next = input<string>();
  protected email = '';
  protected password = '';
  protected readonly problem = messageSignal();
  protected readonly busy = signal(false);

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set(null);
    try {
      await this.auth.login(this.email, this.password);
      await this.router.navigateByUrl(safeNext(this.next()), { replaceUrl: true });
    } catch (error) {
      this.problem.set(this.errors.read(error));
    } finally {
      this.busy.set(false);
    }
  }
}
