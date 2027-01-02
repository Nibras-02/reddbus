import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { Community, CommentResult } from '../../core/community';
import { AgoPipe } from '../../core/dates';
import { Errors } from '../../core/errors';
import { CountPipe, messageSignal, RoutePipe, TPipe } from '../../core/i18n';
import { Comment, Post } from '../../core/models';
import { PageTitle } from '../../core/page-title';
import { Icon } from '../../shared/icon';
import { Author, Dialogs, Empty, Toasts, VerifyNote } from '../../shared/ui';
import { STATUS_TEXT } from './labels';
import { PostCard } from './post-card';

@Component({
  selector: 'app-post-page',
  imports: [NgTemplateOutlet, FormsModule, RouterLink, PostCard, Author, Empty, VerifyNote, Icon, TPipe, RoutePipe, CountPipe, AgoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap page">
      @if (problem()) {
        <app-empty icon="message-square-text" heading="This post is not available" [text]="problem()">
          <a routerLink="/community" class="btn">{{ 'Open the community' | t }}</a>
        </app-empty>
      } @else if (post(); as p) {
        @if (fromShare()) {
          <p class="note welcome">
            <app-icon name="message-square-text" />
            <span>{{ 'A friend shared this with you from the ReddBus community.' | t }}</span>
            @if (!auth.user()) {
              <a routerLink="/register" [queryParams]="{ next: '/community/post/' + p.id }">{{ 'Join to like and comment' | t }}</a>
            } @else {
              <a routerLink="/community">{{ 'Read more posts' | t }}</a>
            }
          </p>
        }
        <div class="post-page">
          <div>
            <app-post-card [post]="p" [full]="true" />

            <section class="card comments" id="comments">
              <h2>{{ p.commentCount | count: '{n} comment' : '{n} comments' }}</h2>
              @if (p.status === 'published') {
                @if (auth.user()?.verified && !auth.user()?.suspendedUntil) {
                  <form class="comment-form" (ngSubmit)="send()">
                    <label class="field">
                      <span class="sr-only">{{ 'Your comment' | t }}</span>
                      <textarea name="comment" rows="3" maxlength="1000" [placeholder]="'Write a comment' | t" [(ngModel)]="draft"></textarea>
                    </label>
                    <div class="row"><button class="btn small" [disabled]="busy()">{{ 'Post comment' | t }}</button></div>
                  </form>
                } @else if (auth.user()) {
                  <app-verify-note />
                } @else {
                  <p class="note">
                    <span>{{ 'Log in to join the conversation.' | t }}</span>
                    <a routerLink="/login" [queryParams]="{ next: '/community/post/' + p.id }">{{ 'Log in' | t }}</a>
                  </p>
                }
              }
              @for (comment of comments(); track comment.id) {
                <div class="comment">
                  <ng-container [ngTemplateOutlet]="one" [ngTemplateOutletContext]="{ $implicit: comment }" />
                  @if (comment.replies.length) {
                    <div class="replies">
                      @for (reply of comment.replies; track reply.id) {
                        <div class="comment"><ng-container [ngTemplateOutlet]="one" [ngTemplateOutletContext]="{ $implicit: reply }" /></div>
                      }
                    </div>
                  }
                </div>
              }
            </section>
          </div>

          <aside class="stack">
            @if (p.from) {
              <section class="card">
                <h2>{{ p | route }}</h2>
                <p class="muted">{{ 'Travel this route yourself.' | t }}</p>
                <a class="btn wide side-btn" routerLink="/search" [queryParams]="{ from: p.from, to: p.to }">
                  <app-icon name="bus" />{{ 'See buses' | t }}
                </a>
              </section>
            }
            @if (p.mine && p.shareCount) {
              <section class="card">
                <h2>{{ 'Your shared link' | t }}</h2>
                <p>{{ p.shareVisits ?? 0 | count: '{n} person came back through it' : '{n} people came back through it' }}</p>
              </section>
            }
            @if (related().length) {
              <section class="card">
                <h2>{{ 'More from this board' | t }}</h2>
                <ul class="trend-list related">
                  @for (item of related(); track item.id) {
                    <li><span><a [routerLink]="['/community/post', item.id]">{{ item.title }}</a><small>{{ item.author.name }}</small></span></li>
                  }
                </ul>
              </section>
            }
          </aside>
        </div>
      } @else {
        <p class="loading">{{ 'Loading' | t }}</p>
      }
    </div>

    <ng-template #one let-c>
      @if (!c.visible) {
        <p class="muted">{{ (c.status === 'deleted' ? 'The author deleted this comment.' : 'This comment is not available.') | t }}</p>
      } @else {
        <app-author [member]="c.author">{{ c.createdAt | ago }}@if (c.editedAt) {, {{ 'edited' | t }}}</app-author>
        @if (c.status !== 'published') {
          <p class="problem comment-body">{{ statusText[$any(c.status)] | t }}</p>
        }
        @if (editing() === c.id) {
          <form class="comment-form inner" (ngSubmit)="saveEdit(c.id)">
            <label class="field"><span class="sr-only">{{ 'Your comment' | t }}</span><textarea name="edit" rows="3" maxlength="1000" [(ngModel)]="editText"></textarea></label>
            <div class="row">
              <button class="btn small" [disabled]="busy()">{{ 'Save' | t }}</button>
              <button type="button" class="btn quiet small" (click)="editing.set('')">{{ 'Go back' | t }}</button>
            </div>
          </form>
        } @else {
          <p class="comment-body">{{ c.body }}</p>
          @if (c.status === 'published') {
            <div class="comment-actions">
              <button type="button" class="action" [class.liked]="c.liked" [attr.aria-pressed]="c.liked" [attr.aria-label]="('Like' | t) + ', ' + c.likeCount" (click)="like(c)">
                <app-icon name="heart" />{{ c.likeCount }}
              </button>
              <button type="button" class="action" (click)="openReply(c.id)"><app-icon name="reply" />{{ 'Reply' | t }}</button>
              @if (c.mine) {
                <button type="button" class="action" (click)="openEdit(c)">{{ 'Edit' | t }}</button>
                <button type="button" class="action" (click)="remove(c.id)">{{ 'Delete' | t }}</button>
              } @else {
                <button type="button" class="action" (click)="report(c.id)">{{ 'Report' | t }}</button>
              }
            </div>
          }
        }
        @if (replyTo() === c.id) {
          <form class="comment-form inner" (ngSubmit)="send(c.id)">
            <label class="field"><span class="sr-only">{{ 'Your reply' | t }}</span><textarea name="reply" rows="2" maxlength="1000" [placeholder]="'Write a reply' | t" [(ngModel)]="replyText"></textarea></label>
            <div class="row">
              <button class="btn small" [disabled]="busy()">{{ 'Reply' | t }}</button>
              <button type="button" class="btn quiet small" (click)="replyTo.set('')">{{ 'Go back' | t }}</button>
            </div>
          </form>
        }
      }
    </ng-template>
  `,
  styles: `
    .welcome {
      margin-bottom: 1rem;
    }
    .side-btn {
      margin-top: 0.9rem;
    }
    .related li {
      grid-template-columns: 1fr;
    }
    .comments .note {
      margin-top: 0.75rem;
    }
  `,
})
export class PostPage {
  protected readonly auth = inject(Auth);
  private readonly community = inject(Community);
  private readonly dialogs = inject(Dialogs);
  private readonly toasts = inject(Toasts);
  private readonly errors = inject(Errors);
  private readonly router = inject(Router);
  private readonly pageTitle = inject(PageTitle);

  readonly id = input.required<string>();
  /** `share` when the visitor followed a shared link. */
  readonly ref = input<string>();

  protected readonly statusText: Record<string, string> = STATUS_TEXT;
  protected readonly post = signal<Post | null>(null);
  protected readonly comments = signal<Comment[]>([]);
  protected readonly related = signal<Post[]>([]);
  protected readonly problem = messageSignal();
  protected readonly fromShare = signal(false);
  protected readonly busy = signal(false);
  protected readonly replyTo = signal('');
  protected readonly editing = signal('');
  protected draft = '';
  protected replyText = '';
  protected editText = '';

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
    effect(() => {
      if (this.ref() !== 'share') return;
      untracked(() => {
        this.fromShare.set(true);
        const key = `visit-${this.id()}`;
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, '1');
          this.community.countVisit(this.id()).catch(() => undefined);
        }
        // A clean address, so copying it from the bar does not count as a share.
        void this.router.navigate([], { queryParams: {}, replaceUrl: true });
      });
    });
  }

  private async load(id: string): Promise<void> {
    this.post.set(null);
    this.problem.set(null);
    this.related.set([]);
    try {
      const { comments, ...post } = await this.community.post(id);
      if (id !== this.id()) return;
      this.post.set(post);
      this.comments.set(comments);
      this.pageTitle.set(post.title);
      if (this.router.url.endsWith('#comments')) {
        setTimeout(() => document.getElementById('comments')?.scrollIntoView());
      }
      if (post.board) {
        const page = await this.community.posts({ board: post.board.slug, sort: 'popular', limit: 5 });
        if (id === this.id()) this.related.set(page.items.filter((item) => item.id !== id).slice(0, 4));
      }
    } catch (error) {
      if (id === this.id() && !this.post()) this.problem.set(this.errors.read(error));
    }
  }

  protected send(parent = ''): Promise<void> {
    return this.run(async () => {
      const result = await this.community.comment(this.id(), parent ? this.replyText : this.draft, parent || undefined);
      if (parent) this.replyText = '';
      else this.draft = '';
      this.replyTo.set('');
      if (result.status === 'pending') this.toasts.show('Your comment will show after a moderator checks it.');
      return result;
    });
  }

  protected saveEdit(id: string): Promise<void> {
    return this.run(async () => {
      const result = await this.community.editComment(id, this.editText);
      this.editing.set('');
      if (result.status === 'pending') this.toasts.show('Your comment will show after a moderator checks it.');
      return result;
    });
  }

  protected async remove(id: string): Promise<void> {
    const answer = await this.dialogs.confirm({ title: 'Delete this comment?', action: 'Delete', danger: true });
    if (answer !== null) await this.run(() => this.community.removeComment(id));
  }

  protected openReply(id: string): void {
    if (!this.auth.requireVerified()) return;
    this.replyText = '';
    this.replyTo.set(id);
  }

  protected openEdit(comment: Comment): void {
    this.editText = comment.body;
    this.editing.set(comment.id);
  }

  protected report(id: string): void {
    if (!this.auth.requireLogin()) return;
    this.dialogs.report.set({ target: 'comments', id, done: (hidden) => hidden && void this.load(this.id()) });
  }

  protected async like(comment: Comment): Promise<void> {
    if (!this.auth.requireLogin()) return;
    if (comment.mine) return this.toasts.show('You cannot like your own content');
    try {
      const result = await this.community.like('comments', comment.id, !comment.liked);
      const patch = (list: Comment[]): Comment[] =>
        list.map((c) => ({ ...c, ...(c.id === comment.id ? result : {}), replies: patch(c.replies) }));
      this.comments.update(patch);
    } catch (error) {
      this.toasts.fail(error);
    }
  }

  /** Every comment change answers with the new list, so the page stays in step. */
  private async run(work: () => Promise<CommentResult>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const { comments, commentCount } = await work();
      this.comments.set(comments);
      this.post.update((post) => post && { ...post, commentCount });
    } catch (error) {
      this.toasts.fail(error);
    } finally {
      this.busy.set(false);
    }
  }
}
