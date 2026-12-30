import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core';
import { TPipe } from '../core/i18n';
import { City } from '../core/models';
import { Icon } from './icon';

let nextId = 0;

/** A text box with a list of cities. Works with mouse, touch and keyboard. */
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
        [value]="value()"
        (focus)="show(); box.select()"
        (click)="show()"
        (input)="type(box.value)"
        (keydown)="key($event)"
        (blur)="open.set(false)"
      />
      <app-icon name="chevron-down" />
      @if (open()) {
        <!-- Keeps the text box focused, so choosing with the mouse does not close the list first. -->
        <ul class="city-list" role="listbox" [id]="id + '-list'" [attr.aria-label]="label() | t" (mousedown)="$event.preventDefault()">
          @for (city of matches(); track city.name; let i = $index) {
            <li role="option" [id]="id + '-' + i" [class.active]="i === active()" [attr.aria-selected]="city.name === value()" (click)="choose(city)">
              <span>{{ city.name }}</span><small>{{ city.state }}</small>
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
  readonly label = input.required<string>();
  readonly field = input('');
  readonly cities = input.required<City[]>();
  readonly value = model('');

  protected readonly id = `city-${nextId++}`;
  protected readonly open = signal(false);
  protected readonly active = signal(-1);
  /** Until something is typed, the whole list is shown. */
  private readonly typed = signal(false);

  protected readonly matches = computed(() => {
    const text = this.value().trim().toLowerCase();
    if (!this.typed() || !text) return this.cities();
    const starts = this.cities().filter((c) => c.name.toLowerCase().startsWith(text));
    const others = this.cities().filter(
      (c) => !starts.includes(c) && `${c.name} ${c.state}`.toLowerCase().includes(text),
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
    this.open.set(false);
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
