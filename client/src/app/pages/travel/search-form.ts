import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Catalog } from '../../core/catalog';
import { indiaDate } from '../../core/dates';
import { I18n, TPipe } from '../../core/i18n';
import { City } from '../../core/models';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-search-form',
  imports: [FormsModule, Icon, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="ticket-search" [class.compact]="compact()" (ngSubmit)="search()" novalidate>
      <div class="fields">
        <label class="field">
          <span>{{ 'From' | t }}</span>
          <input name="from" list="city-names" autocomplete="off" [placeholder]="'City' | t" [ngModel]="fromCity()" (ngModelChange)="fromCity.set($event)" />
        </label>
        <button type="button" class="icon-btn swap" (click)="swap()" [attr.aria-label]="'Swap cities' | t">
          <app-icon name="arrow-left-right" />
        </button>
        <label class="field">
          <span>{{ 'To' | t }}</span>
          <input name="to" list="city-names" autocomplete="off" [placeholder]="'City' | t" [ngModel]="toCity()" (ngModelChange)="toCity.set($event)" />
        </label>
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
      <datalist id="city-names">
        @for (city of cities(); track city.name) {
          <option [value]="city.name">{{ city.state }}</option>
        }
      </datalist>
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
  protected readonly lastDay = indiaDate(60);
  protected readonly cities = signal<City[]>([]);
  protected readonly fromCity = signal('');
  protected readonly toCity = signal('');
  protected readonly day = signal(this.today);
  protected readonly problem = signal('');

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
    const from = this.match(this.fromCity());
    const to = this.match(this.toCity());
    if (!from || !to) return this.problem.set(this.i18n.t('Choose both cities from the list'));
    if (from === to) return this.problem.set(this.i18n.t('From and To must be different cities'));
    const date = this.day();
    if (!date || date < this.today || date > this.lastDay) {
      return this.problem.set(this.i18n.t('Choose a date within the next {days} days', { days: 60 }));
    }
    this.problem.set('');
    void this.router.navigate(['/search'], { queryParams: { from, to, date } });
  }

  /** Accepts "chennai" or a unique beginning such as "chen". */
  private match(text: string): string {
    const wanted = text.trim().toLowerCase();
    if (!wanted) return '';
    const names = this.cities().map((city) => city.name);
    const exact = names.find((name) => name.toLowerCase() === wanted);
    if (exact) return exact;
    const starts = names.filter((name) => name.toLowerCase().startsWith(wanted));
    return starts.length === 1 ? starts[0] : '';
  }
}
