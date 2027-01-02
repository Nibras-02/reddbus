import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AgoPipe } from '../../core/dates';
import { Errors } from '../../core/errors';
import { messageSignal, TPipe } from '../../core/i18n';
import { LogEntry, Moderation, ModerationAction, QueueItem, RemovedItem } from '../../core/moderation';
import { Icon } from '../../shared/icon';
import { Author, Dialogs, Empty, Toasts } from '../../shared/ui';
import { SuspendButton } from './suspend-button';

const REASONS: Record<string, string> = {
  spam: 'Spam or advertising',
  abuse: 'Abuse or hate',
  inappropriate: 'Not suitable for this community',
  misleading: 'False or misleading information',
  privacy: 'Shows private information',
  other: 'Something else',
};

const ACTIONS: Record<string, string> = {
  approve: 'Approved',
  hide: 'Hidden',
  remove: 'Removed',
  feature: 'Made editor pick',
  unfeature: 'Removed editor pick',
  suspend: 'Paused posting',
  unsuspend: 'Allowed posting again',
};

@Component({
  selector: 'app-moderation',
  imports: [RouterLink, Icon, Author, Empty, SuspendButton, TPipe, AgoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap page narrow">
      <h1>{{ 'Moderation' | t }}</h1>
      <div class="tabs">
        @for (item of tabs; track item[0]) {
          <button type="button" [class.active]="tab() === item[0]" [attr.aria-pressed]="tab() === item[0]" (click)="tab.set(item[0])">{{ item[1] | t }}</button>
        }
      </div>

      @if (problem()) {
        <app-empty icon="triangle-alert" heading="This list could not be loaded" [text]="problem()" />
      } @else if (loading()) {
        <p class="loading">{{ 'Loading' | t }}</p>
      } @else {
        @switch (tab()) {
          @case ('queue') {
            @for (item of queue(); track item.id) {
              <article class="card review">
                <app-author [member]="item.author">{{ (item.type === 'post' ? 'Post' : 'Comment') | t }}, {{ item.createdAt | ago }}</app-author>
                <h2 class="post-title">
                  @if (item.type === 'comment') {
                    {{ 'Comment on' | t }}
                  }
                  <a [routerLink]="['/community/post', item.postId]">{{ item.title }}</a>
                </h2>
                <p class="post-text">{{ item.body }}</p>
                @if (item.photos.length) {
                  <div class="review-photos">
                    @for (photo of item.photos; track photo) {
                      <a [href]="'/api/photos/' + photo" target="_blank"><img [src]="'/api/photos/' + photo" [alt]="'Photo in the reported post' | t" /></a>
                    }
                  </div>
                }
                <ul class="reasons">
                  @if (item.note) {
                    <li><strong>{{ item.note | t }}</strong></li>
                  }
                  @for (report of item.reports; track $index) {
                    <li>{{ reasons[report.reason] | t }}, {{ 'reported by {name}' | t: { name: report.by } }}@if (report.details) {: {{ report.details }}}</li>
                  }
                </ul>
                <div class="row">
                  <button type="button" class="btn small" (click)="act(item, 'approve')"><app-icon name="circle-check" />{{ (item.status === 'published' ? 'Keep it' : 'Publish it') | t }}</button>
                  @if (item.status === 'published') {
                    <button type="button" class="btn quiet small" (click)="act(item, 'hide')"><app-icon name="eye-off" />{{ 'Hide' | t }}</button>
                  }
                  <button type="button" class="btn quiet small" (click)="act(item, 'remove')"><app-icon name="trash-2" />{{ 'Remove' | t }}</button>
                  @if (item.author.role === 'user' && item.author.id) {
                    <app-suspend-button class="push" [memberId]="item.author.id" />
                  }
                </div>
              </article>
            } @empty {
              <app-empty icon="shield-check" heading="Nothing to review" text="Reported posts and comments show up here." />
            }
          }
          @case ('removed') {
            @for (item of removed(); track item.id) {
              <article class="card review">
                <app-author [member]="item.author">{{ (item.type === 'post' ? 'Post' : 'Comment') | t }}</app-author>
                @if (item.title) {
                  <h2 class="post-title">{{ item.title }}</h2>
                }
                <p class="post-text short">{{ item.body }}</p>
                <p class="problem">{{ item.note }}</p>
                <div class="row">
                  <button type="button" class="btn quiet small" (click)="act(item, 'approve')"><app-icon name="rotate-ccw" />{{ 'Bring it back' | t }}</button>
                </div>
              </article>
            } @empty {
              <app-empty icon="trash-2" heading="Nothing has been removed" />
            }
          }
          @case ('log') {
            <div class="table-wrap">
              <table>
                <thead>
                  <tr><th>{{ 'When' | t }}</th><th>{{ 'Moderator' | t }}</th><th>{{ 'Action' | t }}</th><th>{{ 'About' | t }}</th></tr>
                </thead>
                <tbody>
                  @for (entry of log(); track entry.id) {
                    <tr>
                      <td>{{ entry.at | ago }}</td>
                      <td>{{ entry.moderator }}</td>
                      <td>{{ actions[entry.action] | t }}</td>
                      <td>{{ entry.label }}@if (entry.reason) {<br /><small class="muted">{{ entry.reason | t }}</small>}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4" class="muted">{{ 'No decisions yet' | t }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
          }
        }
      }
    </div>
  `,
  styles: `
    .tabs {
      margin-block: 1rem 1.25rem;
    }
  `,
})
export class ModerationPage {
  private readonly moderation = inject(Moderation);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly errors = inject(Errors);

  protected readonly tabs = [
    ['queue', 'To review'],
    ['removed', 'Removed'],
    ['log', 'History'],
  ];
  protected readonly reasons = REASONS;
  protected readonly actions = ACTIONS;
  protected readonly tab = signal('queue');
  protected readonly queue = signal<QueueItem[]>([]);
  protected readonly removed = signal<RemovedItem[]>([]);
  protected readonly log = signal<LogEntry[]>([]);
  protected readonly loading = signal(true);
  protected readonly problem = messageSignal();

  constructor() {
    effect(() => void this.load(this.tab()));
  }

  private async load(tab: string): Promise<void> {
    this.loading.set(true);
    this.problem.set(null);
    try {
      if (tab === 'queue') this.queue.set(await this.moderation.queue());
      else if (tab === 'removed') this.removed.set(await this.moderation.removed());
      else this.log.set((await this.moderation.log()).items);
    } catch (error) {
      this.problem.set(this.errors.read(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected async act(item: { type: 'post' | 'comment'; id: string }, action: ModerationAction): Promise<void> {
    let reason: string | null = '';
    if (action !== 'approve') {
      reason = await this.dialogs.confirm({
        title: action === 'remove' ? 'Remove this for everybody?' : 'Hide this for now?',
        action: action === 'remove' ? 'Remove' : 'Hide',
        danger: true,
        input: 'Reason, shown to the author',
        inputRequired: true,
      });
      if (reason === null) return;
    }
    try {
      await this.moderation.act(item.type, item.id, action, reason);
      this.toasts.show('Decision saved');
      await this.load(this.tab());
    } catch (error) {
      this.toasts.fail(error);
    }
  }
}
