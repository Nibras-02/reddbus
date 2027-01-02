import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Community } from '../../core/community';
import { AgoPipe, WhenPipe } from '../../core/dates';
import { Errors } from '../../core/errors';
import { messageSignal, TPipe } from '../../core/i18n';
import { Activity, Profile } from '../../core/models';
import { PageTitle } from '../../core/page-title';
import { Icon } from '../../shared/icon';
import { Avatar, Empty } from '../../shared/ui';
import { SuspendButton } from '../manage/suspend-button';
import { BADGES, STATUS_TEXT } from './labels';
import { PostCard } from './post-card';

const TABS = [
  { id: 'all', name: 'All activity' },
  { id: 'posts', name: 'Posts' },
  { id: 'comments', name: 'Comments' },
  { id: 'likes', name: 'Likes' },
];

@Component({
  selector: 'app-profile',
  imports: [RouterLink, Icon, Avatar, Empty, PostCard, SuspendButton, TPipe, AgoPipe, WhenPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap page narrow">
      @if (problem()) {
        <app-empty icon="user" heading="This profile is not available" [text]="problem()" />
      } @else if (profile(); as p) {
        <header class="card">
          <div class="profile-head">
            <app-avatar class="big" [name]="p.name" />
            <div>
              <h1>
                {{ p.name }}
                @if (p.verified) {
                  <app-icon name="badge-check" class="verified" [title]="'Verified member' | t" />
                }
              </h1>
              <p class="muted">
                @if (p.homeCity) {{{ p.homeCity | t }}. }{{ 'Member since {date}' | t: { date: (p.joinedAt | when: 'month') } }}
              </p>
              @if (p.bio) {
                <p>{{ p.bio }}</p>
              }
            </div>
            @if (mine()) {
              <a routerLink="/account" class="btn quiet small"><app-icon name="pencil" />{{ 'Edit profile' | t }}</a>
            } @else if (auth.isModerator() && p.role === 'user') {
              <app-suspend-button [memberId]="p.id" />
            }
          </div>
          @if (p.badges.length) {
            <div class="post-tags">
              @for (key of p.badges; track key) {
                @if (badges[key]; as badge) {
                  <span class="tag sun" [title]="badge.hint | t"><app-icon [name]="badge.icon" />{{ badge.name | t }}</span>
                }
              }
            </div>
          }
          <dl class="stats">
            <div><dt>{{ 'Posts' | t }}</dt><dd>{{ p.stats.posts }}</dd></div>
            <div><dt>{{ 'Comments' | t }}</dt><dd>{{ p.stats.comments }}</dd></div>
            <div><dt>{{ 'Likes given' | t }}</dt><dd>{{ p.stats.likesGiven }}</dd></div>
            <div><dt>{{ 'Likes received' | t }}</dt><dd>{{ p.stats.likesReceived }}</dd></div>
          </dl>
        </header>

        <div class="tabs">
          @for (item of tabs; track item.id) {
            <button type="button" [class.active]="tab() === item.id" [attr.aria-pressed]="tab() === item.id" (click)="tab.set(item.id)">{{ item.name | t }}</button>
          }
        </div>

        @for (item of items(); track $index) {
          @switch (item.type) {
            @case ('post') {
              <div class="post-item"><app-post-card [post]="item.post" (gone)="reload()" /></div>
            }
            @case ('comment') {
              <div class="activity">
                <app-icon name="message-circle" />
                <div>
                  <p>{{ 'Commented on' | t }} <a [routerLink]="['/community/post', item.target.id]">{{ item.target.title }}</a> <span class="muted">{{ item.at | ago }}</span></p>
                  <blockquote>{{ item.body }}</blockquote>
                  @if (item.status !== 'published') {
                    <p class="problem">{{ statusText[item.status] | t }} {{ item.moderationReason ?? '' | t }}</p>
                  }
                </div>
              </div>
            }
            @case ('like') {
              <div class="activity">
                <app-icon name="heart" />
                <p>{{ (item.liked === 'post' ? 'Liked the post' : 'Liked a comment on') | t }} <a [routerLink]="['/community/post', item.target.id]">{{ item.target.title }}</a> <span class="muted">{{ item.at | ago }}</span></p>
              </div>
            }
          }
        } @empty {
          @if (loaded()) {
            <app-empty icon="message-square-text" heading="Nothing here yet">
              @if (mine()) {
                <a routerLink="/community/new" class="btn">{{ 'Write a post' | t }}</a>
              }
            </app-empty>
          } @else {
            <p class="loading">{{ 'Loading' | t }}</p>
          }
        }
        @if (hasMore()) {
          <p class="more"><button type="button" class="btn quiet" [disabled]="busy()" (click)="more()">{{ 'Show more' | t }}</button></p>
        }
      } @else {
        <p class="loading">{{ 'Loading' | t }}</p>
      }
    </div>
  `,
  styles: `
    .tabs {
      margin-block: 1.5rem 0.75rem;
    }
    .post-item {
      margin-block: 0.8rem;
    }
    .more {
      margin-top: 1rem;
      text-align: center;
    }
  `,
})
export class ProfilePage {
  protected readonly auth = inject(Auth);
  private readonly community = inject(Community);
  private readonly errors = inject(Errors);
  private readonly pageTitle = inject(PageTitle);

  readonly id = input.required<string>();
  protected readonly tabs = TABS;
  protected readonly badges = BADGES;
  protected readonly statusText = STATUS_TEXT;
  protected readonly profile = signal<Profile | null>(null);
  protected readonly problem = messageSignal();
  protected readonly tab = signal('all');
  protected readonly items = signal<Activity[]>([]);
  protected readonly loaded = signal(false);
  protected readonly hasMore = signal(false);
  protected readonly busy = signal(false);
  protected readonly mine = computed(() => this.auth.user()?.id === this.id());
  private readonly round = signal(0);
  private next: string | null = null;

  constructor() {
    effect((onCleanup) => {
      const id = this.id();
      this.round();
      let current = true;
      onCleanup(() => (current = false));
      this.problem.set(null);
      this.community.profile(id).then(
        (profile) => {
          if (!current) return;
          this.profile.set(profile);
          this.pageTitle.set(profile.name);
        },
        (error) => current && this.problem.set(this.errors.read(error)),
      );
    });
    effect((onCleanup) => {
      const [id, tab] = [this.id(), this.tab()];
      this.round();
      let current = true;
      onCleanup(() => (current = false));
      this.items.set([]);
      this.loaded.set(false);
      this.hasMore.set(false);
      this.community.activity(id, tab, null).then(
        (page) => {
          if (!current) return;
          this.items.set(page.items);
          this.hasMore.set(page.hasMore);
          this.next = page.next;
          this.loaded.set(true);
        },
        () => undefined, // the profile request above already shows the problem
      );
    });
  }

  protected reload(): void {
    this.round.update((n) => n + 1);
  }

  protected async more(): Promise<void> {
    const [id, tab] = [this.id(), this.tab()];
    this.busy.set(true);
    try {
      const page = await this.community.activity(id, tab, this.next);
      if (id !== this.id() || tab !== this.tab()) return;
      this.items.update((list) => [...list, ...page.items]);
      this.hasMore.set(page.hasMore);
      this.next = page.next;
    } finally {
      this.busy.set(false);
    }
  }
}
