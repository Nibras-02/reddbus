import { Injectable, effect, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { I18n } from './i18n';

@Injectable({ providedIn: 'root' })
export class PageTitle extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly i18n = inject(I18n);
  private readonly text = signal('');

  constructor() {
    super();
    // Also runs when only the language changes.
    effect(() => this.title.setTitle(this.text() ? `${this.i18n.t(this.text())} | ReddBus` : 'ReddBus'));
  }

  override updateTitle(state: RouterStateSnapshot): void {
    this.set(this.buildTitle(state) ?? '');
  }

  /** Pages with their own name, such as a post, call this themselves. */
  set(text: string): void {
    this.text.set(text);
  }
}
