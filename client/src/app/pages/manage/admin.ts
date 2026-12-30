import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { TPipe } from '../../core/i18n';
import { AdminBoards, AdminBookings, AdminMembers, AdminOverview } from './admin-people';
import { AdminNotifications } from './admin-notifications';
import { AdminBuses, AdminDepartures, AdminRoutes, AdminTimetable } from './admin-transport';

const TABS = [
  ['overview', 'Overview'],
  ['departures', 'Departures'],
  ['timetable', 'Timetable'],
  ['routes', 'Routes'],
  ['buses', 'Buses'],
  ['bookings', 'Bookings'],
  ['members', 'Members'],
  ['boards', 'Boards'],
  ['notifications', 'Notifications'],
];

@Component({
  selector: 'app-admin',
  imports: [
    AdminOverview, AdminDepartures, AdminTimetable, AdminRoutes, AdminBuses,
    AdminBookings, AdminMembers, AdminBoards, AdminNotifications, TPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap page">
      <h1>{{ 'Admin' | t }}</h1>
      <div class="tabs">
        @for (item of tabs; track item[0]) {
          <button type="button" [class.active]="current() === item[0]" [attr.aria-pressed]="current() === item[0]" (click)="open(item[0])">{{ item[1] | t }}</button>
        }
      </div>
      @switch (current()) {
        @case ('overview') { <app-admin-overview /> }
        @case ('departures') { <app-admin-departures /> }
        @case ('timetable') { <app-admin-timetable /> }
        @case ('routes') { <app-admin-routes /> }
        @case ('buses') { <app-admin-buses /> }
        @case ('bookings') { <app-admin-bookings /> }
        @case ('members') { <app-admin-members /> }
        @case ('boards') { <app-admin-boards /> }
        @case ('notifications') { <app-admin-notifications /> }
      }
    </div>
  `,
  styles: `
    .tabs {
      margin-block: 1rem 1.25rem;
    }
  `,
})
export class AdminPage {
  private readonly router = inject(Router);
  readonly tab = input<string>();
  protected readonly tabs = TABS;
  protected readonly current = computed(() => (TABS.some((t) => t[0] === this.tab()) ? this.tab()! : 'overview'));

  protected open(tab: string): void {
    void this.router.navigate([], { queryParams: { tab } });
  }
}
