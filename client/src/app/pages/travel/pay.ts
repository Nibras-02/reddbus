import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Bookings } from '../../core/bookings';
import { MoneyPipe, WhenPipe } from '../../core/dates';
import { Errors } from '../../core/errors';
import { TPipe } from '../../core/i18n';
import { Booking } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Empty, Toasts } from '../../shared/ui';

@Component({
  selector: 'app-pay',
  imports: [FormsModule, RouterLink, Icon, Empty, TPipe, WhenPipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap page">
      @if (problem() || secondsLeft() === 0) {
        <app-empty icon="clock" title="These seats are no longer held for you" [text]="problem()">
          @if (booking(); as b) {
            <a [routerLink]="['/trip', b.trip.id]" class="btn">{{ 'Choose seats again' | t }}</a>
          } @else {
            <a routerLink="/" class="btn">{{ 'Search buses' | t }}</a>
          }
        </app-empty>
      } @else if (booking(); as b) {
        <h1>{{ 'Pay for your ticket' | t }}</h1>
        <p class="row muted">
          <app-icon name="clock" />{{ 'Your seats are held for {time} minutes.' | t: { time: clock() } }}
        </p>
        <div class="booking-grid">
          <form class="card" (ngSubmit)="pay()">
            <p class="note">
              <app-icon name="info" />{{ 'This is a demo payment. No money moves and no card details are needed.' | t }}
            </p>
            <fieldset class="pay-options">
              <legend class="legend">{{ 'Payment method' | t }}</legend>
              @for (option of methods; track option[0]) {
                <label class="pay-option">
                  <input type="radio" name="method" [value]="option[0]" [(ngModel)]="method" />
                  <span>{{ option[1] | t }}</span>
                </label>
              }
            </fieldset>
            @if (error()) {
              <p class="problem" role="alert">{{ error() }}</p>
            }
            <button class="btn wide" [disabled]="busy()">{{ 'Pay' | t }} {{ b.total | money }}</button>
          </form>
          <aside class="card summary">
            <h2>{{ b.trip.from }} {{ 'to' | t }} {{ b.trip.to }}</h2>
            <p class="muted">{{ b.trip.bus.operator }}, {{ b.trip.departureAt | when }}</p>
            <p>{{ 'Boarding at {place}' | t: { place: b.boarding.name } }}</p>
            <div class="lines">
              @for (p of b.passengers; track p.seat) {
                <div class="sum-line"><span>{{ p.seat }}, {{ p.name }}</span><span>{{ p.price ?? 0 | money }}</span></div>
              }
              <div class="sum-line muted"><span>{{ 'GST 5%' | t }}</span><span>{{ b.tax | money }}</span></div>
              <div class="sum-line total"><span>{{ 'Total' | t }}</span><span>{{ b.total | money }}</span></div>
            </div>
          </aside>
        </div>
      } @else {
        <p class="loading">{{ 'Loading' | t }}</p>
      }
    </div>
  `,
  styles: `
    form > * + * {
      margin-top: 1.1rem;
    }
    .lines {
      margin-top: 1rem;
    }
  `,
})
export class PayPage implements OnInit {
  private readonly bookings = inject(Bookings);
  private readonly router = inject(Router);
  private readonly errors = inject(Errors);
  private readonly toasts = inject(Toasts);

  readonly id = input.required<string>();
  protected readonly booking = signal<Booking | null>(null);
  protected readonly problem = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly secondsLeft = signal(-1);
  protected readonly clock = computed(() => {
    const seconds = Math.max(0, this.secondsLeft());
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  });
  protected readonly methods = [
    ['upi', 'UPI'],
    ['card', 'Debit or credit card'],
    ['netbanking', 'Net banking'],
  ];
  protected method = 'upi';

  constructor() {
    const timer = setInterval(() => this.tick(), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  async ngOnInit(): Promise<void> {
    try {
      const booking = await this.bookings.get(this.id());
      if (['upcoming', 'completed', 'cancelled'].includes(booking.state)) {
        await this.router.navigate(['/booking', booking.id], { replaceUrl: true });
        return;
      }
      this.booking.set(booking);
      if (booking.state === 'expired') this.secondsLeft.set(0);
      this.tick();
    } catch (error) {
      this.problem.set(this.errors.read(error).message);
    }
  }

  private tick(): void {
    const until = this.booking()?.holdUntil;
    if (until) this.secondsLeft.set(Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 1000)));
  }

  protected async pay(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.bookings.pay(this.id(), this.method);
      this.toasts.show('Payment done. Have a good journey!');
      await this.router.navigate(['/booking', this.id()], { replaceUrl: true });
    } catch (error) {
      const problem = this.errors.read(error);
      if (problem.code === 'HOLD_EXPIRED') this.problem.set(problem.message);
      else this.error.set(problem.message);
    } finally {
      this.busy.set(false);
    }
  }
}
