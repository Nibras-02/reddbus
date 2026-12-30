import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Community } from '../../core/community';
import { AgoPipe } from '../../core/dates';
import { TPipe } from '../../core/i18n';
import { Post } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Author, Dialogs, Toasts } from '../../shared/ui';
import { KINDS, STATUS_TEXT } from './labels';

/** One post, short in lists and complete on its own page. */
@Component({
  selector: 'app-post-card',
  imports: [RouterLink, Icon, Author, TPipe, AgoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = view();
    <article class="post">
      <div class="post-main">
        <app-author [member]="p.author">
          {{ p.createdAt | ago }}@if (p.editedAt) {, {{ 'edited' | t }}}
        </app-author>

        @if (p.status !== 'published') {
          <p class="note bad status">
            <app-icon name="eye-off" />
            <span>{{ statusText[p.status] | t }} {{ p.moderationReason ?? '' | t }}</span>
          </p>
        }

        <div class="post-tags">
          <span class="tag"><app-icon [name]="kinds[p.kind].icon" />{{ kinds[p.kind].name | t }}</span>
          @if (p.board; as board) {
            <a class="tag" [routerLink]="['/community/board', board.slug]">{{ board.name | t }}</a>
          }
          @if (p.from) {
            <a class="tag link" routerLink="/search" [queryParams]="{ from: p.from, to: p.to }" [title]="'See buses on this route' | t">
              <app-icon name="bus" />{{ p.from }} {{ 'to' | t }} {{ p.to }}
            </a>
          }
          @if (p.featured) {
            <span class="tag sun"><app-icon name="star" />{{ 'Editor pick' | t }}</span>
          }
          @if (p.popular) {
            <span class="tag brand"><app-icon name="flame" />{{ 'Popular' | t }}</span>
          }
        </div>

        @if (full()) {
          <h1>{{ p.title }}</h1>
          <p class="post-text">{{ p.body }}</p>
        } @else {
          <h2 class="post-title"><a [routerLink]="['/community/post', p.id]">{{ p.title }}</a></h2>
          <p class="post-text short">{{ p.body }}</p>
        }
      </div>

      @if (p.photos.length) {
        <div class="photos" [class.full]="full()" [attr.data-count]="p.photos.length">
          @for (photo of p.photos; track photo; let i = $index) {
            @if (full()) {
              <a [href]="'/api/photos/' + photo" target="_blank">
                <img [src]="'/api/photos/' + photo" [alt]="'Photo {n} of the post {title}' | t: { n: i + 1, title: p.title }" />
              </a>
            } @else {
              <a [routerLink]="['/community/post', p.id]" tabindex="-1">
                <img [src]="'/api/photos/' + photo" [attr.loading]="eager() ? null : 'lazy'" [alt]="'Photo {n} of the post {title}' | t: { n: i + 1, title: p.title }" />
              </a>
            }
          }
        </div>
        @if (p.photoCredit; as credit) {
          <p class="photo-credit">
            {{ 'Photo' | t }}: <a [href]="credit.source" target="_blank" rel="noopener">{{ credit.author }}</a>,
            <a [href]="credit.licenseUrl" target="_blank" rel="noopener">{{ credit.license }}</a>, Wikimedia Commons
          </p>
        }
      }

      @if (p.status === 'published' || p.mine) {
        <div class="post-actions">
          @if (p.status === 'published') {
            <button
              type="button"
              class="action"
              [class.liked]="p.liked"
              [attr.aria-pressed]="p.liked"
              [attr.aria-label]="('Like' | t) + ', ' + p.likeCount"
              [title]="(p.mine ? 'You cannot like your own content' : 'Like') | t"
              (click)="like()"
            >
              <app-icon name="heart" />{{ p.likeCount }}
            </button>
            <a class="action" [routerLink]="['/community/post', p.id]" fragment="comments" [attr.aria-label]="('Comments' | t) + ', ' + p.commentCount">
              <app-icon name="message-circle" />{{ p.commentCount }}
            </a>
            <button type="button" class="action" (click)="share()">
              <app-icon name="share-2" />{{ 'Share' | t }}
              @if (p.shareCount) {
                <span>{{ p.shareCount }}</span>
              }
            </button>
          }
          <span class="push"></span>
          @if (auth.isModerator() && p.status === 'published') {
            <button type="button" class="action" (click)="feature()">
              <app-icon name="star" />{{ (p.featured ? 'Remove pick' : 'Make editor pick') | t }}
            </button>
          }
          @if (p.mine) {
            @if (p.status === 'published' || p.status === 'pending') {
              <a class="action" [routerLink]="['/community/edit', p.id]"><app-icon name="pencil" />{{ 'Edit' | t }}</a>
            }
            <button type="button" class="action" (click)="remove()"><app-icon name="trash-2" />{{ 'Delete' | t }}</button>
          } @else {
            <button type="button" class="action" (click)="report()"><app-icon name="flag" />{{ 'Report' | t }}</button>
          }
        </div>
      }
    </article>
  `,
  styles: `
    .status {
      margin-top: 0.8rem;
    }
  `,
})
export class PostCard {
  protected readonly auth = inject(Auth);
  private readonly community = inject(Community);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly router = inject(Router);

  readonly post = input.required<Post>();
  readonly full = input(false);
  /** Set on the first card of a page, so its photo does not wait. */
  readonly eager = input(false);
  /** The post is gone from this list: deleted, or hidden after a report. */
  readonly gone = output<void>();

  protected readonly view = linkedSignal(() => this.post());
  protected readonly kinds = KINDS;
  protected readonly statusText = STATUS_TEXT;
  private readonly liking = signal(false);

  protected async like(): Promise<void> {
    const post = this.view();
    if (!this.auth.requireLogin() || this.liking()) return;
    if (post.mine) return this.toasts.show('You cannot like your own content');
    this.liking.set(true);
    try {
      const result = await this.community.like('posts', post.id, !post.liked);
      this.patch(result);
    } catch (error) {
      this.toasts.fail(error);
    } finally {
      this.liking.set(false);
    }
  }

  protected share(): void {
    const { id, title } = this.view();
    this.dialogs.share.set({ id, title, shared: (shareCount) => this.patch({ shareCount }) });
  }

  protected report(): void {
    if (!this.auth.requireLogin()) return;
    this.dialogs.report.set({
      target: 'posts',
      id: this.view().id,
      done: (hidden) => hidden && this.leave(),
    });
  }

  protected async feature(): Promise<void> {
    try {
      this.patch(await this.community.feature(this.view().id, !this.view().featured));
    } catch (error) {
      this.toasts.fail(error);
    }
  }

  protected async remove(): Promise<void> {
    const answer = await this.dialogs.confirm({
      title: 'Delete this post?',
      action: 'Delete',
      danger: true,
    });
    if (answer === null) return;
    try {
      await this.community.remove(this.view().id);
      this.toasts.show('Post deleted');
      this.leave();
    } catch (error) {
      this.toasts.fail(error);
    }
  }

  private leave(): void {
    if (this.full()) void this.router.navigateByUrl('/community');
    else this.gone.emit();
  }

  private patch(change: Partial<Post>): void {
    this.view.update((post) => ({ ...post, ...change }));
  }
}
