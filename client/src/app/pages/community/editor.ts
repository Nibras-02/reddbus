import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Catalog } from '../../core/catalog';
import { Community, PostDraft } from '../../core/community';
import { Errors, Problem } from '../../core/errors';
import { I18n, messageSignal, TPipe } from '../../core/i18n';
import { Board, City, PostKind } from '../../core/models';
import { Icon } from '../../shared/icon';
import { Empty, Toasts, VerifyNote } from '../../shared/ui';
import { KINDS, TOPICS } from './labels';

const MAX_PHOTOS = 4;

@Component({
  selector: 'app-editor',
  imports: [FormsModule, RouterLink, Icon, Empty, VerifyNote, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap page narrow stack">
      <h1>{{ (id() ? 'Edit your post' : 'Share with other travellers') | t }}</h1>
      <app-verify-note />
      @if (blocked()) {
        <app-empty icon="pencil" heading="This post cannot be edited" [text]="blocked()">
          <a routerLink="/community" class="btn">{{ 'Open the community' | t }}</a>
        </app-empty>
      } @else if (ready()) {
        <form class="card stack" (ngSubmit)="save()" novalidate>
          <fieldset>
            <legend class="legend">{{ 'What are you sharing?' | t }}</legend>
            <div class="kind-options">
              @for (item of kinds; track item.id) {
                <label class="kind-option">
                  <input type="radio" name="kind" [value]="item.id" [ngModel]="kind()" (ngModelChange)="kind.set($event)" />
                  <app-icon [name]="item.icon" />
                  <span>{{ item.name | t }}</span>
                </label>
              }
            </div>
          </fieldset>

          <label class="field">
            <span>{{ 'Board' | t }}</span>
            <select name="board" [(ngModel)]="board">
              <option value="">{{ 'Choose a board' | t }}</option>
              @for (topic of topics(); track topic.id) {
                <optgroup [label]="topic.name | t">
                  @for (item of topic.boards; track item.slug) {
                    <option [value]="item.slug">{{ item.name | t }}</option>
                  }
                </optgroup>
              }
            </select>
            @if (error()?.field === 'board') {
              <small class="problem">{{ error()?.message }}</small>
            }
          </label>

          <label class="field">
            <span>{{ 'Title' | t }}</span>
            <input name="title" maxlength="120" autocomplete="off" [(ngModel)]="title" />
            @if (error()?.field === 'title') {
              <small class="problem">{{ error()?.message }}</small>
            }
          </label>

          <label class="field">
            <span>{{ (kind() === 'question' ? 'Your question' : 'Your post') | t }}</span>
            <textarea name="body" rows="8" maxlength="5000" [(ngModel)]="body"></textarea>
            @if (error()?.field === 'body') {
              <small class="problem">{{ error()?.message }}</small>
            }
          </label>

          <fieldset>
            <legend class="legend">{{ 'Bus route (optional)' | t }}</legend>
            <div class="form-grid">
              <select class="input" name="from" [attr.aria-label]="'From' | t" [(ngModel)]="fromCity">
                <option value="">{{ 'From' | t }}</option>
                @for (city of cities(); track city.name) {
                  <option [value]="city.name">{{ city.name | t }}</option>
                }
              </select>
              <select class="input" name="to" [attr.aria-label]="'To' | t" [(ngModel)]="toCity">
                <option value="">{{ 'To' | t }}</option>
                @for (city of cities(); track city.name) {
                  <option [value]="city.name">{{ city.name | t }}</option>
                }
              </select>
            </div>
            @if (error()?.field === 'from' || error()?.field === 'to') {
              <p class="problem">{{ error()?.message }}</p>
            }
          </fieldset>

          <fieldset>
            <legend class="legend">{{ 'Photos, up to {n}' | t: { n: maxPhotos } }}</legend>
            <div class="photo-picker">
              @for (photo of photos(); track photo) {
                <div class="photo-slot">
                  <img [src]="'/api/photos/' + photo" [alt]="'Your photo' | t" />
                  <button type="button" [attr.aria-label]="'Remove photo' | t" (click)="removePhoto(photo)"><app-icon name="x" /></button>
                </div>
              }
              @if (photos().length < maxPhotos) {
                <label class="photo-add">
                  <input type="file" class="sr-only" accept="image/*" multiple [disabled]="uploading()" (change)="addPhotos($event)" />
                  <app-icon name="image-plus" />
                  <span>{{ (uploading() ? 'Uploading' : 'Add photos') | t }}</span>
                </label>
              }
            </div>
            @if (error()?.field === 'photos') {
              <p class="problem">{{ error()?.message }}</p>
            }
          </fieldset>

          @if (error() && !error()?.field) {
            <p class="problem" role="alert">{{ error()?.message }}</p>
          }
          <div class="row">
            <button class="btn" [disabled]="busy() || uploading()">{{ (id() ? 'Save changes' : 'Publish') | t }}</button>
            <a class="btn quiet" [routerLink]="id() ? ['/community/post', id()] : ['/community']">{{ 'Go back' | t }}</a>
          </div>
          <p class="muted">{{ 'Be kind, stay on topic, and do not post private details such as phone or ticket numbers.' | t }}</p>
        </form>
      } @else {
        <p class="loading">{{ 'Loading' | t }}</p>
      }
    </div>
  `,
})
export class EditorPage implements OnInit {
  private readonly community = inject(Community);
  private readonly catalog = inject(Catalog);
  private readonly router = inject(Router);
  private readonly errors = inject(Errors);
  private readonly toasts = inject(Toasts);
  private readonly i18n = inject(I18n);

  /** Set when an existing post is edited. */
  readonly id = input<string>();
  // Filled in by links such as "Write about this trip".
  readonly startBoard = input<string>(undefined, { alias: 'board' });
  readonly startFrom = input<string>(undefined, { alias: 'from' });
  readonly startTo = input<string>(undefined, { alias: 'to' });

  protected readonly maxPhotos = MAX_PHOTOS;
  protected readonly kinds = Object.entries(KINDS).map(([id, kind]) => ({ id: id as PostKind, ...kind }));
  protected readonly boards = signal<Board[]>([]);
  protected readonly cities = signal<City[]>([]);
  protected readonly topics = computed(() =>
    TOPICS.map((topic) => ({ ...topic, boards: this.boards().filter((b) => b.category === topic.id) })),
  );
  protected readonly ready = signal(false);
  protected readonly blocked = messageSignal();
  protected readonly busy = signal(false);
  protected readonly uploading = signal(false);
  protected readonly error = signal<Problem | null>(null);
  protected readonly kind = signal<PostKind>('story');
  protected readonly photos = signal<string[]>([]);
  protected board = '';
  protected title = '';
  protected body = '';
  protected fromCity = '';
  protected toCity = '';

  async ngOnInit(): Promise<void> {
    try {
      const [boards, cities] = await Promise.all([this.community.boards(), this.catalog.cities()]);
      this.boards.set(boards);
      this.cities.set(cities);
      const id = this.id();
      if (id) {
        const post = await this.community.post(id);
        if (!post.mine) return this.blocked.set(this.i18n.phrase('You can only change your own content'));
        this.kind.set(post.kind);
        this.photos.set(post.photos);
        this.board = post.board?.slug ?? '';
        this.title = post.title;
        this.body = post.body;
        this.fromCity = post.from;
        this.toCity = post.to;
      } else {
        const known = (name?: string) => (cities.some((c) => c.name === name) ? name! : '');
        this.board = boards.some((b) => b.slug === this.startBoard()) ? this.startBoard()! : '';
        this.fromCity = known(this.startFrom());
        this.toCity = known(this.startTo());
      }
      this.ready.set(true);
    } catch (error) {
      this.blocked.set(this.errors.read(error));
    }
  }

  protected async addPhotos(event: Event): Promise<void> {
    const box = event.target as HTMLInputElement;
    const files = [...(box.files ?? [])];
    box.value = '';
    const room = MAX_PHOTOS - this.photos().length;
    if (files.length > room) this.toasts.show('You can add up to {max} photos', { max: MAX_PHOTOS });
    this.uploading.set(true);
    this.error.set(null);
    for (const file of files.slice(0, room)) {
      try {
        const id = await this.community.uploadPhoto(file);
        this.photos.update((list) => [...list, id]);
      } catch (error) {
        const problem = this.errors.read(error);
        // Status 0 without a server answer means the browser could not open the file.
        const unreadable = error instanceof DOMException || error instanceof TypeError;
        const phrase = unreadable
          ? this.i18n.phrase('{name} is not a photo that can be opened. Use JPG, PNG or WebP.', { name: file.name })
          : problem;
        this.error.set({
          get message() {
            return phrase.message;
          },
          field: 'photos',
          status: problem.status,
        });
      }
    }
    this.uploading.set(false);
  }

  protected removePhoto(photo: string): void {
    this.photos.update((list) => list.filter((id) => id !== photo));
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    const draft: PostDraft = {
      kind: this.kind(),
      board: this.board,
      title: this.title,
      body: this.body,
      from: this.fromCity,
      to: this.toCity,
      photos: this.photos(),
    };
    const id = this.id();
    try {
      const post = id ? await this.community.update(id, draft) : await this.community.create(draft);
      this.toasts.show(
        post.status === 'pending'
          ? 'Your post will show after a moderator checks it.'
          : id
            ? 'Changes saved'
            : 'Your post is live. Thank you for sharing!',
      );
      await this.router.navigate(['/community/post', post.id], { replaceUrl: true });
    } catch (error) {
      this.error.set(this.errors.read(error));
    } finally {
      this.busy.set(false);
    }
  }
}
