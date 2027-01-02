import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { BookingRequest, Bookings } from '../../core/bookings';
import { Catalog } from '../../core/catalog';
import { DurationPipe, MoneyPipe, WhenPipe } from '../../core/dates';
import { Errors, Problem } from '../../core/errors';
import { messageSignal, RoutePipe, TPipe } from '../../core/i18n';
import { Passenger, Seat, TripDetails } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Empty, Toasts } from '../../shared/ui';
import { busType } from './labels';

const MAX_SEATS = 6;
const DRAFT = 'reddbus-draft';

@Component({
  selector: 'app-trip',
  imports: [FormsModule, RouterLink, Icon, Empty, TPipe, RoutePipe, WhenPipe, DurationPipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap page">
      @if (problem()) {
        <app-empty heading="This bus could not be opened" [text]="problem()">
          <a routerLink="/" class="btn">{{ 'Search buses' | t }}</a>
        </app-empty>
      } @else if (trip(); as trip) {
        <a routerLink="/search" [queryParams]="{ from: trip.from, to: trip.to, date: trip.date }" class="row">
          <app-icon name="arrow-left" />{{ 'All buses' | t }}
        </a>
        <h1>{{ trip.bus.operator }}, {{ trip | route }}</h1>
        <p class="muted">
          {{ trip.departureAt | when }}, {{ busType(trip.bus) | t }}, {{ trip.durationMin | duration }}
        </p>
        @if (trip.status !== 'scheduled') {
          <p class="note" [class.bad]="trip.status === 'cancelled'">
            <app-icon name="triangle-alert" />
            @if (trip.status === 'cancelled') {
              {{ 'This bus has been cancelled' | t }}
            } @else {
              {{ 'Running {n} minutes late' | t: { n: trip.delayMinutes } }}
            }
            {{ trip.note }}
          </p>
        }

        <div class="booking-grid">
          <div class="stack">
            @if (step() === 'seats') {
              <section class="card">
                <h2>{{ 'Choose your seats' | t }}</h2>
                <p class="muted">{{ 'Up to {n} seats in one booking.' | t: { n: max } }}</p>
                <div class="decks">
                  @for (deck of decks(); track deck.name) {
                    <div class="deck">
                      <div class="deck-head">
                        <span>{{ deck.name | t }}</span>
                        <app-icon name="bus" />
                      </div>
                      <div class="deck-seats" [class.sleeper]="trip.bus.kind === 'sleeper'">
                        @for (seat of deck.seats; track seat.id) {
                          <button
                            type="button"
                            class="seat"
                            [class.lady]="seat.takenBy === 'female'"
                            [style.grid-row]="seat.row"
                            [style.grid-column]="seat.col"
                            [disabled]="seat.taken"
                            [attr.aria-pressed]="chosen().includes(seat.id)"
                            [attr.aria-label]="('Seat {seat}, {price} rupees' | t: { seat: seat.id, price: seat.price }) + (seat.taken ? ', ' + ('Taken' | t) : '')"
                            (click)="toggle(seat)"
                          >
                            {{ seat.id }}
                            @if (!seat.taken) {
                              <small>{{ seat.price }}</small>
                            }
                          </button>
                        }
                      </div>
                    </div>
                  }
                </div>
                <div class="legend-row">
                  <span><i></i>{{ 'Free' | t }}</span>
                  <span><i class="chosen"></i>{{ 'Your choice' | t }}</span>
                  <span><i class="sold"></i>{{ 'Taken' | t }}</span>
                  <span><i class="lady"></i>{{ 'Taken by a woman' | t }}</span>
                </div>
              </section>
            } @else {
              <form id="details" class="card" (ngSubmit)="book()" novalidate>
                <h2>{{ 'Who is travelling?' | t }}</h2>
                @for (person of passengers; track person.seat; let i = $index) {
                  <div class="passenger">
                    <h3>{{ 'Seat {seat}' | t: { seat: person.seat } }}</h3>
                    <label class="field">
                      <span>{{ 'Name' | t }}</span>
                      <input [name]="'name' + i" maxlength="60" autocomplete="name" [(ngModel)]="person.name" />
                      @if (error()?.field === 'name' + i) {
                        <small class="problem">{{ error()?.message }}</small>
                      }
                    </label>
                    <label class="field">
                      <span>{{ 'Age' | t }}</span>
                      <input type="number" min="1" max="110" [name]="'age' + i" [(ngModel)]="person.age" />
                      @if (error()?.field === 'age' + i) {
                        <small class="problem">{{ error()?.message }}</small>
                      }
                    </label>
                    <label class="field">
                      <span>{{ 'Gender' | t }}</span>
                      <select [name]="'gender' + i" [(ngModel)]="person.gender">
                        <option value="">{{ 'Choose' | t }}</option>
                        <option value="female">{{ 'Female' | t }}</option>
                        <option value="male">{{ 'Male' | t }}</option>
                        <option value="other">{{ 'Other' | t }}</option>
                      </select>
                      @if (error()?.field === 'gender' + i) {
                        <small class="problem">{{ error()?.message }}</small>
                      }
                    </label>
                  </div>
                }
                <h2 class="contact">{{ 'Where should the ticket go?' | t }}</h2>
                <div class="form-grid">
                  <label class="field">
                    <span>{{ 'Email' | t }}</span>
                    <input type="email" name="email" autocomplete="email" [(ngModel)]="email" />
                    @if (error()?.field === 'email') {
                      <small class="problem">{{ error()?.message }}</small>
                    }
                  </label>
                  <label class="field">
                    <span>{{ 'Mobile number' | t }}</span>
                    <input type="tel" name="phone" autocomplete="tel" [(ngModel)]="phone" />
                    @if (error()?.field === 'phone') {
                      <small class="problem">{{ error()?.message }}</small>
                    }
                  </label>
                </div>
                <p class="row">
                  <button type="button" class="link-btn" (click)="step.set('seats')">{{ 'Change seats' | t }}</button>
                </p>
              </form>
            }
          </div>

          <aside class="card summary">
            <h2>{{ 'Your booking' | t }}</h2>
            <div class="stack summary-body">
              <label class="field">
                <span>{{ 'Boarding point' | t }}</span>
                <select name="boarding" [(ngModel)]="boarding">
                  @for (stop of trip.boarding; track stop.name) {
                    <option [value]="stop.name">{{ stop.time | when: 'time' }}, {{ stop.name }}</option>
                  }
                </select>
              </label>
              <label class="field">
                <span>{{ 'Dropping point' | t }}</span>
                <select name="dropping" [(ngModel)]="dropping">
                  @for (stop of trip.dropping; track stop.name) {
                    <option [value]="stop.name">{{ stop.time | when: 'time' }}, {{ stop.name }}</option>
                  }
                </select>
              </label>
              @if (chosen().length) {
                <div>
                  @for (seat of chosenSeats(); track seat.id) {
                    <div class="sum-line"><span>{{ 'Seat {seat}' | t: { seat: seat.id } }}</span><span>{{ seat.price | money }}</span></div>
                  }
                  <div class="sum-line muted"><span>{{ 'GST 5%' | t }}</span><span>{{ tax() | money }}</span></div>
                  <div class="sum-line total"><span>{{ 'Total' | t }}</span><span>{{ fare() + tax() | money }}</span></div>
                </div>
              } @else {
                <p class="muted">{{ 'Tap a free seat to add it.' | t }}</p>
              }
              @if (error() && !error()?.field) {
                <p class="problem" role="alert">{{ error()?.message }}</p>
              }
              @if (step() === 'seats') {
                <button type="button" class="btn wide" [disabled]="!chosen().length" (click)="toDetails()">
                  {{ 'Continue' | t }}
                </button>
              } @else {
                <button form="details" class="btn wide" [disabled]="busy()">{{ 'Continue to payment' | t }}</button>
              }
            </div>
          </aside>
        </div>
      } @else {
        <p class="loading">{{ 'Loading' | t }}</p>
      }
    </div>
  `,
  styles: `
    h1 {
      margin-top: 0.75rem;
    }
    .contact {
      margin: 1.25rem 0 0.75rem;
    }
    .summary-body {
      margin-top: 1rem;
    }
    form .row,
    .note {
      margin-top: 1rem;
    }
  `,
})
export class TripPage {
  private readonly catalog = inject(Catalog);
  private readonly bookings = inject(Bookings);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly errors = inject(Errors);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();
  protected readonly max = MAX_SEATS;
  protected readonly busType = busType;
  protected readonly trip = signal<TripDetails | null>(null);
  protected readonly problem = messageSignal();
  protected readonly error = signal<Problem | null>(null);
  protected readonly busy = signal(false);
  protected readonly step = signal<'seats' | 'details'>('seats');
  protected readonly chosen = signal<string[]>([]);

  protected passengers: Passenger[] = [];
  protected boarding = '';
  protected dropping = '';
  protected email = '';
  protected phone = '';

  protected readonly decks = computed(() => {
    const trip = this.trip();
    if (!trip) return [];
    if (trip.bus.kind !== 'sleeper') return [{ name: 'Front of the bus', seats: trip.seats }];
    return [
      { name: 'Lower deck', seats: trip.seats.filter((s) => s.deck === 'lower') },
      { name: 'Upper deck', seats: trip.seats.filter((s) => s.deck === 'upper') },
    ];
  });
  protected readonly chosenSeats = computed(() =>
    this.chosen().flatMap((id) => this.trip()?.seats.find((seat) => seat.id === id) ?? []),
  );
  protected readonly fare = computed(() => this.chosenSeats().reduce((sum, seat) => sum + seat.price, 0));
  protected readonly tax = computed(() => Math.round(this.fare() * 0.05));

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  private async load(id: string): Promise<void> {
    try {
      const trip = await this.catalog.trip(id);
      this.boarding ||= trip.boarding[0].name;
      this.dropping ||= trip.dropping[trip.dropping.length - 1].name;
      this.trip.set(trip);
      this.restoreDraft(trip);
      const free = new Set(trip.seats.filter((s) => !s.taken).map((s) => s.id));
      this.chosen.update((list) => list.filter((seat) => free.has(seat)));
    } catch (error) {
      this.problem.set(this.errors.read(error));
    }
  }

  protected toggle(seat: Seat): void {
    const list = this.chosen();
    if (list.includes(seat.id)) this.chosen.set(list.filter((id) => id !== seat.id));
    else if (list.length >= MAX_SEATS) this.toasts.show('You can book up to {max} seats at a time', { max: MAX_SEATS });
    else this.chosen.set([...list, seat.id]);
  }

  protected toDetails(): void {
    const trip = this.trip()!;
    if (!this.auth.user()) {
      // Keep the choice while the person logs in.
      const draft = { trip: trip.id, seats: this.chosen(), boarding: this.boarding, dropping: this.dropping };
      sessionStorage.setItem(DRAFT, JSON.stringify(draft));
      this.auth.requireLogin();
      return;
    }
    this.openDetails();
  }

  private openDetails(): void {
    const known = new Map(this.passengers.map((p) => [p.seat, p]));
    this.passengers = this.chosen().map((seat) => known.get(seat) ?? { seat, name: '', age: null, gender: '' });
    this.email ||= this.auth.user()?.email ?? '';
    this.phone ||= this.auth.user()?.phone ?? '';
    this.error.set(null);
    this.step.set('details');
    window.scrollTo({ top: 0 });
  }

  private restoreDraft(trip: TripDetails): void {
    const saved = sessionStorage.getItem(DRAFT);
    if (!saved || !this.auth.user()) return;
    sessionStorage.removeItem(DRAFT);
    const draft = JSON.parse(saved) as { trip: string; seats: string[]; boarding: string; dropping: string };
    if (draft.trip !== trip.id) return;
    this.chosen.set(draft.seats);
    this.boarding = draft.boarding;
    this.dropping = draft.dropping;
    const stillFree = draft.seats.every((id) => trip.seats.some((s) => s.id === id && !s.taken));
    if (stillFree) this.openDetails();
    else this.toasts.show('Someone just took one of these seats. Please choose again.');
  }

  protected async book(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    const request: BookingRequest = {
      tripId: this.id(),
      passengers: this.passengers,
      boarding: this.boarding,
      dropping: this.dropping,
      email: this.email,
      phone: this.phone,
    };
    try {
      const booking = await this.bookings.create(request);
      await this.router.navigate(['/pay', booking.id]);
    } catch (error) {
      const problem = this.errors.read(error);
      this.error.set(problem);
      if (problem.status === 401) this.auth.requireLogin();
      if (problem.code === 'SEAT_TAKEN') {
        this.step.set('seats');
        await this.load(this.id());
      }
    } finally {
      this.busy.set(false);
    }
  }
}
