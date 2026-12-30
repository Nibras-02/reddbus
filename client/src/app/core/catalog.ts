import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { City, RouteInfo, Trip, TripDetails } from './models';

@Injectable({ providedIn: 'root' })
export class Catalog {
  private readonly http = inject(HttpClient);
  private citiesRequest?: Promise<City[]>;

  /** The city list never changes during a visit, so it is loaded once. */
  cities(): Promise<City[]> {
    this.citiesRequest ??= firstValueFrom(this.http.get<City[]>('/api/cities')).catch((error) => {
      this.citiesRequest = undefined;
      throw error;
    });
    return this.citiesRequest;
  }

  routes(): Promise<RouteInfo[]> {
    return firstValueFrom(this.http.get<RouteInfo[]>('/api/routes'));
  }

  search(from: string, to: string, date: string) {
    return firstValueFrom(
      this.http.get<{ route: { id: string; distanceKm: number } | null; trips: Trip[] }>('/api/trips', {
        params: { from, to, date },
      }),
    );
  }

  trip(id: string): Promise<TripDetails> {
    return firstValueFrom(this.http.get<TripDetails>(`/api/trips/${id}`));
  }
}
