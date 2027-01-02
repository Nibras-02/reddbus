import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Errors, Problem } from '../../core/errors';
import { I18n, TPipe } from '../../core/i18n';

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="wrap page">
    <div class="card auth-card">
      <h1>{{ 'Create an account' | t }}</h1>
      <form class="stack" (ngSubmit)="submit()" novalidate>
        <label class="field">
          <span>{{ 'Name' | t }}</span>
          <input name="name" autocomplete="name" maxlength="60" [(ngModel)]="name" />
          @if (problem()?.field === 'name') {
            <small class="problem">{{ problem()?.message }}</small>
          }
        </label>
        <label class="field">
          <span>{{ 'Email' | t }}</span>
          <input type="email" name="email" autocomplete="email" [(ngModel)]="email" />
          @if (problem()?.field === 'email') {
            <small class="problem">{{ problem()?.message }}</small>
          }
        </label>
        <label class="field">
          <span>{{ 'Password' | t }}</span>
          <input type="password" name="password" autocomplete="new-password" [(ngModel)]="password" />
          @if (problem()?.field === 'password') {
            <small class="problem">{{ problem()?.message }}</small>
          } @else {
            <small>{{ 'At least 8 characters, with a letter and a number' | t }}</small>
          }
        </label>
        @if (problem() && !problem()?.field) {
          <p class="problem" role="alert">{{ problem()?.message }}</p>
        }
        <button class="btn wide" [disabled]="busy()">{{ 'Create an account' | t }}</button>
      </form>
      <p class="links">
        {{ 'Already a member?' | t }}
        <a routerLink="/login" [queryParams]="{ next: next() }">{{ 'Log in' | t }}</a>
      </p>
    </div>
  </div>`,
  styles: `
    .links {
      margin-top: 1.25rem;
    }
  `,
})
export class RegisterPage {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly errors = inject(Errors);
  private readonly i18n = inject(I18n);

  readonly next = input<string>();
  protected name = '';
  protected email = '';
  protected password = '';
  protected readonly problem = signal<Problem | null>(null);
  protected readonly busy = signal(false);

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set(null);
    try {
      const sent = await this.auth.register(this.name, this.email, this.password, this.i18n.lang());
      await this.router.navigate(['/verify'], { queryParams: { sent, next: this.next() }, replaceUrl: true });
    } catch (error) {
      this.problem.set(this.errors.read(error));
    } finally {
      this.busy.set(false);
    }
  }
}
