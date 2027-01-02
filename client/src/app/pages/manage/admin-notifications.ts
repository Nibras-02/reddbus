import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Auth } from '../../core/auth';
import { Catalog } from '../../core/catalog';
import { WhenPipe } from '../../core/dates';
import { CountPipe, TPipe } from '../../core/i18n';
import { City, Page } from '../../core/models';
import { Channel, Delivery, DeliveryStatus } from '../../core/notifications';
import { CityInput } from '../../shared/city-input';
import { STATUS_NAMES, reasonOf, statusTone } from '../notifications/labels';
import { AdminTab } from './admin-base';

interface Language {
  code: string;
  name: string;
}

interface Overview {
  ready: Record<Channel, boolean>;
  totals: ({ channel: Channel } & Record<DeliveryStatus, number>)[];
  audience: number;
  languages: Language[];
  campaigns: {
    id: string;
    title: string;
    languages: string[];
    status: 'sending' | 'done';
    recipients: number;
    sent: number;
    waiting: number;
    failed: number;
    createdAt: string;
  }[];
}

interface AdminDelivery extends Delivery {
  member: string;
  title: string;
  log: { at: string; status: DeliveryStatus; detail: string }[];
  createdAt: string;
}

@Component({
  selector: 'app-admin-notifications',
  imports: [FormsModule, CityInput, TPipe, CountPipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack">
      @if (data(); as d) {
        @if (!d.ready.email) {
          <p class="note"><span>{{ 'Email is not set up. On your own computer, emails are printed in the server terminal. Add SMTP_USER and SMTP_PASS to send them.' | t }}</span></p>
        }
        @if (!d.ready.push) {
          <p class="note"><span>{{ 'Push messages are not set up. Run "npm run setup" and start the server again.' | t }}</span></p>
        }
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{{ 'Channel' | t }}</th>
                @for (status of columns; track status) {
                  <th>{{ names[status] | t }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (row of d.totals; track row.channel) {
                <tr>
                  <td>{{ (row.channel === 'email' ? 'Email' : 'Push') | t }}</td>
                  @for (status of columns; track status) {
                    <td>{{ row[status] }}</td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="row">
          <span class="muted">{{ 'Reminders and failed messages are handled automatically.' | t }}</span>
          <button type="button" class="btn quiet small push" (click)="checkNow()">{{ 'Check now' | t }}</button>
        </div>

        <form class="card stack" (ngSubmit)="sendOffer()" novalidate>
          <h2>{{ 'Send an offer' | t }}</h2>
          <p class="muted">{{ d.audience | count: '{n} member wants offers.' : '{n} members want offers.' }}</p>
          <div class="tabs">
            @for (language of d.languages; track language.code) {
              <button type="button" [class.active]="lang() === language.code" [attr.aria-pressed]="lang() === language.code" (click)="lang.set(language.code)">{{ language.name }}</button>
            }
          </div>
          @for (language of d.languages; track language.code) {
            @if (language.code === lang()) {
              <label class="field"><span>{{ 'Title' | t }}</span><input [name]="'title-' + language.code" maxlength="80" [(ngModel)]="texts[language.code].title" /></label>
              <label class="field">
                <span>{{ 'Message' | t }}</span>
                <textarea [name]="'body-' + language.code" rows="3" maxlength="300" [(ngModel)]="texts[language.code].body"></textarea>
                @if (language.code !== 'en') {
                  <small>{{ 'Leave this language empty to send the English text.' | t }}</small>
                }
              </label>
            }
          }
          <div class="form-grid">
            <app-city-input label="From" field="from" [cities]="cities()" [(value)]="from" />
            <app-city-input label="To" field="to" [cities]="cities()" [(value)]="to" />
          </div>
          <p class="muted">{{ 'With a route, the offer opens the buses of that route. Without one, it opens the start page.' | t }}</p>
          @if (problem()) {
            <p class="problem" role="alert">{{ problem() }}</p>
          }
          <button class="btn" [disabled]="busy() || !d.audience">{{ 'Send offer' | t }}</button>
        </form>

        @if (d.campaigns.length) {
          <h2>{{ 'Sent offers' | t }}</h2>
          <div class="table-wrap">
            <table>
              <thead><tr><th>{{ 'Offer' | t }}</th><th>{{ 'Members' | t }}</th><th>{{ 'Sent' | t }}</th><th>{{ 'Waiting' | t }}</th><th>{{ 'Failed' | t }}</th></tr></thead>
              <tbody>
                @for (campaign of d.campaigns; track campaign.id) {
                  <tr>
                    <td>{{ campaign.title }}<br /><small class="muted">{{ campaign.createdAt | when }}</small></td>
                    <td>{{ campaign.status === 'done' ? campaign.recipients : ('Sending' | t) }}</td>
                    <td>{{ campaign.sent }}</td><td>{{ campaign.waiting }}</td><td>{{ campaign.failed }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }

      <div class="row">
        <h2>{{ 'Delivery log' | t }}</h2>
        <select class="input log-filter push" name="status" [attr.aria-label]="'Status' | t" [ngModel]="status()" (ngModelChange)="status.set($event)">
          <option value="">{{ 'Every status' | t }}</option>
          @for (item of columns; track item) {
            <option [value]="item">{{ names[item] | t }}</option>
          }
        </select>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>{{ 'Message' | t }}</th><th>{{ 'Sent to' | t }}</th><th>{{ 'Status' | t }}</th><th></th></tr></thead>
          <tbody>
            @for (item of log(); track item.id) {
              <tr>
                <td>{{ item.title }}<br /><small class="muted">{{ item.createdAt | when }}</small></td>
                <td>{{ item.member }}<br /><small class="muted">{{ item.channel === 'email' ? item.to : ('Push' | t) }}</small></td>
                <td>
                  <span class="tag {{ tone(item.status) }}">{{ names[item.status] | t }}</span>
                  @if (reason(item)) {
                    <br /><small class="muted">{{ reason(item) | t }}</small>
                  }
                  @if (item.attempts > 1 || item.status === 'retrying' || item.status === 'failed') {
                    <details>
                      <summary>{{ item.log.length | count: '{n} entry' : '{n} entries' }}</summary>
                      @for (entry of item.log; track $index) {
                        <small class="entry">{{ entry.at | when }}: {{ names[entry.status] | t }}. {{ entry.detail | t }}</small>
                      }
                    </details>
                  }
                </td>
                <td>
                  @if (item.status === 'failed' || item.status === 'retrying') {
                    <button type="button" class="btn quiet small" (click)="retry(item)">{{ 'Try again' | t }}</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="muted">{{ 'No messages yet' | t }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (hasMore()) {
        <button type="button" class="btn quiet" (click)="loadLog(false)">{{ 'Show more' | t }}</button>
      }
    </div>
  `,
  styles: `
    .log-filter {
      width: auto;
    }
    .entry {
      display: block;
      max-width: 34ch;
      overflow-wrap: anywhere;
      color: var(--muted);
    }
    td {
      vertical-align: top;
    }
  `,
})
export class AdminNotifications extends AdminTab {
  protected readonly names = STATUS_NAMES;
  protected readonly tone = statusTone;
  protected readonly reason = reasonOf;
  protected readonly columns: DeliveryStatus[] = ['queued', 'sent', 'delivered', 'opened', 'retrying', 'failed', 'skipped'];
  protected readonly data = signal<Overview | null>(null);
  protected readonly cities = signal<City[]>([]);
  protected readonly lang = signal('en');
  protected readonly status = signal('');
  protected readonly log = signal<AdminDelivery[]>([]);
  protected readonly hasMore = signal(false);
  protected readonly busy = signal(false);
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected texts: Record<string, { title: string; body: string }> = {};
  private page = 1;

  constructor() {
    super();
    const catalog = inject(Catalog);
    const auth = inject(Auth);
    void this.run(async () => this.cities.set(await catalog.cities()));
    void this.loadOverview();
    effect(() => {
      this.status();
      auth.user()?.language; // the server writes the titles, so they are fetched again
      untracked(() => void this.loadLog(true));
    });
  }

  private loadOverview(): Promise<void> {
    return this.run(async () => {
      const data = await this.get<Overview>('notifications');
      for (const { code } of data.languages) this.texts[code] ??= { title: '', body: '' };
      this.data.set(data);
    });
  }

  protected loadLog(fresh: boolean): Promise<void> {
    return this.run(async () => {
      const status = this.status();
      const page = fresh ? 1 : this.page + 1;
      const result = await this.get<Page<AdminDelivery>>('notifications/deliveries', { page, status });
      if (status !== this.status()) return;
      this.page = page;
      this.log.update((list) => (fresh ? result.items : [...list, ...result.items]));
      this.hasMore.set(result.hasMore);
    });
  }

  private async reload(): Promise<void> {
    await Promise.all([this.loadOverview(), this.loadLog(true)]);
  }

  protected async checkNow(): Promise<void> {
    if (await this.send('POST', 'notifications/run', {}, 'Checked')) await this.reload();
  }

  protected async retry(item: AdminDelivery): Promise<void> {
    if (await this.send('POST', `notifications/deliveries/${item.id}/retry`, {}, '')) await this.reload();
  }

  protected async sendOffer(): Promise<void> {
    this.busy.set(true);
    const offer = { texts: this.texts, from: this.from(), to: this.to() };
    if (await this.send('POST', 'notifications/campaigns', offer, 'The offer is on its way')) {
      for (const text of Object.values(this.texts)) Object.assign(text, { title: '', body: '' });
      this.from.set('');
      this.to.set('');
      this.lang.set('en');
      setTimeout(() => void this.reload(), 1500); // the messages leave in the background
    } else {
      // Show the language that is only half filled in, because the message is about that one.
      const half = Object.entries(this.texts).find(([, text]) => Boolean(text.title.trim()) !== Boolean(text.body.trim()));
      if (half) this.lang.set(half[0]);
    }
    this.busy.set(false);
  }
}
