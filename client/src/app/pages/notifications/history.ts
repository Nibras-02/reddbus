import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { AgoPipe, WhenPipe } from '../../core/dates';
import { Errors } from '../../core/errors';
import { messageSignal, TPipe } from '../../core/i18n';
import { AppNotification, Delivery, Notifications } from '../../core/notifications';
import { Icon } from '../../shared/icon';
import { Empty, Toasts } from '../../shared/ui';
import { DeliveryStatusLine } from './delivery-status';
import { TOPICS, topicIcon } from './labels';

@Component({
  selector: 'app-notifications',
  imports: [FormsModule, RouterLink, Icon, Empty, DeliveryStatusLine, TPipe, AgoPipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap page narrow">
      <div class="row">
        <h1>{{ 'Notifications' | t }}</h1>
        <a routerLink="/notifications/settings" class="btn quiet small push">
          <app-icon name="settings" />{{ 'Settings' | t }}
        </a>
      </div>

      <div class="tabs">
        <a routerLink="." [queryParams]="{ topic: topic() || null }" [class.active]="show() !== 'unread'">{{ 'All' | t }}</a>
        <a routerLink="." [queryParams]="{ show: 'unread', topic: topic() || null }" [class.active]="show() === 'unread'">
          {{ 'Unread' | t }} @if (service.unread()) { ({{ service.unread() }}) }
        </a>
      </div>

      <div class="row tools">
        <label class="row">
          <span class="sr-only">{{ 'Topic' | t }}</span>
          <select class="input" name="topic" [ngModel]="topic() ?? ''" (ngModelChange)="filter($event)">
            <option value="">{{ 'All topics' | t }}</option>
            @for (item of topics; track item.id) {
              <option [value]="item.id">{{ item.name | t }}</option>
            }
          </select>
        </label>
        @if (service.unread()) {
          <button type="button" class="link-btn push" (click)="readAll()">{{ 'Mark all as read' | t }}</button>
        }
      </div>

      @if (problem()) {
        <app-empty icon="triangle-alert" heading="The notifications could not be loaded" [text]="problem()" />
      } @else if (!list()) {
        <p class="loading">{{ 'Loading' | t }}</p>
      } @else {
        <ul class="notices">
          @for (item of list(); track item.id) {
            <li class="card notice" [class.unread]="!item.read">
              <span class="notice-icon" [attr.data-topic]="item.topic"><app-icon [name]="icon(item.topic)" /></span>
              <div>
                <a [href]="item.link" class="notice-title" (click)="open($event, item)">{{ item.title }}</a>
                @if (!item.read) {
                  <span class="dot" role="img" [attr.aria-label]="'Unread' | t"></span>
                }
                <p>{{ item.body }}</p>
                @if (item.note) {
                  <p class="muted">{{ 'Message from the operator' | t }}: {{ item.note }}</p>
                }
                <div class="deliveries">
                  <span class="muted" [title]="item.createdAt | when">{{ item.createdAt | ago }}</span>
                  @for (delivery of item.deliveries; track delivery.id) {
                    <app-delivery-status [delivery]="delivery" (changed)="update(item, $event)" />
                  }
                </div>
              </div>
            </li>
          } @empty {
            <app-empty icon="bell" [heading]="show() === 'unread' ? 'Nothing unread' : 'No notifications yet'" text="Tickets, delays and reminders will appear here." />
          }
        </ul>
        @if (hasMore()) {
          <p class="more"><button type="button" class="btn quiet" (click)="load(false)">{{ 'Show more' | t }}</button></p>
        }
      }
    </div>
  `,
})
export class NotificationsPage {
  protected readonly service = inject(Notifications);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly errors = inject(Errors);
  private readonly toasts = inject(Toasts);

  readonly show = input<string>();
  readonly topic = input<string>();
  protected readonly topics = TOPICS;
  protected readonly icon = topicIcon;
  protected readonly list = signal<AppNotification[] | null>(null);
  protected readonly hasMore = signal(false);
  protected readonly problem = messageSignal();
  private page = 0;
  private request = 0;

  constructor() {
    effect(() => {
      this.show();
      this.topic();
      this.service.arrived();
      this.auth.user()?.language; // the server writes these texts, so they are fetched again
      untracked(() => void this.load(true));
    });
  }

  protected async load(fresh: boolean): Promise<void> {
    const request = ++this.request;
    const page = fresh ? 1 : this.page + 1;
    try {
      const result = await this.service.list(page, { unread: this.show() === 'unread', topic: this.topic() });
      if (request !== this.request) return; // a newer filter was chosen meanwhile
      this.page = page;
      this.problem.set(null);
      this.hasMore.set(result.hasMore);
      this.list.update((list) => {
        const kept = fresh ? [] : (list ?? []);
        const known = new Set(kept.map((n) => n.id));
        return [...kept, ...result.items.filter((n) => !known.has(n.id))];
      });
    } catch (error) {
      if (request === this.request) this.problem.set(this.errors.read(error));
    }
  }

  protected filter(topic: string): void {
    void this.router.navigate([], { queryParams: { topic: topic || null }, queryParamsHandling: 'merge' });
  }

  /** Opens the ticket or the offer, and marks the notification as read. */
  protected open(event: MouseEvent, item: AppNotification): void {
    if (!item.read) {
      this.replace({ ...item, read: true });
      this.service.markRead(item.id).catch(() => undefined); // it stays unread, which does no harm
    }
    if (event.ctrlKey || event.metaKey || event.shiftKey) return; // a new tab, as the person asked
    event.preventDefault();
    void this.router.navigateByUrl(item.link);
  }

  protected async readAll(): Promise<void> {
    try {
      await this.service.markRead();
      await this.load(true);
    } catch (error) {
      this.toasts.fail(error);
    }
  }

  protected update(item: AppNotification, delivery: Delivery): void {
    this.replace({ ...item, deliveries: item.deliveries.map((d) => (d.id === delivery.id ? delivery : d)) });
  }

  private replace(item: AppNotification): void {
    this.list.update((list) => list?.map((n) => (n.id === item.id ? item : n)) ?? null);
  }
}
