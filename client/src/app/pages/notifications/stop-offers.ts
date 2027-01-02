import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Errors } from '../../core/errors';
import { messageSignal, TPipe } from '../../core/i18n';
import { Notifications } from '../../core/notifications';
import { Empty } from '../../shared/ui';

/** Opened from an offer email. Works without a login. */
@Component({
  selector: 'app-stop-offers',
  imports: [RouterLink, Empty, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="wrap page narrow">
    @if (done()) {
      <app-empty icon="circle-check" heading="You will not get offers any more" text="Messages about your tickets still reach you.">
        <a routerLink="/" class="btn">{{ 'Bus tickets' | t }}</a>
      </app-empty>
    } @else {
      <app-empty icon="tag" heading="Stop offers from ReddBus?" text="Messages about your tickets still reach you.">
        @if (problem()) {
          <p class="problem" role="alert">{{ problem() }}</p>
        }
        <button type="button" class="btn" (click)="stop()">{{ 'Stop offers' | t }}</button>
      </app-empty>
    }
  </div>`,
})
export class StopOffersPage {
  private readonly service = inject(Notifications);
  private readonly errors = inject(Errors);
  readonly token = input('');
  protected readonly done = signal(false);
  protected readonly problem = messageSignal();

  protected async stop(): Promise<void> {
    try {
      await this.service.stopOffers(this.token());
      this.done.set(true);
    } catch (error) {
      this.problem.set(this.errors.read(error));
    }
  }
}
