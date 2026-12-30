import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../../core/auth';
import { Errors, Problem } from '../../core/errors';
import { TPipe } from '../../core/i18n';
import { Toasts } from '../../shared/ui';

@Component({
  selector: 'app-forgot',
  imports: [FormsModule, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="wrap page">
    <div class="card auth-card">
      <h1>{{ 'Reset password' | t }}</h1>
      <form class="stack" (ngSubmit)="submit()" novalidate>
        <label class="field">
          <span>{{ 'Email' | t }}</span>
          <input type="email" name="email" autocomplete="email" [readOnly]="codeSent()" [(ngModel)]="email" />
          @if (problem()?.field === 'email') {
            <small class="problem">{{ problem()?.message }}</small>
          }
        </label>
        @if (codeSent()) {
          <p class="muted">{{ 'If this email has an account, a 6-digit code is on its way.' | t }}</p>
          <label class="field">
            <span>{{ 'Code' | t }}</span>
            <input class="code-input" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" [(ngModel)]="code" />
            @if (problem()?.field === 'code') {
              <small class="problem">{{ problem()?.message }}</small>
            }
          </label>
          <label class="field">
            <span>{{ 'New password' | t }}</span>
            <input type="password" name="password" autocomplete="new-password" [(ngModel)]="password" />
            @if (problem()?.field === 'password') {
              <small class="problem">{{ problem()?.message }}</small>
            }
          </label>
        }
        @if (problem() && !problem()?.field) {
          <p class="problem" role="alert">{{ problem()?.message }}</p>
        }
        <button class="btn wide" [disabled]="busy()">{{ (codeSent() ? 'Save new password' : 'Send me a code') | t }}</button>
      </form>
    </div>
  </div>`,
})
export class ForgotPage {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly errors = inject(Errors);
  private readonly toasts = inject(Toasts);

  protected email = '';
  protected code = '';
  protected password = '';
  protected readonly codeSent = signal(false);
  protected readonly problem = signal<Problem | null>(null);
  protected readonly busy = signal(false);

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set(null);
    try {
      if (!this.codeSent()) {
        await this.auth.forgotPassword(this.email);
        this.codeSent.set(true);
      } else {
        await this.auth.resetPassword(this.email, this.code, this.password);
        this.toasts.show('Your password has been changed');
        await this.router.navigateByUrl('/');
      }
    } catch (error) {
      this.problem.set(this.errors.read(error));
    } finally {
      this.busy.set(false);
    }
  }
}
