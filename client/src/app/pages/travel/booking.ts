import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Bookings } from '../../core/bookings';
import { DurationPipe, MoneyPipe, WhenPipe } from '../../core/dates';
import { Errors } from '../../core/errors';
import { I18n, messageSignal, RoutePipe, TPipe } from '../../core/i18n';
import { Booking } from '../../core/models';
import { Notifications } from '../../core/notifications';
import { Icon } from '../../shared/icon';
import { Dialogs, Empty, Toasts } from '../../shared/ui';
import { busType } from './labels';

const STATES = { pending: 'Waiting for payment', upcoming: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', expired: 'Expired' };

@Component({
  selector: 'app-booking',
  imports: [RouterLink, Icon, Empty, TPipe, RoutePipe, WhenPipe, DurationPipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap page narrow">
      @if (problem()) {
        <app-empty icon="ticket" heading="This ticket could not be opened" [text]="problem()">
          <a routerLink="/trips" class="btn">{{ 'My trips' | t }}</a>
        </app-empty>
      } @else if (booking(); as b) {
        <article class="ticket">
          <header class="ticket-top">
            <span>{{ 'Ticket' | t }} <strong>{{ b.reference }}</strong></span>
            <span class="tag" [class.good]="b.state === 'upcoming'" [class.brand]="b.state === 'cancelled'">{{ states[b.state] | t }}</span>
          </header>
          <div class="ticket-body stack">
            <h1>{{ b.trip | route }}</h1>
            <p class="muted">{{ b.trip.bus.operator }}, {{ busType(b.trip.bus) | t }}, {{ b.trip.bus.number }}</p>
            @if (b.trip.status === 'delayed') {
              <p class="note"><app-icon name="clock" /><span>{{ 'Running {n} minutes late' | t: { n: b.trip.delayMinutes } }}@if (b.trip.note) {. {{ b.trip.note }}}</span></p>
            }
            <div class="trip-times">
              <div><strong>{{ b.trip.departureAt | when: 'time' }}</strong><small>{{ b.trip.departureAt | when: 'day' }}</small></div>
              <span class="trip-line">{{ b.trip.durationMin | duration }}</span>
              <div><strong>{{ b.trip.arrivalAt | when: 'time' }}</strong><small>{{ b.trip.arrivalAt | when: 'day' }}</small></div>
            </div>
            <dl class="facts">
              <div><dt>{{ 'Boarding' | t }}</dt><dd>{{ b.boarding.name }}, {{ b.boarding.time | when: 'time' }}</dd></div>
              <div><dt>{{ 'Dropping' | t }}</dt><dd>{{ b.dropping.name }}, {{ b.dropping.time | when: 'time' }}</dd></div>
              @for (p of b.passengers; track p.seat) {
                <div><dt>{{ 'Seat {seat}' | t: { seat: p.seat } }}</dt><dd>{{ p.name }}, {{ p.age }}</dd></div>
              }
            </dl>
          </div>
          <div class="ticket-stub">
            <div class="sum-line"><span>{{ 'Fare' | t }}</span><span>{{ b.fare | money }}</span></div>
            <div class="sum-line muted"><span>{{ 'GST 5%' | t }}</span><span>{{ b.tax | money }}</span></div>
            <div class="sum-line total"><span>{{ 'Total' | t }}</span><span>{{ b.total | money }}</span></div>
            @if (b.state === 'cancelled') {
              <div class="sum-line"><span>{{ 'Refund' | t }}</span><strong>{{ b.refund | money }}</strong></div>
            }
            @if (b.payment) {
              <p class="muted">{{ 'Demo payment {ref}' | t: { ref: b.payment.reference } }}</p>
            }
          </div>
        </article>

        <div class="row no-print actions">
          @if (b.state === 'pending') {
            <a class="btn" [routerLink]="['/pay', b.id]">{{ 'Finish payment' | t }}</a>
          }
          @if (b.state === 'upcoming' || b.state === 'completed') {
            <button type="button" class="btn quiet" (click)="print()"><app-icon name="printer" />{{ 'Print or save as PDF' | t }}</button>
            <a class="btn quiet" routerLink="/community/new" [queryParams]="{ from: b.trip.from, to: b.trip.to }">
              <app-icon name="pencil" />{{ 'Write about this trip' | t }}
            </a>
          }
          @if (b.refundNow) {
            <button type="button" class="link-btn push" (click)="cancel(b)">{{ 'Cancel booking' | t }}</button>
          }
        </div>
        @if (b.state === 'upcoming') {
          <p class="muted no-print updates">
            {{ 'Changes and reminders go to {email}.' | t: { email: b.contact.email } }}
            <a routerLink="/notifications/settings">{{ 'Notification settings' | t }}</a>
          </p>
        }
      } @else {
        <p class="loading">{{ 'Loading' | t }}</p>
      }
    </div>
  `,
  styles: `
    .actions,
    .updates {
      margin-top: 1rem;
    }
  `,
})
export class BookingPage implements OnInit {
  private readonly bookings = inject(Bookings);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly errors = inject(Errors);
  private readonly i18n = inject(I18n);
  private readonly notifications = inject(Notifications);

  readonly id = input.required<string>();
  protected readonly busType = busType;
  protected readonly states = STATES;
  protected readonly booking = signal<Booking | null>(null);
  protected readonly problem = messageSignal();

  async ngOnInit(): Promise<void> {
    try {
      this.booking.set(await this.bookings.get(this.id()));
    } catch (error) {
      this.problem.set(this.errors.read(error));
    }
  }

  protected print(): void {
    window.print();
  }

  protected async cancel(booking: Booking): Promise<void> {
    const { percent, amount } = booking.refundNow!;
    const answer = await this.dialogs.confirm({
      title: 'Cancel this booking?',
      text: this.i18n.t('You get back {percent}% of the price, which is ₹{amount}. This cannot be undone.', { percent, amount }),
      action: 'Cancel booking',
      danger: true,
    });
    if (answer === null) return;
    try {
      this.booking.set(await this.bookings.cancel(booking.id, answer));
      this.toasts.show('Booking cancelled');
      void this.notifications.refresh();
    } catch (error) {
      this.toasts.fail(error);
    }
  }
}
