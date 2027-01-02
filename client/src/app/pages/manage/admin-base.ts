import { HttpClient } from '@angular/common/http';
import { Directive, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Errors } from '../../core/errors';
import { messageSignal } from '../../core/i18n';
import { Toasts } from '../../shared/ui';

/** Shared by the admin tabs: requests, messages, and one form problem at a time. */
@Directive()
export abstract class AdminTab {
  private readonly http = inject(HttpClient);
  private readonly errors = inject(Errors);
  protected readonly toasts = inject(Toasts);
  protected readonly problem = messageSignal();

  protected get = <T>(path: string, params: Record<string, string | number> = {}) =>
    firstValueFrom(this.http.get<T>(`/api/admin/${path}`, { params }));

  /** Sends a change. Returns null, and shows why, when the server refuses it. */
  protected async send<T>(method: 'POST' | 'PATCH', path: string, body: unknown, done = 'Saved'): Promise<T | null> {
    this.problem.set(null);
    try {
      const result = await firstValueFrom(this.http.request<T>(method, `/api/admin/${path}`, { body }));
      if (done) this.toasts.show(done);
      return result;
    } catch (error) {
      this.problem.set(this.errors.read(error));
      return null;
    }
  }

  protected async run(work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      this.problem.set(this.errors.read(error));
    }
  }
}

export interface AdminRoute {
  _id: string;
  from: string;
  to: string;
  distanceKm: number;
  durationMin: number;
  active: boolean;
}

export interface AdminBus {
  _id: string;
  operator: string;
  number: string;
  kind: 'sleeper' | 'seater' | 'semi';
  ac: boolean;
  amenities: string[];
  active: boolean;
}

export interface AdminSchedule {
  _id: string;
  route: AdminRoute;
  bus: AdminBus;
  departureTime: string;
  fare: number;
  days: number[];
  active: boolean;
}
