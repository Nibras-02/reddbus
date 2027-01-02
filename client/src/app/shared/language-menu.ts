import { ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { I18n, LANGUAGES, TPipe } from '../core/i18n';
import { Languages } from '../core/languages';
import { Icon } from './icon';
import { Toasts } from './ui';

/** The language selector in the header. Every name is written in its own language. */
@Component({
  selector: 'app-language-menu',
  imports: [Icon, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'menu language-menu' },
  template: `
    <button
      #opener
      type="button"
      class="menu-button"
      [attr.aria-expanded]="open()"
      [attr.aria-label]="('Choose a language' | t) + ', ' + current()"
      (click)="open.set(!open())"
    >
      <app-icon name="globe" />
      <span class="language-name">{{ current() }}</span>
      <app-icon name="chevron-down" class="language-arrow" />
    </button>
    @if (open()) {
      <div class="menu-panel" role="group" [attr.aria-label]="'Choose a language' | t">
        @for (language of languages; track language.code) {
          <button
            type="button"
            [attr.lang]="language.code"
            [attr.aria-pressed]="language.code === i18n.lang()"
            (click)="choose(language.code)"
          >
            <span>{{ language.name }}</span>
            @if (language.code === i18n.lang()) {
              <app-icon name="check" />
            }
          </button>
        }
      </div>
    }
  `,
})
export class LanguageMenu {
  protected readonly i18n = inject(I18n);
  private readonly service = inject(Languages);
  private readonly toasts = inject(Toasts);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly opener = viewChild.required<ElementRef<HTMLButtonElement>>('opener');

  protected readonly languages = LANGUAGES;
  protected readonly open = signal(false);
  protected current = (): string => LANGUAGES.find((l) => l.code === this.i18n.lang())!.name;

  protected async choose(code: string): Promise<void> {
    this.open.set(false);
    this.opener().nativeElement.focus();
    try {
      await this.service.choose(code);
    } catch (error) {
      this.toasts.fail(error);
    }
  }

  @HostListener('document:click', ['$event'])
  protected outside(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }

  @HostListener('document:keydown.escape')
  protected escape(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.opener().nativeElement.focus();
  }
}
