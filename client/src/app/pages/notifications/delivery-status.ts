import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { WhenPipe } from '../../core/dates';
import { TPipe } from '../../core/i18n';
import { Delivery, Notifications } from '../../core/notifications';
import { Icon } from '../../shared/icon';
import { Toasts } from '../../shared/ui';
import { STATUS_NAMES, reasonOf, statusTone } from './labels';

/** What happened to one email or push message, with a second try when it failed. */
@Component({
  selector: 'app-delivery-status',
  imports: [Icon, TPipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let d = delivery();
    <app-icon [name]="d.channel === 'email' ? 'mail' : 'smartphone'" />
    <span>{{ (d.channel === 'email' ? 'Email' : 'Push') | t }}</span>
    <span class="tag {{ tone(d.status) }}">{{ names[d.status] | t }}</span>
    <small class="muted">
      @if (reason(d)) {
        {{ reason(d) | t }}
      } @else if (d.at && d.status !== 'retrying') {
        {{ d.at | when }}
      }
      @if (d.nextAttemptAt) {
        {{ 'Attempt {n} failed. Next attempt: {time}' | t: { n: d.attempts, time: (d.nextAttemptAt | when: 'time') } }}
      }
    </small>
    @if (d.status === 'failed' || d.status === 'retrying') {
      <button type="button" class="link-btn" [disabled]="busy()" (click)="retry()">
        {{ (busy() ? 'Sending' : 'Try again now') | t }}
      </button>
    }
  `,
  host: { class: 'delivery' },
})
export class DeliveryStatusLine {
  private readonly notifications = inject(Notifications);
  private readonly toasts = inject(Toasts);
  readonly delivery = input.required<Delivery>();
  readonly changed = output<Delivery>();
  protected readonly busy = signal(false);
  protected readonly names = STATUS_NAMES;
  protected readonly tone = statusTone;
  protected readonly reason = reasonOf;

  protected async retry(): Promise<void> {
    this.busy.set(true);
    try {
      this.changed.emit(await this.notifications.retry(this.delivery().id));
    } catch (error) {
      this.toasts.fail(error);
    } finally {
      this.busy.set(false);
    }
  }
}
