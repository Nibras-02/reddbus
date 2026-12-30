import { Injectable, Pipe, PipeTransform, inject, signal } from '@angular/core';

export type Params = Record<string, string | number>;

/**
 * Texts are looked up by their English sentence. When a language has no entry
 * for a sentence, the English one is shown, so nothing is ever left blank.
 */
@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = signal('en');
  private readonly dictionary = signal<Record<string, string>>({});

  t(text: string, params?: Params): string {
    const sentence = this.dictionary()[text] ?? text;
    if (!params) return sentence;
    return sentence.replace(/\{(\w+)\}/g, (all, key: string) =>
      key in params ? String(params[key]) : all,
    );
  }

  /** Locale for dates and numbers, for example en-IN. */
  locale(): string {
    return `${this.lang()}-IN`;
  }
}

/** {{ 'Search buses' | t }} or {{ '{n} seats left' | t: { n: 4 } }} */
@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(text: string, params?: Params): string {
    return this.i18n.t(text, params);
  }
}

/** {{ 3 | count: '{n} seat' : '{n} seats' }} */
@Pipe({ name: 'count', pure: false })
export class CountPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(n: number, one: string, many: string): string {
    return this.i18n.t(n === 1 ? one : many, { n });
  }
}
