import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Bookings } from '../../core/bookings';
import { MoneyPipe, WhenPipe } from '../../core/dates';
import { Errors } from '../../core/errors';
import { CountPipe, messageSignal, RoutePipe, TPipe } from '../../core/i18n';
import { Booking } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Empty } from '../../shared/ui';

const TABS = [
  { id: 'upcoming', name: 'Upcoming' },
  { id: 'completed', name: 'Completed' },
  { id: 'cancelled', name: 'Cancelled' },
] as const;

@Component({
  selector: 'app-my-trips',
  imports: [RouterLink, Icon, Empty, TPipe, RoutePipe, CountPipe, WhenPipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap page narrow">
      <h1>{{ 'My trips' | t }}</h1>
      <div class="tabs">
        @for (item of tabs; track item.id) {
          <button type="button" [class.active]="tab() === item.id" [attr.aria-pressed]="tab() === item.id" (click)="tab.set(item.id)">
            {{ item.name | t }}
          </button>
        }
      </div>
      <div class="list">
        @if (problem()) {
          <app-empty icon="triangle-alert" heading="Your trips could not be loaded" [text]="problem()" />
        } @else if (!bookings()) {
          <p class="loading">{{ 'Loading' | t }}</p>
        } @else {
          @for (b of shown(); track b.id) {
            <article class="card trip-row">
              <div>
                <h2>{{ b.trip | route }}</h2>
                <p class="muted">{{ b.trip.departureAt | when }}, {{ b.trip.bus.operator }}</p>
              </div>
              <div class="trip-price">
                <strong>{{ b.total | money }}</strong>
                <p class="muted">{{ b.passengers.length | count: '{n} seat' : '{n} seats' }}</p>
              </div>
              <div class="row">
                @if (b.state === 'pending') {
                  <a class="btn small" [routerLink]="['/pay', b.id]">{{ 'Finish payment' | t }}</a>
                } @else {
                  <a class="btn quiet small" [routerLink]="['/booking', b.id]"><app-icon name="ticket" />{{ 'View ticket' | t }}</a>
                }
                @if (b.state === 'completed') {
                  <a class="btn small" routerLink="/community/new" [queryParams]="{ from: b.trip.from, to: b.trip.to }">
                    <app-icon name="pencil" />{{ 'Write about this trip' | t }}
                  </a>
                }
                @if (b.trip.status === 'delayed' && b.state === 'upcoming') {
                  <span class="tag sun">{{ 'Running {n} minutes late' | t: { n: b.trip.delayMinutes } }}</span>
                }
                @if (b.state === 'cancelled') {
                  <span class="tag">{{ 'Refund {amount}' | t: { amount: (b.refund | money) } }}</span>
                }
              </div>
            </article>
          } @empty {
            <app-empty icon="ticket" heading="No trips here yet" text="Your tickets show up here after you book.">
              <a routerLink="/" class="btn">{{ 'Search buses' | t }}</a>
            </app-empty>
          }
        }
      </div>
    </div>
  `,
  styles: `
    .tabs {
      margin-block: 1rem 1.25rem;
    }
  `,
})
export class MyTripsPage {
  protected readonly tabs = TABS;
  protected readonly tab = signal<(typeof TABS)[number]['id']>('upcoming');
  protected readonly bookings = signal<Booking[] | null>(null);
  protected readonly problem = messageSignal();
  protected readonly shown = computed(() =>
    (this.bookings() ?? []).filter((b) => (b.state === 'pending' ? 'upcoming' : b.state) === this.tab()),
  );

  constructor() {
    const errors = inject(Errors);
    inject(Bookings)
      .list()
      .then(
        (list) => this.bookings.set(list),
        (error) => this.problem.set(errors.read(error)),
      );
  }
}
