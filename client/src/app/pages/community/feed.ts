import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Community } from '../../core/community';
import { Errors } from '../../core/errors';
import { CountPipe, messageSignal, TPipe } from '../../core/i18n';
import { Board, Highlights, Post } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Author, Empty, VerifyNote } from '../../shared/ui';
import { KINDS, TOPICS } from './labels';
import { PostCard } from './post-card';

@Component({
  selector: 'app-feed',
  imports: [RouterLink, RouterLinkActive, Icon, Author, Empty, VerifyNote, PostCard, TPipe, CountPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap page">
      <header class="community-head">
        <div>
          @if (current(); as board) {
            <h1>{{ board.name | t }}</h1>
            <p>{{ board.description | t }}</p>
          } @else {
            <h1>{{ 'Travel community' | t }}</h1>
            <p>{{ 'Journey stories, tips, photos and answers from people who took the bus.' | t }}</p>
          }
        </div>
        <a class="btn" routerLink="/community/new" [queryParams]="{ board: board() }">
          <app-icon name="plus" />{{ 'Write a post' | t }}
        </a>
      </header>

      <div class="community">
        <aside class="side card boards-panel" [class.open]="showBoards()">
          <button type="button" class="btn quiet wide feed-toggle" [attr.aria-expanded]="showBoards()" (click)="showBoards.set(!showBoards())">
            {{ 'Discussion boards' | t }}<app-icon name="chevron-down" />
          </button>
          <section>
            <ul class="board-list">
              <li>
                <a routerLink="/community" routerLinkActive="active" [routerLinkActiveOptions]="{ paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' }">
                  {{ 'All posts' | t }}
                </a>
              </li>
            </ul>
          </section>
          @for (topic of topics(); track topic.id) {
            <section>
              <h2>{{ topic.name | t }}</h2>
              <ul class="board-list">
                @for (item of topic.boards; track item.slug) {
                  <li>
                    <a [routerLink]="['/community/board', item.slug]" routerLinkActive="active">
                      <span>{{ item.name | t }}</span><small [title]="item.posts | count: '{n} post' : '{n} posts'">{{ item.posts }}</small>
                    </a>
                  </li>
                }
              </ul>
            </section>
          }
        </aside>

        <div>
          <app-verify-note />
          <div class="feed-tools" role="search">
            <label class="search-box">
              <span class="sr-only">{{ 'Search posts' | t }}</span>
              <app-icon name="search" />
              <input #box type="search" class="input" [placeholder]="'Search posts' | t" [value]="q()" (change)="go({ q: box.value })" />
            </label>
            <select class="input" [attr.aria-label]="'Post type' | t" (change)="go({ kind: $any($event.target).value })">
              <option value="" [selected]="!kind()">{{ 'All types' | t }}</option>
              @for (item of kinds; track item.id) {
                <option [value]="item.id" [selected]="kind() === item.id">{{ item.name | t }}</option>
              }
            </select>
            <select class="input" [attr.aria-label]="'Sort by' | t" (change)="go({ sort: $any($event.target).value })">
              @for (item of sorts; track item[0]) {
                <option [value]="item[0]" [selected]="sort() === item[0]">{{ item[1] | t }}</option>
              }
            </select>
          </div>

          @if (problem()) {
            <app-empty icon="triangle-alert" heading="The posts could not be loaded" [text]="problem()" />
          } @else if (!posts()) {
            <p class="loading">{{ 'Loading' | t }}</p>
          } @else {
            @for (post of posts(); track post.id) {
              <app-post-card [post]="post" [eager]="$first" (gone)="drop(post.id)" />
            } @empty {
              <app-empty icon="message-square-text" heading="No posts here yet" text="Start the conversation with your own story, tip or question.">
                <a class="btn" routerLink="/community/new" [queryParams]="{ board: board() }">{{ 'Write a post' | t }}</a>
              </app-empty>
            }
            @if (hasMore()) {
              <p class="more">
                <button type="button" class="btn quiet" [disabled]="loadingMore()" (click)="more()">{{ 'Show more posts' | t }}</button>
              </p>
            }
          }
        </div>

        <aside class="side">
          @if (highlights(); as h) {
            @if (h.trending.length) {
              <section class="card">
                <h2 class="row"><app-icon name="flame" />{{ 'Trending now' | t }}</h2>
                <ol class="trend-list">
                  @for (post of h.trending; track post.id; let i = $index) {
                    <li>
                      <span class="rank">{{ i + 1 }}</span>
                      <span>
                        <a [routerLink]="['/community/post', post.id]">{{ post.title }}</a>
                        <small>{{ post.likeCount | count: '{n} like' : '{n} likes' }}, {{ post.commentCount | count: '{n} comment' : '{n} comments' }}</small>
                      </span>
                    </li>
                  }
                </ol>
              </section>
            }
            @if (h.featured.length) {
              <section class="card">
                <h2 class="row"><app-icon name="star" />{{ 'Editor picks' | t }}</h2>
                <ul class="trend-list plain">
                  @for (post of h.featured; track post.id) {
                    <li>
                      <span>
                        <a [routerLink]="['/community/post', post.id]">{{ post.title }}</a>
                        <small>{{ post.author.name }}</small>
                      </span>
                    </li>
                  }
                </ul>
              </section>
            }
            @if (h.contributors.length) {
              <section class="card">
                <h2 class="row"><app-icon name="award" />{{ 'Top contributors this month' | t }}</h2>
                <ul class="people-list">
                  @for (person of h.contributors; track person.author.id) {
                    <li>
                      <app-author [member]="person.author">{{ person.posts | count: '{n} post' : '{n} posts' }}, {{ person.points | count: '{n} point' : '{n} points' }}</app-author>
                    </li>
                  }
                </ul>
              </section>
            }
          }
        </aside>
      </div>
    </div>
  `,
  styles: `
    app-verify-note {
      display: block;
    }
    app-verify-note:not(:empty) {
      margin-bottom: 1rem;
    }
    .more {
      margin-top: 1.25rem;
      text-align: center;
    }
    .plain li {
      grid-template-columns: 1fr;
    }
    .feed-toggle {
      margin-bottom: 0;
    }
    h2 app-icon {
      color: var(--brand-ink);
    }
  `,
})
export class FeedPage {
  private readonly community = inject(Community);
  private readonly router = inject(Router);
  private readonly errors = inject(Errors);

  // From the address, so a filtered list can be shared and the back button works.
  readonly board = input<string>();
  readonly q = input('', { transform: (value?: string) => value ?? '' });
  readonly kind = input('', { transform: (value?: string) => value ?? '' });
  readonly sort = input('latest', { transform: (value?: string) => value || 'latest' });

  protected readonly kinds = Object.entries(KINDS).map(([id, { name }]) => ({ id, name }));
  protected readonly sorts = [
    ['latest', 'Latest'],
    ['trending', 'Trending'],
    ['popular', 'Most popular'],
    ['unanswered', 'No comments yet'],
  ];

  protected readonly boards = signal<Board[]>([]);
  protected readonly highlights = signal<Highlights | null>(null);
  protected readonly posts = signal<Post[] | null>(null);
  protected readonly hasMore = signal(false);
  protected readonly loadingMore = signal(false);
  protected readonly problem = messageSignal();
  protected readonly showBoards = signal(false);
  private page = 1;

  protected readonly current = computed(() => this.boards().find((b) => b.slug === this.board()));
  protected readonly topics = computed(() =>
    TOPICS.map((topic) => ({ ...topic, boards: this.boards().filter((b) => b.category === topic.id) })).filter(
      (topic) => topic.boards.length,
    ),
  );
  private readonly filter = computed(() => ({
    board: this.board(),
    q: this.q(),
    kind: this.kind(),
    sort: this.sort(),
  }));

  constructor() {
    this.community.boards().then((boards) => this.boards.set(boards), () => undefined);
    this.community.highlights().then((data) => this.highlights.set(data), () => undefined);

    effect((onCleanup) => {
      const filter = this.filter();
      let current = true;
      onCleanup(() => (current = false));
      this.posts.set(null);
      this.problem.set(null);
      this.showBoards.set(false);
      this.page = 1;
      this.community.posts(filter).then(
        (page) => {
          if (!current) return;
          this.posts.set(page.items);
          this.hasMore.set(page.hasMore);
        },
        (error) => current && this.problem.set(this.errors.read(error)),
      );
    });
  }

  protected go(change: Record<string, string>): void {
    const queryParams = Object.fromEntries(Object.entries(change).map(([key, value]) => [key, value || null]));
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge' });
  }

  protected async more(): Promise<void> {
    const filter = this.filter();
    this.loadingMore.set(true);
    try {
      const page = await this.community.posts({ ...filter, page: this.page + 1 });
      if (filter !== this.filter()) return;
      this.page += 1;
      // A new post in between moves the pages by one, so skip what is already shown.
      const known = new Set(this.posts()!.map((p) => p.id));
      this.posts.update((list) => [...list!, ...page.items.filter((p) => !known.has(p.id))]);
      this.hasMore.set(page.hasMore);
    } catch (error) {
      this.problem.set(this.errors.read(error));
    } finally {
      this.loadingMore.set(false);
    }
  }

  protected drop(id: string): void {
    this.posts.update((list) => list!.filter((post) => post.id !== id));
  }
}
