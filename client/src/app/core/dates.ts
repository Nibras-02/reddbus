import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18n } from './i18n';

const INDIA = 'Asia/Kolkata';

/** Today in India as YYYY-MM-DD, plus some days. */
export function indiaDate(addDays = 0): string {
  const moment = new Date(Date.now() + addDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: INDIA }).format(moment);
}

const FORMATS = {
  time: { hour: 'numeric', minute: '2-digit' },
  day: { weekday: 'short', day: 'numeric', month: 'short' },
  date: { day: 'numeric', month: 'short', year: 'numeric' },
  month: { month: 'long', year: 'numeric' },
  full: { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

/** {{ trip.departureAt | when: 'time' }} always in Indian time. */
@Pipe({ name: 'when', pure: false })
export class WhenPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  private key = '';
  private text = '';
  transform(value: string | Date | null | undefined, format: keyof typeof FORMATS = 'full'): string {
    if (!value) return '';
    const key = `${value}|${format}|${this.i18n.locale()}`;
    if (key !== this.key) {
      this.key = key;
      this.text = new Intl.DateTimeFormat(this.i18n.locale(), { ...FORMATS[format], timeZone: INDIA }).format(
        new Date(value),
      );
    }
    return this.text;
  }
}

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31536000],
  ['month', 2592000],
  ['week', 604800],
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
];

/** {{ post.createdAt | ago }} gives "3 days ago". */
@Pipe({ name: 'ago', pure: false })
export class AgoPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(value: string | null | undefined): string {
    if (!value) return '';
    const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
    const step = STEPS.find(([, size]) => seconds >= size);
    if (!step) return this.i18n.t('just now');
    return new Intl.RelativeTimeFormat(this.i18n.locale(), { numeric: 'auto' }).format(
      -Math.floor(seconds / step[1]),
      step[0],
    );
  }
}

/** {{ 390 | duration }} gives "6h 30m". */
@Pipe({ name: 'duration', pure: false })
export class DurationPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(minutes: number): string {
    return this.i18n.t('{h}h {m}m', { h: Math.floor(minutes / 60), m: String(minutes % 60).padStart(2, '0') });
  }
}

@Pipe({ name: 'money', pure: false })
export class MoneyPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(rupees: number): string {
    return `₹${rupees.toLocaleString(this.i18n.locale())}`;
  }
}
