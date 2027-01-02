import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth, safeNext } from '../../core/auth';
import { Errors } from '../../core/errors';
import { messageSignal, TPipe } from '../../core/i18n';
import { Icon } from '../../shared/icon';
import { Toasts } from '../../shared/ui';

@Component({
  selector: 'app-verify',
  imports: [FormsModule, RouterLink, Icon, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="wrap page">
    <div class="card auth-card">
      @if (auth.user()?.verified) {
        <h1>{{ 'Your email is verified' | t }}</h1>
        <div class="stack">
          <p>{{ 'You can write posts and comments in the community.' | t }}</p>
          <a [routerLink]="['/community']" class="btn wide">{{ 'Open the community' | t }}</a>
        </div>
      } @else {
        <h1>{{ 'Verify your email' | t }}</h1>
        <form class="stack" (ngSubmit)="submit()" novalidate>
          @switch (delivery()) {
            @case ('email') {
              <p>{{ 'We sent a 6-digit code to {email}. Look in the spam folder too.' | t: { email: auth.user()?.email ?? '' } }}</p>
            }
            @case ('console') {
              <p class="note">
                <app-icon name="info" />
                <span>{{ 'Email is not set up on this computer. The 6-digit code is in the server terminal.' | t }}</span>
              </p>
            }
            @case ('failed') {
              <p class="note bad">
                <app-icon name="triangle-alert" />
                <span>{{ 'The email could not be sent. Please ask for a new code.' | t }}</span>
              </p>
            }
            @default {
              <p>{{ 'Only verified members can post and comment.' | t }} {{ 'Enter your 6-digit code, or ask for a new one.' | t }}</p>
            }
          }
          <label class="field">
            <span>{{ 'Code' | t }}</span>
            <input class="code-input" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" [(ngModel)]="code" />
          </label>
          @if (problem()) {
            <p class="problem" role="alert">{{ problem() }}</p>
          }
          <button class="btn wide" [disabled]="busy()">{{ 'Verify' | t }}</button>
          <p class="row">
            <button type="button" class="link-btn" [disabled]="busy()" (click)="resend()">{{ 'Send a new code' | t }}</button>
            <a [routerLink]="'/'" class="push">{{ 'Do this later' | t }}</a>
          </p>
        </form>
      }
    </div>
  </div>`,
})
export class VerifyPage {
  protected readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly errors = inject(Errors);
  private readonly toasts = inject(Toasts);

  readonly next = input<string>();
  readonly sent = input<string>();
  protected readonly delivery = linkedSignal(() => this.sent() ?? '');
  protected readonly target = computed(() => (this.next() ? safeNext(this.next()) : '/community'));
  protected code = '';
  protected readonly problem = messageSignal();
  protected readonly busy = signal(false);

  protected submit(): Promise<void> {
    return this.run(async () => {
      await this.auth.verifyEmail(this.code);
      this.toasts.show('Your email is verified');
      await this.router.navigateByUrl(this.target(), { replaceUrl: true });
    });
  }

  protected resend(): Promise<void> {
    return this.run(async () => {
      this.delivery.set(await this.auth.resendCode());
      if (this.delivery() !== 'failed') this.toasts.show('A new code is on its way');
    });
  }

  private async run(work: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set(null);
    try {
      await work();
    } catch (error) {
      this.problem.set(this.errors.read(error));
    } finally {
      this.busy.set(false);
    }
  }
}
