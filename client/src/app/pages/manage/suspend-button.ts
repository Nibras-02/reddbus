import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { TPipe } from '../../core/i18n';
import { Moderation } from '../../core/moderation';
import { Icon } from '../../shared/icon';
import { Dialogs, Toasts } from '../../shared/ui';

const DAYS = 7;

/** Lets a moderator pause a member's posting for a week, or lift the pause. */
@Component({
  selector: 'app-suspend-button',
  imports: [Icon, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" class="btn quiet small" (click)="toggle()">
    <app-icon name="ban" />{{ (suspended() ? 'Allow posting again' : 'Pause posting for 7 days') | t }}
  </button>`,
})
export class SuspendButton {
  private readonly moderation = inject(Moderation);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);

  readonly memberId = input.required<string>();
  protected readonly suspended = signal(false);

  constructor() {
    effect(() => {
      this.moderation.suspension(this.memberId()).then(
        (state) => this.suspended.set(Boolean(state.suspendedUntil)),
        () => undefined,
      );
    });
  }

  protected async toggle(): Promise<void> {
    try {
      if (this.suspended()) {
        await this.moderation.suspend(this.memberId(), 0);
        this.suspended.set(false);
        this.toasts.show('This member can post again');
        return;
      }
      const reason = await this.dialogs.confirm({
        title: 'Pause posting for 7 days?',
        action: 'Pause posting',
        danger: true,
        input: 'Reason, shown to the member',
        inputRequired: true,
      });
      if (reason === null) return;
      await this.moderation.suspend(this.memberId(), DAYS, reason);
      this.suspended.set(true);
      this.toasts.show('Posting is paused for 7 days');
    } catch (error) {
      this.toasts.fail(error);
    }
  }
}
