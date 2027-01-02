import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { MoneyPipe, WhenPipe } from '../../core/dates';
import { RoutePipe, TPipe } from '../../core/i18n';
import { BoardCategory, Page, Role, User } from '../../core/models';
import { TOPICS } from '../community/labels';
import { AdminTab } from './admin-base';

interface Overview {
  users: number;
  verified: number;
  confirmed: number;
  revenue: number;
  posts: number;
  openReports: number;
  routes: number;
  buses: number;
}

@Component({
  selector: 'app-admin-overview',
  imports: [RouterLink, TPipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (data(); as d) {
      <dl class="card stats">
        <div><dt>{{ 'Confirmed bookings' | t }}</dt><dd>{{ d.confirmed }}</dd></div>
        <div><dt>{{ 'Income after refunds' | t }}</dt><dd>{{ d.revenue | money }}</dd></div>
        <div><dt>{{ 'Members' | t }}</dt><dd>{{ d.users }}</dd></div>
        <div><dt>{{ 'Verified members' | t }}</dt><dd>{{ d.verified }}</dd></div>
        <div><dt>{{ 'Active routes' | t }}</dt><dd>{{ d.routes }}</dd></div>
        <div><dt>{{ 'Buses in service' | t }}</dt><dd>{{ d.buses }}</dd></div>
        <div><dt>{{ 'Community posts' | t }}</dt><dd>{{ d.posts }}</dd></div>
        <div><dt>{{ 'Open reports' | t }}</dt><dd>{{ d.openReports }}</dd></div>
      </dl>
      <p class="link"><a routerLink="/moderation">{{ 'Open moderation' | t }}</a></p>
    } @else if (problem()) {
      <p class="problem">{{ problem() }}</p>
    }
  `,
  styles: `
    .stats {
      margin-top: 0;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1.4rem 1.5rem;
    }
    .link {
      margin-top: 1rem;
    }
  `,
})
export class AdminOverview extends AdminTab {
  protected readonly data = signal<Overview | null>(null);
  constructor() {
    super();
    void this.run(async () => this.data.set(await this.get<Overview>('overview')));
  }
}

interface AdminBooking {
  id: string;
  reference: string;
  status: string;
  customer: { name: string; email: string } | null;
  from: string;
  to: string;
  operator: string;
  departureAt: string;
  seats: string[];
  total: number;
  refund: number;
}

@Component({
  selector: 'app-admin-bookings',
  imports: [TPipe, RoutePipe, MoneyPipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (problem()) {
      <p class="problem">{{ problem() }}</p>
    }
    <div class="table-wrap">
      <table>
        <thead><tr><th>{{ 'Ticket' | t }}</th><th>{{ 'Customer' | t }}</th><th>{{ 'Journey' | t }}</th><th>{{ 'Seats' | t }}</th><th>{{ 'Paid' | t }}</th><th>{{ 'Status' | t }}</th></tr></thead>
        <tbody>
          @for (b of list(); track b.id) {
            <tr>
              <td>{{ b.reference }}</td>
              <td>{{ b.customer?.name }}<br /><small class="muted">{{ b.customer?.email }}</small></td>
              <td>{{ b | route }}<br /><small class="muted">{{ b.departureAt | when }}, {{ b.operator }}</small></td>
              <td>{{ b.seats.join(', ') }}</td>
              <td>{{ b.total | money }}@if (b.refund) {<br /><small class="muted">{{ 'Refund {amount}' | t: { amount: (b.refund | money) } }}</small>}</td>
              <td><span class="tag" [class.good]="b.status === 'confirmed'" [class.brand]="b.status === 'cancelled'">{{ (b.status === 'confirmed' ? 'Confirmed' : 'Cancelled') | t }}</span></td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="muted">{{ 'No bookings yet' | t }}</td></tr>
          }
        </tbody>
      </table>
    </div>
    @if (hasMore()) {
      <p><button type="button" class="btn quiet" (click)="load()">{{ 'Show more' | t }}</button></p>
    }
  `,
})
export class AdminBookings extends AdminTab {
  protected readonly list = signal<AdminBooking[]>([]);
  protected readonly hasMore = signal(false);
  private page = 0;

  constructor() {
    super();
    void this.load();
  }

  protected load(): Promise<void> {
    return this.run(async () => {
      const page = await this.get<Page<AdminBooking>>('bookings', { page: this.page + 1 });
      this.page += 1;
      this.list.update((list) => [...list, ...page.items]);
      this.hasMore.set(page.hasMore);
    });
  }
}

@Component({
  selector: 'app-admin-members',
  imports: [FormsModule, RouterLink, TPipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack">
      <label class="field"><span>{{ 'Find a member' | t }}</span><input type="search" [ngModel]="q()" (change)="q.set($any($event.target).value)" /></label>
      @if (problem()) {
        <p class="problem" role="alert">{{ problem() }}</p>
      }
      <div class="table-wrap">
        <table>
          <thead><tr><th>{{ 'Member' | t }}</th><th>{{ 'Joined' | t }}</th><th>{{ 'Email' | t }}</th><th>{{ 'Role' | t }}</th></tr></thead>
          <tbody>
            @for (user of list(); track user.id) {
              <tr>
                <td><a [routerLink]="['/u', user.id]">{{ user.name }}</a></td>
                <td>{{ user.joinedAt | when: 'date' }}</td>
                <td>{{ user.email }}<br /><small class="muted">{{ (user.verified ? 'Verified' : 'Not verified yet') | t }}</small></td>
                <td>
                  <select class="input" [attr.aria-label]="'Role' | t" [disabled]="user.id === auth.user()?.id" [ngModel]="user.role" (ngModelChange)="setRole(user, $event)">
                    <option value="user">{{ 'Member' | t }}</option>
                    <option value="moderator">{{ 'Moderator' | t }}</option>
                    <option value="admin">{{ 'Admin' | t }}</option>
                  </select>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="muted">{{ 'Nobody found' | t }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (hasMore()) {
        <button type="button" class="btn quiet" (click)="more()">{{ 'Show more' | t }}</button>
      }
    </div>
  `,
})
export class AdminMembers extends AdminTab {
  protected readonly auth = inject(Auth);
  protected readonly q = signal('');
  protected readonly list = signal<User[]>([]);
  protected readonly hasMore = signal(false);
  private page = 1;

  constructor() {
    super();
    effect(() => {
      const q = this.q();
      void this.run(async () => {
        const page = await this.get<Page<User>>('users', { q });
        if (q !== this.q()) return;
        this.page = 1;
        this.list.set(page.items);
        this.hasMore.set(page.hasMore);
      });
    });
  }

  protected more(): Promise<void> {
    return this.run(async () => {
      const page = await this.get<Page<User>>('users', { q: this.q(), page: this.page + 1 });
      this.page += 1;
      this.list.update((list) => [...list, ...page.items]);
      this.hasMore.set(page.hasMore);
    });
  }

  protected async setRole(user: User, role: Role): Promise<void> {
    const saved = await this.send<User>('PATCH', `users/${user.id}/role`, { role });
    this.list.update((list) => list.map((u) => (u.id === user.id ? (saved ?? { ...user }) : u)));
  }
}

interface AdminBoard {
  _id: string;
  name: string;
  description: string;
  category: BoardCategory;
  active: boolean;
}

@Component({
  selector: 'app-admin-boards',
  imports: [FormsModule, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack">
      <form class="card stack" (ngSubmit)="save()">
        <h2>{{ (editing() ? 'Change a board' : 'Add a discussion board') | t }}</h2>
        <div class="form-grid">
          <label class="field"><span>{{ 'Name' | t }}</span><input name="name" maxlength="60" [(ngModel)]="form.name" /></label>
          <label class="field">
            <span>{{ 'Topic' | t }}</span>
            <select name="category" [(ngModel)]="form.category">
              @for (topic of topics; track topic.id) {
                <option [value]="topic.id">{{ topic.name | t }}</option>
              }
            </select>
          </label>
        </div>
        <label class="field"><span>{{ 'Description' | t }}</span><input name="description" maxlength="160" [(ngModel)]="form.description" /></label>
        @if (problem()) {
          <p class="problem" role="alert">{{ problem() }}</p>
        }
        <div class="row">
          <button class="btn">{{ (editing() ? 'Save changes' : 'Add board') | t }}</button>
          @if (editing()) {
            <button type="button" class="btn quiet" (click)="reset()">{{ 'Go back' | t }}</button>
          }
        </div>
      </form>
      <div class="table-wrap">
        <table>
          <thead><tr><th>{{ 'Board' | t }}</th><th>{{ 'Topic' | t }}</th><th></th></tr></thead>
          <tbody>
            @for (board of boards(); track board._id) {
              <tr [class.muted]="!board.active">
                <td>{{ board.name | t }}<br /><small class="muted">{{ board.description | t }}</small></td>
                <td>{{ topicName(board.category) | t }}</td>
                <td>
                  <span class="row">
                    <button type="button" class="btn quiet small" (click)="edit(board)">{{ 'Edit' | t }}</button>
                    <button type="button" class="btn quiet small" (click)="toggle(board)">{{ (board.active ? 'Close board' : 'Open again') | t }}</button>
                  </span>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class AdminBoards extends AdminTab {
  protected readonly topics = TOPICS;
  protected readonly boards = signal<AdminBoard[]>([]);
  protected readonly editing = signal('');
  protected form = this.blank();

  constructor() {
    super();
    void this.run(async () => this.boards.set(await this.get<AdminBoard[]>('boards')));
  }

  private blank() {
    return { name: '', description: '', category: 'routes' as BoardCategory };
  }

  protected topicName = (id: BoardCategory) => TOPICS.find((t) => t.id === id)!.name;

  protected edit(board: AdminBoard): void {
    this.editing.set(board._id);
    this.form = { name: board.name, description: board.description, category: board.category };
    window.scrollTo({ top: 0 });
  }

  protected reset(): void {
    this.editing.set('');
    this.form = this.blank();
  }

  protected async save(): Promise<void> {
    const id = this.editing();
    const saved = await this.send<AdminBoard>(id ? 'PATCH' : 'POST', id ? `boards/${id}` : 'boards', this.form);
    if (!saved) return;
    this.boards.update((list) => (id ? list.map((b) => (b._id === id ? saved : b)) : [...list, saved]));
    this.reset();
  }

  protected async toggle(board: AdminBoard): Promise<void> {
    const saved = await this.send<AdminBoard>('PATCH', `boards/${board._id}`, { active: !board.active });
    if (saved) this.boards.update((list) => list.map((b) => (b._id === board._id ? saved : b)));
  }
}
