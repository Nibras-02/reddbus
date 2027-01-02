import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Auth } from './auth';
import { Languages } from './languages';
import { Page } from './models';

export type Channel = 'email' | 'push';
export type Topic = 'booking' | 'cancellation' | 'schedule' | 'reminder' | 'offer';
export type DeliveryStatus =
  | 'queued'
  | 'sending'
  | 'retrying'
  | 'sent'
  | 'delivered'
  | 'opened'
  | 'failed'
  | 'skipped';

export interface Delivery {
  id: string;
  channel: Channel;
  to: string;
  status: DeliveryStatus;
  /** Why it was skipped or what went wrong. */
  code: string;
  attempts: number;
  nextAttemptAt?: string;
  at?: string;
}

export interface AppNotification {
  id: string;
  type: string;
  topic: Topic | 'test';
  title: string;
  body: string;
  note?: string;
  link: string;
  read: boolean;
  createdAt: string;
  deliveries: Delivery[];
}

export interface NotificationSettings {
  email: boolean;
  push: boolean;
  offers: boolean;
  reminderHours: number[];
  reminderChoices: number[];
  topics: Record<Topic, Record<Channel, boolean>>;
  emailAddress: string;
  /** Empty when the server has no keys for push messages. */
  pushKey: string;
  devices: { id: string; name: string; endpoint: string; since: string }[];
}

export type SettingsChange = Partial<
  Pick<NotificationSettings, 'email' | 'push' | 'offers' | 'reminderHours'>
> & { topics?: Partial<Record<Topic, Partial<Record<Channel, boolean>>>> };

/** 'home-screen': an iPhone allows push only after the site was added to the Home Screen. */
export type PushSupport = 'yes' | 'blocked' | 'home-screen' | 'no';

const WORKER = '/push-worker.js';
const REFRESH_EVERY = 60_000;

@Injectable({ providedIn: 'root' })
export class Notifications {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);
  private readonly languages = inject(Languages);

  readonly unread = signal(0);
  /** Goes up when a push message arrives while a tab is open. */
  readonly arrived = signal(0);

  constructor() {
    const userId = () => this.auth.user()?.id;
    effect(() => {
      if (userId()) untracked(() => void this.refresh());
      else this.unread.set(0);
    });
    setInterval(() => this.refreshIfVisible(), REFRESH_EVERY);
    document.addEventListener('visibilitychange', () => this.refreshIfVisible());
    navigator.serviceWorker?.addEventListener('message', (event) => {
      if (event.data?.type !== 'notification') return;
      this.arrived.update((n) => n + 1);
      void this.refresh();
    });
    // The next person at this computer must not see messages of the last one.
    this.auth.beforeLogout = () => this.forgetThisDevice();
  }

  private refreshIfVisible(): void {
    if (document.visibilityState === 'visible') void this.refresh();
  }

  async refresh(): Promise<void> {
    if (!this.auth.user()) return;
    try {
      const version = this.languages.version();
      const { unread, language } = await this.get<{ unread: number; language: string | null }>('unread');
      this.unread.set(unread);
      await this.languages.changedElsewhere(language, version);
    } catch {
      // The bell keeps its last number. The next try comes in a minute.
    }
  }

  async list(page: number, filter: { unread?: boolean; topic?: string }) {
    const params: Record<string, string | number> = { page };
    if (filter.unread) params['unread'] = 1;
    if (filter.topic) params['topic'] = filter.topic;
    const result = await this.get<Page<AppNotification> & { unread: number }>('', params);
    this.unread.set(result.unread);
    return result;
  }

  /** Without an id, everything is marked as read. */
  async markRead(id?: string): Promise<void> {
    this.unread.set((await this.post<{ unread: number }>('read', { id })).unread);
  }

  retry = (id: string) => this.post<Delivery>(`deliveries/${id}/retry`, {});
  sendTest = () => this.post<{ id: string }>('test', {});
  settings = () => this.get<NotificationSettings>('settings');
  save = (change: SettingsChange) =>
    firstValueFrom(this.http.patch<NotificationSettings>('/api/notifications/settings', change));
  removeDevice = (id: string) => this.post<NotificationSettings>('devices/remove', { id });
  stopOffers = (token: string) =>
    firstValueFrom(this.http.post('/api/notifications/stop-offers', {}, { params: { token } }));

  /* Push messages of this browser */

  pushSupport(): PushSupport {
    if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) {
      return Notification.permission === 'denied' ? 'blocked' : 'yes';
    }
    return /iPhone|iPad/.test(navigator.userAgent) ? 'home-screen' : 'no';
  }

  /** The address of this browser, when it receives push messages. */
  async thisDevice(): Promise<string> {
    return (await this.subscription())?.endpoint ?? '';
  }

  /** Asks the person, then connects this browser. Returns null when they said no. */
  async enablePush(key: string): Promise<NotificationSettings | null> {
    if ((await Notification.requestPermission()) !== 'granted') return null;
    await navigator.serviceWorker.register(WORKER);
    const { pushManager } = await navigator.serviceWorker.ready;
    const old = await pushManager.getSubscription();
    // An address that was made with other keys does not work any more.
    if (old && encodeKey(old.options.applicationServerKey) !== key) await old.unsubscribe();
    const subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    return this.post<NotificationSettings>('devices', { subscription: subscription.toJSON(), name: deviceName() });
  }

  async forgetThisDevice(): Promise<NotificationSettings | null> {
    const subscription = await this.subscription();
    if (!subscription) return null;
    const settings = await this.post<NotificationSettings>('devices/remove', { endpoint: subscription.endpoint });
    await subscription.unsubscribe();
    return settings;
  }

  private async subscription(): Promise<PushSubscription | null> {
    if (this.pushSupport() !== 'yes') return null;
    const registration = await navigator.serviceWorker.getRegistration('/');
    return (await registration?.pushManager.getSubscription()) ?? null;
  }

  private get<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
    return firstValueFrom(this.http.get<T>(`/api/notifications${path && `/${path}`}`, { params }));
  }

  private post<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(`/api/notifications/${path}`, body));
  }
}

function encodeKey(key: ArrayBuffer | null): string {
  const text = String.fromCharCode(...new Uint8Array(key ?? new ArrayBuffer(0)));
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** "Chrome on Windows", so people recognise the device in the list. */
function deviceName(): string {
  const agent = navigator.userAgent;
  const find = (names: [RegExp, string][]) => names.find(([pattern]) => pattern.test(agent))?.[1];
  const browser = find([[/Edg/, 'Edge'], [/OPR/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox/, 'Firefox'], [/Chrome/, 'Chrome'], [/Safari/, 'Safari']]);
  const system = find([[/Android/, 'Android'], [/iPhone|iPad/, 'iPhone'], [/Windows/, 'Windows'], [/Mac OS/, 'Mac'], [/Linux/, 'Linux']]);
  return [browser ?? 'Browser', system].filter(Boolean).join(' on ');
}
