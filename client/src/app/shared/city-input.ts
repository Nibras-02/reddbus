import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { I18n, TPipe } from '../core/i18n';
import { City } from '../core/models';
import { Icon } from './icon';

let nextId = 0;

/**
 * The city that a text means: its English name or its name in the chosen
 * language, in full ("chennai") or as a unique beginning ("chen").
 */
export function findCity(cities: City[], text: string, i18n: I18n): City | undefined {
  const wanted = text.trim().toLowerCase();
  if (!wanted) return undefined;
  const names = (city: City) => [city.name, i18n.t(city.name)].map((name) => name.toLowerCase());
  const starts = cities.filter((city) => names(city).some((name) => name.startsWith(wanted)));
  return cities.find((city) => names(city).includes(wanted)) ?? (starts.length === 1 ? starts[0] : undefined);
}

/**
 * A text box with a list of cities. Works with mouse, touch and keyboard. The
 * value is always the English name; the box shows it in the chosen language.
 */
@Component({
  selector: 'app-city-input',
  imports: [Icon, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'field city-input' },
  template: `
    <label [attr.for]="id">{{ label() | t }}</label>
    <div class="city-box">
      <input
        #box
        [id]="id"
        type="text"
        role="combobox"
        autocomplete="off"
        spellcheck="false"
        aria-autocomplete="list"
        [attr.name]="field()"
        [attr.aria-expanded]="open()"
        [attr.aria-controls]="id + '-list'"
        [attr.aria-activedescendant]="open() && active() >= 0 ? id + '-' + active() : null"
        [placeholder]="'City' | t"
        [value]="shown()"
        (focus)="show(); box.select()"
        (click)="show()"
        (input)="type(box.value)"
        (keydown)="key($event)"
        (blur)="leave()"
      />
      <app-icon name="chevron-down" />
      @if (open()) {
        <!-- Keeps the text box focused, so choosing with the mouse does not close the list first. -->
        <ul class="city-list" role="listbox" [id]="id + '-list'" [attr.aria-label]="label() | t" (mousedown)="$event.preventDefault()">
          @for (city of matches(); track city.name; let i = $index) {
            <li role="option" [id]="id + '-' + i" [class.active]="i === active()" [attr.aria-selected]="city.name === value()" (click)="choose(city)">
              <span>{{ city.name | t }}</span><small>{{ city.state | t }}</small>
            </li>
          } @empty {
            <li class="none">{{ 'No city with this name' | t }}</li>
          }
        </ul>
      }
    </div>
  `,
})
export class CityInput {
  private readonly i18n = inject(I18n);
  readonly label = input.required<string>();
  readonly field = input('');
  readonly cities = input.required<City[]>();
  readonly value = model('');

  protected readonly id = `city-${nextId++}`;
  protected readonly open = signal(false);
  protected readonly active = signal(-1);
  /** Until something is typed, the whole list is shown. */
  private readonly typed = signal(false);

  protected readonly shown = computed(() => (this.typed() ? this.value() : this.i18n.t(this.value())));

  protected readonly matches = computed(() => {
    const text = this.value().trim().toLowerCase();
    if (!this.typed() || !text) return this.cities();
    const names = (c: City) => [c.name, this.i18n.t(c.name)].map((name) => name.toLowerCase());
    const starts = this.cities().filter((c) => names(c).some((name) => name.startsWith(text)));
    const others = this.cities().filter(
      (c) => !starts.includes(c) && [...names(c), c.state, this.i18n.t(c.state)].join(' ').toLowerCase().includes(text),
    );
    return [...starts, ...others];
  });

  protected show(): void {
    if (this.open()) return;
    this.typed.set(false);
    this.open.set(true);
    this.move(this.cities().findIndex((c) => c.name === this.value()));
  }

  protected type(text: string): void {
    this.value.set(text);
    this.typed.set(true);
    this.open.set(true);
    this.move(this.matches().length && text.trim() ? 0 : -1);
  }

  protected choose(city: City): void {
    this.value.set(city.name);
    this.typed.set(false);
    this.open.set(false);
  }

  protected leave(): void {
    this.open.set(false);
    // A name that was typed in full counts as chosen.
    const city = this.typed() && findCity(this.cities(), this.value(), this.i18n);
    if (city) this.choose(city);
  }

  protected key(event: KeyboardEvent): void {
    const last = this.matches().length - 1;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.open()) return this.show();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next = this.active() + step;
      this.move(next > last ? 0 : next < 0 ? last : next);
    } else if (event.key === 'Enter' && this.open() && this.matches()[this.active()]) {
      event.preventDefault();
      this.choose(this.matches()[this.active()]);
    } else if (event.key === 'Escape') {
      this.open.set(false);
    }
  }

  private move(index: number): void {
    this.active.set(index);
    setTimeout(() => document.getElementById(`${this.id}-${index}`)?.scrollIntoView({ block: 'nearest' }));
  }
}
