import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Catalog } from '../../core/catalog';
import { Community } from '../../core/community';
import { DurationPipe, MoneyPipe, indiaDate } from '../../core/dates';
import { TPipe } from '../../core/i18n';
import { Highlights, RouteInfo } from '../../core/models';
import { Icon } from '../../shared/icon';
import { PostCard } from '../community/post-card';
import { SearchForm } from './search-form';

const POPULAR = ['Bengaluru-Chennai', 'Mumbai-Goa', 'Delhi-Manali', 'Kochi-Munnar', 'Hyderabad-Vijayawada', 'Mumbai-Pune', 'Bengaluru-Ooty', 'Delhi-Jaipur'];

@Component({
  selector: 'app-home',
  imports: [RouterLink, SearchForm, PostCard, Icon, TPipe, DurationPipe, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="hero">
      <div class="wrap">
        <h1>{{ 'Book the bus. Share the journey.' | t }}</h1>
        <p>{{ 'Find a seat on buses across India, and read what other travellers saw on the way.' | t }}</p>
      </div>
      <svg class="hero-hills" viewBox="0 0 1600 260" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 150 C180 70 330 96 520 128 S860 40 1090 92 S1430 150 1600 78 V260 H0Z" fill="#fff" opacity=".045" />
        <path d="M0 196 C240 128 460 176 700 170 S1100 116 1330 158 S1520 178 1600 150 V260 H0Z" fill="#fff" opacity=".05" />
      </svg>
      <div class="hero-road" aria-hidden="true"></div>
      <div class="wrap hero-stage">
        <img class="hero-bus" src="hero-bus.svg" [alt]="'A red ReddBus coach' | t" width="960" height="330" fetchpriority="high" />
      </div>
    </section>
    <div class="wrap"><app-search-form /></div>

    <div class="wrap page">
      @if (routes().length) {
        <section>
          <div class="section-head">
            <h2>{{ 'Popular routes' | t }}</h2>
            <span class="muted">{{ 'Lowest fare per seat' | t }}</span>
          </div>
          <div class="route-grid">
            @for (route of routes(); track route.id) {
              <a class="route-link" routerLink="/search" [queryParams]="{ from: route.from, to: route.to, date: tomorrow }">
                <strong>{{ route.from | t }}<app-icon name="arrow-right" />{{ route.to | t }}</strong>
                <span class="price">{{ route.fareFrom ?? 0 | money }}</span>
                <small>{{ route.durationMin | duration }}, {{ '{n} buses a day' | t: { n: route.buses } }}</small>
              </a>
            }
          </div>
        </section>
      }

      @if (highlights()?.trending?.length) {
        <section class="section">
          <div class="section-head">
            <h2>{{ 'Travellers are talking about' | t }}</h2>
            <a routerLink="/community">{{ 'Open the community' | t }}</a>
          </div>
          <div class="post-grid">
            @for (post of highlights()!.trending.slice(0, 2); track post.id) {
              <app-post-card [post]="post" [eager]="$first" />
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .page {
      padding-top: 3rem;
    }
  `,
})
export class HomePage {
  protected readonly tomorrow = indiaDate(1);
  protected readonly routes = signal<RouteInfo[]>([]);
  protected readonly highlights = signal<Highlights | null>(null);

  constructor() {
    // The search box works without these, so a failure here stays silent.
    inject(Catalog)
      .routes()
      .then((all) => {
        const byName = new Map(all.map((route) => [`${route.from}-${route.to}`, route]));
        this.routes.set(POPULAR.flatMap((name) => byName.get(name) ?? []).filter((route) => route.fareFrom));
      })
      .catch(() => undefined);
    inject(Community)
      .highlights()
      .then((data) => this.highlights.set(data))
      .catch(() => undefined);
  }
}
