import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Activity, Board, Comment, ContentStatus, Highlights, Page, Post, PostKind, Profile } from './models';

export interface PostDraft {
  kind: PostKind;
  board: string;
  title: string;
  body: string;
  from: string;
  to: string;
  photos: string[];
}

export interface CommentResult {
  status?: ContentStatus;
  commentCount: number;
  comments: Comment[];
}

type Target = 'posts' | 'comments';
const API = '/api/community';

@Injectable({ providedIn: 'root' })
export class Community {
  private readonly http = inject(HttpClient);

  boards = () => firstValueFrom(this.http.get<Board[]>(`${API}/boards`));
  highlights = () => firstValueFrom(this.http.get<Highlights>(`${API}/highlights`));

  posts(filter: Record<string, string | number | undefined>): Promise<Page<Post>> {
    const params = Object.fromEntries(Object.entries(filter).filter(([, value]) => value)) as Record<string, string>;
    return firstValueFrom(this.http.get<Page<Post>>(`${API}/posts`, { params }));
  }

  post = (id: string) => firstValueFrom(this.http.get<Post & { comments: Comment[] }>(`${API}/posts/${id}`));
  create = (draft: PostDraft) => firstValueFrom(this.http.post<Post>(`${API}/posts`, draft));
  update = (id: string, draft: PostDraft) => firstValueFrom(this.http.put<Post>(`${API}/posts/${id}`, draft));
  remove = (id: string) => firstValueFrom(this.http.delete(`${API}/posts/${id}`));

  /** Moderators only. */
  feature = (id: string, featured: boolean) =>
    firstValueFrom(this.http.post<{ featured: boolean }>(`/api/moderation/posts/${id}/feature`, { featured }));

  comment = (postId: string, body: string, parent?: string) =>
    firstValueFrom(this.http.post<CommentResult>(`${API}/posts/${postId}/comments`, { body, parent }));
  editComment = (id: string, body: string) =>
    firstValueFrom(this.http.put<CommentResult>(`${API}/comments/${id}`, { body }));
  removeComment = (id: string) => firstValueFrom(this.http.delete<CommentResult>(`${API}/comments/${id}`));

  like(target: Target, id: string, like: boolean): Promise<{ liked: boolean; likeCount: number }> {
    const url = `${API}/${target}/${id}/like`;
    type Result = { liked: boolean; likeCount: number };
    return firstValueFrom(like ? this.http.put<Result>(url, {}) : this.http.delete<Result>(url));
  }

  report = (target: Target, id: string, reason: string, details: string) =>
    firstValueFrom(this.http.post<{ hidden: boolean }>(`${API}/${target}/${id}/report`, { reason, details }));

  countShare = (id: string, channel: string) =>
    firstValueFrom(this.http.post<{ shareCount: number }>(`${API}/posts/${id}/share`, { channel }));
  countVisit = (id: string) => firstValueFrom(this.http.post(`${API}/posts/${id}/visit`, {}));

  profile = (id: string) => firstValueFrom(this.http.get<Profile>(`${API}/users/${id}`));

  activity(id: string, type: string, before: string | null) {
    const params: Record<string, string> = before ? { type, before } : { type };
    return firstValueFrom(
      this.http.get<{ hasMore: boolean; next: string | null; items: Activity[] }>(`${API}/users/${id}/activity`, {
        params,
      }),
    );
  }

  async uploadPhoto(file: File): Promise<string> {
    const photo = await shrinkPhoto(file);
    const headers = { 'Content-Type': 'image/jpeg' };
    return (await firstValueFrom(this.http.post<{ id: string }>('/api/photos', photo, { headers }))).id;
  }
}

const MAX_SIDE = 1600;

/**
 * Makes a photo small enough to upload quickly. Drawing it again also drops the
 * hidden data in the file, such as the place where it was taken.
 */
async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no image'))), 'image/jpeg', 0.82),
  );
}
