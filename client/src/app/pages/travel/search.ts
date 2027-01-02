import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Catalog } from '../../core/catalog';
import { Community } from '../../core/community';
import { DurationPipe, MoneyPipe, WhenPipe, indiaDate } from '../../core/dates';
import { Errors } from '../../core/errors';
import { CountPipe, messageSignal, RoutePipe, TPipe } from '../../core/i18n';
import { Post, Trip } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Empty } from '../../shared/ui';
import { PostCard } from '../community/post-card';
import { AMENITIES, busType } from './labels';
import { SearchForm } from './search-form';

type Sort = 'departure' | 'price' | 'duration' | 'seats';

const SLOTS = [
  { id: 'morning', name: 'Before noon', from: 0, to: 12 },
  { id: 'afternoon', name: '12 pm to 6 pm', from: 12, to: 18 },
  { id: 'evening', name: 'After 6 pm', from: 18, to: 24 },
];

const NO_FILTERS = { ac: '', type: '', slots: [] as string[], operators: [] as string[] };

@Component({
  selector: 'app-search',
  imports: [FormsModule, RouterLink, SearchForm, PostCard, Icon, Empty, TPipe, RoutePipe, CountPipe, WhenPipe, DurationPipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap page">
      <app-search-form [from]="from()" [to]="to()" [date]="date()" [compact]="true" />

      <div class="section-head search-head">
        <div>
          <h1>{{ { from: from(), to: to() } | route }}</h1>
          @if (trips(); as list) {
            <p class="muted">{{ day() | when: 'day' }}, {{ list.length | count: '{n} bus' : '{n} buses' }}</p>
          }
        </div>
        <div class="row">
          <button type="button" class="btn quiet small filter-toggle" (click)="showFilters.set(!showFilters())">
            {{ 'Filters' | t }}
          </button>
          <label class="row">
            <span>{{ 'Sort by' | t }}</span>
            <select class="input sort" [ngModel]="sort()" (ngModelChange)="sort.set($event)">
              <option value="departure">{{ 'Departure time' | t }}</option>
              <option value="price">{{ 'Lowest price' | t }}</option>
              <option value="duration">{{ 'Shortest journey' | t }}</option>
              <option value="seats">{{ 'Most seats left' | t }}</option>
            </select>
          </label>
        </div>
      </div>

      @if (problem()) {
        <app-empty icon="triangle-alert" heading="The buses could not be loaded" [text]="problem()" />
      } @else if (!trips()) {
        <p class="loading">{{ 'Looking for buses' | t }}</p>
      } @else if (!trips()!.length) {
        <app-empty heading="No buses on this day" text="Try another date, or look for a nearby city." />
      } @else {
        <div class="results">
          <aside class="card filters" [class.open]="showFilters()">
            <fieldset>
              <legend>{{ 'Air conditioning' | t }}</legend>
              @for (option of [['', 'Any'], ['ac', 'AC'], ['nonac', 'Non AC']]; track option[0]) {
                <label class="check">
                  <input type="radio" name="ac" [checked]="filters().ac === option[0]" (change)="patch({ ac: option[0] })" />
                  <span>{{ option[1] | t }}</span>
                </label>
              }
            </fieldset>
            <fieldset>
              <legend>{{ 'Seat type' | t }}</legend>
              @for (option of [['', 'Any'], ['sleeper', 'Sleeper'], ['semi', 'Semi sleeper'], ['seater', 'Seater']]; track option[0]) {
                <label class="check">
                  <input type="radio" name="type" [checked]="filters().type === option[0]" (change)="patch({ type: option[0] })" />
                  <span>{{ option[1] | t }}</span>
                </label>
              }
            </fieldset>
            <fieldset>
              <legend>{{ 'Departure' | t }}</legend>
              @for (slot of slots; track slot.id) {
                <label class="check">
                  <input type="checkbox" [checked]="filters().slots.includes(slot.id)" (change)="toggle('slots', slot.id)" />
                  <span>{{ slot.name | t }}</span>
                </label>
              }
            </fieldset>
            <fieldset>
              <legend>{{ 'Operator' | t }}</legend>
              @for (operator of operators(); track operator) {
                <label class="check">
                  <input type="checkbox" [checked]="filters().operators.includes(operator)" (change)="toggle('operators', operator)" />
                  <span>{{ operator }}</span>
                </label>
              }
            </fieldset>
          </aside>

          <div>
            @for (trip of shown(); track trip.id) {
              <article class="trip">
                <div>
                  <h3>{{ trip.bus.operator }}</h3>
                  <p class="muted">{{ busType(trip.bus) | t }}</p>
                </div>
                <div class="trip-times">
                  <div>
                    <strong>{{ trip.departureAt | when: 'time' }}</strong><small>{{ trip.departureAt | when: 'day' }}</small>
                  </div>
                  <span class="trip-line">{{ trip.durationMin | duration }}</span>
                  <div>
                    <strong>{{ trip.arrivalAt | when: 'time' }}</strong><small>{{ trip.arrivalAt | when: 'day' }}</small>
                  </div>
                </div>
                <div class="trip-price">
                  <div class="price">{{ trip.fare | money }}</div>
                  <p class="muted">{{ trip.seatsLeft | count: '{n} seat left' : '{n} seats left' }}</p>
                  @if (trip.seatsLeft) {
                    <a class="btn small" [routerLink]="['/trip', trip.id]">{{ 'Choose seats' | t }}</a>
                  } @else {
                    <span class="tag">{{ 'Sold out' | t }}</span>
                  }
                </div>
                <div class="amenities">
                  @if (trip.status === 'delayed') {
                    <span class="tag sun"><app-icon name="clock" />{{ 'Running {n} minutes late' | t: { n: trip.delayMinutes } }}</span>
                  }
                  @for (key of trip.bus.amenities; track key) {
                    @if (amenities[key]; as amenity) {
                      <span><app-icon [name]="amenity.icon" />{{ amenity.name | t }}</span>
                    }
                  }
                </div>
              </article>
            } @empty {
              <app-empty icon="search" heading="No bus matches these filters">
                <button type="button" class="btn quiet" (click)="clear()">{{ 'Clear filters' | t }}</button>
              </app-empty>
            }
          </div>
        </div>
      }

      @if (from() && to()) {
        <section class="section">
          <div class="section-head">
            <h2>{{ 'From travellers on this route' | t }}</h2>
            <a routerLink="/community/new" [queryParams]="{ from: from(), to: to() }">{{ 'Share your own tip' | t }}</a>
          </div>
          <div class="post-grid">
            @for (post of posts(); track post.id) {
              <app-post-card [post]="post" [eager]="$first" />
            } @empty {
              <p class="muted">{{ 'Nobody has written about this route yet. Yours could be the first story.' | t }}</p>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .search-head {
      margin-top: 1.75rem;
      align-items: end;
    }
    .sort {
      width: auto;
    }
  `,
})
export class SearchPage {
  private readonly catalog = inject(Catalog);
  private readonly community = inject(Community);
  private readonly errors = inject(Errors);

  readonly from = input('');
  readonly to = input('');
  readonly date = input('');
  protected readonly day = computed(() => this.date() || indiaDate());

  protected readonly busType = busType;
  protected readonly amenities = AMENITIES;
  protected readonly slots = SLOTS;
  protected readonly trips = signal<Trip[] | null>(null);
  protected readonly posts = signal<Post[]>([]);
  protected readonly problem = messageSignal();
  protected readonly sort = signal<Sort>('departure');
  protected readonly filters = signal(NO_FILTERS);
  protected readonly showFilters = signal(false);

  protected readonly operators = computed(() => [...new Set((this.trips() ?? []).map((t) => t.bus.operator))].sort());

  protected readonly shown = computed(() => {
    const { ac, type, slots, operators } = this.filters();
    const list = (this.trips() ?? []).filter((trip) => {
      const hour = Number(
        new Intl.DateTimeFormat('en-GB', { hour: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(trip.departureAt)),
      );
      return (
        (!ac || trip.bus.ac === (ac === 'ac')) &&
        (!type || trip.bus.kind === type) &&
        (!slots.length || SLOTS.some((s) => slots.includes(s.id) && hour >= s.from && hour < s.to)) &&
        (!operators.length || operators.includes(trip.bus.operator))
      );
    });
    const order: Record<Sort, (a: Trip, b: Trip) => number> = {
      departure: (a, b) => a.departureAt.localeCompare(b.departureAt),
      price: (a, b) => a.fare - b.fare,
      duration: (a, b) => a.durationMin - b.durationMin,
      seats: (a, b) => b.seatsLeft - a.seatsLeft,
    };
    return list.sort(order[this.sort()]);
  });

  constructor() {
    effect((onCleanup) => {
      const [from, to, date] = [this.from(), this.to(), this.day()];
      let current = true;
      onCleanup(() => (current = false)); // ignore answers for an older search
      this.trips.set(null);
      this.problem.set(null);
      this.filters.set(NO_FILTERS);
      this.catalog.search(from, to, date).then(
        (result) => current && this.trips.set(result.trips),
        (error) => current && this.problem.set(this.errors.read(error)),
      );
      this.posts.set([]);
      if (from && to) {
        this.community.posts({ from, to, sort: 'popular', limit: 3 }).then(
          (page) => current && this.posts.set(page.items),
          () => undefined,
        );
      }
    });
  }

  protected patch(change: Partial<typeof NO_FILTERS>): void {
    this.filters.update((filters) => ({ ...filters, ...change }));
  }

  protected toggle(key: 'slots' | 'operators', value: string): void {
    this.filters.update((filters) => {
      const list = filters[key];
      return { ...filters, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] };
    });
  }

  protected clear(): void {
    this.filters.set(NO_FILTERS);
  }
}
