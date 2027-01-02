import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Catalog } from '../../core/catalog';
import { indiaDate } from '../../core/dates';
import { I18n, messageSignal, TPipe } from '../../core/i18n';
import { City } from '../../core/models';
import { CityInput, findCity } from '../../shared/city-input';
import { Icon } from '../../shared/icon';

/** The same number as BOOKING_WINDOW_DAYS on the server. */
const BOOKING_DAYS = 90;

@Component({
  selector: 'app-search-form',
  imports: [FormsModule, CityInput, Icon, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="ticket-search" [class.compact]="compact()" (ngSubmit)="search()" novalidate>
      <div class="fields">
        <app-city-input label="From" field="from" [cities]="cities()" [(value)]="fromCity" />
        <button type="button" class="icon-btn swap" (click)="swap()" [attr.aria-label]="'Swap cities' | t">
          <app-icon name="arrow-left-right" />
        </button>
        <app-city-input label="To" field="to" [cities]="cities()" [(value)]="toCity" />
        <label class="field">
          <span>{{ 'Date' | t }}</span>
          <input type="date" name="date" [min]="today" [max]="lastDay" [ngModel]="day()" (ngModelChange)="day.set($event)" />
        </label>
      </div>
      <div class="stub">
        <button class="btn"><app-icon name="search" />{{ 'Search buses' | t }}</button>
      </div>
      @if (problem()) {
        <p class="problem" role="alert">{{ problem() }}</p>
      }
    </form>
  `,
})
export class SearchForm {
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);

  readonly from = input('');
  readonly to = input('');
  readonly date = input('');
  readonly compact = input(false);

  protected readonly today = indiaDate();
  protected readonly lastDay = indiaDate(BOOKING_DAYS);
  protected readonly cities = signal<City[]>([]);
  protected readonly fromCity = signal('');
  protected readonly toCity = signal('');
  protected readonly day = signal(this.today);
  protected readonly problem = messageSignal();

  constructor() {
    inject(Catalog)
      .cities()
      .then((cities) => this.cities.set(cities), () => undefined);
    effect(() => {
      this.fromCity.set(this.from());
      this.toCity.set(this.to());
      this.day.set(this.date() || this.today);
    });
  }

  protected swap(): void {
    const from = this.fromCity();
    this.fromCity.set(this.toCity());
    this.toCity.set(from);
  }

  protected search(): void {
    const from = findCity(this.cities(), this.fromCity(), this.i18n)?.name;
    const to = findCity(this.cities(), this.toCity(), this.i18n)?.name;
    if (!from || !to) return this.problem.set(this.i18n.phrase('Choose both cities from the list'));
    if (from === to) return this.problem.set(this.i18n.phrase('From and To must be different cities'));
    const date = this.day();
    if (!date || date < this.today || date > this.lastDay) {
      return this.problem.set(this.i18n.phrase('Choose a date within the next {days} days', { days: BOOKING_DAYS }));
    }
    this.problem.set(null);
    void this.router.navigate(['/search'], { queryParams: { from, to, date } });
  }
}
