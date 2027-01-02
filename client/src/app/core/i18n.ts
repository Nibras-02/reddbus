import { Injectable, Pipe, PipeTransform, effect, inject, signal } from '@angular/core';

export type Params = Record<string, string | number>;
export type Dictionary = Record<string, string>;

/** English is the default. Its sentences are written in the pages themselves. */
export const DEFAULT_LANGUAGE = 'en';

/** Each dictionary is a separate file that is only downloaded when it is chosen. */
const DICTIONARIES: Record<string, () => Promise<{ default: Dictionary }>> = {
  hi: () => import('../i18n/hi'),
  ta: () => import('../i18n/ta'),
  te: () => import('../i18n/te'),
  ml: () => import('../i18n/ml'),
};

export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'ta', name: 'தமிழ்' },
  { code: 'te', name: 'తెలుగు' },
  { code: 'ml', name: 'മലയാളം' },
];

export const isLanguage = (code: unknown): code is string => LANGUAGES.some((language) => language.code === code);

/** A sentence that is kept for later. Reading it always gives the language of that moment. */
export interface Phrase {
  readonly message: string;
}

/**
 * Texts are looked up by their English sentence. When a language has no entry
 * for a sentence, the English one is shown, so nothing is ever left blank.
 */
@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = signal(DEFAULT_LANGUAGE);
  private readonly dictionary = signal<Dictionary>({});
  private latest = 0;

  constructor() {
    // Screen readers and the browser's own translation read the language here.
    effect(() => (document.documentElement.lang = this.lang()));
  }

  /** Changes every text on the page at once. Resolves with false when a newer choice was made meanwhile. */
  async use(code: string): Promise<boolean> {
    const request = ++this.latest;
    const dictionary = DICTIONARIES[code] ? (await DICTIONARIES[code]()).default : {};
    if (request !== this.latest) return false;
    this.dictionary.set(dictionary);
    this.lang.set(DICTIONARIES[code] ? code : DEFAULT_LANGUAGE);
    return true;
  }

  t(text: string, params?: Params): string {
    const sentence = this.dictionary()[text] || text;
    if (!params) return sentence;
    return sentence.replace(/\{(\w+)\}/g, (all, key: string) =>
      key in params ? String(params[key]) : all,
    );
  }

  /** For messages that stay on the page while the language can change. */
  phrase(text: string, params?: Params): Phrase {
    const read = () => this.t(text, params);
    return {
      get message() {
        return read();
      },
    };
  }

  /** Locale for dates and numbers, for example en-IN. */
  locale(): string {
    return `${this.lang()}-IN`;
  }
}

/** Holds one message for a form. Call it to read the text, in the current language. */
export function messageSignal() {
  const phrase = signal<Phrase | null>(null);
  return Object.assign(() => phrase()?.message ?? '', {
    set: (value: Phrase | null): void => phrase.set(value),
  });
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

/** {{ trip | route }} gives "Kochi to Munnar". City names are translated too. */
@Pipe({ name: 'route', pure: false })
export class RoutePipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(route: { from: string; to: string }): string {
    return this.i18n.t('{from} to {to}', { from: this.i18n.t(route.from), to: this.i18n.t(route.to) });
  }
}
