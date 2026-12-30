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
      <svg class="hero-road" viewBox="0 0 1200 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <path d="M0 96 C200 40 320 104 520 78 S860 22 1200 84 V150 H0Z" fill="#fff" opacity=".07" />
        <path d="M0 122 C260 84 420 128 700 110 S1020 84 1200 116 V150 H0Z" fill="#fff" opacity=".08" />
        <g transform="translate(905 2) scale(.72)">
          <rect width="205" height="66" rx="11" fill="#e2304a" />
          <rect y="45" width="205" height="6" fill="#f2a71b" />
          <g fill="#ffe9b8">
            <rect x="12" y="13" width="24" height="21" rx="4" /><rect x="42" y="13" width="24" height="21" rx="4" />
            <rect x="72" y="13" width="24" height="21" rx="4" /><rect x="102" y="13" width="24" height="21" rx="4" />
            <rect x="132" y="13" width="24" height="21" rx="4" /><rect x="164" y="13" width="32" height="26" rx="4" />
          </g>
          <circle cx="46" cy="68" r="14" fill="#160c1d" /><circle cx="46" cy="68" r="5" fill="#cfc8d6" />
          <circle cx="160" cy="68" r="14" fill="#160c1d" /><circle cx="160" cy="68" r="5" fill="#cfc8d6" />
        </g>
      </svg>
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
                <strong>{{ route.from }}<app-icon name="arrow-right" />{{ route.to }}</strong>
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
