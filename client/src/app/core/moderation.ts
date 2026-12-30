import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ContentStatus, Member } from './models';

export interface QueueItem {
  type: 'post' | 'comment';
  id: string;
  postId: string;
  title: string;
  body: string;
  photos: string[];
  status: ContentStatus;
  note: string;
  author: Member;
  createdAt: string;
  reports: { reason: string; details: string; by: string; at: string }[];
}

export interface RemovedItem {
  type: 'post' | 'comment';
  id: string;
  title: string;
  body: string;
  note: string;
  author: Member;
}

export interface LogEntry {
  id: string;
  action: string;
  targetType: string;
  label: string;
  reason: string;
  moderator: string;
  at: string;
}

export type ModerationAction = 'approve' | 'hide' | 'remove';

@Injectable({ providedIn: 'root' })
export class Moderation {
  private readonly http = inject(HttpClient);

  queue = () => firstValueFrom(this.http.get<QueueItem[]>('/api/moderation/queue'));
  removed = () => firstValueFrom(this.http.get<RemovedItem[]>('/api/moderation/removed'));
  log = () => firstValueFrom(this.http.get<{ items: LogEntry[] }>('/api/moderation/log'));

  act = (type: 'post' | 'comment', id: string, action: ModerationAction, reason = '') =>
    firstValueFrom(this.http.post(`/api/moderation/${type}s/${id}/action`, { action, reason }));

  suspension = (memberId: string) =>
    firstValueFrom(this.http.get<{ suspendedUntil: string | null }>(`/api/moderation/users/${memberId}`));
  suspend = (memberId: string, days: number, reason = '') =>
    firstValueFrom(
      this.http.post<{ suspendedUntil: string | null }>(`/api/moderation/users/${memberId}/suspend`, { days, reason }),
    );
}
