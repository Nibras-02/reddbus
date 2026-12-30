import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Booking, Passenger } from './models';

export interface BookingRequest {
  tripId: string;
  passengers: Passenger[];
  boarding: string;
  dropping: string;
  email: string;
  phone: string;
}

@Injectable({ providedIn: 'root' })
export class Bookings {
  private readonly http = inject(HttpClient);

  list = () => firstValueFrom(this.http.get<Booking[]>('/api/bookings'));
  get = (id: string) => firstValueFrom(this.http.get<Booking>(`/api/bookings/${id}`));
  create = (request: BookingRequest) => firstValueFrom(this.http.post<Booking>('/api/bookings', request));
  pay = (id: string, method: string) =>
    firstValueFrom(this.http.post<Booking>(`/api/bookings/${id}/pay`, { method }));
  cancel = (id: string, reason: string) =>
    firstValueFrom(this.http.post<Booking>(`/api/bookings/${id}/cancel`, { reason }));
}
