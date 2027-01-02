import { ChangeDetectionStrategy, Component, ElementRef, Injectable, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth } from '../core/auth';
import { Community } from '../core/community';
import { Errors } from '../core/errors';
import { I18n, Params, Phrase, TPipe, messageSignal } from '../core/i18n';
import { Member } from '../core/models';
import { Icon } from './icon';
import { IconName } from './icons';

/* Short messages at the bottom of the screen */

@Injectable({ providedIn: 'root' })
export class Toasts {
  private readonly i18n = inject(I18n);
  private readonly errors = inject(Errors);
  readonly items = signal<{ id: number; phrase: Phrase; bad: boolean }[]>([]);
  private nextId = 1;

  show(text: string, params?: Params): void {
    this.add(this.i18n.phrase(text, params), false);
  }

  fail(error: unknown): void {
    this.add(this.errors.read(error), true);
  }

  dismiss(id: number): void {
    this.items.update((list) => list.filter((item) => item.id !== id));
  }

  private add(phrase: Phrase, bad: boolean): void {
    const id = this.nextId++;
    this.items.update((list) => [...list.slice(-2), { id, phrase, bad }]);
    setTimeout(() => this.dismiss(id), bad ? 7000 : 4000);
  }
}

@Component({
  selector: 'app-toasts',
  imports: [Icon, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="toasts" role="status">
    @for (item of toasts.items(); track item.id) {
      <div class="toast" [class.bad]="item.bad">
        <app-icon [name]="item.bad ? 'triangle-alert' : 'circle-check'" />
        <span>{{ item.phrase.message }}</span>
        <button type="button" (click)="toasts.dismiss(item.id)" [attr.aria-label]="'Close' | t">
          <app-icon name="x" />
        </button>
      </div>
    }
  </div>`,
})
export class ToastList {
  protected readonly toasts = inject(Toasts);
}

/* Dialogs: confirm (with an optional reason), share, report */

interface Ask {
  title: string;
  text?: string;
  action: string;
  danger?: boolean;
  /** Label of a text box. The answer is returned when it is set. */
  input?: string;
  inputRequired?: boolean;
}

export interface ShareItem {
  id: string;
  title: string;
}

@Injectable({ providedIn: 'root' })
export class Dialogs {
  readonly ask = signal<(Ask & { done: (answer: string | null) => void }) | null>(null);
  readonly share = signal<(ShareItem & { shared: (count: number) => void }) | null>(null);
  readonly report = signal<{ target: 'posts' | 'comments'; id: string; done: (hidden: boolean) => void } | null>(null);

  /** Resolves with the typed text (or an empty string), or null when closed. */
  confirm(ask: Ask): Promise<string | null> {
    return new Promise((resolve) => this.ask.set({ ...ask, done: resolve }));
  }
}

@Component({
  selector: 'app-dialogs',
  imports: [FormsModule, Icon, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #box class="dialog" (close)="closed()" (click)="backdrop($event)" aria-labelledby="dialog-title">
      <div class="dialog-body">
        @if (dialogs.ask(); as ask) {
          <h2 id="dialog-title">{{ ask.title | t }}</h2>
          @if (ask.text) {
            <p>{{ ask.text }}</p>
          }
          <form (ngSubmit)="answer()" novalidate>
            @if (ask.input) {
              <label class="field">
                <span>{{ ask.input | t }}</span>
                <textarea name="text" rows="3" maxlength="300" [(ngModel)]="text"></textarea>
              </label>
              @if (problem()) {
                <p class="problem" role="alert">{{ problem() }}</p>
              }
            }
            <div class="dialog-actions">
              <button type="button" class="btn quiet" (click)="box.close()">{{ 'Go back' | t }}</button>
              <button class="btn" [class.danger]="ask.danger">{{ ask.action | t }}</button>
            </div>
          </form>
        }

        @if (dialogs.share(); as item) {
          <h2 id="dialog-title">{{ 'Share this post' | t }}</h2>
          <p class="muted">{{ item.title }}</p>
          <div class="share-grid">
            @for (channel of channels; track channel.id) {
              <a class="share-option" [href]="shareUrl(channel.id)" target="_blank" rel="noopener" (click)="count(channel.id)">
                <app-icon [name]="channel.icon" />
                <span>{{ channel.name | t }}</span>
              </a>
            }
            <button type="button" class="share-option" (click)="instagram()">
              <app-icon name="instagram" />
              <span>{{ 'Instagram' | t }}</span>
            </button>
            @if (canUseDevice) {
              <button type="button" class="share-option" (click)="deviceShare()">
                <app-icon name="smartphone" />
                <span>{{ 'More apps' | t }}</span>
              </button>
            }
          </div>
          <div class="copy-row">
            <input class="input" readonly [value]="link('copy')" [attr.aria-label]="'Link' | t" (focus)="selectAll($event)" />
            <button type="button" class="btn" (click)="copy()">
              <app-icon name="copy" />{{ (copied() ? 'Copied' : 'Copy link') | t }}
            </button>
          </div>
          <div class="dialog-actions">
            <button type="button" class="btn quiet" (click)="box.close()">{{ 'Close' | t }}</button>
          </div>
        }

        @if (dialogs.report()) {
          <h2 id="dialog-title">{{ 'Report to the moderators' | t }}</h2>
          <p class="muted">{{ 'The author will not know who reported it.' | t }}</p>
          <form (ngSubmit)="sendReport()" novalidate>
            <fieldset class="choices">
              <legend>{{ 'What is wrong?' | t }}</legend>
              @for (option of reasons; track option[0]) {
                <label class="choice">
                  <input type="radio" name="reason" [value]="option[0]" [(ngModel)]="reason" />
                  <span>{{ option[1] | t }}</span>
                </label>
              }
            </fieldset>
            <label class="field">
              <span>{{ 'Details' | t }}</span>
              <textarea name="text" rows="3" maxlength="500" [(ngModel)]="text"></textarea>
            </label>
            @if (problem()) {
              <p class="problem" role="alert">{{ problem() }}</p>
            }
            <div class="dialog-actions">
              <button type="button" class="btn quiet" (click)="box.close()">{{ 'Go back' | t }}</button>
              <button class="btn danger" [disabled]="busy()">{{ 'Send report' | t }}</button>
            </div>
          </form>
        }
      </div>
    </dialog>
  `,
})
export class DialogHost {
  protected readonly dialogs = inject(Dialogs);
  private readonly community = inject(Community);
  private readonly toasts = inject(Toasts);
  private readonly errors = inject(Errors);
  private readonly i18n = inject(I18n);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  protected text = '';
  protected reason = '';
  protected readonly problem = messageSignal();
  protected readonly busy = signal(false);
  protected readonly copied = signal(false);
  protected readonly canUseDevice = 'share' in navigator;

  protected readonly channels: { id: string; name: string; icon: IconName }[] = [
    { id: 'whatsapp', name: 'WhatsApp', icon: 'whatsapp' },
    { id: 'facebook', name: 'Facebook', icon: 'facebook' },
    { id: 'x', name: 'X', icon: 'x-logo' },
    { id: 'telegram', name: 'Telegram', icon: 'telegram' },
    { id: 'email', name: 'Email', icon: 'mail' },
  ];
  protected readonly reasons = [
    ['spam', 'Spam or advertising'],
    ['abuse', 'Abuse or hate'],
    ['inappropriate', 'Not suitable for this community'],
    ['misleading', 'False or misleading information'],
    ['privacy', 'Shows private information'],
    ['other', 'Something else'],
  ];

  constructor() {
    effect(() => {
      const open = this.dialogs.ask() || this.dialogs.share() || this.dialogs.report();
      const element = this.box().nativeElement;
      if (open && !element.open) {
        this.text = '';
        this.reason = '';
        this.problem.set(null);
        this.copied.set(false);
        element.showModal();
      }
    });
  }

  /** A click on the dark area lands on the dialog element itself. */
  protected backdrop(event: Event): void {
    if (event.target === this.box().nativeElement) this.box().nativeElement.close();
  }

  protected closed(): void {
    this.dialogs.ask()?.done(null);
    this.dialogs.ask.set(null);
    this.dialogs.share.set(null);
    this.dialogs.report.set(null);
  }

  protected answer(): void {
    const ask = this.dialogs.ask()!;
    if (ask.inputRequired && this.text.trim().length < 5) {
      this.problem.set(this.i18n.phrase('Write at least 5 characters'));
      return;
    }
    this.dialogs.ask.set(null);
    ask.done(this.text.trim());
    this.box().nativeElement.close();
  }

  /** The address goes through the server, which adds the preview card. */
  protected link(channel: string): string {
    return `${location.origin}/s/${this.dialogs.share()!.id}?via=${channel}`;
  }

  protected shareUrl(channel: string): string {
    const url = encodeURIComponent(this.link(channel));
    const title = this.dialogs.share()!.title;
    const text = encodeURIComponent(title);
    switch (channel) {
      case 'whatsapp':
        return `https://wa.me/?text=${encodeURIComponent(`${title}\n${this.link(channel)}`)}`;
      case 'facebook':
        return `https://www.facebook.com/sharer/sharer.php?u=${url}`;
      case 'x':
        return `https://x.com/intent/post?text=${text}&url=${url}`;
      case 'telegram':
        return `https://t.me/share/url?url=${url}&text=${text}`;
      default:
        return `mailto:?subject=${text}&body=${url}`;
    }
  }

  protected count(channel: string): void {
    const item = this.dialogs.share()!;
    this.community.countShare(item.id, channel).then(
      ({ shareCount }) => item.shared(shareCount),
      () => undefined, // counting must never get in the way of sharing
    );
  }

  protected selectAll(event: Event): void {
    (event.target as HTMLInputElement).select();
  }

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.link('copy'));
      this.copied.set(true);
      this.count('copy');
    } catch {
      this.toasts.show('Select the link and copy it');
    }
  }

  /** Instagram has no share address for websites, so the link is copied and its site opened. */
  protected async instagram(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.link('instagram'));
    } catch {
      this.toasts.show('Select the link and copy it');
      return;
    }
    this.count('instagram');
    window.open('https://www.instagram.com/', '_blank', 'noopener');
    this.box().nativeElement.close();
    this.toasts.show('Link copied. Paste it in an Instagram story or message.');
  }

  protected async deviceShare(): Promise<void> {
    try {
      await navigator.share({ title: this.dialogs.share()!.title, url: this.link('device') });
      this.count('device');
    } catch {
      // The person closed the phone's share sheet.
    }
  }

  protected async sendReport(): Promise<void> {
    const target = this.dialogs.report()!;
    if (!this.reason) {
      this.problem.set(this.i18n.phrase('Choose a reason'));
      return;
    }
    this.busy.set(true);
    try {
      const { hidden } = await this.community.report(target.target, target.id, this.reason, this.text);
      this.box().nativeElement.close();
      this.toasts.show('Thank you. A moderator will look at it.');
      target.done(hidden);
    } catch (error) {
      this.problem.set(this.errors.read(error));
    } finally {
      this.busy.set(false);
    }
  }
}

/* Small building blocks */

@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'avatar', 'aria-hidden': 'true', '[attr.data-tone]': 'tone()' },
  template: `{{ letters() }}`,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly letters = computed(() =>
    this.name()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => [...word][0] ?? '')
      .join('')
      .toUpperCase(),
  );
  readonly tone = computed(() => [...this.name()].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 6);
}

@Component({
  selector: 'app-author',
  imports: [Avatar, Icon, RouterLink, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-avatar [name]="member().name" />
    <span class="author-text">
      @if (member().id) {
        <a [routerLink]="['/u', member().id]" class="author-name">{{ member().name }}</a>
      } @else {
        <span class="author-name">{{ member().name | t }}</span>
      }
      @if (member().verified) {
        <app-icon name="badge-check" class="verified" [title]="'Verified member' | t" />
      }
      @if (member().role !== 'user') {
        <span class="tag">{{ (member().role === 'admin' ? 'Admin' : 'Moderator') | t }}</span>
      }
      <small><ng-content /></small>
    </span>
  `,
  host: { class: 'author' },
})
export class Author {
  readonly member = input.required<Member>();
}

@Component({
  selector: 'app-empty',
  imports: [Icon, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'empty' },
  template: `<app-icon [name]="icon()" />
    <h2>{{ heading() | t }}</h2>
    <p>{{ text() | t }}</p>
    <ng-content />`,
})
export class Empty {
  readonly icon = input<IconName>('bus');
  readonly heading = input.required<string>();
  readonly text = input('');
}

/** Reminds signed-in members that posting needs a confirmed email. */
@Component({
  selector: 'app-verify-note',
  imports: [Icon, RouterLink, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (auth.user(); as user) {
    @if (!user.verified) {
      <p class="note">
        <app-icon name="shield" />
        <span>{{ 'Only verified members can post and comment.' | t }}</span>
        <a routerLink="/verify">{{ 'Verify your email' | t }}</a>
      </p>
    } @else if (user.suspendedUntil) {
      <p class="note bad">
        <app-icon name="ban" />
        <span>{{ 'A moderator has paused your posting for now' | t }}: {{ user.suspendReason }}</span>
      </p>
    }
  }`,
})
export class VerifyNote {
  protected readonly auth = inject(Auth);
}
