import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Catalog } from '../../core/catalog';
import { DurationPipe, MoneyPipe, WhenPipe, indiaDate } from '../../core/dates';
import { I18n, RoutePipe, TPipe } from '../../core/i18n';
import { City, Trip } from '../../core/models';
import { Dialogs } from '../../shared/ui';
import { AMENITIES, busType } from '../travel/labels';
import { AdminBus, AdminRoute, AdminSchedule, AdminTab } from './admin-base';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

@Component({
  selector: 'app-admin-departures',
  imports: [FormsModule, TPipe, RoutePipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack">
      <div class="card form-grid">
        <label class="field">
          <span>{{ 'Route' | t }}</span>
          <select [ngModel]="route()" (ngModelChange)="route.set($event)">
            @for (r of routes(); track r._id) {
              <option [value]="r._id">{{ r | route }}</option>
            }
          </select>
        </label>
        <label class="field">
          <span>{{ 'Date' | t }}</span>
          <input type="date" [ngModel]="date()" (ngModelChange)="date.set($event)" />
        </label>
      </div>
      @if (problem()) {
        <p class="problem" role="alert">{{ problem() }}</p>
      }
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>{{ 'Departure' | t }}</th><th>{{ 'Bus' | t }}</th><th>{{ 'Seats sold' | t }}</th><th>{{ 'Status' | t }}</th><th></th></tr>
          </thead>
          <tbody>
            @for (trip of trips(); track trip.id) {
              <tr>
                <td>{{ trip.departureAt | when }}</td>
                <td>{{ trip.bus.operator }}<br /><small class="muted">{{ busType(trip.bus) | t }}, {{ trip.bus.number }}</small></td>
                <td>{{ trip.seatsTotal - trip.seatsLeft }} / {{ trip.seatsTotal }}</td>
                <td>
                  @switch (trip.status) {
                    @case ('scheduled') { <span class="tag good">{{ 'On time' | t }}</span> }
                    @case ('delayed') { <span class="tag sun">{{ '{n} minutes late' | t: { n: trip.delayMinutes } }}</span> }
                    @case ('cancelled') { <span class="tag brand">{{ 'Cancelled' | t }}</span> }
                  }
                </td>
                <td>
                  @if (trip.status !== 'cancelled') {
                    <span class="row">
                      <button type="button" class="btn quiet small" (click)="delay(trip)">{{ 'Set delay' | t }}</button>
                      <button type="button" class="btn quiet small" (click)="cancel(trip)">{{ 'Cancel trip' | t }}</button>
                    </span>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="muted">{{ 'No buses on this day' | t }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class AdminDepartures extends AdminTab {
  private readonly dialogs = inject(Dialogs);
  private readonly i18n = inject(I18n);
  protected readonly busType = busType;
  protected readonly routes = signal<AdminRoute[]>([]);
  protected readonly route = signal('');
  protected readonly date = signal(indiaDate(1));
  protected readonly trips = signal<Trip[]>([]);

  constructor() {
    super();
    void this.run(async () => {
      this.routes.set(await this.get<AdminRoute[]>('routes'));
      this.route.set(this.routes()[0]?._id ?? '');
    });
    effect(() => {
      if (this.route() && this.date()) void this.load(this.route(), this.date());
    });
  }

  private load(route: string, date: string): Promise<void> {
    return this.run(async () => {
      const trips = await this.get<Trip[]>('trips', { route, date });
      if (route === this.route() && date === this.date()) this.trips.set(trips);
    });
  }

  protected async delay(trip: Trip): Promise<void> {
    const minutes = await this.dialogs.confirm({
      title: 'How many minutes late?',
      text: this.i18n.t('Write 0 when the bus is on time again.'),
      action: 'Save',
      input: 'Minutes',
    });
    if (minutes === null || !/^\d+$/.test(minutes)) return;
    if (await this.send('POST', `trips/${trip.id}/delay`, { minutes: Number(minutes) })) {
      await this.load(this.route(), this.date());
    }
  }

  protected async cancel(trip: Trip): Promise<void> {
    const note = await this.dialogs.confirm({
      title: 'Cancel this trip?',
      text: this.i18n.t('All passengers get a full refund. This cannot be undone.'),
      action: 'Cancel trip',
      danger: true,
      input: 'Reason, shown to passengers',
      inputRequired: true,
    });
    if (note === null) return;
    if (await this.send('POST', `trips/${trip.id}/cancel`, { note }, 'Trip cancelled')) {
      await this.load(this.route(), this.date());
    }
  }
}

@Component({
  selector: 'app-admin-timetable',
  imports: [FormsModule, TPipe, RoutePipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack">
      <form class="card stack" (ngSubmit)="save()">
        <h2>{{ (editing() ? 'Change a departure' : 'Add a departure') | t }}</h2>
        <div class="form-grid">
          <label class="field">
            <span>{{ 'Route' | t }}</span>
            <select name="route" [disabled]="!!editing()" [(ngModel)]="form.route">
              <option value="">{{ 'Choose' | t }}</option>
              @for (r of routes(); track r._id) {
                <option [value]="r._id">{{ r | route }}</option>
              }
            </select>
          </label>
          <label class="field">
            <span>{{ 'Bus' | t }}</span>
            <select name="bus" [disabled]="!!editing()" [(ngModel)]="form.bus">
              <option value="">{{ 'Choose' | t }}</option>
              @for (b of buses(); track b._id) {
                <option [value]="b._id">{{ b.number }}, {{ b.operator }}</option>
              }
            </select>
          </label>
          <label class="field"><span>{{ 'Departure time' | t }}</span><input type="time" name="time" [(ngModel)]="form.departureTime" /></label>
          <label class="field"><span>{{ 'Fare in rupees' | t }}</span><input type="number" name="fare" min="50" [(ngModel)]="form.fare" /></label>
        </div>
        <fieldset class="row">
          <legend class="legend">{{ 'Days' | t }}</legend>
          @for (day of dayNames; track day; let i = $index) {
            <label class="check"><input type="checkbox" [checked]="form.days.includes(i)" (change)="toggleDay(i)" />{{ day | t }}</label>
          }
        </fieldset>
        @if (problem()) {
          <p class="problem" role="alert">{{ problem() }}</p>
        }
        <div class="row">
          <button class="btn">{{ (editing() ? 'Save changes' : 'Add departure') | t }}</button>
          @if (editing()) {
            <button type="button" class="btn quiet" (click)="reset()">{{ 'Go back' | t }}</button>
          }
        </div>
        @if (editing()) {
          <p class="muted">{{ 'Trips that already have bookings keep their old time and fare.' | t }}</p>
        }
      </form>
      <label class="field"><span>{{ 'Find a route' | t }}</span><input [ngModel]="find()" (ngModelChange)="find.set($event)" /></label>
      <div class="table-wrap">
        <table>
          <thead><tr><th>{{ 'Route' | t }}</th><th>{{ 'Departure' | t }}</th><th>{{ 'Bus' | t }}</th><th>{{ 'Fare' | t }}</th><th>{{ 'Days' | t }}</th><th></th></tr></thead>
          <tbody>
            @for (s of shown(); track s._id) {
              <tr [class.muted]="!s.active">
                <td>{{ s.route | route }}</td>
                <td>{{ s.departureTime }}</td>
                <td>{{ s.bus.operator }}<br /><small class="muted">{{ busType(s.bus) | t }}</small></td>
                <td>{{ s.fare | money }}</td>
                <td>{{ s.days.length === 7 ? ('Every day' | t) : dayList(s.days) }}</td>
                <td>
                  <span class="row">
                    <button type="button" class="btn quiet small" (click)="edit(s)">{{ 'Edit' | t }}</button>
                    <button type="button" class="btn quiet small" (click)="toggle(s)">{{ (s.active ? 'Stop' : 'Start again') | t }}</button>
                  </span>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (matching().length > shown().length) {
        <p class="muted">{{ 'Showing {n} of {total}. Type a city to see the others.' | t: { n: shown().length, total: matching().length } }}</p>
      }
    </div>
  `,
})
export class AdminTimetable extends AdminTab {
  private readonly i18n = inject(I18n);
  protected readonly dayNames = DAY_NAMES;
  protected readonly busType = busType;
  protected readonly routes = signal<AdminRoute[]>([]);
  protected readonly buses = signal<AdminBus[]>([]);
  protected readonly schedules = signal<AdminSchedule[]>([]);
  protected readonly editing = signal('');
  protected readonly find = signal('');
  protected readonly matching = computed(() => {
    const text = this.find().trim().toLowerCase();
    return this.schedules().filter((s) => [s.route.from, s.route.to].flatMap((city) => [city, this.i18n.t(city)]).join(' ').toLowerCase().includes(text));
  });
  protected readonly shown = computed(() => this.matching().slice(0, 40));
  protected form = this.blank();

  constructor() {
    super();
    void this.run(async () => {
      const [routes, buses, schedules] = await Promise.all([
        this.get<AdminRoute[]>('routes'),
        this.get<AdminBus[]>('buses'),
        this.get<AdminSchedule[]>('schedules'),
      ]);
      this.routes.set(routes.filter((r) => r.active));
      this.buses.set(buses.filter((b) => b.active));
      this.schedules.set(schedules);
    });
  }

  private blank() {
    return { route: '', bus: '', departureTime: '21:00', fare: 800, days: [0, 1, 2, 3, 4, 5, 6] };
  }

  protected dayList(days: number[]): string {
    return days.map((d) => this.i18n.t(DAY_NAMES[d])).join(', ');
  }

  protected toggleDay(day: number): void {
    const { days } = this.form;
    this.form.days = days.includes(day) ? days.filter((d) => d !== day) : [...days, day];
  }

  protected edit(s: AdminSchedule): void {
    this.editing.set(s._id);
    this.form = { route: s.route._id, bus: s.bus._id, departureTime: s.departureTime, fare: s.fare, days: [...s.days] };
    window.scrollTo({ top: 0 });
  }

  protected reset(): void {
    this.editing.set('');
    this.form = this.blank();
  }

  protected async save(): Promise<void> {
    const id = this.editing();
    const saved = await this.send<AdminSchedule>(id ? 'PATCH' : 'POST', id ? `schedules/${id}` : 'schedules', this.form);
    if (!saved) return;
    this.schedules.update((list) => (id ? list.map((s) => (s._id === id ? saved : s)) : [saved, ...list]));
    this.reset();
  }

  protected async toggle(s: AdminSchedule): Promise<void> {
    const saved = await this.send<AdminSchedule>('PATCH', `schedules/${s._id}`, { active: !s.active });
    if (saved) this.schedules.update((list) => list.map((item) => (item._id === s._id ? saved : item)));
  }
}

@Component({
  selector: 'app-admin-routes',
  imports: [FormsModule, TPipe, RoutePipe, DurationPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack">
      <form class="card stack" (ngSubmit)="add()">
        <h2>{{ 'Add a route' | t }}</h2>
        <div class="form-grid">
          @for (side of sides; track side[0]) {
            <label class="field">
              <span>{{ side[1] | t }}</span>
              <select [name]="side[0]" [(ngModel)]="form[side[0]]">
                <option value="">{{ 'Choose' | t }}</option>
                @for (city of cities(); track city.name) {
                  <option [value]="city.name">{{ city.name | t }}</option>
                }
              </select>
            </label>
          }
          <label class="field"><span>{{ 'Distance in km' | t }}</span><input type="number" name="km" [(ngModel)]="form.distanceKm" /></label>
          <label class="field"><span>{{ 'Duration in minutes' | t }}</span><input type="number" name="minutes" [(ngModel)]="form.durationMin" /></label>
        </div>
        @if (problem()) {
          <p class="problem" role="alert">{{ problem() }}</p>
        }
        <button class="btn">{{ 'Add route' | t }}</button>
      </form>
      <div class="table-wrap">
        <table>
          <thead><tr><th>{{ 'Route' | t }}</th><th>{{ 'Distance' | t }}</th><th>{{ 'Duration' | t }}</th><th></th></tr></thead>
          <tbody>
            @for (r of routes(); track r._id) {
              <tr [class.muted]="!r.active">
                <td>{{ r | route }}</td>
                <td>{{ '{n} km' | t: { n: r.distanceKm } }}</td>
                <td>{{ r.durationMin | duration }}</td>
                <td><button type="button" class="btn quiet small" (click)="toggle(r)">{{ (r.active ? 'Stop' : 'Start again') | t }}</button></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class AdminRoutes extends AdminTab {
  protected readonly sides: ['from' | 'to', string][] = [['from', 'From'], ['to', 'To']];
  protected readonly cities = signal<City[]>([]);
  protected readonly routes = signal<AdminRoute[]>([]);
  protected form = { from: '', to: '', distanceKm: null as number | null, durationMin: null as number | null };

  constructor() {
    super();
    const catalog = inject(Catalog);
    void this.run(async () => {
      this.cities.set(await catalog.cities());
      this.routes.set(await this.get<AdminRoute[]>('routes'));
    });
  }

  protected async add(): Promise<void> {
    const saved = await this.send<AdminRoute>('POST', 'routes', this.form);
    if (!saved) return;
    this.routes.update((list) => [saved, ...list]);
    this.form = { from: '', to: '', distanceKm: null, durationMin: null };
  }

  protected async toggle(route: AdminRoute): Promise<void> {
    const saved = await this.send<AdminRoute>('PATCH', `routes/${route._id}`, { active: !route.active });
    if (saved) this.routes.update((list) => list.map((r) => (r._id === route._id ? saved : r)));
  }
}

@Component({
  selector: 'app-admin-buses',
  imports: [FormsModule, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack">
      <form class="card stack" (ngSubmit)="add()">
        <h2>{{ 'Add a bus' | t }}</h2>
        <div class="form-grid">
          <label class="field"><span>{{ 'Operator' | t }}</span><input name="operator" maxlength="60" [(ngModel)]="form.operator" /></label>
          <label class="field"><span>{{ 'Bus number' | t }}</span><input name="number" maxlength="20" [(ngModel)]="form.number" /></label>
          <label class="field">
            <span>{{ 'Seat type' | t }}</span>
            <select name="kind" [(ngModel)]="form.kind">
              <option value="sleeper">{{ 'Sleeper' | t }}</option>
              <option value="semi">{{ 'Semi sleeper' | t }}</option>
              <option value="seater">{{ 'Seater' | t }}</option>
            </select>
          </label>
        </div>
        <fieldset class="row">
          <legend class="legend">{{ 'On board' | t }}</legend>
          <label class="check"><input type="checkbox" name="ac" [(ngModel)]="form.ac" />{{ 'AC' | t }}</label>
          @for (item of amenities; track item.id) {
            <label class="check"><input type="checkbox" [checked]="form.amenities.includes(item.id)" (change)="toggleAmenity(item.id)" />{{ item.name | t }}</label>
          }
        </fieldset>
        @if (problem()) {
          <p class="problem" role="alert">{{ problem() }}</p>
        }
        <button class="btn">{{ 'Add bus' | t }}</button>
      </form>
      <label class="field"><span>{{ 'Find a bus' | t }}</span><input [ngModel]="find()" (ngModelChange)="find.set($event)" /></label>
      <div class="table-wrap">
        <table>
          <thead><tr><th>{{ 'Bus number' | t }}</th><th>{{ 'Operator' | t }}</th><th>{{ 'Type' | t }}</th><th></th></tr></thead>
          <tbody>
            @for (b of shown(); track b._id) {
              <tr [class.muted]="!b.active">
                <td>{{ b.number }}</td><td>{{ b.operator }}</td><td>{{ busType(b) | t }}</td>
                <td><button type="button" class="btn quiet small" (click)="toggle(b)">{{ (b.active ? 'Take out of service' : 'Start again') | t }}</button></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="muted">{{ 'Taking a bus out of service also stops its departures.' | t }}</p>
    </div>
  `,
})
export class AdminBuses extends AdminTab {
  protected readonly busType = busType;
  protected readonly amenities = Object.entries(AMENITIES).map(([id, { name }]) => ({ id, name }));
  protected readonly buses = signal<AdminBus[]>([]);
  protected readonly find = signal('');
  protected readonly shown = computed(() => {
    const text = this.find().trim().toLowerCase();
    return this.buses().filter((b) => `${b.number} ${b.operator}`.toLowerCase().includes(text)).slice(0, 40);
  });
  protected form = this.blank();

  constructor() {
    super();
    void this.run(async () => this.buses.set(await this.get<AdminBus[]>('buses')));
  }

  private blank() {
    return { operator: '', number: '', kind: 'sleeper', ac: true, amenities: ['charging'] };
  }

  protected toggleAmenity(id: string): void {
    const list = this.form.amenities;
    this.form.amenities = list.includes(id) ? list.filter((a) => a !== id) : [...list, id];
  }

  protected async add(): Promise<void> {
    const saved = await this.send<AdminBus>('POST', 'buses', this.form);
    if (!saved) return;
    this.buses.update((list) => [saved, ...list]);
    this.form = this.blank();
  }

  protected async toggle(bus: AdminBus): Promise<void> {
    const saved = await this.send<AdminBus>('PATCH', `buses/${bus._id}`, { active: !bus.active });
    if (saved) this.buses.update((list) => list.map((b) => (b._id === bus._id ? saved : b)));
  }
}
